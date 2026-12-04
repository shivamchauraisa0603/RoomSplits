import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertBanner,
  EmptyState,
  StatusPill,
  formatDate,
  formatDateTime,
  formatINR,
} from '../../components/Common';
import { useAuth } from '../../context/AuthContext';
import {
  bookingsApi,
  depositsApi,
  extractErrorMessage,
  inspectionsApi,
  ownersApi,
  paymentsApi,
  visitsApi,
} from '../../lib/api';
import type {
  Booking,
  Deposit,
  Inspection,
  InspectionType,
  OwnerProfile,
  Payment,
  VisitRequest,
} from '../../types/api';

// ─── Owner Visit Requests Page ───────────────────────────────────────────────
export function OwnerVisitsPage() {
  const [visits, setVisits] = useState<VisitRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await visitsApi.listOwner({ limit: 50 });
      setVisits(res.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, msg: string) => {
    setError('');
    try {
      await fn();
      setSuccess(msg);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-label-sm text-secondary uppercase tracking-widest">Walkthrough Scheduling</span>
        <h1 className="text-headline-lg text-on-surface mt-1">₹9 Property Visit Requests &amp; Gate Passes</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {loading ? (
        <div className="h-48 rounded-xl bg-surface-container-low animate-pulse" />
      ) : visits.length === 0 ? (
        <EmptyState icon="event_note" title="No visit requests" description="Student ₹9 visit bookings for your properties appear here." />
      ) : (
        <div className="space-y-4">
          {visits.map((v) => {
            const stu = typeof v.studentId === 'object' ? v.studentId : null;
            const prop = typeof v.propertyId === 'object' ? v.propertyId : null;
            const slot = typeof v.slotId === 'object' ? v.slotId : null;
            return (
              <div key={v._id} className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-title-md text-on-surface">{stu?.name || stu?.mobile || 'Student'}</h2>
                    <StatusPill status={v.status} />
                  </div>
                  <p className="text-body-sm text-on-surface-variant mt-1">
                    {prop?.name || 'Property'} • Mobile: {stu?.mobile || '—'} • Slot:{' '}
                    {slot ? `${formatDate(slot.date)} (${slot.startTime}–${slot.endTime})` : '—'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {v.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => void act(() => visitsApi.confirmOwner(v._id), 'Visit confirmed')} className="px-3.5 py-2 rounded-lg bg-primary text-on-primary text-label-md">
                        Confirm Slot
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const reason = window.prompt('Reason for rejecting visit:') || 'Slot unavailable';
                          void act(() => visitsApi.rejectOwner(v._id, reason), 'Visit rejected');
                        }}
                        className="px-3.5 py-2 rounded-lg bg-error-container text-on-error-container text-label-md"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {['confirmed', 'rescheduled'].includes(v.status) && (
                    <button type="button" onClick={() => void act(() => visitsApi.completeOwner(v._id), 'Visit marked completed')} className="px-3.5 py-2 rounded-lg bg-tertiary text-on-tertiary text-label-md">
                      Mark Completed
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Owner Bookings & Tenancy Page ───────────────────────────────────────────
export function OwnerBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await bookingsApi.listOwner({ limit: 50 });
      setBookings(res.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (fn: () => Promise<unknown>, msg: string) => {
    setError('');
    try {
      await fn();
      setSuccess(msg);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-label-sm text-primary uppercase tracking-widest">Tenancy Pipeline</span>
        <h1 className="text-headline-lg text-on-surface mt-1">Bookings, Check-In &amp; Agreements</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {loading ? (
        <div className="h-48 rounded-xl bg-surface-container-low animate-pulse" />
      ) : bookings.length === 0 ? (
        <EmptyState icon="assignment" title="No booking requests yet" description="Student lease bookings will appear here." />
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => {
            const stu = typeof b.studentId === 'object' ? b.studentId : null;
            const prop = typeof b.propertyId === 'object' ? b.propertyId : null;
            return (
              <div key={b._id} className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-title-md text-on-surface">
                      {stu?.name || stu?.mobile || 'Student'} — {prop?.name || 'Property'}
                    </h2>
                    <StatusPill status={b.status} />
                  </div>
                  <p className="text-body-sm text-on-surface-variant mt-1">
                    Room: <strong>{b.roomType}</strong> • Rent: {formatINR(b.rentAmount)}/mo • Deposit: {formatINR(b.depositAmount)} • Check-in: {formatDate(b.checkInDate)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {b.status === 'pending' && (
                    <>
                      <button type="button" onClick={() => void act(() => bookingsApi.acceptOwner(b._id), 'Booking accepted')} className="px-3.5 py-2 rounded-lg bg-tertiary text-on-tertiary text-label-md">
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const reason = window.prompt('Rejection reason:') || 'Room unavailable';
                          void act(() => bookingsApi.rejectOwner(b._id, reason), 'Booking rejected');
                        }}
                        className="px-3.5 py-2 rounded-lg bg-error-container text-on-error-container text-label-md"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {b.status === 'accepted' && (
                    <button type="button" onClick={() => void act(() => bookingsApi.checkInOwner(b._id), 'Checked in & Deposit Escrow Created')} className="px-3.5 py-2 rounded-lg bg-primary text-on-primary text-label-md">
                      Check In Student
                    </button>
                  )}
                  {b.status === 'checked_in' && (
                    <button type="button" onClick={() => void act(() => bookingsApi.checkOutOwner(b._id), 'Student checked out')} className="px-3.5 py-2 rounded-lg bg-secondary-container text-on-secondary text-label-md">
                      Check Out Student
                    </button>
                  )}
                  <label className="px-3.5 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-label-md cursor-pointer">
                    Upload Agreement
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void act(() => bookingsApi.uploadAgreement(b._id, f), 'Agreement uploaded');
                      }}
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Owner Inspections & Evidence Vault ──────────────────────────────────────
export function OwnerInspectionsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [type, setType] = useState<InspectionType>('move_in');
  const [itemName, setItemName] = useState('Study Desk & Chair');
  const [condition, setCondition] = useState('Mint / Undamaged');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    bookingsApi.listOwner({ limit: 50 }).then((r) => {
      setBookings(r.items);
      if (r.items[0]) setSelectedBookingId(r.items[0]._id);
    }).catch(() => {});
  }, []);

  const loadInspections = useCallback(async (bid: string) => {
    if (!bid) return;
    try {
      const list = await inspectionsApi.getByBooking(bid);
      setInspections(list);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void loadInspections(selectedBookingId);
  }, [selectedBookingId, loadInspections]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBookingId) return;
    setError('');
    try {
      await inspectionsApi.create({
        bookingId: selectedBookingId,
        type,
        checklist: [{ item: itemName, condition, notes: notes || undefined }],
      });
      setSuccess('Inspection checklist recorded.');
      await loadInspections(selectedBookingId);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="text-label-sm text-primary uppercase tracking-widest">Move-In &amp; Move-Out Vault</span>
        <h1 className="text-headline-lg text-on-surface mt-1">Digital Inspection Checklists &amp; Media</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40">
        <label className="text-label-sm uppercase text-on-surface-variant block mb-1.5">Select Booking</label>
        <select
          value={selectedBookingId}
          onChange={(e) => setSelectedBookingId(e.target.value)}
          className="w-full max-w-xl h-11 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
        >
          {bookings.map((b) => (
            <option key={b._id} value={b._id}>
              {typeof b.propertyId === 'object' ? b.propertyId.name : 'Property'} — {b.roomType} ({b.status})
            </option>
          ))}
        </select>
      </div>

      <form onSubmit={handleCreate} className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/40 space-y-4">
        <h2 className="text-headline-sm text-on-surface">Create New Inspection Record</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select value={type} onChange={(e) => setType(e.target.value as InspectionType)} className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50">
            <option value="move_in">Move-In Inspection</option>
            <option value="move_out">Move-Out Inspection</option>
          </select>
          <input required value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Checklist item" className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
          <input required value={condition} onChange={(e) => setCondition(e.target.value)} placeholder="Condition" className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
          <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
        </div>
        <button type="submit" disabled={!selectedBookingId} className="px-5 h-10 rounded-lg bg-primary text-on-primary text-label-md">
          Record Inspection
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {inspections.map((ins) => (
          <div key={ins._id} className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label-md uppercase text-primary font-bold">{ins.type.replace('_', '-')}</span>
              <span className="text-label-sm text-on-surface-variant">
                Owner Ack: {ins.ownerAck ? 'Yes' : 'No'} • Student Ack: {ins.studentAck ? 'Yes' : 'Pending'}
              </span>
            </div>
            <ul className="space-y-1 text-body-sm">
              {ins.checklist.map((c, i) => (
                <li key={i} className="flex justify-between">
                  <span>{c.item}</span>
                  <strong>{c.condition}</strong>
                </li>
              ))}
            </ul>
            <label className="inline-block px-3 py-1.5 rounded-lg bg-surface-container-low text-label-sm cursor-pointer">
              Upload Evidence Photos
              <input
                type="file"
                multiple
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const files = Array.from(e.target.files || []);
                  if (!files.length) return;
                  try {
                    await inspectionsApi.uploadMedia(ins._id, files);
                    setSuccess('Inspection media uploaded.');
                    await loadInspections(selectedBookingId);
                  } catch (err) {
                    setError(extractErrorMessage(err));
                  }
                }}
              />
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Owner Deposit Settlement & Payout Records ───────────────────────────────
export function OwnerDepositsPage() {
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [deductReason, setDeductReason] = useState<Record<string, string>>({});
  const [deductAmount, setDeductAmount] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    try {
      const [dRes, pRes] = await Promise.all([depositsApi.listMine({ limit: 50 }), paymentsApi.listMine({ limit: 50 })]);
      setDeposits(dRes.items);
      setPayments(pRes.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePropose = async (depositId: string) => {
    const reason = (deductReason[depositId] || '').trim();
    const amount = Number(deductAmount[depositId] || 0);
    if (reason.length < 3) {
      setError('Enter deduction reason (min 3 chars).');
      return;
    }
    try {
      await depositsApi.proposeDeduction(depositId, [{ reason, amount }]);
      setSuccess('Deduction settlement proposed to student.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <span className="text-label-sm text-primary uppercase tracking-widest">Escrow &amp; Settlements</span>
        <h1 className="text-headline-lg text-on-surface mt-1">Deposit Settlement &amp; Payout Records</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <div className="space-y-4">
        <h2 className="text-headline-sm text-on-surface">Security Deposit Claims</h2>
        {deposits.length === 0 ? (
          <EmptyState icon="account_balance_wallet" title="No active deposits" description="Security deposits from checked-in students appear here." />
        ) : (
          deposits.map((d) => (
            <div key={d._id} className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-title-md text-on-surface tabular-nums">Held: {formatINR(d.amount)}</span>
                  <StatusPill status={d.status} />
                </div>
                <span className="text-body-sm text-on-surface-variant">Deposit ID: {d._id}</span>
              </div>
              {['held', 'disputed'].includes(d.status) && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
                  <input
                    value={deductReason[d._id] || ''}
                    onChange={(e) => setDeductReason((p) => ({ ...p, [d._id]: e.target.value }))}
                    placeholder="Deduction reason (or 'Zero damage')"
                    className="sm:col-span-2 h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    value={deductAmount[d._id] || ''}
                    onChange={(e) => setDeductAmount((p) => ({ ...p, [d._id]: e.target.value }))}
                    placeholder="Amount ₹"
                    className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-sm"
                  />
                  <button
                    type="button"
                    onClick={() => void handlePropose(d._id)}
                    className="h-10 rounded-lg bg-primary text-on-primary text-label-md"
                  >
                    Propose Settlement
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-headline-sm text-on-surface">Payout &amp; Transaction Ledger</h2>
        <div className="overflow-x-auto rounded-xl bg-surface-container-lowest border border-outline-variant/40">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant/40 text-label-sm uppercase">
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Type</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30 text-body-sm">
              {payments.map((p) => (
                <tr key={p._id}>
                  <td className="p-3.5">{formatDateTime(p.createdAt)}</td>
                  <td className="p-3.5 uppercase">{p.type.replace('_', ' ')}</td>
                  <td className="p-3.5 font-bold tabular-nums">{formatINR(p.amount)}</td>
                  <td className="p-3.5"><StatusPill status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─── Owner KYC & Verification Page ───────────────────────────────────────────
export function OwnerVerificationPage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<OwnerProfile | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [idDoc, setIdDoc] = useState<File | undefined>();
  const [authDoc, setAuthDoc] = useState<File | undefined>();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!user || user.role !== 'owner') return;
    try {
      const p = await ownersApi.getProfile();
      setProfile(p);
      setBusinessName(p.businessName || '');
    } catch {
      // Profile might not exist yet
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const updated =
        profile && profile.idDocumentUrl
          ? await ownersApi.updateProfile({ businessName, idDocument: idDoc, authorityDocument: authDoc })
          : await ownersApi.apply({ businessName, idDocument: idDoc, authorityDocument: authDoc });
      setProfile(updated);
      setSuccess('KYC documents submitted for Admin verification.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <span className="text-label-sm text-primary uppercase tracking-widest">Host Onboarding</span>
        <h1 className="text-headline-lg text-on-surface mt-1">Owner KYC &amp; Property Authority Verification</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {profile && (
        <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 flex items-center justify-between">
          <div>
            <div className="text-label-sm uppercase text-outline">Current Verification Status</div>
            <div className="mt-1 flex items-center gap-2">
              <StatusPill status={profile.verificationStatus} />
              {profile.adminReviewNote && <span className="text-body-sm text-on-surface-variant">{profile.adminReviewNote}</span>}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/40 space-y-4">
        <div>
          <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Business / Hostel Group Name</label>
          <input
            required
            minLength={2}
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            placeholder="Trinity Student Estates"
            className="w-full h-11 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Identity Document (Aadhaar / PAN)</label>
            <input type="file" onChange={(e) => setIdDoc(e.target.files?.[0])} className="text-body-sm" />
          </div>
          <div>
            <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Property Authority / Deed</label>
            <input type="file" onChange={(e) => setAuthDoc(e.target.files?.[0])} className="text-body-sm" />
          </div>
        </div>
        <button type="submit" disabled={busy} className="px-6 h-11 rounded-xl bg-primary text-on-primary text-label-lg">
          {busy ? 'Uploading...' : 'Submit for Verification'}
        </button>
      </form>
    </div>
  );
}
