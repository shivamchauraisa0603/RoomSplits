import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertBanner,
  EmptyState,
  StatusPill,
  formatDate,
  formatDateTime,
  formatINR,
  openRazorpayCheckout,
} from '../../components/Common';
import { DirectOwnerPayCard } from '../../components/DirectOwnerPayCard';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useLocationContext } from '../../context/LocationContext';
import {
  bookingsApi,
  depositsApi,
  extractErrorMessage,
  inspectionsApi,
  paymentsApi,
  propertiesApi,
  reviewsApi,
  supportApi,
  usersApi,
  visitsApi,
} from '../../lib/api';
import type {
  Booking,
  Deposit,
  Inspection,
  Payment,
  Property,
  StudentProfile,
  SupportTicket,
  TicketCategory,
  VisitRequest,
  VisitSlot,
} from '../../types/api';

// ─── Student ₹9 Visits Page ──────────────────────────────────────────────────
export function VisitsPage() {
  const { user } = useAuth();
  const [visits, setVisits] = useState<VisitRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState<{ visitId: string; slots: VisitSlot[]; newSlotId: string } | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await visitsApi.listMine({ limit: 50 });
      setVisits(res.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCancel = async (id: string) => {
    const reason = window.prompt('Reason for cancelling visit (optional):') || undefined;
    try {
      await visitsApi.cancel(id, reason);
      setSuccess('Visit cancelled.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handlePayPending = (visit: VisitRequest) => {
    const payment = typeof visit.paymentId === 'object' ? visit.paymentId : null;
    if (!payment) {
      setError('Payment record unavailable for this visit.');
      return;
    }
    openRazorpayCheckout(payment, {
      title: '₹9 Visit Token',
      description: 'Complete ₹9 visit payment',
      prefill: { name: user?.name, email: user?.email, contact: user?.mobile },
      onSuccess: async (sig) => {
        try {
          await visitsApi.pay(visit._id, sig);
          setSuccess('Visit fee verified!');
          await load();
        } catch (err) {
          setError(extractErrorMessage(err));
        }
      },
      onFailure: (msg) => setError(msg),
    });
  };

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <EmptyState
          icon="calendar_month"
          title="Sign in to manage your ₹9 Visits"
          description="Track scheduled inspection slots, digital gate passes, and refunds."
          action={<Link to="/login" className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-label-md">Sign In</Link>}
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-10 py-8 space-y-6">
      <SeoHead title="My Scheduled ₹9 Visits | Roomsplits" canonicalPath="/visits" noIndex />
      <div className="flex items-center justify-between">
        <div>
          <span className="text-label-sm text-secondary uppercase tracking-widest">₹9 Anti-Scam Inspection</span>
          <h1 className="text-headline-lg text-on-surface mt-1">My Scheduled Property Visits</h1>
        </div>
        <Link to="/" className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md">
          Explore More PGs
        </Link>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {loading ? (
        <div className="h-48 rounded-xl bg-surface-container-low animate-pulse" />
      ) : visits.length === 0 ? (
        <EmptyState
          icon="event_available"
          title="No visits booked yet"
          description="Choose a residence on Explore PGs and reserve a 30-minute walkthrough slot for just ₹9."
          action={<Link to="/" className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md">Browse PGs</Link>}
        />
      ) : (
        <div className="space-y-4">
          {visits.map((v) => {
            const prop = typeof v.propertyId === 'object' ? v.propertyId : null;
            const slot = typeof v.slotId === 'object' ? v.slotId : null;
            const pay = typeof v.paymentId === 'object' ? v.paymentId : null;
            return (
              <div
                key={v._id}
                className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-title-md text-on-surface">{prop?.name || 'Property Visit'}</span>
                    <StatusPill status={v.status} />
                    {pay && <StatusPill status={pay.status} />}
                    {pay && pay.status !== 'captured' && pay.status !== 'refunded' && (
                      <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-label-sm">
                        Unpaid — Not sent to owner yet
                      </span>
                    )}
                  </div>
                  <p className="text-body-sm text-on-surface-variant">
                    {prop ? `${prop.locality}, ${prop.city}` : `Visit ID: ${v._id}`} • Fee: {formatINR(v.visitFee)}
                  </p>
                  {slot && (
                    <p className="text-label-md text-primary">
                      Slot: {formatDate(slot.date)} • {slot.startTime} – {slot.endTime}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {pay && pay.status === 'pending' && v.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => handlePayPending(v)}
                      className="px-3.5 py-2 rounded-lg bg-secondary-container text-on-secondary text-label-md"
                    >
                      Complete ₹9 Payment
                    </button>
                  )}
                  {['pending', 'confirmed', 'rescheduled'].includes(v.status) && (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          const propId = typeof v.propertyId === 'object' ? v.propertyId._id : v.propertyId;
                          try {
                            const slots = await propertiesApi.getSlots(propId);
                            if (slots.length === 0) {
                              setError('No other open visit slots available for this property.');
                              return;
                            }
                            setRescheduleTarget({ visitId: v._id, slots, newSlotId: slots[0]._id });
                          } catch (err) {
                            setError(extractErrorMessage(err));
                          }
                        }}
                        className="px-3.5 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-label-md"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCancel(v._id)}
                        className="px-3.5 py-2 rounded-lg bg-error-container text-on-error-container text-label-md"
                      >
                        Cancel Visit
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest p-6 space-y-4 shadow-2xl">
            <h3 className="text-headline-sm text-on-surface">Reschedule ₹9 Visit Slot</h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {rescheduleTarget.slots.map((s) => (
                <label key={s._id} className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low cursor-pointer">
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="reschedSlot"
                      checked={rescheduleTarget.newSlotId === s._id}
                      onChange={() => setRescheduleTarget({ ...rescheduleTarget, newSlotId: s._id })}
                      className="accent-primary"
                    />
                    <span className="text-body-sm font-medium">{formatDate(s.date)} • {s.startTime}–{s.endTime}</span>
                  </div>
                  <span className="text-label-sm text-tertiary">{s.maxBookings - s.currentBookings} left</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRescheduleTarget(null)} className="px-4 py-2 rounded-lg bg-surface-container-low">Cancel</button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await visitsApi.reschedule(rescheduleTarget.visitId, rescheduleTarget.newSlotId);
                    setRescheduleTarget(null);
                    setSuccess('Visit rescheduled!');
                    await load();
                  } catch (err) {
                    setError(extractErrorMessage(err));
                  }
                }}
                className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md"
              >
                Confirm New Slot
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Student Tenancy, Verified Move-In Checklist & Direct Owner Payment ──────
export function TenancyPage() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [inspectionsByBooking, setInspectionsByBooking] = useState<Record<string, Inspection[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [disputeReason, setDisputeReason] = useState<Record<string, string>>({});
  const [reviewForm, setReviewForm] = useState<{ bookingId: string; rating: number; comment: string } | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [bRes, dRes, pRes] = await Promise.all([
        bookingsApi.listMine({ limit: 20 }),
        depositsApi.listMine({ limit: 20 }),
        paymentsApi.listMine({ limit: 30 }),
      ]);
      setBookings(bRes.items);
      setDeposits(dRes.items);
      setPayments(pRes.items);

      const insEntries = await Promise.all(
        bRes.items.map(async (b) => {
          try {
            const list = await inspectionsApi.getByBooking(b._id);
            return [b._id, list] as const;
          } catch {
            return [b._id, []] as const;
          }
        }),
      );
      setInspectionsByBooking(Object.fromEntries(insEntries));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAckInspection = async (inspectionId: string) => {
    try {
      await inspectionsApi.acknowledge(inspectionId);
      setSuccess('Inspection checklist co-signed and locked.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleAcceptDeduction = async (depositId: string) => {
    try {
      await depositsApi.acceptDeduction(depositId);
      setSuccess('Deposit settlement accepted.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDisputeDeposit = async (depositId: string) => {
    const reason = (disputeReason[depositId] || '').trim();
    if (reason.length < 5) {
      setError('Enter a detailed dispute reason (at least 5 characters).');
      return;
    }
    try {
      await depositsApi.dispute(depositId, reason);
      setSuccess('Deposit escalated to the Ombudsman Dispute Tribunal.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    try {
      await bookingsApi.cancel(bookingId);
      setSuccess('Booking cancelled.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handlePayBookingToken = async (b: Booking) => {
    setError('');
    try {
      const payment = await paymentsApi.createOrder({
        type: 'booking_token',
        refEntityType: 'Booking',
        refEntityId: b._id,
      });
      openRazorpayCheckout(payment, {
        title: '40% Booking Confirmation Fee',
        description: `Roomsplits platform booking fee for ${b.roomType}`,
        prefill: { name: user?.name, email: user?.email, contact: user?.mobile },
        onSuccess: async (res) => {
          try {
            await paymentsApi.verify(res);
            setSuccess('Booking confirmation fee paid! Now complete direct UPI/Bank transfer to owner.');
            await load();
          } catch (err) {
            setError(extractErrorMessage(err));
          }
        },
        onFailure: (msg) => setError(msg),
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewForm) return;
    try {
      await reviewsApi.create(reviewForm);
      setSuccess('Review published! Thank you for helping fellow students.');
      setReviewForm(null);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <EmptyState
          icon="shield_lock"
          title="Sign in to view My Tenancy & Verified Move-In"
          description="Track active bookings, move-in/move-out inspection checklists, and refundable security deposits."
          action={<Link to="/login" className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-label-md">Sign In</Link>}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-10 py-8 space-y-8">
      <SeoHead title="My Tenancy & Verified Move-In Checklist | Roomsplits" canonicalPath="/tenancy" noIndex />
      <div>
        <span className="text-label-sm text-primary uppercase tracking-widest">Verified Move-In Checklist &amp; Direct Owner Payment</span>
        <h1 className="text-headline-lg text-on-surface mt-1">Tenancy Stay Tracker &amp; Inspection Evidence Vault</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {loading ? (
        <div className="h-64 rounded-2xl bg-surface-container-low animate-pulse" />
      ) : (
        <>
          {/* Bookings & Inspections */}
          <section className="space-y-4">
            <h2 className="text-headline-md text-on-surface">Active &amp; Past Bookings</h2>
            {bookings.length === 0 ? (
              <EmptyState
                icon="bed"
                title="No tenancy bookings yet"
                description="Explore verified PGs and book your stay with zero brokerage."
                action={<Link to="/" className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md">Explore PGs</Link>}
              />
            ) : (
              bookings.map((b) => {
                const prop = typeof b.propertyId === 'object' ? b.propertyId : null;
                const insList = inspectionsByBooking[b._id] || [];
                return (
                  <div key={b._id} className="rounded-2xl bg-surface-container-lowest border border-outline-variant/40 p-6 shadow-sm space-y-5">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-headline-sm text-on-surface">{prop?.name || 'Booking'} — {b.roomType}</h3>
                          <StatusPill status={b.status} />
                          {b.isCommissionWaived && (
                            <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-label-sm font-semibold">
                              1st Student Free (₹0 Commission)
                            </span>
                          )}
                        </div>
                        <p className="text-body-sm text-on-surface-variant mt-1">
                          Rent: <strong>{formatINR(b.rentAmount)}/mo</strong> • Deposit: <strong>{formatINR(b.depositAmount)}</strong> • Check-in: {formatDate(b.checkInDate)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {b.status === 'pending' && !b.commissionPaid && (b.commissionAmount || 0) > 0 && (
                          <button
                            type="button"
                            onClick={() => void handlePayBookingToken(b)}
                            className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md font-semibold"
                          >
                            Pay 40% Booking Token ({formatINR(b.commissionAmount || 0)})
                          </button>
                        )}
                        {b.agreementUrl && (
                          <a
                            href={b.agreementUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-2 rounded-lg bg-surface-container-low text-primary text-label-md"
                          >
                            View Lease Agreement
                          </a>
                        )}
                        {['pending', 'accepted'].includes(b.status) && (
                          <button
                            type="button"
                            onClick={() => void handleCancelBooking(b._id)}
                            className="px-3.5 py-2 rounded-lg bg-error-container text-on-error-container text-label-md"
                          >
                            Cancel Booking
                          </button>
                        )}
                        {b.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() => setReviewForm({ bookingId: b._id, rating: 5, comment: '' })}
                            className="px-3.5 py-2 rounded-lg bg-primary text-on-primary text-label-md"
                          >
                            Leave Review
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Direct Owner Payment Card (UPI QR + 1-Tap Pay + UTR Submission) */}
                    {['pending', 'accepted', 'checked_in'].includes(b.status) &&
                      (b.commissionPaid || b.isCommissionWaived) && (
                        <DirectOwnerPayCard
                          booking={b}
                          onUpdated={(next) =>
                            setBookings((prev) => prev.map((item) => (item._id === next._id ? next : item)))
                          }
                          onError={setError}
                          onSuccess={setSuccess}
                        />
                      )}

                    {/* Inspections for this booking */}
                    {insList.length > 0 && (
                      <div className="pt-4 border-t border-outline-variant/30 space-y-3">
                        <h4 className="text-label-lg text-on-surface">Baseline Inspection Evidence Vault</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {insList.map((ins) => (
                            <div key={ins._id} className="p-4 rounded-xl bg-surface-container-low space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-label-md uppercase text-primary font-bold">
                                  {ins.type.replace('_', '-')} Inspection
                                </span>
                                <span className={`text-label-sm ${ins.studentAck ? 'text-tertiary font-bold' : 'text-secondary'}`}>
                                  {ins.studentAck ? 'Co-Signed by You' : 'Awaiting Your Ack'}
                                </span>
                              </div>
                              <ul className="space-y-1 text-body-sm">
                                {ins.checklist.map((item, idx) => (
                                  <li key={idx} className="flex justify-between gap-2">
                                    <span>{item.item}</span>
                                    <span className="font-semibold">{item.condition}</span>
                                  </li>
                                ))}
                              </ul>
                              {ins.mediaUrls && ins.mediaUrls.length > 0 && (
                                <div className="flex gap-2 overflow-x-auto">
                                  {ins.mediaUrls.map((m) => (
                                    <a key={m.publicId} href={m.url} target="_blank" rel="noreferrer" className="shrink-0">
                                      <img src={m.url} alt="Inspection evidence" className="w-16 h-16 rounded-lg object-cover" />
                                    </a>
                                  ))}
                                </div>
                              )}
                              {!ins.studentAck && (
                                <button
                                  type="button"
                                  onClick={() => void handleAckInspection(ins._id)}
                                  className="w-full py-2 rounded-lg bg-primary text-on-primary text-label-md"
                                >
                                  Co-Sign &amp; Acknowledge Checklist
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </section>

          {/* 4-Stage Security Deposit Lifecycle */}
          <section className="space-y-4">
            <h2 className="text-headline-md text-on-surface">Security Deposit Settlements &amp; Records</h2>
            {deposits.length === 0 ? (
              <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/40 text-body-md text-on-surface-variant">
                No security deposit records created yet. Records appear here once you check in.
              </div>
            ) : (
              deposits.map((dep) => {
                const totalProposed = dep.proposedDeductions.reduce((s, d) => s + d.amount, 0);
                return (
                  <div key={dep._id} className="rounded-2xl bg-surface-container-lowest border border-outline-variant/40 p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-headline-sm text-on-surface tabular-nums">
                            Recorded Deposit: {formatINR(dep.amount)}
                          </span>
                          <StatusPill status={dep.status} />
                        </div>
                        <p className="text-body-sm text-on-surface-variant mt-0.5">Deposit ID: {dep._id}</p>
                      </div>
                      {dep.settledAmount !== undefined && (
                        <div className="text-right">
                          <span className="text-label-sm uppercase text-outline block">Final Settled Refund</span>
                          <span className="text-title-md text-tertiary font-bold tabular-nums">{formatINR(dep.settledAmount)}</span>
                        </div>
                      )}
                    </div>

                    {dep.proposedDeductions.length > 0 && (
                      <div className="p-4 rounded-xl bg-surface-container-low space-y-2">
                        <div className="text-label-md text-on-surface">
                          Owner Proposed Deductions ({formatINR(totalProposed)})
                        </div>
                        {dep.proposedDeductions.map((d, idx) => (
                          <div key={idx} className="flex justify-between text-body-sm">
                            <span>{d.reason}</span>
                            <span className="font-semibold tabular-nums">{formatINR(d.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {dep.status === 'settlement_proposed' && (
                      <div className="flex flex-col md:flex-row gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => void handleAcceptDeduction(dep._id)}
                          className="px-4 py-2.5 rounded-lg bg-tertiary text-on-tertiary text-label-md"
                        >
                          Accept Settlement ({formatINR(dep.amount - totalProposed)} Refund)
                        </button>
                        <div className="flex-1 flex gap-2">
                          <input
                            value={disputeReason[dep._id] || ''}
                            onChange={(e) => setDisputeReason((prev) => ({ ...prev, [dep._id]: e.target.value }))}
                            placeholder="Dispute reason (e.g. normal wear and tear per move-in checklist)..."
                            className="flex-1 h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-sm"
                          />
                          <button
                            type="button"
                            onClick={() => void handleDisputeDeposit(dep._id)}
                            className="px-4 py-2 rounded-lg bg-error text-on-error text-label-md shrink-0"
                          >
                            Raise Dispute
                          </button>
                        </div>
                      </div>
                    )}

                    {dep.adminDecision && (
                      <div className="p-3 rounded-lg bg-primary-fixed/40 text-on-primary-fixed text-body-sm">
                        <strong>Ombudsman Ruling:</strong> {dep.adminDecision}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </section>

          {/* Payment Ledger */}
          <section className="space-y-4">
            <h2 className="text-headline-md text-on-surface">Rent &amp; Visit Payment Ledger</h2>
            <div className="overflow-x-auto rounded-xl bg-surface-container-lowest border border-outline-variant/40">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low border-b border-outline-variant/40 text-label-sm uppercase text-on-surface-variant">
                    <th className="p-3.5">Date</th>
                    <th className="p-3.5">Type</th>
                    <th className="p-3.5">Amount</th>
                    <th className="p-3.5">Order ID</th>
                    <th className="p-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/30 text-body-sm">
                  {payments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-on-surface-variant">
                        No transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    payments.map((p) => (
                      <tr key={p._id}>
                        <td className="p-3.5">{formatDateTime(p.createdAt)}</td>
                        <td className="p-3.5 uppercase font-semibold">{p.type.replace('_', ' ')}</td>
                        <td className="p-3.5 font-bold tabular-nums">{formatINR(p.amount)}</td>
                        <td className="p-3.5 font-mono text-xs">{p.providerOrderId || p._id}</td>
                        <td className="p-3.5"><StatusPill status={p.status} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* Review Modal */}
      {reviewForm && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSubmitReview} className="w-full max-w-md rounded-2xl bg-surface-container-lowest p-6 space-y-4 shadow-2xl">
            <h3 className="text-headline-sm text-on-surface">Rate Your Stay</h3>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Rating (1–5)</label>
              <input
                type="number"
                min={1}
                max={5}
                value={reviewForm.rating}
                onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
              />
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Comment</label>
              <textarea
                rows={3}
                value={reviewForm.comment}
                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                placeholder="Share room quality, food, and deposit transparency..."
                className="w-full p-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewForm(null)} className="px-4 py-2 rounded-lg bg-surface-container-low">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md">
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ─── Support, Profile & Saved Properties Page ────────────────────────────────
export function SupportPage() {
  const { user, profile, refreshMe } = useAuth();
  const { detectLiveLocation, detecting } = useLocationContext();
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [savedProps, setSavedProps] = useState<Property[]>([]);
  const [category, setCategory] = useState<TicketCategory>('deposit');
  const [description, setDescription] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    college: (profile as StudentProfile | null)?.college || '',
    city: (profile as StudentProfile | null)?.city || '',
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const [tRes, saved] = await Promise.all([
        supportApi.listMyTickets({ limit: 30 }),
        user.role === 'student' ? usersApi.getSavedProperties() : Promise.resolve([]),
      ]);
      setTickets(tRes.items);
      setSavedProps(saved);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await supportApi.createTicket({ category, description, files });
      setDescription('');
      setFiles([]);
      setSuccess('Support ticket created.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await usersApi.updateMe(profileForm);
      await refreshMe();
      setSuccess('Profile updated.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <EmptyState
          icon="support_agent"
          title="Sign in for Student Support & Profile"
          description="Raise tickets, attach evidence, and manage your saved listings."
          action={<Link to="/login" className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-label-md">Sign In</Link>}
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-10 py-8 space-y-8">
      <SeoHead
        title="Student Helpdesk & Tenancy Support | Roomsplits"
        description="Get help with ₹9 PG visits, hostel bookings, Verified Move-In Checklist & Direct Owner Payment disputes, and tenant profile settings on Roomsplits."
        canonicalPath="/support"
      />
      <div>
        <span className="text-label-sm text-primary uppercase tracking-widest">Helpdesk &amp; Account</span>
        <h1 className="text-headline-lg text-on-surface mt-1">Support Center &amp; Profile</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form onSubmit={handleTicketSubmit} className="lg:col-span-6 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/40 space-y-4">
          <h2 className="text-headline-sm text-on-surface">Raise a Support Ticket</h2>
          <div>
            <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as TicketCategory)}
              className="w-full h-11 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
            >
              <option value="visit">₹9 Visit Issue</option>
              <option value="booking">Booking / Lease</option>
              <option value="payment">Payment / Refund</option>
              <option value="deposit">Deposit Dispute</option>
              <option value="listing">Listing Discrepancy</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Description</label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the issue in detail (min 10 chars)..."
              className="w-full p-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
            />
          </div>
          <div>
            <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Attach Evidence (up to 5 files)</label>
            <input
              type="file"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
              className="text-body-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full h-11 rounded-xl bg-primary text-on-primary text-label-lg"
          >
            Submit Support Ticket
          </button>
        </form>

        <form onSubmit={handleUpdateProfile} className="lg:col-span-6 rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/40 space-y-4">
          <h2 className="text-headline-sm text-on-surface">My Profile Settings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Full Name</label>
              <input
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
              />
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Email</label>
              <input
                type="email"
                value={profileForm.email}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
              />
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">University / College</label>
              <input
                value={profileForm.college}
                onChange={(e) => setProfileForm({ ...profileForm, college: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-label-sm uppercase text-on-surface-variant">City</label>
                <button
                  type="button"
                  disabled={detecting}
                  onClick={async () => {
                    const loc = await detectLiveLocation();
                    if (loc?.city) {
                      setProfileForm((prev) => ({ ...prev, city: loc.city }));
                    }
                  }}
                  className="text-label-sm text-primary font-semibold flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[14px]">my_location</span>
                  {detecting ? 'Fetching...' : 'Live GPS'}
                </button>
              </div>
              <input
                value={profileForm.city}
                onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
              />
            </div>
          </div>
          <button type="submit" disabled={busy} className="px-5 h-10 rounded-lg bg-surface-container-high text-primary text-label-md font-bold">
            Save Profile
          </button>

          {savedProps.length > 0 && (
            <div className="pt-4 border-t border-outline-variant/30 space-y-2">
              <h3 className="text-label-md text-on-surface">Saved Properties ({savedProps.length})</h3>
              <div className="flex flex-wrap gap-2">
                {savedProps.map((p) => (
                  <Link key={p._id} to={`/properties/${p._id}`} className="px-3 py-1.5 rounded-lg bg-surface-container-low text-label-md text-primary hover:underline">
                    {p.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>

      {/* Tickets List */}
      <div className="space-y-3">
        <h2 className="text-headline-sm text-on-surface">My Support Tickets</h2>
        {tickets.length === 0 ? (
          <p className="text-body-md text-on-surface-variant">No support tickets submitted yet.</p>
        ) : (
          tickets.map((t) => (
            <div key={t._id} className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-label-md uppercase text-primary">{t.category}</span>
                <StatusPill status={t.status} />
              </div>
              <p className="text-body-md text-on-surface">{t.description}</p>
              {t.responses && t.responses.length > 0 && (
                <div className="pt-2 border-t border-outline-variant/30 space-y-1">
                  {t.responses.map((r, i) => (
                    <div key={i} className="text-body-sm text-on-surface-variant bg-surface-container-low p-2 rounded">
                      <strong>Admin:</strong> {r.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
