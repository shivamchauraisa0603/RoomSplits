import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertBanner, formatINR, openRazorpayCheckout } from '../../components/Common';
import { DirectOwnerPayCard } from '../../components/DirectOwnerPayCard';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { bookingsApi, extractErrorMessage, paymentsApi, propertiesApi } from '../../lib/api';
import type { Booking, BookingQuote, Property } from '../../types/api';

export function BookingCheckoutPage() {
  const { propertyId } = useParams<{ propertyId: string }>();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [property, setProperty] = useState<Property | null>(null);
  const [roomType, setRoomType] = useState(searchParams.get('roomType') || '');
  const [quote, setQuote] = useState<BookingQuote | null>(null);
  const [checkInDate, setCheckInDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!propertyId) return;
    propertiesApi
      .getById(propertyId)
      .then((prop) => {
        setProperty(prop);
        if (!roomType && prop.rooms[0]) setRoomType(prop.rooms[0].type);
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [propertyId, roomType]);

  const selectedRoom = property?.rooms.find((r) => r.type === roomType) || property?.rooms[0];

  useEffect(() => {
    if (!user || !property?._id || !selectedRoom?.type) return;
    bookingsApi
      .getQuote(property._id, selectedRoom.type)
      .then(setQuote)
      .catch(() => setQuote(null));
  }, [user, property?._id, selectedRoom?.type]);

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    if (!property || !selectedRoom) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const booking = await bookingsApi.create({
        propertyId: property._id,
        roomType: selectedRoom.type,
        checkInDate,
      });
      setCreatedBooking(booking);
      setSuccess(
        booking.commissionAmount && booking.commissionAmount > 0
          ? `Booking created! Pay the ${formatINR(booking.commissionAmount)} Roomsplits confirmation fee below to lock your room, then pay rent & deposit directly to the owner.`
          : 'Booking created with ₹0 Roomsplits commission (1st free student offer)! Pay rent & deposit directly to the owner via UPI below.',
      );
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePayBookingToken = async () => {
    if (!createdBooking || !user) return;
    setBusy(true);
    setError('');
    try {
      const payment = await paymentsApi.createOrder({
        type: 'booking_token',
        refEntityType: 'Booking',
        refEntityId: createdBooking._id,
      });
      openRazorpayCheckout(payment, {
        title: 'Roomsplits Booking Confirmation Fee',
        description: `40% Month-1 confirmation lock for ${property?.name || 'Roomsplits Stay'}`,
        prefill: { name: user.name, email: user.email, contact: user.mobile },
        onSuccess: async (sig) => {
          try {
            await paymentsApi.verify(sig);
            const updated = await bookingsApi.getById(createdBooking._id);
            setCreatedBooking(updated);
            setSuccess('Booking confirmation fee paid! Now pay the balance directly to the host at check-in and submit your UTR.');
          } catch (err) {
            setError(extractErrorMessage(err));
          }
        },
        onFailure: (msg) => setError(msg),
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-10">
        <div className="h-80 rounded-2xl bg-surface-container-low animate-pulse" />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <AlertBanner type="error" message={error || 'Property not found'} />
      </div>
    );
  }

  const previewRent = quote?.rentAmount ?? (selectedRoom?.rent || 0);
  const previewDeposit = quote?.depositAmount ?? (selectedRoom?.deposit || 0);
  const previewCommission = quote?.commissionAmount ?? 0;
  const previewOwnerDirect = quote?.ownerDirectDueAmount ?? previewRent + previewDeposit;

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-10 py-8 space-y-6">
      <SeoHead title="Verified Lease Checkout & Direct Owner Payment | Roomsplits" canonicalPath={`/booking/${property._id}`} noIndex />
      <div>
        <Link to={`/properties/${property._id}`} className="text-label-md text-primary hover:underline flex items-center gap-1 mb-2">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>
          Back to {property.name}
        </Link>
        <h1 className="text-headline-lg text-on-surface">
          Booking Checkout — Verified Move-In Checklist &amp; Direct Owner Payment
        </h1>
        <p className="text-body-md text-on-surface-variant mt-1">
          {property.name} • {property.locality}, {property.city}
        </p>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {createdBooking ? (
        <div className="space-y-6">
          <div className="rounded-2xl bg-surface-container-lowest p-6 sm:p-8 border border-outline-variant/40 shadow-md space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-tertiary-fixed text-on-tertiary-fixed flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[26px]" aria-hidden="true">check_circle</span>
              </div>
              <div>
                <h2 className="text-headline-md text-on-surface">Tenancy Booking Request Submitted</h2>
                <p className="text-body-sm text-on-surface-variant">Booking ID: {createdBooking._id}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-surface-container-low">
              <div>
                <div className="text-label-sm uppercase text-outline">Room Type</div>
                <div className="text-title-md text-on-surface">{createdBooking.roomType}</div>
              </div>
              <div>
                <div className="text-label-sm uppercase text-outline">Roomsplits Fee (Online)</div>
                <div className="text-title-md text-primary tabular-nums">
                  {(createdBooking.commissionAmount || 0) > 0
                    ? `${formatINR(createdBooking.commissionAmount)} ${createdBooking.commissionPaid ? '(Paid)' : '(Due First)'}`
                    : '₹0 (1st Free Hostel Booking)'}
                </div>
              </div>
              <div>
                <div className="text-label-sm uppercase text-outline">Pay Direct to Owner (Rent + Deposit)</div>
                <div className="text-title-md text-tertiary tabular-nums">
                  {formatINR(createdBooking.ownerDirectDueAmount ?? (createdBooking.rentAmount + createdBooking.depositAmount))}
                </div>
              </div>
            </div>

            {(createdBooking.commissionAmount || 0) > 0 && !createdBooking.commissionPaid && (
              <div className="rounded-xl bg-primary-fixed/40 border border-primary/25 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="text-body-sm text-on-primary-fixed max-w-xl">
                  <strong>Step 1 — Lock Your Bed:</strong> Pay {formatINR(createdBooking.commissionAmount)} (40% of Month 1 rent) to Roomsplits. Remaining rent ({formatINR(createdBooking.rentAmount - (createdBooking.commissionAmount || 0))}) + security deposit ({formatINR(createdBooking.depositAmount)}) goes directly to the owner at check-in.
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePayBookingToken()}
                  className="px-5 py-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-lg shadow-sm disabled:opacity-50"
                >
                  {busy ? 'Opening Checkout...' : `Pay Confirmation Fee (${formatINR(createdBooking.commissionAmount)})`}
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Link
                to="/tenancy"
                className="px-5 py-2.5 rounded-xl bg-surface-container-low hover:bg-surface-container text-on-surface text-label-md font-semibold"
              >
                Open My Tenancy &amp; Direct Pay →
              </Link>
            </div>
          </div>

          <DirectOwnerPayCard
            booking={createdBooking}
            onUpdated={setCreatedBooking}
            onError={setError}
            onSuccess={setSuccess}
          />
        </div>
      ) : (
        <form onSubmit={handleConfirmBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-6">
            <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/40 space-y-4">
              <h2 className="text-headline-sm text-on-surface">Select Room Configuration &amp; Move-In Date</h2>
              <div>
                <label htmlFor="checkout-room-type" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                  Room Type
                </label>
                <select
                  id="checkout-room-type"
                  value={selectedRoom?.type || ''}
                  onChange={(e) => setRoomType(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-md"
                >
                  {property.rooms.map((r) => (
                    <option key={r.type} value={r.type} disabled={r.available <= 0}>
                      {r.type} — {formatINR(r.rent)}/mo ({r.available} available)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="checkout-checkin-date" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                  Preferred Check-In Date
                </label>
                <input
                  id="checkout-checkin-date"
                  type="date"
                  required
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-body-md"
                />
              </div>
            </div>

            <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/40 space-y-3">
              <h2 className="text-headline-sm text-on-surface">Student Profile &amp; Verified Direct Owner Payment</h2>
              {user ? (
                <div className="text-body-md text-on-surface-variant">
                  Booking as <strong className="text-on-surface">{user.name || user.mobile || user.email}</strong> (
                  {user.mobile || user.email})
                </div>
              ) : (
                <p className="text-body-md text-secondary">Please sign in with your student account to submit this booking.</p>
              )}
              <div className="p-4 rounded-xl bg-tertiary-fixed/40 text-on-tertiary-fixed text-body-sm flex items-start gap-2.5">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">verified_user</span>
                <span>
                  100% of your monthly rent balance &amp; security deposit goes directly to the Admin-verified host via UPI, logged alongside our Verified Move-In Checklist &amp; Direct Owner Payment record.
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/40 shadow-lg space-y-4">
              <h2 className="text-headline-sm text-on-surface">Payment Breakdown</h2>
              <div className="space-y-2.5 text-body-md">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Month 1 Total Rent ({selectedRoom?.type})</span>
                  <span className="font-semibold tabular-nums">{formatINR(previewRent)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Refundable Security Deposit</span>
                  <span className="font-semibold tabular-nums">{formatINR(previewDeposit)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">
                    {quote?.isCommissionWaived ? '1st Hostel Student Offer' : 'Roomsplits Confirmation Fee (40% M1)'}
                  </span>
                  <span className={`font-bold tabular-nums ${previewCommission === 0 ? 'text-tertiary' : 'text-primary'}`}>
                    {previewCommission === 0 ? '₹0 (Free Trial)' : formatINR(previewCommission)}
                  </span>
                </div>
                <div className="pt-3 border-t border-outline-variant/40 flex justify-between items-baseline">
                  <span className="text-title-md text-on-surface">Pay Directly to Owner at Move-In</span>
                  <span className="text-headline-md font-extrabold text-tertiary tabular-nums">
                    {formatINR(previewOwnerDirect)}
                  </span>
                </div>
                <p className="text-body-sm text-on-surface-variant">
                  Zero hidden brokerage. You pay rent balance + deposit directly to the host&apos;s verified UPI/Bank and confirm UTR in Roomsplits.
                </p>
              </div>

              <button
                type="submit"
                disabled={busy || !selectedRoom || selectedRoom.available <= 0}
                className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-lg shadow-md transition-colors disabled:opacity-50"
              >
                {busy ? 'Submitting Booking...' : user ? 'Confirm Booking Request' : 'Sign In to Book'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
