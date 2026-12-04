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
  OwnerProfile,
  Payment,
  PlatformSettings,
  Property,
  SupportTicket,
  TicketStatus,
  VisitRequest,
} from '../../types/api';

// ─── Verification, Moderation & Users Queue ──────────────────────────────────
export function AdminVerificationsPage() {
  const [owners, setOwners] = useState<OwnerProfile[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [statusFilter, setStatusFilter] = useState('pending');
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
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-label-md"
        >
          <option value="pending">Status: Pending</option>
          <option value="more_info_required">Status: More Info Required</option>
          <option value="approved">Status: Approved</option>
          <option value="rejected">Status: Rejected</option>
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
                  <div className="flex gap-3 text-label-sm">
                    {o.idDocumentUrl && (
                      <a href={o.idDocumentUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                        View ID Document
                      </a>
                    )}
                    {o.authorityDocumentUrl && (
                      <a href={o.authorityDocumentUrl} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                        View Authority Deed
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
          properties.map((p) => (
            <div key={p._id} className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-title-md text-on-surface">{p.name}</span>
                  <StatusPill status={p.verificationStatus} />
                </div>
                <p className="text-body-sm text-on-surface-variant">
                  {p.address}, {p.locality}, {p.city} • {p.type.toUpperCase()} ({p.gender})
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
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
          ))
        )}
      </section>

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
        <h1 className="text-headline-lg text-on-surface mt-1">Deposit Escrow Tribunal &amp; Support Escalations</h1>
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
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [visits, setVisits] = useState<VisitRequest[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      adminApi.listPayments({ limit: 30 }),
      adminApi.listBookings({ limit: 30 }),
      adminApi.listVisits({ limit: 30 }),
    ])
      .then(([p, b, v]) => {
        setPayments(p.items);
        setBookings(b.items);
        setVisits(v.items);
      })
      .catch((err) => setError(extractErrorMessage(err)));
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <span className="text-label-sm text-primary uppercase tracking-widest">Transaction &amp; Booking Monitor</span>
        <h1 className="text-headline-lg text-on-surface mt-1">Payments, Bookings &amp; ₹9 Visit Logs</h1>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40">
          <div className="text-label-sm uppercase text-outline">Payments Recorded</div>
          <div className="text-headline-lg font-extrabold mt-1">{payments.length}</div>
        </div>
        <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40">
          <div className="text-label-sm uppercase text-outline">Bookings Recorded</div>
          <div className="text-headline-lg font-extrabold mt-1">{bookings.length}</div>
        </div>
        <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40">
          <div className="text-label-sm uppercase text-outline">₹9 Visits Recorded</div>
          <div className="text-headline-lg font-extrabold mt-1">{visits.length}</div>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl bg-surface-container-lowest border border-outline-variant/40">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-outline-variant/40 text-label-sm uppercase">
              <th className="p-3.5">Date</th>
              <th className="p-3.5">Type</th>
              <th className="p-3.5">Amount</th>
              <th className="p-3.5">Order ID</th>
              <th className="p-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/30 text-body-sm">
            {payments.map((p) => (
              <tr key={p._id}>
                <td className="p-3.5">{formatDateTime(p.createdAt)}</td>
                <td className="p-3.5 uppercase">{p.type}</td>
                <td className="p-3.5 font-bold tabular-nums">{formatINR(p.amount)}</td>
                <td className="p-3.5 font-mono text-xs">{p.providerOrderId || p._id}</td>
                <td className="p-3.5"><StatusPill status={p.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
