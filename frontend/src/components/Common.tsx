import React from 'react';
import { triggerDevPaymentModal } from './PaymentModal';
import type { Payment } from '../types/api';

export function formatINR(amount: number | undefined | null): string {
  const val = Number(amount || 0);
  return `₹${val.toLocaleString('en-IN')}`;
}

export function formatDate(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(value?: string): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function StatusPill({ status }: { status: string }) {
  const s = status.toLowerCase();
  let cls = 'bg-surface-container-high text-on-surface-variant';
  if (['approved', 'confirmed', 'accepted', 'checked_in', 'captured', 'settled', 'resolved', 'completed', 'refunded'].includes(s)) {
    cls = 'bg-tertiary-fixed text-on-tertiary-fixed';
  } else if (['pending', 'rescheduled', 'settlement_proposed', 'in_progress', 'open', 'more_info_required'].includes(s)) {
    cls = 'bg-secondary-fixed text-on-secondary-fixed';
  } else if (['rejected', 'cancelled', 'failed', 'disputed'].includes(s)) {
    cls = 'bg-error-container text-on-error-container';
  } else if (['held'].includes(s)) {
    cls = 'bg-primary-fixed text-on-primary-fixed';
  }
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label-sm uppercase tracking-wider ${cls}`}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function AlertBanner({
  type,
  message,
  onClose,
}: {
  type: 'error' | 'success' | 'info';
  message: string;
  onClose?: () => void;
}) {
  if (!message) return null;
  const styles =
    type === 'error'
      ? 'bg-error-container text-on-error-container border-error/20'
      : type === 'success'
        ? 'bg-tertiary-fixed text-on-tertiary-fixed border-tertiary/20'
        : 'bg-primary-fixed text-on-primary-fixed border-primary/20';

  const icon = type === 'error' ? 'error' : type === 'success' ? 'check_circle' : 'info';

  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 ${styles}`}
    >
      <div className="flex items-center gap-2.5 text-body-md font-medium">
        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
        <span>{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss notification"
          className="opacity-70 hover:opacity-100"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-10 text-center flex flex-col items-center gap-3">
      <div className="w-12 h-12 rounded-xl bg-surface-container-low text-primary flex items-center justify-center">
        <span className="material-symbols-outlined text-[26px]" aria-hidden="true">{icon}</span>
      </div>
      <h3 className="text-headline-sm text-on-surface">{title}</h3>
      <p className="text-body-md text-on-surface-variant max-w-md">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
}

let razorpayScriptPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  const win = window as RazorpayWindow;
  if (win.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean((window as RazorpayWindow).Razorpay));
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.head.appendChild(script);
  });
  return razorpayScriptPromise;
}

/** Opens Razorpay Checkout if configured and script loaded, or launches interactive Roomsplits Checkout Modal */
export function openRazorpayCheckout(
  payment: Payment,
  options: {
    title: string;
    description: string;
    prefill?: { name?: string; email?: string; contact?: string };
    onSuccess: (res: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }) => void | Promise<void>;
    onFailure: (msg: string) => void;
  },
) {
  const rzpKey = import.meta.env.VITE_RAZORPAY_KEY_ID;
  const win = window as RazorpayWindow;
  const launchRazorpay = () => {
    const ctor = (window as RazorpayWindow).Razorpay;
    if (!rzpKey || !ctor || !payment.providerOrderId) return false;
    const instance = new ctor({
      key: rzpKey,
      amount: Math.round(payment.amount * 100),
      currency: payment.currency || 'INR',
      name: 'Roomsplits',
      description: options.description,
      order_id: payment.providerOrderId,
      prefill: options.prefill,
      theme: { color: '#0037b0' },
      modal: {
        ondismiss: () => {
          options.onFailure('Payment cancelled. Complete payment to send your request to the owner.');
        },
      },
      handler: (response: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      }) => {
        void options.onSuccess({
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        });
      },
    });
    instance.open();
    return true;
  };

  if (rzpKey && payment.providerOrderId) {
    if (win.Razorpay) {
      return launchRazorpay();
    }
    void loadRazorpayScript().then((loaded) => {
      if (!loaded || !launchRazorpay()) {
        options.onFailure('Unable to load Razorpay Checkout. Please check your connection and try again.');
      }
    });
    return true;
  }
  if (payment.provider === 'razorpay_dev' && payment.providerOrderId) {
    triggerDevPaymentModal({
      payment,
      title: options.title,
      description: options.description,
      onSuccess: options.onSuccess,
      onCancel: () =>
        options.onFailure('Payment cancelled. Your request will only be sent to the owner once ₹9 is paid.'),
    });
    return true;
  }
  options.onFailure(
    `Payment gateway not configured for order ${payment.providerOrderId || payment._id}. Set VITE_RAZORPAY_KEY_ID to complete payment.`,
  );
  return false;
}
