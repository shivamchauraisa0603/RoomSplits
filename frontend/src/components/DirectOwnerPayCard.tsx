import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { StatusPill, formatDateTime, formatINR } from './Common';
import { bookingsApi, extractErrorMessage } from '../lib/api';
import type { Booking, DirectPaymentPurpose } from '../types/api';

function currentMonthValue(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function DirectOwnerPayCard({
  booking,
  onUpdated,
  onError,
  onSuccess,
}: {
  booking: Booking;
  onUpdated: (nextBooking: Booking) => void;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}) {
  const payout = booking.ownerPayout;
  const directPayments = booking.directPayments || [];
  const moveInSubmittedOrConfirmed = directPayments.some(
    (dp) => dp.purpose === 'move_in' && ['submitted_utr', 'owner_confirmed'].includes(dp.status),
  );

  const [purpose, setPurpose] = useState<DirectPaymentPurpose>(
    booking.ownerDirectPaid || moveInSubmittedOrConfirmed ? 'monthly_rent' : 'move_in',
  );
  const [billingMonth, setBillingMonth] = useState(currentMonthValue);
  const [utrNumber, setUtrNumber] = useState('');
  const [studentNote, setStudentNote] = useState('');
  const [proofFile, setProofFile] = useState<File | undefined>();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const moveInDue =
    booking.ownerDirectDueAmount ??
    (booking.rentAmount - (booking.commissionAmount || 0)) + booking.depositAmount;
  const dueAmount = purpose === 'move_in' ? moveInDue : booking.rentAmount;

  const upiUri = useMemo(() => {
    if (!payout?.upiId) return '';
    const payeeName = payout.businessName || payout.bankAccountHolder || 'Roomsplits Host';
    const note = `RS-${booking._id.slice(-6).toUpperCase()}-${purpose === 'move_in' ? 'MOVEIN' : billingMonth}`;
    const params = new URLSearchParams({
      pa: payout.upiId,
      pn: payeeName,
      am: String(dueAmount),
      cu: 'INR',
      tn: note,
    });
    return `upi://pay?${params.toString()}`;
  }, [payout, booking._id, purpose, billingMonth, dueAmount]);

  useEffect(() => {
    if (!upiUri) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(upiUri, { width: 220, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [upiUri]);

  if (['rejected', 'cancelled'].includes(booking.status)) return null;

  const tokenRequiredAndUnpaid = (booking.commissionAmount || 0) > 0 && !booking.commissionPaid;

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    onError('');
    try {
      await bookingsApi.submitDirectPayment(booking._id, {
        purpose,
        utrNumber: utrNumber.trim().toUpperCase(),
        billingMonth: purpose === 'monthly_rent' ? billingMonth : undefined,
        studentNote: studentNote.trim() || undefined,
        proofFile,
      });
      const refreshed = await bookingsApi.getById(booking._id);
      onUpdated(refreshed);
      setUtrNumber('');
      setStudentNote('');
      setProofFile(undefined);
      onSuccess('Direct owner payment UTR submitted! Host will confirm receipt shortly.');
    } catch (err) {
      onError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl bg-surface-container-low border border-outline-variant/50 p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="text-label-sm uppercase tracking-wider text-primary font-bold">
            Direct Student → Owner Payment Ledger
          </span>
          <h4 className="text-title-md text-on-surface mt-0.5">
            Pay Owner Directly (0% Gateway Fee • Admin-Verified UPI/Bank)
          </h4>
        </div>
        <StatusPill status={booking.ownerDirectPaid ? 'owner_confirmed' : 'pending'} />
      </div>

      {tokenRequiredAndUnpaid ? (
        <div className="rounded-xl bg-secondary-fixed/50 border border-secondary/30 p-4 text-body-sm text-on-secondary-fixed">
          Pay the Roomsplits booking confirmation fee ({formatINR(booking.commissionAmount)}) first to lock this bed and unlock direct payment UTR verification.
        </div>
      ) : !payout ? (
        <div className="rounded-xl bg-error-container/50 p-4 text-body-sm text-on-error-container">
          Host verified bank/UPI payout details are temporarily unavailable while KYC is under review.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Verified UPI QR & Bank Info */}
          <div className="lg:col-span-5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label-sm uppercase text-outline">Payable Directly to Host</span>
              <span className="text-headline-sm font-extrabold text-primary tabular-nums">{formatINR(dueAmount)}</span>
            </div>

            {qrDataUrl && (
              <div className="flex flex-col items-center bg-white rounded-xl p-3 border border-outline-variant/30">
                <img
                  src={qrDataUrl}
                  alt={`UPI QR code to pay ${payout.upiId}`}
                  width={180}
                  height={180}
                  className="w-44 h-44"
                />
                <span className="text-label-sm text-on-surface-variant mt-1.5">
                  Scan with GPay, PhonePe, Paytm, or BHIM
                </span>
              </div>
            )}

            {upiUri && (
              <a
                href={upiUri}
                className="w-full h-11 rounded-xl bg-tertiary hover:opacity-95 text-on-tertiary text-label-md font-semibold flex items-center justify-center gap-2 transition-opacity"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">qr_code_2</span>
                Pay {formatINR(dueAmount)} via UPI App
              </a>
            )}

            <div className="text-body-sm text-on-surface-variant space-y-1 pt-1 border-t border-outline-variant/30">
              {payout.upiId && (
                <p>
                  <strong className="text-on-surface">Verified UPI ID:</strong>{' '}
                  <span className="font-mono">{payout.upiId}</span>
                </p>
              )}
              {payout.bankAccountHolder && (
                <p>
                  <strong className="text-on-surface">Account Name:</strong> {payout.bankAccountHolder}
                </p>
              )}
              {payout.bankAccountNumber && (
                <p>
                  <strong className="text-on-surface">Bank A/C:</strong>{' '}
                  <span className="font-mono">{payout.bankAccountNumber}</span> ({payout.ifscCode})
                </p>
              )}
            </div>
          </div>

          {/* Right: Submit UTR & Screenshot Form */}
          <form onSubmit={handleSubmitUtr} className="lg:col-span-7 rounded-xl bg-surface-container-lowest border border-outline-variant/40 p-4 space-y-3.5">
            <h5 className="text-label-lg text-on-surface">Record Payment Proof (UTR / Ref No.)</h5>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor={`dp-purpose-${booking._id}`} className="text-label-sm uppercase text-on-surface-variant block mb-1">
                  Payment Purpose
                </label>
                <select
                  id={`dp-purpose-${booking._id}`}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value as DirectPaymentPurpose)}
                  className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-sm"
                >
                  <option value="move_in" disabled={booking.ownerDirectPaid || moveInSubmittedOrConfirmed}>
                    Move-In Rent Balance + Deposit ({formatINR(moveInDue)})
                  </option>
                  <option value="monthly_rent">
                    Monthly Rent ({formatINR(booking.rentAmount)}/mo)
                  </option>
                </select>
              </div>

              {purpose === 'monthly_rent' && (
                <div>
                  <label htmlFor={`dp-month-${booking._id}`} className="text-label-sm uppercase text-on-surface-variant block mb-1">
                    Billing Month
                  </label>
                  <input
                    id={`dp-month-${booking._id}`}
                    type="month"
                    required
                    value={billingMonth}
                    onChange={(e) => setBillingMonth(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-sm"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor={`dp-utr-${booking._id}`} className="text-label-sm uppercase text-on-surface-variant block mb-1">
                  12-Digit UPI UTR / Bank Ref No.
                </label>
                <input
                  id={`dp-utr-${booking._id}`}
                  required
                  minLength={10}
                  maxLength={25}
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. 434218995102"
                  className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-sm font-mono uppercase"
                />
              </div>
              <div>
                <label htmlFor={`dp-proof-${booking._id}`} className="text-label-sm uppercase text-on-surface-variant block mb-1">
                  Screenshot / Receipt (Optional)
                </label>
                <input
                  id={`dp-proof-${booking._id}`}
                  type="file"
                  accept="image/*,.pdf"
                  onChange={(e) => setProofFile(e.target.files?.[0])}
                  className="w-full text-body-sm pt-1"
                />
              </div>
            </div>

            <div>
              <label htmlFor={`dp-note-${booking._id}`} className="text-label-sm uppercase text-on-surface-variant block mb-1">
                Note for Owner (Optional)
              </label>
              <input
                id={`dp-note-${booking._id}`}
                value={studentNote}
                onChange={(e) => setStudentNote(e.target.value)}
                placeholder="Paid via GPay at hostel move-in"
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-5 h-10 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-md font-semibold disabled:opacity-50"
            >
              {busy ? 'Submitting Proof...' : `Submit ${formatINR(dueAmount)} UTR Proof`}
            </button>
          </form>
        </div>
      )}

      {/* Recorded Direct Payments List */}
      {directPayments.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-outline-variant/30">
          <div className="text-label-sm uppercase text-outline font-bold">
            Recorded Student → Owner Payments ({directPayments.length})
          </div>
          <div className="space-y-2">
            {directPayments.map((dp) => (
              <div
                key={dp._id}
                className="rounded-xl bg-surface-container-lowest border border-outline-variant/40 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-body-sm"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-on-surface tabular-nums">{formatINR(dp.amount)}</strong>
                    <span className="uppercase text-label-sm text-primary">
                      {dp.purpose.replace('_', ' ')}{dp.billingMonth ? ` (${dp.billingMonth})` : ''}
                    </span>
                    <StatusPill status={dp.status} />
                  </div>
                  <p className="text-on-surface-variant mt-0.5">
                    UTR: <span className="font-mono">{dp.utrNumber}</span> • {formatDateTime(dp.createdAt)}
                    {dp.ownerNote ? ` • Host: "${dp.ownerNote}"` : ''}
                  </p>
                </div>
                {dp.proofUrl && (
                  <a
                    href={dp.proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-label-sm text-primary hover:underline shrink-0"
                  >
                    View Receipt →
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
