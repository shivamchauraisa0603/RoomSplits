import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertBanner, formatDate, formatINR, openRazorpayCheckout } from '../../components/Common';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage, propertiesApi, reviewsApi, visitsApi } from '../../lib/api';
import type { Property, Review, VisitSlot } from '../../types/api';

export function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, toggleCompare, compareIds } = useAuth();
  const navigate = useNavigate();

  const [property, setProperty] = useState<Property | null>(null);
  const [slots, setSlots] = useState<VisitSlot[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [selectedRoomType, setSelectedRoomType] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      propertiesApi.getById(id),
      propertiesApi.getSlots(id).catch(() => []),
      reviewsApi.getForProperty(id).catch(() => ({ items: [] })),
    ])
      .then(([prop, slotList, revRes]) => {
        setProperty(prop);
        setSlots(slotList);
        setReviews(revRes.items);
        if (prop.rooms[0]) setSelectedRoomType(prop.rooms[0].type);
        if (slotList[0]) setSelectedSlotId(slotList[0]._id);
      })
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [id]);

  const handleBookVisit = async () => {
    if (!property) return;
    if (!user) {
      navigate('/login');
      return;
    }
    if (!selectedSlotId) {
      setError('Select an available visit slot first.');
      return;
    }
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const { visitRequest, payment } = await visitsApi.create({
        propertyId: property._id,
        slotId: selectedSlotId,
      });

      openRazorpayCheckout(payment, {
        title: '₹9 Property Visit Token',
        description: `Visit slot for ${property.name}`,
        prefill: { name: user.name, email: user.email, contact: user.mobile },
        onSuccess: async (sig) => {
          try {
            await visitsApi.pay(visitRequest._id, sig);
            setSuccess('₹9 payment confirmed! Your visit request has been sent to the owner.');
          } catch (e) {
            setError(extractErrorMessage(e));
          }
        },
        onFailure: (msg) => {
          setError(msg);
        },
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="max-w-7xl mx-auto px-4 lg:px-10 py-10"><div className="h-96 rounded-2xl bg-surface-container-low animate-pulse" /></div>;
  }

  if (!property) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <AlertBanner type="error" message={error || 'Property not found'} />
      </div>
    );
  }

  const isCompared = compareIds.includes(property._id);
  const minRent = property.rooms.length ? Math.min(...property.rooms.map((r) => r.rent)) : 0;
  const maxRent = property.rooms.length ? Math.max(...property.rooms.map((r) => r.rent)) : 0;
  const genderLabel = property.gender === 'male' ? 'Boys' : property.gender === 'female' ? 'Girls' : 'Co-ed';
  const typeLabel = property.type === 'hostel' ? 'Hostel' : 'PG';
  const seoTitle = `${property.name} in ${property.locality}, ${property.city}${minRent ? ` — From ₹${minRent}/mo` : ''} | Roomsplits`;
  const seoDesc =
    property.description && property.description.trim().length > 20
      ? `${property.description.trim().slice(0, 145)} Book ₹9 verified tour on Roomsplits.`
      : `${genderLabel} ${typeLabel} in ${property.locality}, ${property.city}. Starting ₹${minRent}/month with zero brokerage, ₹9 inspection, and Verified Move-In Checklist & Direct Owner Payment.`;
  const propertyJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Hostel',
        name: property.name,
        description: seoDesc,
        url: `https://roomsplits.in/properties/${property._id}`,
        image: property.photoUrls?.[0]?.url || 'https://roomsplits.in/og-image.png',
        priceRange: minRent ? `₹${minRent} - ₹${maxRent || minRent}/month` : undefined,
        address: {
          '@type': 'PostalAddress',
          streetAddress: property.address,
          addressLocality: property.locality,
          addressRegion: property.city,
          postalCode: property.pincode,
          addressCountry: 'IN',
        },
        ...(property.location?.coordinates?.length === 2
          ? {
              geo: {
                '@type': 'GeoCoordinates',
                latitude: property.location.coordinates[1],
                longitude: property.location.coordinates[0],
              },
            }
          : {}),
        ...(property.reviewCount > 0 && property.rating > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: Number(property.rating.toFixed(1)),
                reviewCount: property.reviewCount,
              },
            }
          : {}),
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Explore PGs', item: 'https://roomsplits.in/' },
          {
            '@type': 'ListItem',
            position: 2,
            name: property.city,
            item: `https://roomsplits.in/?city=${encodeURIComponent(property.city)}`,
          },
          { '@type': 'ListItem', position: 3, name: property.name, item: `https://roomsplits.in/properties/${property._id}` },
        ],
      },
    ],
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-10 py-8 space-y-8">
      <SeoHead
        title={seoTitle}
        description={seoDesc}
        canonicalPath={`/properties/${property._id}`}
        ogImage={property.photoUrls?.[0]?.url || 'https://roomsplits.in/og-image.png'}
        ogType="article"
        jsonLd={propertyJsonLd}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/" className="text-label-md text-primary hover:underline flex items-center gap-1 mb-2">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>
            Back to Explore
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg text-on-surface">{property.name}</h1>
            {property.verifiedBadge && (
              <span className="px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-label-sm flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">verified</span>
                Verified Property
              </span>
            )}
            <span className="px-2.5 py-1 rounded-full bg-surface-container-high text-primary text-label-sm uppercase">
              {property.type} • {property.gender}
            </span>
          </div>
          <p className="text-body-md text-on-surface-variant mt-1">
            {property.address}, {property.locality}, {property.city} - {property.pincode}
          </p>
        </div>

        <button
          type="button"
          aria-pressed={isCompared}
          onClick={() => toggleCompare(property._id)}
          className="px-4 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant text-label-md text-on-surface flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">compare_arrows</span>
          {isCompared ? 'Added to Compare' : 'Add to Compare'}
        </button>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {/* Photos */}
      {property.photoUrls && property.photoUrls.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {property.photoUrls.slice(0, 3).map((ph, idx) => (
            <div key={ph.publicId} className={`rounded-xl overflow-hidden bg-surface-container ${idx === 0 ? 'md:col-span-2 h-72' : 'h-72'}`}>
              <img
                src={ph.url}
                alt={`${property.name} — ${property.locality}, ${property.city} photo ${idx + 1}`}
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className="w-full h-full object-cover"
              />
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Rooms, Charges, Rules, Reviews */}
        <div className="lg:col-span-7 space-y-6">
          {property.description && (
            <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/40">
              <h2 className="text-headline-sm text-on-surface mb-2">About This Residence</h2>
              <p className="text-body-md text-on-surface-variant">{property.description}</p>
            </div>
          )}

          <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/40 space-y-4">
            <h2 className="text-headline-sm text-on-surface">Room Types &amp; Transparent Pricing</h2>
            <div className="space-y-3">
              {property.rooms.map((room) => (
                <button
                  key={room.type}
                  type="button"
                  aria-pressed={selectedRoomType === room.type}
                  onClick={() => setSelectedRoomType(room.type)}
                  className={`w-full text-left p-4 rounded-xl border cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    selectedRoomType === room.type
                      ? 'border-primary bg-primary-fixed/20'
                      : 'border-outline-variant/40 bg-surface-container-low/50'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-title-md text-on-surface">{room.type}</span>
                      <span className="px-2 py-0.5 rounded bg-tertiary-fixed text-on-tertiary-fixed text-label-sm">
                        {room.available} / {room.capacity} available
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {(room.amenities || []).map((am) => (
                        <span key={am} className="px-2 py-0.5 rounded bg-surface-container-lowest text-label-sm text-on-surface-variant">
                          {am}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <div className="text-headline-md font-extrabold text-on-surface tabular-nums">
                      {formatINR(room.rent)}<span className="text-body-sm font-normal text-on-surface-variant">/mo</span>
                    </div>
                    <div className="text-body-sm text-on-surface-variant tabular-nums">
                      Deposit: <strong>{formatINR(room.deposit)}</strong>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40">
              <h3 className="text-title-md text-on-surface mb-3">Additional Charges</h3>
              {property.additionalCharges?.length ? (
                <ul className="space-y-2">
                  {property.additionalCharges.map((c, idx) => (
                    <li key={idx} className="flex justify-between text-body-md">
                      <span className="text-on-surface-variant">{c.label}</span>
                      <span className="font-semibold tabular-nums">{formatINR(c.amount)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-sm text-on-surface-variant">No extra utility charges listed.</p>
              )}
            </div>

            <div className="rounded-xl bg-surface-container-lowest p-5 border border-outline-variant/40">
              <h3 className="text-title-md text-on-surface mb-3">House Rules</h3>
              {property.rules?.length ? (
                <ul className="space-y-1.5 text-body-md text-on-surface-variant list-disc pl-4">
                  {property.rules.map((r, idx) => (
                    <li key={idx}>{r}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-sm text-on-surface-variant">Standard university curfew &amp; visitor policy applies.</p>
              )}
            </div>
          </div>

          {/* Student Reviews */}
          <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/40 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-headline-sm text-on-surface">Verified Resident Reviews</h2>
              <span className="text-label-md text-primary">{property.reviewCount || reviews.length} Reviews</span>
            </div>
            {reviews.length === 0 ? (
              <p className="text-body-md text-on-surface-variant">No reviews yet for this residence.</p>
            ) : (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div key={rev._id} className="p-4 rounded-lg bg-surface-container-low">
                    <div className="flex items-center justify-between">
                      <span className="text-label-md text-on-surface">
                        {typeof rev.studentId === 'object' ? rev.studentId.name || 'Student' : 'Verified Tenant'}
                      </span>
                      <span className="text-label-md text-secondary">★ {rev.rating}/5</span>
                    </div>
                    {rev.comment && <p className="text-body-sm text-on-surface-variant mt-1">{rev.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Sticky Action Panel: ₹9 Visit & Direct Owner Payment Booking */}
        <div className="lg:col-span-5 space-y-6">
          <div className="sticky top-24 space-y-5">
            <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/40 shadow-lg space-y-4">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed text-label-sm">
                  ₹9 Anti-Scam Visit
                </span>
                <span className="text-body-sm text-tertiary font-semibold">100% Refundable on Host Cancel</span>
              </div>
              <h2 className="text-headline-sm text-on-surface">Schedule an In-Person Visit</h2>

              {slots.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant bg-surface-container-low p-3 rounded-lg">
                  No active visit slots published yet. You can still reserve a room directly below.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {slots.map((slot) => (
                    <label
                      key={slot._id}
                      className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors ${
                        selectedSlotId === slot._id
                          ? 'border-primary bg-primary-fixed/25'
                          : 'border-outline-variant/40 bg-surface-container-low/50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="visitSlot"
                          checked={selectedSlotId === slot._id}
                          onChange={() => setSelectedSlotId(slot._id)}
                          className="accent-primary"
                        />
                        <div>
                          <div className="text-label-md text-on-surface">{formatDate(slot.date)}</div>
                          <div className="text-body-sm text-on-surface-variant">
                            {slot.startTime} – {slot.endTime}
                          </div>
                        </div>
                      </div>
                      <span className="text-label-sm text-tertiary">
                        {slot.maxBookings - slot.currentBookings} left
                      </span>
                    </label>
                  ))}
                </div>
              )}

              <button
                type="button"
                disabled={busy || slots.length === 0}
                onClick={() => void handleBookVisit()}
                className="w-full h-12 rounded-xl bg-secondary-container hover:bg-secondary text-on-secondary text-label-lg shadow-md transition-colors disabled:opacity-50"
              >
                {busy ? 'Creating Visit Request...' : 'Book ₹9 Visit Slot'}
              </button>
            </div>

            <div className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/40 shadow-md space-y-4">
              <div className="flex items-center gap-2 text-tertiary text-label-sm uppercase">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">shield_lock</span>
                Verified Move-In Checklist &amp; Direct Owner Payment
              </div>
              <p className="text-body-sm text-on-surface-variant">
                Ready to reserve <strong>{selectedRoomType || 'a room'}</strong>? Proceed to lease checkout and verified owner payment.
              </p>
              <Link
                to={`/booking/${property._id}${selectedRoomType ? `?roomType=${encodeURIComponent(selectedRoomType)}` : ''}`}
                className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-lg flex items-center justify-center gap-2 shadow-md transition-colors"
              >
                <span>Reserve Room &amp; Checkout</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
