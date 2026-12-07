import React, { useEffect, useState } from 'react';
import { formatINR } from './Common';
import type { Payment } from '../types/api';

export interface PendingCheckout {
  payment: Payment;
  title: string;
  description: string;
  onSuccess: (res: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => void | Promise<void>;
  onCancel?: () => void;
}

type Listener = (checkout: PendingCheckout | null) => void;
const listeners = new Set<Listener>();

export function triggerDevPaymentModal(checkout: PendingCheckout) {
  listeners.forEach((fn) => fn(checkout));
}

export function PaymentModal() {
  const [checkout, setCheckout] = useState<PendingCheckout | null>(null);
  const [method, setMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [upiId, setUpiId] = useState('student@okaxis');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const handler: Listener = (next) => {
      setBusy(false);
      setCheckout(next);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  if (!checkout) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkout.payment.providerOrderId) return;
    setBusy(true);
    try {
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await checkout.onSuccess({
        razorpayOrderId: checkout.payment.providerOrderId,
        razorpayPaymentId: `pay_dev_${suffix}`,
        razorpaySignature: `sig_dev_${suffix}`,
      });
      setCheckout(null);
    } finally {
      setBusy(false);
    }
  };

  const handleClose = () => {
    const cb = checkout.onCancel;
    setCheckout(null);
    cb?.();
  };

  return (
    <div
      className="fixed inset-0 z-[110] bg-on-surface/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <form
        onSubmit={handleConfirm}
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl overflow-y-auto max-h-[92vh] pb-[max(0px,env(safe-area-inset-bottom))]"
      >
        <div className="bg-primary text-on-primary p-5 flex items-center justify-between">
          <div>
            <span className="text-label-sm uppercase tracking-wider opacity-80">Roomsplits Checkout</span>
            <h2 id="payment-modal-title" className="text-headline-sm font-bold mt-0.5">{checkout.title}</h2>
            <p className="text-body-sm opacity-90">{checkout.description}</p>
          </div>
          <div className="text-right shrink-0">
            <span className="text-label-sm uppercase opacity-80 block">Payable</span>
            <span className="text-headline-md font-extrabold tabular-nums">
              {formatINR(checkout.payment.amount)}
            </span>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl bg-tertiary-fixed/40 border border-tertiary/20 p-3 text-body-sm text-on-tertiary-fixed flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">verified_user</span>
            <span>
              {checkout.payment.type === 'visit_fee'
                ? 'Your ₹9 visit request is only sent to the property owner after this payment succeeds. 100% refundable if the owner cancels.'
                : 'Your payment is verified before updating your booking confirmation.'}
            </span>
          </div>

          <div className="space-y-2">
            <span id="payment-method-label" className="text-label-sm uppercase text-on-surface-variant block">
              Select Payment Method
            </span>
            <div role="group" aria-labelledby="payment-method-label" className="grid grid-cols-3 gap-2">
              {([
                { id: 'upi', label: 'UPI / QR', icon: 'qr_code_2' },
                { id: 'card', label: 'Card', icon: 'credit_card' },
                { id: 'netbanking', label: 'Netbanking', icon: 'account_balance' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={method === m.id}
                  onClick={() => setMethod(m.id)}
                  className={`py-2.5 px-2 rounded-xl border text-label-sm flex flex-col items-center gap-1 transition-colors ${
                    method === m.id
                      ? 'border-primary bg-primary-fixed/40 text-primary'
                      : 'border-outline-variant/50 bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{m.icon}</span>
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>

          {method === 'upi' && (
            <div>
              <label htmlFor="payment-upi-id" className="text-label-sm uppercase text-on-surface-variant block mb-1">
                UPI ID
              </label>
              <input
                id="payment-upi-id"
                required
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="yourname@okaxis"
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-body-md focus:outline-none focus:border-primary"
              />
            </div>
          )}

          {method === 'card' && (
            <div className="p-3 rounded-xl bg-surface-container-low text-body-sm text-on-surface-variant">
              Test Card Mode: Visa •••• 4242 (No real charge in local dev mode)
            </div>
          )}

          {method === 'netbanking' && (
            <div className="p-3 rounded-xl bg-surface-container-low text-body-sm text-on-surface-variant">
              Test Netbanking Mode: Instant simulated bank authorization
            </div>
          )}

          <div className="text-body-sm text-outline font-mono">
            Order: {checkout.payment.providerOrderId}
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleClose}
              className="flex-1 h-11 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface text-label-md"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="flex-[2] h-11 rounded-xl bg-secondary-container hover:bg-secondary text-on-secondary text-label-lg shadow-md disabled:opacity-50"
            >
              {busy ? 'Processing Payment...' : `Pay ${formatINR(checkout.payment.amount)} Now`}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
