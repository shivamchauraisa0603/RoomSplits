import React from 'react';
import { triggerDevPaymentModal } from './PaymentModal';
import type { Payment } from '../types/api';

export function formatINR(amount: number | undefined | null): string {
  const val = Number(amount || 0);
  return `₹${val.toLocaleString('en-IN')}`;
}

/** Downscales large raster camera photos in the browser before upload (keeps PDFs & small images untouched) */
export async function compressImageForUpload(file: File, maxDimension = 1600, quality = 0.84): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml' || file.size <= 450 * 1024) {
    return file;
  }
  try {
    const imgUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', quality),
    );
    if (!blob || blob.size >= file.size) return file;
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return file;
  }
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
  if (['approved', 'confirmed', 'accepted', 'checked_in', 'captured', 'settled', 'resolved', 'completed', 'refunded', 'owner_confirmed'].includes(s)) {
    cls = 'bg-tertiary-fixed text-on-tertiary-fixed';
  } else if (['pending', 'rescheduled', 'settlement_proposed', 'in_progress', 'open', 'more_info_required', 'submitted_utr'].includes(s)) {
    cls = 'bg-secondary-fixed text-on-secondary-fixed';
  } else if (['rejected', 'cancelled', 'failed', 'disputed', 'mismatch_flagged'].includes(s)) {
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

interface GatewayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  Cashfree?: (opts: { mode: 'sandbox' | 'production' }) => {
    checkout: (opts: {
      paymentSessionId: string;
      redirectTarget?: '_modal' | '_self';
    }) => Promise<{ error?: { message?: string }; redirect?: boolean; paymentDetails?: unknown }>;
  };
}

function loadExternalScript(src: string, testReady: () => boolean): Promise<boolean> {
  if (testReady()) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector(`script[src="${src}"]`) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(testReady()), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => resolve(testReady());
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}

export type CheckoutVerifyPayload =
  | { provider?: 'cashfree'; cashfreeOrderId: string; providerOrderId?: string }
  | { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string };

/** Opens Cashfree PG v3 Checkout, Razorpay Checkout fallback, or Roomsplits Dev Checkout Modal */
export function openRazorpayCheckout(
  payment: Payment,
  options: {
    title: string;
    description: string;
    prefill?: { name?: string; email?: string; contact?: string };
    onSuccess: (res: CheckoutVerifyPayload) => void | Promise<void>;
    onFailure: (msg: string) => void;
  },
) {
  const win = window as GatewayWindow;

  // 1. Cashfree PG v3
  if (payment.provider === 'cashfree' && payment.metadata?.paymentSessionId && payment.providerOrderId) {
    const sessionId = payment.metadata.paymentSessionId;
    const mode = payment.metadata.cashfreeMode === 'production' ? 'production' : 'sandbox';
    const orderId = payment.providerOrderId;
    void loadExternalScript('https://sdk.cashfree.com/js/v3/cashfree.js', () => Boolean((window as GatewayWindow).Cashfree))
      .then(async (loaded) => {
        const cfFactory = (window as GatewayWindow).Cashfree;
        if (!loaded || !cfFactory) {
          options.onFailure('Unable to load Cashfree Checkout SDK. Please try again.');
          return;
        }
        try {
          const cf = cfFactory({ mode });
          const res = await cf.checkout({ paymentSessionId: sessionId, redirectTarget: '_modal' });
          if (res?.error) {
            options.onFailure(res.error.message || 'Payment cancelled or failed.');
            return;
          }
          await options.onSuccess({ provider: 'cashfree', cashfreeOrderId: orderId, providerOrderId: orderId });
        } catch (err) {
          options.onFailure(err instanceof Error ? err.message : 'Cashfree payment failed.');
        }
      });
    return true;
  }

  // 2. Razorpay fallback
  const rzpKey = import.meta.env.VITE_RAZORPAY_KEY_ID;
  const launchRazorpay = () => {
    const ctor = (window as GatewayWindow).Razorpay;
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
          options.onFailure('Payment cancelled. Complete payment to proceed.');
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
    if (win.Razorpay) return launchRazorpay();
    void loadExternalScript('https://checkout.razorpay.com/v1/checkout.js', () => Boolean((window as GatewayWindow).Razorpay))
      .then((loaded) => {
        if (!loaded || !launchRazorpay()) {
          options.onFailure('Unable to load payment gateway. Please check your connection and try again.');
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
        options.onFailure('Payment cancelled. Complete the payment step to notify the host.'),
    });
    return true;
  }

  options.onFailure(
    `Payment gateway not configured for order ${payment.providerOrderId || payment._id}. Add Cashfree keys on server to process live payments.`,
  );
  return false;
}
