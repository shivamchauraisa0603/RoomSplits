import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner, EmptyState, StatusPill, formatDateTime, formatINR } from '../../components/Common';
import { useAuth } from '../../context/AuthContext';
import { adminApi, extractErrorMessage } from '../../lib/api';
import type {
  AdminDashboardStats,
  AuditLog,
  Deposit,
  OwnerProfile,
  Property,
} from '../../types/api';

export function AdminDashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [ownerQueue, setOwnerQueue] = useState<OwnerProfile[]>([]);
  const [propQueue, setPropQueue] = useState<Property[]>([]);
  const [disputes, setDisputes] = useState<Deposit[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [s, oq, pq, dep, logs] = await Promise.all([
        adminApi.getDashboard(),
        adminApi.getOwnerQueue({ status: 'pending', limit: 5 }),
        adminApi.getPropertyQueue({ status: 'pending', limit: 5 }),
        adminApi.listDeposits({ status: 'disputed', limit: 5 }),
        adminApi.listAuditLogs({ limit: 8 }),
      ]);
      setStats(s);
      setOwnerQueue(oq.items);
      setPropQueue(pq.items);
      setDisputes(dep.items);
      setAuditLogs(logs.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!user || user.role !== 'admin') {
    return (
      <EmptyState
        icon="gavel"
        title="Ombudsman / Admin Authentication Required"
        description="Sign in via the Governance & Settlement Tribunal portal to review verifications, disputes, and audit logs."
        action={
          <Link to="/admin/login" className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-label-md">
            Open Ombudsman Sign In
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-1 rounded bg-tertiary-container/10 text-tertiary text-label-sm uppercase tracking-wider inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">gavel</span>
            Live Regulatory Mode • Statutory Supervision
          </span>
          <h1 className="text-headline-lg text-on-surface mt-2">Platform Operations &amp; Governance Overview</h1>
          <p className="text-body-md text-on-surface-variant mt-1">
            Real-time verification queues, deposit tribunal disputes, payment exceptions, and audit logs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="px-4 py-2.5 rounded-xl bg-primary text-on-primary text-label-md flex items-center gap-1.5 self-start"
        >
          <span className="material-symbols-outlined text-[18px]">refresh</span>
          Refresh Metrics
        </button>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => <div key={i} className="h-28 rounded-xl bg-surface-container-low animate-pulse" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-surface-container-lowest p-5 rounded-xl border border-outline-variant/30 shadow-sm">
              <span className="text-label-sm uppercase text-on-surface-variant">Total Users</span>
              <div className="text-headline-lg font-extrabold text-on-surface mt-1 tabular-nums">{stats?.totalUsers ?? 0}</div>
              <span className="text-body-sm text-on-surface-variant">{stats?.totalProperties ?? 0} properties</span>
            </div>
            <div className="bg-surface-container-lowest p-5 rounded-xl border border-outline-variant/30 shadow-sm">
              <span className="text-label-sm uppercase text-on-surface-variant">Pending Owner KYC</span>
              <div className="text-headline-lg font-extrabold text-primary mt-1 tabular-nums">
                {stats?.pendingOwnerVerifications ?? 0}
              </div>
              <Link to="/admin/verifications" className="text-label-sm text-primary hover:underline">Review Queue →</Link>
            </div>
            <div className="bg-surface-container-lowest p-5 rounded-xl border border-outline-variant/30 shadow-sm">
              <span className="text-label-sm uppercase text-on-surface-variant">Pending Properties</span>
              <div className="text-headline-lg font-extrabold text-secondary mt-1 tabular-nums">
                {stats?.pendingProperties ?? 0}
              </div>
              <Link to="/admin/verifications" className="text-label-sm text-primary hover:underline">Moderate →</Link>
            </div>
            <div className="bg-surface-container-lowest p-5 rounded-xl border border-outline-variant/30 shadow-sm">
              <span className="text-label-sm uppercase text-on-surface-variant">Tribunal Disputes</span>
              <div className="text-headline-lg font-extrabold text-error mt-1 tabular-nums">
                {stats?.disputedDeposits ?? 0}
              </div>
              <Link to="/admin/disputes" className="text-label-sm text-primary hover:underline">Arbitrate →</Link>
            </div>
            <div className="bg-surface-container-lowest p-5 rounded-xl border border-outline-variant/30 shadow-sm">
              <span className="text-label-sm uppercase text-on-surface-variant">Open Tickets / Pay Ex.</span>
              <div className="text-headline-lg font-extrabold text-tertiary mt-1 tabular-nums">
                {(stats?.openTickets ?? 0) + (stats?.paymentExceptions ?? 0)}
              </div>
              <span className="text-body-sm text-on-surface-variant">
                {stats?.openTickets ?? 0} tickets • {stats?.paymentExceptions ?? 0} pay
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Priority Action Triage Queue */}
            <div className="lg:col-span-7 bg-surface-container-lowest p-6 rounded-xl border border-outline-variant/30 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-headline-sm text-on-surface">Priority Action Triage Queue</h2>
                <Link to="/admin/verifications" className="text-label-md text-primary hover:underline">
                  Open Full Queues
                </Link>
              </div>

              <div className="space-y-3">
                {disputes.map((d) => (
                  <div key={d._id} className="p-4 rounded-xl bg-error-container/30 border-l-4 border-error flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-label-sm uppercase text-error font-bold">Deposit Dispute</span>
                        <StatusPill status={d.status} />
                      </div>
                      <p className="text-body-sm text-on-surface mt-1">
                        Held: <strong>{formatINR(d.amount)}</strong> — {d.disputeReason || 'Awaiting arbitration'}
                      </p>
                    </div>
                    <Link to="/admin/disputes" className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-label-sm shrink-0">
                      Resolve
                    </Link>
                  </div>
                ))}

                {ownerQueue.map((o) => {
                  const u = typeof o.userId === 'object' ? o.userId : null;
                  return (
                    <div key={o._id} className="p-4 rounded-xl bg-surface-container-low border-l-4 border-primary flex items-center justify-between gap-3">
                      <div>
                        <span className="text-label-sm uppercase text-primary font-bold">Owner KYC Pending</span>
                        <p className="text-body-md text-on-surface font-semibold">
                          {o.businessName || u?.name || 'Owner'} ({u?.mobile || '—'})
                        </p>
                      </div>
                      <Link to="/admin/verifications" className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-label-sm shrink-0">
                        Verify
                      </Link>
                    </div>
                  );
                })}

                {propQueue.map((p) => (
                  <div key={p._id} className="p-4 rounded-xl bg-surface-container-low border-l-4 border-secondary-container flex items-center justify-between gap-3">
                    <div>
                      <span className="text-label-sm uppercase text-secondary font-bold">Property Moderation</span>
                      <p className="text-body-md text-on-surface font-semibold">
                        {p.name} — {p.locality}, {p.city}
                      </p>
                    </div>
                    <Link to="/admin/verifications" className="px-3 py-1.5 rounded-lg bg-secondary-container text-on-secondary text-label-sm shrink-0">
                      Review
                    </Link>
                  </div>
                ))}

                {disputes.length === 0 && ownerQueue.length === 0 && propQueue.length === 0 && (
                  <p className="text-body-md text-on-surface-variant py-4 text-center">
                    All pending verification and dispute queues are clear!
                  </p>
                )}
              </div>
            </div>

            {/* Recent Audit Stream */}
            <div className="lg:col-span-5 bg-surface-container-lowest p-6 rounded-xl border border-outline-variant/30 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-headline-sm text-on-surface">Recent Audit Trail</h2>
                <Link to="/admin/audit-settings" className="text-label-md text-primary hover:underline">View All</Link>
              </div>
              <div className="space-y-2.5">
                {auditLogs.length === 0 ? (
                  <p className="text-body-sm text-on-surface-variant">No audit events recorded yet.</p>
                ) : (
                  auditLogs.map((log) => (
                    <div key={log._id} className="p-3 rounded-lg bg-surface-container-low text-body-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-primary">{log.action}</span>
                        <span className="text-label-sm text-outline">{formatDateTime(log.createdAt)}</span>
                      </div>
                      <div className="text-on-surface-variant mt-0.5">
                        {log.targetType} {log.targetId ? `• ${log.targetId}` : ''}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
