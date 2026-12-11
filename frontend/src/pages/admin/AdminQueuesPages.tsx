import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertBanner,
  EmptyState,
  StatusPill,
  formatDateTime,
  formatINR,
} from '../../components/Common';
import { adminApi, extractErrorMessage, supportApi } from '../../lib/api';
import type {
  AuditLog,
  AuthUser,
  Booking,
  Deposit,
  DirectPayment,
  OwnerProfile,
  Payment,
  PlatformSettings,
  Property,
  SupportTicket,
  TicketStatus,
  VisitRequest,
} from '../../types/api';

// ─── Property Inspection Modal ───────────────────────────────────────────────
function PropertyModerationModal({
  property,
  onClose,
  onModerate,
}: {
  property: Property | null;
  onClose: () => void;
  onModerate: (action: 'approve' | 'reject' | 'suspend', property: Property, note: string) => Promise<void>;
}) {
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  useEffect(() => {
    setSelectedPhotoIdx(0);
    setNote(property?.adminNote || '');
    setNoteError('');
    setBusyAction(null);
  }, [property]);

  if (!property) return null;

  const photos = property.photoUrls || [];
  const activePhoto = photos[selectedPhotoIdx] || photos[0] || null;
  const owner = typeof property.ownerId === 'object' ? property.ownerId : null;
  const ownerProfile = property.ownerProfile || null;
  const coords = property.location?.coordinates;
  const hasCoords = Array.isArray(coords) && coords.length === 2;
  const mapsUrl = hasCoords ? `https://www.google.com/maps?q=${coords[1]},${coords[0]}` : null;

  const handleAction = async (action: 'approve' | 'reject' | 'suspend') => {
    const trimmed = note.trim();
    if ((action === 'reject' || action === 'suspend') && trimmed.length < 3) {
      setNoteError('Please enter at least 3 characters explaining the rejection or suspension reason.');
      return;
    }
    setNoteError('');
    setBusyAction(action);
    try {
      await onModerate(action, property, trimmed || 'Approved & verified');
      onClose();
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[110] bg-on-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-prop-inspect-title"
    >
      <div className="w-full sm:max-w-4xl rounded-t-2xl sm:rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-outline-variant/40 flex items-start justify-between gap-3 bg-surface-container-low">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-label-sm uppercase tracking-wider text-primary font-bold">
                Property Verification Inspector
              </span>
              <StatusPill status={property.verificationStatus} />
              <span className="px-2 py-0.5 rounded-full bg-surface-container-high text-label-sm uppercase text-on-surface-variant">
                {property.type} • {property.gender}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-surface-container-lowest border border-outline-variant/50 text-label-sm text-on-surface-variant">
                {property.isPublished ? 'Published' : 'Unpublished'}
              </span>
            </div>
            <h2 id="admin-prop-inspect-title" className="text-headline-md text-on-surface mt-1 truncate">
              {property.name}
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              Submitted {formatDateTime(property.createdAt)} • ID: <span className="font-mono">{property._id}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close property details"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-outline hover:bg-surface-container-high shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Photos Gallery */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-title-md text-on-surface">
                Uploaded Property Photos ({photos.length})
              </h3>
              {activePhoto && (
                <a
                  href={activePhoto.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-label-sm text-primary hover:underline flex items-center gap-1"
                >
                  Open Full Image
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">open_in_new</span>
                </a>
              )}
            </div>

            {photos.length === 0 ? (
              <div className="rounded-xl bg-surface-container-low border border-outline-variant/40 p-6 text-center text-body-sm text-on-surface-variant">
                No property photos were uploaded by this owner yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {activePhoto && (
                  <div className="h-56 sm:h-72 rounded-xl overflow-hidden bg-surface-container border border-outline-variant/40">
                    <img
                      src={activePhoto.url}
                      alt={`${property.name} photo ${selectedPhotoIdx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                {photos.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {photos.map((ph, idx) => (
                      <button
                        key={ph.publicId || idx}
                        type="button"
                        onClick={() => setSelectedPhotoIdx(idx)}
                        className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                          idx === selectedPhotoIdx ? 'border-primary ring-2 ring-primary/25' : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                        aria-label={`View photo ${idx + 1}`}
                      >
                        <img src={ph.url} alt={`${property.name} thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Property Details & Location */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/40 space-y-2.5">
              <h3 className="text-title-md text-on-surface">Property Address &amp; Description</h3>
              <div className="text-body-sm text-on-surface-variant space-y-1">
                <p>
                  <strong className="text-on-surface">Address:</strong> {property.address}, {property.locality}, {property.city} - {property.pincode}
                </p>
                {hasCoords && (
                  <p className="flex flex-wrap items-center gap-2">
                    <span>
                      <strong className="text-on-surface">GPS:</strong>{' '}
                      <span className="font-mono">{coords[1].toFixed(5)}, {coords[0].toFixed(5)}</span>
                    </span>
                    {mapsUrl && (
                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary font-semibold hover:underline"
                      >
                        Verify on Maps →
                      </a>
                    )}
                  </p>
                )}
                <p>
                  <strong className="text-on-surface">Description:</strong>{' '}
                  {property.description?.trim() ? property.description : 'No description provided.'}
                </p>
                <div className="pt-1.5 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-on-surface">Govt-Recognised Property Paper:</strong>
                  {property.govtDocumentUrl ? (
                    <a
                      href={property.govtDocumentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1 rounded-lg bg-primary-fixed text-on-primary-fixed font-semibold text-label-sm hover:underline inline-flex items-center gap-1"
                    >
                      View Govt Property Doc
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">open_in_new</span>
                    </a>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container text-label-sm font-semibold">
                      Not Uploaded
                    </span>
                  )}
                </div>
              </div>
            </section>

            {/* Owner & KYC Info */}
            <section className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/40 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-title-md text-on-surface">Owner &amp; KYC Details</h3>
                {ownerProfile ? (
                  <StatusPill status={ownerProfile.verificationStatus} />
                ) : (
                  <span className="text-label-sm text-error">No KYC Profile</span>
                )}
              </div>
              <div className="text-body-sm text-on-surface-variant space-y-1">
                <p><strong className="text-on-surface">Owner Name:</strong> {owner?.name || '—'}</p>
                <p><strong className="text-on-surface">Business Name:</strong> {ownerProfile?.businessName || '—'}</p>
                <p><strong className="text-on-surface">Email:</strong> {owner?.email || '—'}</p>
                <p><strong className="text-on-surface">Mobile:</strong> {owner?.mobile || '—'}</p>
                <p><strong className="text-on-surface">UPI ID:</strong> <span className="font-mono">{ownerProfile?.upiId || '—'}</span></p>
                <p><strong className="text-on-surface">Bank A/C:</strong> {ownerProfile?.bankAccountHolder || '—'} ({ownerProfile?.bankAccountNumber || '—'} • {ownerProfile?.ifscCode || '—'})</p>
                {owner?.isSuspended && (
                  <p className="text-error font-semibold">Warning: Owner user account is currently suspended.</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-1 text-label-sm">
                {ownerProfile?.ownerPhotoUrl && (
                  <a
                    href={ownerProfile.ownerPhotoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-primary hover:underline"
                  >
                    <img src={ownerProfile.ownerPhotoUrl} alt="Owner" className="w-6 h-6 rounded-full object-cover" />
                    <span>Owner Photo</span>
                  </a>
                )}
                {ownerProfile?.idDocumentUrl ? (
                  <a
                    href={ownerProfile.idDocumentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-primary hover:underline"
                  >
                    View Aadhaar
                  </a>
                ) : (
                  <span className="text-outline">Aadhaar not uploaded</span>
                )}
                {ownerProfile?.panDocumentUrl ? (
                  <a
                    href={ownerProfile.panDocumentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-primary hover:underline"
                  >
                    View PAN Card
                  </a>
                ) : (
                  <span className="text-outline">PAN not uploaded</span>
                )}
              </div>
            </section>
          </div>

          {/* Rooms & Transparent Pricing */}
          <section className="space-y-2.5">
            <h3 className="text-title-md text-on-surface">
              Room Configurations &amp; Pricing ({property.rooms.length})
            </h3>
            {property.rooms.length === 0 ? (
              <p className="text-body-sm text-on-surface-variant">No room types configured.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {property.rooms.map((r, idx) => (
                  <div key={r._id || `${r.type}-${idx}`} className="rounded-xl bg-surface-container-low p-3.5 border border-outline-variant/40 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-label-lg text-on-surface font-bold">{r.type}</span>
                      <span className="text-label-sm px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed">
                        {r.available} / {r.capacity} beds free
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-body-sm">
                      <span>Rent: <strong className="text-primary tabular-nums">{formatINR(r.rent)}/mo</strong></span>
                      <span>Deposit: <strong className="tabular-nums">{formatINR(r.deposit)}</strong></span>
                    </div>
                    {r.amenities?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {r.amenities.map((am) => (
                          <span key={am} className="px-2 py-0.5 rounded bg-surface-container-lowest text-label-sm text-on-surface-variant">
                            {am}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Additional Charges & House Rules */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/40 space-y-2">
              <h3 className="text-title-md text-on-surface">Additional Charges</h3>
              {property.additionalCharges?.length ? (
                <ul className="space-y-1 text-body-sm">
                  {property.additionalCharges.map((c, idx) => (
                    <li key={idx} className="flex justify-between">
                      <span className="text-on-surface-variant">{c.label}</span>
                      <strong className="tabular-nums">{formatINR(c.amount)}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-sm text-outline">No extra charges listed.</p>
              )}
            </section>

            <section className="rounded-xl bg-surface-container-low p-4 border border-outline-variant/40 space-y-2">
              <h3 className="text-title-md text-on-surface">House Rules</h3>
              {property.rules?.length ? (
                <ul className="list-disc pl-4 space-y-1 text-body-sm text-on-surface-variant">
                  {property.rules.map((rule, idx) => (
                    <li key={idx}>{rule}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-sm text-outline">No custom rules specified.</p>
              )}
            </section>
          </div>
        </div>

        {/* Sticky Judgment Footer */}
        <div className="p-4 sm:p-5 border-t border-outline-variant/40 bg-surface-container-low space-y-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div>
            <label htmlFor="admin-moderation-note" className="text-label-sm uppercase text-on-surface-variant block mb-1">
              Admin Review Note (Required for Reject / Suspend)
            </label>
            <input
              id="admin-moderation-note"
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                if (noteError) setNoteError('');
              }}
              placeholder="e.g. Photos, address, and owner KYC verified — OR explain missing/mismatched proof..."
              className="w-full h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-body-sm focus:outline-none focus:border-primary"
            />
            {noteError && <p className="text-label-sm text-error mt-1">{noteError}</p>}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-label-md text-on-surface"
            >
              Close
            </button>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleAction('approve')}
                className="px-4 py-2 rounded-lg bg-tertiary text-on-tertiary text-label-md font-semibold disabled:opacity-50"
              >
                {busyAction === 'approve' ? 'Approving...' : 'Approve & Publish'}
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleAction('reject')}
                className="px-4 py-2 rounded-lg bg-error-container text-on-error-container text-label-md font-semibold disabled:opacity-50"
              >
                {busyAction === 'reject' ? 'Rejecting...' : 'Reject'}
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleAction('suspend')}
                className="px-4 py-2 rounded-lg bg-surface-container-high text-on-surface text-label-md font-semibold disabled:opacity-50"
              >
                {busyAction === 'suspend' ? 'Suspending...' : 'Suspend'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Verification, Moderation & Users Queue ──────────────────────────────────
export function AdminVerificationsPage() {
  const [owners, setOwners] = useState<OwnerProfile[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [inspectingProperty, setInspectingProperty] = useState<Property | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    try {
      const [oRes, pRes, uRes] = await Promise.all([
        adminApi.getOwnerQueue({ status: statusFilter, limit: 30 }),
        adminApi.getPropertyQueue({ status: statusFilter, limit: 30 }),
        adminApi.listUsers({ limit: 30 }),
      ]);
      setOwners(oRes.items);
      setProperties(pRes.items);
      setUsers(uRes.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, [statusFilter]);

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
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-label-sm text-primary uppercase tracking-widest">Compliance &amp; Moderation</span>
          <h1 className="text-headline-lg text-on-surface mt-1">Owner Onboarding &amp; Property Verification Queue</h1>
        </div>
        <select
          aria-label="Filter queue by verification status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-label-md"
        >
          <option value="pending">Status: Pending</option>
          <option value="more_info_required">Status: More Info Required</option>
          <option value="approved">Status: Approved</option>
          <option value="rejected">Status: Rejected</option>
          <option value="all">Status: All</option>
        </select>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {/* Owner KYC Queue */}
      <section className="space-y-3">
        <h2 className="text-headline-sm text-on-surface">Owner KYC Verification Queue ({owners.length})</h2>
        {owners.length === 0 ? (
          <EmptyState icon="badge" title="No owners in this queue" description="Switch status filter above to view other records." />
        ) : (
          owners.map((o) => {
            const u = typeof o.userId === 'object' ? o.userId : null;
            return (
              <div key={o._id} className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-title-md text-on-surface">{o.businessName || u?.name || 'Owner Profile'}</span>
                    <StatusPill status={o.verificationStatus} />
                  </div>
                  <p className="text-body-sm text-on-surface-variant">
                    Contact: {u?.name || '—'} • {u?.mobile || '—'} • {u?.email || '—'}
                  </p>
                  <p className="text-xs text-on-surface-variant">
                    Payout UPI: <strong className="font-mono text-on-surface">{o.upiId || 'Not set'}</strong> • Bank: {o.bankAccountHolder || '—'} ({o.bankAccountNumber || '—'} • IFSC {o.ifscCode || '—'})
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-label-sm">
                    {o.ownerPhotoUrl && (
                      <a href={o.ownerPhotoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline">
                        <img src={o.ownerPhotoUrl} alt="Owner" className="w-6 h-6 rounded-full object-cover border border-outline-variant/50" />
                        <span>View Owner Photo</span>
                      </a>
                    )}
                    {o.idDocumentUrl && (
                      <a href={o.idDocumentUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                        View Aadhaar
                      </a>
                    )}
                    {o.panDocumentUrl && (
                      <a href={o.panDocumentUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                        View PAN Card
                      </a>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void act(() => adminApi.approveOwner(o._id, 'Verified'), 'Owner approved')} className="px-3.5 py-2 rounded-lg bg-tertiary text-on-tertiary text-label-md">
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const note = window.prompt('Information requested:') || 'Please upload clearer ID';
                      void act(() => adminApi.requestOwnerInfo(o._id, note), 'Info requested');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-secondary-fixed text-on-secondary-fixed text-label-md"
                  >
                    Request Info
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const note = window.prompt('Rejection reason:') || 'Invalid documents';
                      void act(() => adminApi.rejectOwner(o._id, note), 'Owner rejected');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-error-container text-on-error-container text-label-md"
                  >
                    Reject
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Property Moderation Queue */}
      <section className="space-y-3">
        <h2 className="text-headline-sm text-on-surface">Property Moderation Queue ({properties.length})</h2>
        {properties.length === 0 ? (
          <p className="text-body-md text-on-surface-variant">No properties in "{statusFilter}" queue.</p>
        ) : (
          properties.map((p) => {
            const owner = typeof p.ownerId === 'object' ? p.ownerId : null;
            const coverPhoto = p.photoUrls?.[0]?.url;
            const minRent = p.rooms.length ? Math.min(...p.rooms.map((r) => r.rent)) : 0;
            return (
              <div key={p._id} className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => setInspectingProperty(p)}
                    aria-label={`View photos and details for ${p.name}`}
                    className="w-24 h-20 rounded-xl bg-surface-container overflow-hidden shrink-0 border border-outline-variant/40 flex items-center justify-center relative group"
                  >
                    {coverPhoto ? (
                      <img src={coverPhoto} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    ) : (
                      <span className="material-symbols-outlined text-outline text-[26px]" aria-hidden="true">apartment</span>
                    )}
                    <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-on-surface/75 text-white text-[10px]">
                      {p.photoUrls?.length || 0} photos
                    </span>
                  </button>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-title-md text-on-surface">{p.name}</span>
                      <StatusPill status={p.verificationStatus} />
                      {p.ownerProfile && (
                        <span className="px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant/40 text-label-sm text-on-surface-variant">
                          Owner KYC: {p.ownerProfile.verificationStatus}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-label-sm ${
                          p.govtDocumentUrl
                            ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                            : 'bg-error-container text-on-error-container'
                        }`}
                      >
                        {p.govtDocumentUrl ? 'Govt Property Doc Uploaded' : 'Govt Property Doc Missing'}
                      </span>
                    </div>
                    <p className="text-body-sm text-on-surface-variant">
                      {p.address}, {p.locality}, {p.city} - {p.pincode} • {p.type.toUpperCase()} ({p.gender})
                    </p>
                    <p className="text-body-sm text-on-surface-variant">
                      Host: <strong className="text-on-surface">{owner?.name || 'Owner'}</strong> ({owner?.mobile || owner?.email || '—'}) •{' '}
                      {p.rooms.length} room type(s){minRent > 0 ? ` from ${formatINR(minRent)}/mo` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setInspectingProperty(p)}
                    className="px-3.5 py-2 rounded-lg bg-primary-fixed text-on-primary-fixed font-semibold text-label-md flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">visibility</span>
                    View Details
                  </button>
                  <button type="button" onClick={() => void act(() => adminApi.approveProperty(p._id, 'Approved & verified'), 'Property approved')} className="px-3.5 py-2 rounded-lg bg-tertiary text-on-tertiary text-label-md">
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const note = window.prompt('Rejection reason:') || 'Incomplete details';
                      void act(() => adminApi.rejectProperty(p._id, note), 'Property rejected');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-error-container text-on-error-container text-label-md"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const note = window.prompt('Suspension reason:') || 'Policy violation';
                      void act(() => adminApi.suspendProperty(p._id, note), 'Property suspended');
                    }}
                    className="px-3.5 py-2 rounded-lg bg-surface-container-high text-on-surface text-label-md"
                  >
                    Suspend
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      <PropertyModerationModal
        property={inspectingProperty}
        onClose={() => setInspectingProperty(null)}
        onModerate={async (action, target, note) => {
          if (action === 'approve') {
            await act(() => adminApi.approveProperty(target._id, note), 'Property approved');
          } else if (action === 'reject') {
            await act(() => adminApi.rejectProperty(target._id, note), 'Property rejected');
          } else {
            await act(() => adminApi.suspendProperty(target._id, note), 'Property suspended');
          }
        }}
      />

      {/* Users Table */}
      <section className="space-y-3">
        <h2 className="text-headline-sm text-on-surface">Registered Users ({users.length})</h2>
        <div className="overflow-x-auto rounded-xl bg-surface-container-lowest border border-outline-variant/40">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant/40 text-label-sm uppercase">
                <th className="p-3.5">Name</th>
                <th className="p-3.5">Contact</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30 text-body-sm">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="p-3.5 font-semibold">{u.name || '—'}</td>
                  <td className="p-3.5">{u.mobile || u.email}</td>
                  <td className="p-3.5 uppercase">{u.role}</td>
                  <td className="p-3.5">
                    <StatusPill status={u.isSuspended ? 'rejected' : 'approved'} />
                  </td>
                  <td className="p-3.5">
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() =>
                          void act(
                            () => (u.isSuspended ? adminApi.restoreUser(u._id) : adminApi.suspendUser(u._id)),
                            u.isSuspended ? 'User restored' : 'User suspended',
                          )
                        }
                        className="px-3 py-1 rounded bg-surface-container-high text-label-sm"
                      >
                        {u.isSuspended ? 'Restore' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ─── Deposit Tribunal & Support Tickets ──────────────────────────────────────
export function AdminDisputesPage() {
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [settledAmt, setSettledAmt] = useState<Record<string, string>>({});
  const [decision, setDecision] = useState<Record<string, string>>({});
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    try {
      const [dRes, tRes] = await Promise.all([
        adminApi.listDeposits({ limit: 30 }),
        adminApi.listTickets({ limit: 30 }),
      ]);
      setDeposits(dRes.items);
      setTickets(tRes.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleResolve = async (id: string) => {
    const amt = Number(settledAmt[id] || 0);
    const dec = (decision[id] || '').trim();
    if (dec.length < 5) {
      setError('Provide a ruling decision (at least 5 characters).');
      return;
    }
    try {
      await adminApi.resolveDeposit(id, { settledAmount: amt, decision: dec });
      setSuccess('Deposit dispute resolved and settled.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleRespondTicket = async (id: string) => {
    const msg = (replyText[id] || '').trim();
    if (msg.length < 2) return;
    try {
      await supportApi.respond(id, msg);
      await supportApi.updateStatus(id, 'resolved' as TicketStatus);
      setSuccess('Ticket responded and marked resolved.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <span className="text-label-sm text-secondary uppercase tracking-widest">Statutory Arbitration</span>
        <h1 className="text-headline-lg text-on-surface mt-1">Deposit Settlement Tribunal &amp; Support Escalations</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      <section className="space-y-4">
        <h2 className="text-headline-sm text-on-surface">Security Deposits ({deposits.length})</h2>
        {deposits.map((d) => (
          <div key={d._id} className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-title-md text-on-surface tabular-nums">Held: {formatINR(d.amount)}</span>
                <StatusPill status={d.status} />
              </div>
              <span className="text-body-sm text-on-surface-variant">Deposit ID: {d._id}</span>
            </div>
            {d.disputeReason && (
              <p className="text-body-sm bg-error-container/30 p-3 rounded-lg">
                <strong>Student Dispute:</strong> {d.disputeReason}
              </p>
            )}
            {d.status === 'disputed' && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-2 pt-2">
                <input
                  type="number"
                  min={0}
                  max={d.amount}
                  value={settledAmt[d._id] || ''}
                  onChange={(e) => setSettledAmt((p) => ({ ...p, [d._id]: e.target.value }))}
                  placeholder={`Refund ₹ (max ${d.amount})`}
                  className="h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-sm"
                />
                <input
                  value={decision[d._id] || ''}
                  onChange={(e) => setDecision((p) => ({ ...p, [d._id]: e.target.value }))}
                  placeholder="Ombudsman arbitral ruling..."
                  className="md:col-span-2 h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-sm"
                />
                <button
                  type="button"
                  onClick={() => void handleResolve(d._id)}
                  className="h-10 rounded-lg bg-primary text-on-primary text-label-md"
                >
                  Issue Ruling
                </button>
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="space-y-4">
        <h2 className="text-headline-sm text-on-surface">Support Tickets ({tickets.length})</h2>
        {tickets.map((t) => (
          <div key={t._id} className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-label-md uppercase text-primary">{t.category}</span>
              <StatusPill status={t.status} />
            </div>
            <p className="text-body-md text-on-surface">{t.description}</p>
            <div className="flex gap-2">
              <input
                value={replyText[t._id] || ''}
                onChange={(e) => setReplyText((p) => ({ ...p, [t._id]: e.target.value }))}
                placeholder="Write official response..."
                className="flex-1 h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-sm"
              />
              <button
                type="button"
                onClick={() => void handleRespondTicket(t._id)}
                className="px-4 h-10 rounded-lg bg-tertiary text-on-tertiary text-label-md"
              >
                Respond &amp; Resolve
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

// ─── Admin Payments, Bookings & Visits Monitor ───────────────────────────────
export function AdminPaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [directPayments, setDirectPayments] = useState<DirectPayment[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [visits, setVisits] = useState<VisitRequest[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      adminApi.listPayments({ limit: 30 }),
      adminApi.listDirectPayments({ limit: 50 }),
      adminApi.listBookings({ limit: 30 }),
      adminApi.listVisits({ limit: 30 }),
    ])
      .then(([p, dp, b, v]) => {
        setPayments(p.items);
        setDirectPayments(dp.items);
        setBookings(b.items);
        setVisits(v.items);
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  const capturedCommissionTotal = payments
    .filter((p) => p.type === 'booking_token' && p.status === 'captured')
    .reduce((acc, p) => acc + p.amount, 0);
  const directConfirmedTotal = directPayments
    .filter((dp) => dp.status === 'owner_confirmed')
    .reduce((acc, dp) => acc + dp.amount, 0);

  return (
    <div className="space-y-8">
      <div>
        <span className="text-label-sm text-primary uppercase tracking-widest">Transaction &amp; Booking Monitor</span>
        <h1 className="text-headline-lg text-on-surface mt-1">Platform Revenue, Direct UPI Ledger &amp; ₹9 Visit Logs</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40">
          <div className="text-label-sm uppercase text-outline">40% Commission Captured</div>
          <div className="text-headline-lg font-extrabold text-primary mt-1 tabular-nums">{formatINR(capturedCommissionTotal)}</div>
        </div>
        <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40">
          <div className="text-label-sm uppercase text-outline">Confirmed Direct Owner UPI</div>
          <div className="text-headline-lg font-extrabold text-tertiary mt-1 tabular-nums">{formatINR(directConfirmedTotal)}</div>
        </div>
        <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40">
          <div className="text-label-sm uppercase text-outline">Gateway Txns / Bookings</div>
          <div className="text-headline-lg font-extrabold mt-1">{payments.length} / {bookings.length}</div>
        </div>
        <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40">
          <div className="text-label-sm uppercase text-outline">₹9 Visits Recorded</div>
          <div className="text-headline-lg font-extrabold mt-1">{visits.length}</div>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="text-headline-sm text-on-surface">Student → Owner Direct UPI / Bank UTR Ledger ({directPayments.length})</h2>
        <div className="overflow-x-auto rounded-xl bg-surface-container-lowest border border-outline-variant/40">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant/40 text-label-sm uppercase">
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Hostel / Purpose</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Owner UPI</th>
                <th className="p-3.5">UTR Number</th>
                <th className="p-3.5">Receipt</th>
                <th className="p-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30 text-body-sm">
              {directPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-on-surface-variant">
                    No Student → Owner direct UPI UTR logs recorded yet.
                  </td>
                </tr>
              ) : (
                directPayments.map((dp) => {
                  const prop = typeof dp.propertyId === 'object' ? dp.propertyId : null;
                  return (
                    <tr key={dp._id}>
                      <td className="p-3.5 whitespace-nowrap">{formatDateTime(dp.createdAt)}</td>
                      <td className="p-3.5">
                        <div className="font-semibold text-on-surface">{prop?.name || 'Property'}</div>
                        <div className="text-xs uppercase text-on-surface-variant">
                          {dp.purpose.replace('_', ' ')}
                          {dp.billingMonth ? ` (${dp.billingMonth})` : ''}
                        </div>
                      </td>
                      <td className="p-3.5 font-bold tabular-nums">{formatINR(dp.amount)}</td>
                      <td className="p-3.5 font-mono text-xs">{dp.ownerUpiId || '—'}</td>
                      <td className="p-3.5 font-mono text-xs font-semibold">{dp.utrNumber}</td>
                      <td className="p-3.5 text-xs">
                        {dp.proofUrl ? (
                          <a href={dp.proofUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline font-semibold">
                            View Proof
                          </a>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="p-3.5"><StatusPill status={dp.status} /></td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-headline-sm text-on-surface">Gateway Payments (₹9 Visit Shield &amp; 40% Booking Fees)</h2>
        <div className="overflow-x-auto rounded-xl bg-surface-container-lowest border border-outline-variant/40">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant/40 text-label-sm uppercase">
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Type</th>
                <th className="p-3.5">Provider</th>
                <th className="p-3.5">Amount</th>
                <th className="p-3.5">Order ID</th>
                <th className="p-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30 text-body-sm">
              {payments.map((p) => (
                <tr key={p._id}>
                  <td className="p-3.5 whitespace-nowrap">{formatDateTime(p.createdAt)}</td>
                  <td className="p-3.5 uppercase">{p.type}</td>
                  <td className="p-3.5 uppercase text-xs">{p.provider}</td>
                  <td className="p-3.5 font-bold tabular-nums">{formatINR(p.amount)}</td>
                  <td className="p-3.5 font-mono text-xs">{p.providerOrderId || p._id}</td>
                  <td className="p-3.5"><StatusPill status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

// ─── Audit Logs & Platform Settings ──────────────────────────────────────────
export function AdminAuditSettingsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    Promise.all([adminApi.listAuditLogs({ limit: 50 }), adminApi.getSettings()])
      .then(([lRes, s]) => {
        setLogs(lRes.items);
        setSettings(s);
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setError('');
    try {
      const updated = await adminApi.updateSettings(settings);
      setSettings(updated);
      setSuccess('Platform settings & SLA rules updated.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <span className="text-label-sm text-primary uppercase tracking-widest">Configuration &amp; Immutable Stream</span>
        <h1 className="text-headline-lg text-on-surface mt-1">Platform Settings &amp; Audit Logs</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {settings && (
        <form onSubmit={handleSaveSettings} className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/40 space-y-4">
          <h2 className="text-headline-sm text-on-surface">Platform Configuration &amp; SLA Rules</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Visit Fee Amount (₹)</label>
              <input
                type="number"
                value={settings.visitFeeAmount}
                onChange={(e) => setSettings({ ...settings, visitFeeAmount: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
              />
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Max Compare Properties</label>
              <input
                type="number"
                min={2}
                max={6}
                value={settings.maxCompareProperties}
                onChange={(e) => setSettings({ ...settings, maxCompareProperties: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
              />
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Support Email</label>
              <input
                type="email"
                value={settings.supportEmail}
                onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2 text-body-md cursor-pointer">
              <input
                type="checkbox"
                checked={settings.visitFeeRefundableOnOwnerCancel}
                onChange={(e) => setSettings({ ...settings, visitFeeRefundableOnOwnerCancel: e.target.checked })}
                className="accent-primary"
              />
              Auto-refund ₹9 visit fee when owner cancels
            </label>
            <label className="flex items-center gap-2 text-body-md cursor-pointer">
              <input
                type="checkbox"
                checked={settings.maintenanceMode}
                onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                className="accent-primary"
              />
              Maintenance Mode
            </label>
          </div>

          <button type="submit" className="px-5 h-10 rounded-lg bg-primary text-on-primary text-label-md">
            Save Platform Settings
          </button>
        </form>
      )}

      <div className="space-y-3">
        <h2 className="text-headline-sm text-on-surface">Immutable Audit &amp; Security Event Stream ({logs.length})</h2>
        <div className="overflow-x-auto rounded-xl bg-surface-container-lowest border border-outline-variant/40">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low border-b border-outline-variant/40 text-label-sm uppercase">
                <th className="p-3.5">Timestamp</th>
                <th className="p-3.5">Action</th>
                <th className="p-3.5">Target</th>
                <th className="p-3.5">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30 text-body-sm">
              {logs.map((l) => (
                <tr key={l._id}>
                  <td className="p-3.5">{formatDateTime(l.createdAt)}</td>
                  <td className="p-3.5 font-mono font-bold text-primary">{l.action}</td>
                  <td className="p-3.5">{l.targetType} {l.targetId ? `(${l.targetId})` : ''}</td>
                  <td className="p-3.5 font-mono text-xs">{l.ipAddress || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
