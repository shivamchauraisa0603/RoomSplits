import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner, EmptyState, StatusPill, formatDate, formatINR } from '../../components/Common';
import { useAuth } from '../../context/AuthContext';
import {
  bookingsApi,
  extractErrorMessage,
  ownersApi,
  propertiesApi,
  visitsApi,
} from '../../lib/api';
import type {
  Booking,
  OwnerDashboardStats,
  OwnerProfile,
  Property,
  VisitRequest,
} from '../../types/api';

export function OwnerDashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<OwnerDashboardStats | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<OwnerProfile | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [visits, setVisits] = useState<VisitRequest[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    if (!user || user.role !== 'owner') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [dash, prof, propsRes, visRes, bookRes] = await Promise.all([
        ownersApi.getDashboard(),
        ownersApi.getProfile().catch(() => null),
        propertiesApi.getMyListings({ limit: 10 }),
        visitsApi.listOwner({ limit: 10 }),
        bookingsApi.listOwner({ limit: 10 }),
      ]);
      setStats(dash);
      setOwnerProfile(prof);
      setProperties(propsRes.items);
      setVisits(visRes.items);
      setBookings(bookRes.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!user || user.role !== 'owner') {
    return (
      <EmptyState
        icon="apartment"
        title="Sign in with an Owner Account"
        description="Register or sign in with role 'owner' to manage PG listings, ₹9 visit slots, bookings, and deposit settlements."
        action={
          <Link to="/login?role=owner" className="px-5 py-2.5 rounded-lg bg-primary text-on-primary text-label-md">
            Host Sign In / Register
          </Link>
        }
      />
    );
  }

  const handleConfirmVisit = async (id: string) => {
    try {
      await visitsApi.confirmOwner(id);
      setSuccess('Visit confirmed.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleAcceptBooking = async (id: string) => {
    try {
      await bookingsApi.acceptOwner(id);
      setSuccess('Booking accepted!');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-label-sm uppercase tracking-wider text-primary font-bold px-2.5 py-0.5 rounded-full bg-primary-fixed">
              {ownerProfile?.verificationStatus === 'approved' ? 'Host Partner Verified' : 'Host Onboarding'}
            </span>
            {ownerProfile && <StatusPill status={ownerProfile.verificationStatus} />}
          </div>
          <h1 className="text-headline-lg text-on-surface mt-2">Owner Dashboard</h1>
          <p className="text-body-md text-on-surface-variant">
            Welcome back, <strong>{user.name || user.mobile}</strong>
            {ownerProfile?.businessName ? ` (${ownerProfile.businessName})` : ''}. Real-time inventory, ₹9 visits, and bookings.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/owner/verification"
            className="h-10 px-4 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-label-md flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px] text-tertiary">verified_user</span>
            KYC &amp; Profile
          </Link>
          <Link
            to="/owner/properties?new=1"
            className="h-10 px-4 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-label-md flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[18px]">add_home_work</span>
            Add New Property
          </Link>
        </div>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {ownerProfile && ownerProfile.verificationStatus !== 'approved' && (
        <div className="rounded-xl bg-secondary-fixed/50 border border-secondary/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-secondary text-[22px]">notification_important</span>
            <div>
              <p className="text-label-lg text-on-secondary-fixed">
                Owner KYC Status: {ownerProfile.verificationStatus.replace(/_/g, ' ').toUpperCase()}
              </p>
              <p className="text-body-sm text-on-secondary-fixed-variant">
                {ownerProfile.adminReviewNote || 'Upload Aadhaar, PAN, Owner Photo, and UPI/Bank payout details to verify your account.'}
              </p>
            </div>
          </div>
          <Link
            to="/owner/verification"
            className="px-4 py-2 rounded-lg bg-secondary-container text-on-secondary text-label-md shrink-0"
          >
            Complete KYC
          </Link>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-32 rounded-xl bg-surface-container-low animate-pulse" />)}
        </div>
      ) : (
        <>
          {/* 4-KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm">
              <span className="text-label-sm text-outline uppercase">Available Beds</span>
              <div className="text-display-lg text-on-surface mt-1 tabular-nums">{stats?.totalRoomsAvailable ?? 0}</div>
              <div className="text-body-sm text-on-surface-variant mt-2">
                Across {stats?.totalProperties ?? 0} properties ({stats?.publishedProperties ?? 0} live)
              </div>
            </div>
            <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm">
              <span className="text-label-sm text-outline uppercase">Pending ₹9 Visits</span>
              <div className="text-display-lg text-secondary mt-1 tabular-nums">{stats?.pendingVisits ?? 0}</div>
              <Link to="/owner/visits" className="text-label-sm text-primary hover:underline mt-2 inline-block">
                Manage Visit Requests →
              </Link>
            </div>
            <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm">
              <span className="text-label-sm text-outline uppercase">Pending Bookings</span>
              <div className="text-display-lg text-primary mt-1 tabular-nums">{stats?.pendingBookings ?? 0}</div>
              <Link to="/owner/bookings" className="text-label-sm text-primary hover:underline mt-2 inline-block">
                Review Lease Requests →
              </Link>
            </div>
            <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/30 shadow-sm">
              <span className="text-label-sm text-outline uppercase">Active Residents</span>
              <div className="text-display-lg text-tertiary mt-1 tabular-nums">{stats?.activeResidents ?? 0}</div>
              <Link to="/owner/inspections" className="text-label-sm text-primary hover:underline mt-2 inline-block">
                Inspections &amp; Vault →
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Recent Visit Requests & Bookings */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-headline-sm text-on-surface">Recent ₹9 Visit Requests</h2>
                  <Link to="/owner/visits" className="text-label-md text-primary hover:underline">View All</Link>
                </div>
                {visits.length === 0 ? (
                  <p className="text-body-sm text-on-surface-variant">No visit requests yet.</p>
                ) : (
                  <div className="space-y-3">
                    {visits.slice(0, 5).map((v) => {
                      const stu = typeof v.studentId === 'object' ? v.studentId : null;
                      const prop = typeof v.propertyId === 'object' ? v.propertyId : null;
                      return (
                        <div key={v._id} className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-title-md text-on-surface">{stu?.name || stu?.mobile || 'Student'}</span>
                              <StatusPill status={v.status} />
                            </div>
                            <p className="text-body-sm text-on-surface-variant">
                              {prop?.name || 'Property'} • {formatDate(v.createdAt)}
                            </p>
                          </div>
                          {v.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => void handleConfirmVisit(v._id)}
                              className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-label-sm"
                            >
                              Confirm
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-headline-sm text-on-surface">Tenancy Pipeline &amp; Lease Approvals</h2>
                  <Link to="/owner/bookings" className="text-label-md text-primary hover:underline">View All</Link>
                </div>
                {bookings.length === 0 ? (
                  <p className="text-body-sm text-on-surface-variant">No booking requests yet.</p>
                ) : (
                  <div className="space-y-3">
                    {bookings.slice(0, 5).map((b) => {
                      const stu = typeof b.studentId === 'object' ? b.studentId : null;
                      const prop = typeof b.propertyId === 'object' ? b.propertyId : null;
                      return (
                        <div key={b._id} className="p-3.5 rounded-xl bg-surface-container-low flex items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-title-md text-on-surface">{stu?.name || stu?.mobile || 'Student'}</span>
                              <StatusPill status={b.status} />
                            </div>
                            <p className="text-body-sm text-on-surface-variant">
                              {prop?.name || 'Property'} ({b.roomType}) • {formatINR(b.rentAmount)}/mo
                            </p>
                          </div>
                          {b.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => void handleAcceptBooking(b._id)}
                              className="px-3 py-1.5 rounded-lg bg-tertiary text-on-tertiary text-label-sm"
                            >
                              Accept
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Property Inventory Matrix */}
            <div className="lg:col-span-5">
              <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/30 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-headline-sm text-on-surface">Property Inventory Matrix</h2>
                  <Link to="/owner/properties" className="text-label-md text-primary hover:underline">Manage</Link>
                </div>
                {properties.length === 0 ? (
                  <p className="text-body-sm text-on-surface-variant">No properties created yet.</p>
                ) : (
                  <div className="space-y-3">
                    {properties.map((p) => {
                      const avail = p.rooms.reduce((s, r) => s + r.available, 0);
                      const cap = p.rooms.reduce((s, r) => s + r.capacity, 0);
                      return (
                        <div key={p._id} className="p-4 rounded-xl bg-surface-container-low space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-title-md text-on-surface">{p.name}</span>
                            <StatusPill status={p.verificationStatus} />
                          </div>
                          <div className="flex items-center justify-between text-body-sm text-on-surface-variant">
                            <span>{p.locality}, {p.city}</span>
                            <span>{avail} / {cap} beds free</span>
                          </div>
                          <div className="text-label-sm text-primary">
                            {p.isPublished ? 'Published Live' : 'Draft (Unpublished)'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
