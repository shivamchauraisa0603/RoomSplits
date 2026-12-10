import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertBanner, EmptyState, formatINR } from '../../components/Common';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { useLocationContext } from '../../context/LocationContext';
import { extractErrorMessage, propertiesApi, usersApi } from '../../lib/api';
import type { Property } from '../../types/api';

function calcDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function optimizeCardImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.includes('images.unsplash.com')) {
    return url.replace(/w=\d+/, 'w=720').replace(/q=\d+/, 'q=75');
  }
  return url;
}

const QUICK_AMENITIES = [
  { label: 'WiFi', icon: 'wifi' },
  { label: 'AC', icon: 'ac_unit' },
  { label: 'Meals', icon: 'restaurant' },
  { label: 'Power Backup', icon: 'power' },
  { label: 'Laundry', icon: 'local_laundry_service' },
];

export function ExplorePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, compareIds, toggleCompare } = useAuth();
  const { location, detecting, detectLiveLocation, openLocationModal, clearLocation } = useLocationContext();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [nearMe, setNearMe] = useState(false);
  const [type, setType] = useState(searchParams.get('type') || '');
  const [gender, setGender] = useState(searchParams.get('gender') || '');
  const [maxRent, setMaxRent] = useState(Number(searchParams.get('maxRent') || 30000));
  const [sort, setSort] = useState(searchParams.get('sort') || 'newest');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);

  const [properties, setProperties] = useState<Property[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const prevLocationKeyRef = useRef<string | null>(null);
  const didMountRef = useRef(false);

  useEffect(() => {
    const locKey = location ? `${location.lat}:${location.lng}:${location.label}` : null;
    if (!didMountRef.current) {
      didMountRef.current = true;
      prevLocationKeyRef.current = locKey;
      if (!searchParams.get('city') && location) {
        setCity(location.label || location.city || '');
      }
      return;
    }

    if (locKey !== prevLocationKeyRef.current) {
      prevLocationKeyRef.current = locKey;
      if (location) {
        setCity(location.label || location.city || '');
      }
    }
  }, [location, searchParams]);

  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const useGeo = nearMe && location;
      const trimmedCity = city.trim();
      const matchesDetectedLabel = Boolean(location && trimmedCity && trimmedCity === location.label);
      const effectiveCity = useGeo && matchesDetectedLabel
        ? undefined
        : matchesDetectedLabel
          ? location?.city || trimmedCity
          : trimmedCity || undefined;

      const res = await propertiesApi.search({
        q: q.trim() || undefined,
        city: effectiveCity,
        type: type || undefined,
        gender: gender || undefined,
        maxRent: maxRent < 50000 ? maxRent : undefined,
        amenities: selectedAmenities.length ? selectedAmenities.join(',') : undefined,
        verifiedOnly: verifiedOnly ? 'true' : undefined,
        lat: useGeo ? location.lat : undefined,
        lng: useGeo ? location.lng : undefined,
        radiusKm: useGeo ? location.radiusKm : undefined,
        sort: sort || undefined,
        limit: 24,
      });
      setProperties(res.items);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [q, city, type, gender, maxRent, selectedAmenities, verifiedOnly, sort, nearMe, location]);

  useEffect(() => {
    void fetchListings();
  }, [fetchListings]);

  useEffect(() => {
    if (user?.role === 'student') {
      usersApi
        .getSavedProperties()
        .then((list) => setSavedIds(new Set(list.map((p) => p._id))))
        .catch(() => {});
    } else {
      setSavedIds(new Set());
    }
  }, [user]);

  const handleToggleSave = async (propertyId: string) => {
    if (!user) {
      setError('Sign in as a student to save properties.');
      return;
    }
    try {
      if (savedIds.has(propertyId)) {
        await usersApi.unsaveProperty(propertyId);
        setSavedIds((prev) => {
          const next = new Set(prev);
          next.delete(propertyId);
          return next;
        });
      } else {
        await usersApi.saveProperty(propertyId);
        setSavedIds((prev) => new Set(prev).add(propertyId));
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const toggleAmenity = (label: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(label) ? prev.filter((a) => a !== label) : [...prev, label],
    );
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (q.trim()) next.set('q', q.trim());
    if (city.trim()) next.set('city', city.trim());
    if (type) next.set('type', type);
    if (gender) next.set('gender', gender);
    setSearchParams(next, { replace: true });
    void fetchListings();
  };

  const seoCity = city.trim();
  const seoTitle = seoCity
    ? `Verified Student PGs & Hostels in ${seoCity} | Zero Brokerage — Roomsplits`
    : 'Roomsplits — Verified Student PGs & Hostels Near Campus | Zero Brokerage';
  const seoDescription = seoCity
    ? `Find verified boys, girls & co-ed PGs and hostels in ${seoCity} with zero brokerage, ₹9 in-person inspections, and Verified Move-In Checklist & Direct Owner Payment.`
    : 'Discover verified student PGs & hostels across India with zero brokerage. Book ₹9 in-person inspections, compare transparent rents, and move in with Verified Move-In Checklist & Direct Owner Payment.';
  const seoCanonical = seoCity ? `/?city=${encodeURIComponent(seoCity)}` : '/';
  const exploreJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: seoTitle,
    itemListElement: properties.slice(0, 12).map((p, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      url: `https://roomsplits.in/properties/${p._id}`,
      name: `${p.name} — ${p.locality}, ${p.city}`,
    })),
  };

  return (
    <div className="flex flex-col w-full">
      <SeoHead
        title={seoTitle}
        description={seoDescription}
        canonicalPath={seoCanonical}
        jsonLd={properties.length > 0 ? exploreJsonLd : null}
      />
      {/* Search Bar Section */}
      <section className="relative w-full bg-gradient-to-b from-surface-container-low/75 via-surface-container-low/40 to-transparent px-4 lg:px-10 pt-5 sm:pt-7 pb-4">
        <div className="max-w-7xl mx-auto flex flex-col items-center">
          {/* Interactive Search Widget */}
          <form
            onSubmit={handleSearchSubmit}
            role="search"
            aria-label="Search verified student PGs and hostels"
            className="w-full max-w-6xl bg-surface-container-lowest rounded-xl shadow-lg border border-outline-variant/40 p-4 lg:p-5 text-left"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3 lg:gap-4 items-end">
              <div className="lg:col-span-3 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="explore-city"
                    className="text-label-sm text-on-surface-variant uppercase tracking-wider flex items-center gap-1 whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">location_on</span>
                    City / Campus
                  </label>
                  <button
                    type="button"
                    aria-pressed={Boolean(nearMe && location)}
                    onClick={async () => {
                      if (location) {
                        const nextNearMe = !nearMe;
                        setNearMe(nextNearMe);
                        if (nextNearMe && !city.trim()) {
                          setCity(location.label || location.city || '');
                        }
                      } else {
                        const detected = await detectLiveLocation();
                        if (detected) {
                          setCity(detected.label || detected.city || '');
                          setNearMe(true);
                        } else {
                          openLocationModal();
                        }
                      }
                    }}
                    className={`text-label-sm font-bold flex items-center gap-1 whitespace-nowrap shrink-0 ${
                      nearMe && location ? 'text-tertiary' : 'text-primary hover:underline'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">my_location</span>
                    {detecting ? 'Detecting...' : nearMe && location ? `Near Me (${location.radiusKm}km)` : 'Use Live GPS'}
                  </button>
                </div>
                <input
                  id="explore-city"
                  name="city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Delhi, Bangalore, Pune..."
                  className="h-11 bg-surface-container-low rounded-lg px-3 text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="lg:col-span-3 flex flex-col gap-1.5">
                <label
                  htmlFor="explore-query"
                  className="text-label-sm text-on-surface-variant uppercase tracking-wider flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">search</span>
                  Locality or PG Name
                </label>
                <input
                  id="explore-query"
                  name="q"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="North Campus, Koramangala..."
                  className="h-11 bg-surface-container-low rounded-lg px-3 text-body-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="lg:col-span-2 flex flex-col gap-1.5">
                <label
                  htmlFor="explore-type"
                  className="text-label-sm text-on-surface-variant uppercase tracking-wider flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">bed</span>
                  Property Type
                </label>
                <select
                  id="explore-type"
                  name="type"
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="h-11 bg-surface-container-low rounded-lg px-3 text-body-md text-on-surface focus:outline-none"
                >
                  <option value="">All (PG &amp; Hostel)</option>
                  <option value="pg">PG</option>
                  <option value="hostel">Hostel</option>
                </select>
              </div>

              <div className="lg:col-span-2 flex flex-col gap-1.5">
                <label
                  htmlFor="explore-gender"
                  className="text-label-sm text-on-surface-variant uppercase tracking-wider flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[14px] text-primary" aria-hidden="true">group</span>
                  Category
                </label>
                <select
                  id="explore-gender"
                  name="gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="h-11 bg-surface-container-low rounded-lg px-3 text-body-md text-on-surface focus:outline-none"
                >
                  <option value="">Any Category</option>
                  <option value="male">Boys Only</option>
                  <option value="female">Girls Only</option>
                  <option value="unisex">Co-ed / Unisex</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  className="w-full h-11 rounded-lg bg-primary text-on-primary text-label-lg font-bold flex items-center justify-center gap-2 shadow-md hover:bg-primary-container transition-all"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">search</span>
                  <span>Search PGs</span>
                </button>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-label-sm uppercase tracking-wider text-outline">Amenities:</span>
                {QUICK_AMENITIES.map((am) => {
                  const active = selectedAmenities.includes(am.label);
                  return (
                    <button
                      key={am.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleAmenity(am.label)}
                      className={`px-2.5 py-1 rounded-full text-label-sm flex items-center gap-1 transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{am.icon}</span>
                      {am.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-pressed={verifiedOnly}
                  onClick={() => setVerifiedOnly((v) => !v)}
                  className={`px-2.5 py-1 rounded-full text-label-sm flex items-center gap-1 transition-colors ${
                    verifiedOnly
                      ? 'bg-tertiary text-on-tertiary'
                      : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">verified</span>
                  Verified Only
                </button>
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto sm:min-w-[230px]">
                <label
                  htmlFor="explore-max-rent"
                  className="text-label-sm uppercase text-on-surface-variant whitespace-nowrap"
                >
                  Max Rent: <strong className="text-primary tabular-nums">{formatINR(maxRent)}</strong>
                </label>
                <input
                  id="explore-max-rent"
                  name="maxRent"
                  type="range"
                  min={4000}
                  max={50000}
                  step={1000}
                  value={maxRent}
                  aria-label={`Maximum monthly rent ${formatINR(maxRent)}`}
                  onChange={(e) => setMaxRent(Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer"
                />
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* Curated Accommodations Grid */}
      <section className="w-full py-6 sm:py-8 px-4 lg:px-10">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <span className="text-label-sm text-primary uppercase tracking-widest">Live Backend Inventory</span>
              <h1 className="text-headline-lg text-on-surface mt-1">Curated Accommodations Near You</h1>
            </div>

            <div className="flex items-center gap-3">
              {compareIds.length >= 2 && (
                <Link
                  to="/compare"
                  className="px-4 py-2 rounded-lg bg-primary-fixed text-on-primary-fixed text-label-md font-bold flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">compare_arrows</span>
                  Compare ({compareIds.length})
                </Link>
              )}
              <label htmlFor="explore-sort" className="sr-only">
                Sort properties
              </label>
              <select
                id="explore-sort"
                name="sort"
                aria-label="Sort properties"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/60 text-label-md text-on-surface"
              >
                <option value="newest">Sort: Newest</option>
                <option value="rent_asc">Rent: Low to High</option>
                <option value="rent_desc">Rent: High to Low</option>
                <option value="rating">Highest Rated</option>
              </select>
            </div>
          </div>

          <AlertBanner type="error" message={error} onClose={() => setError('')} />

          {location && (
            <div className="rounded-xl bg-surface-container-low border border-outline-variant/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-body-sm">
                <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">my_location</span>
                <span>
                  Live location: <strong>{location.label}</strong>
                  {nearMe ? ` (filtering within ${location.radiusKm} km)` : ' (showing distances across all cities)'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  aria-pressed={nearMe}
                  onClick={() => setNearMe((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-label-sm ${
                    nearMe ? 'bg-primary text-on-primary' : 'bg-surface-container-lowest border border-outline-variant/50 text-on-surface'
                  }`}
                >
                  {nearMe ? 'Showing Nearby Only' : `Filter Within ${location.radiusKm} km`}
                </button>
                <button
                  type="button"
                  onClick={openLocationModal}
                  className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-label-sm text-primary"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNearMe(false);
                    setCity('');
                    clearLocation();
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-label-sm text-outline hover:text-error"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="Loading verified accommodations"
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            >
              {[1, 2, 3].map((k) => (
                <div key={k} className="h-[420px] rounded-xl bg-surface-container-low animate-pulse" aria-hidden="true" />
              ))}
            </div>
          ) : properties.length === 0 ? (
            <EmptyState
              icon="apartment"
              title="No matching accommodations found"
              description="Try widening your rent filter, clearing city/locality filters, or list a verified property from the Host Portal."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {(city || nearMe || q || type || gender || selectedAmenities.length > 0 || verifiedOnly) && (
                    <button
                      type="button"
                      onClick={() => {
                        setCity('');
                        setQ('');
                        setType('');
                        setGender('');
                        setNearMe(false);
                        setSelectedAmenities([]);
                        setVerifiedOnly(false);
                        setSearchParams({}, { replace: true });
                      }}
                      className="px-4 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container border border-outline-variant/50 text-on-surface text-label-md"
                    >
                      Show All Cities
                    </button>
                  )}
                  <Link
                    to="/owner/properties"
                    className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md"
                  >
                    Open Host Hub
                  </Link>
                </div>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {properties.map((prop) => {
                const minRent = prop.rooms.length ? Math.min(...prop.rooms.map((r) => r.rent)) : 0;
                const minDeposit = prop.rooms.length ? Math.min(...prop.rooms.map((r) => r.deposit)) : 0;
                const availableBeds = prop.rooms.reduce((s, r) => s + (r.available || 0), 0);
                const coverImg = optimizeCardImageUrl(prop.photoUrls?.[0]?.url);
                const isSaved = savedIds.has(prop._id);
                const isCompared = compareIds.includes(prop._id);
                const amenities = Array.from(new Set(prop.rooms.flatMap((r) => r.amenities || []))).slice(0, 3);

                return (
                  <div
                    key={prop._id}
                    className="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col"
                  >
                    <div className="relative h-48 bg-surface-container flex items-center justify-center overflow-hidden">
                      {coverImg ? (
                        <img
                          src={coverImg}
                          alt={`${prop.name} — ${prop.type === 'hostel' ? 'Hostel' : 'PG'} in ${prop.locality}, ${prop.city}`}
                          width={640}
                          height={384}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-outline gap-1">
                          <span className="material-symbols-outlined text-[42px]" aria-hidden="true">apartment</span>
                          <span className="text-label-sm uppercase">{prop.type}</span>
                        </div>
                      )}

                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        {prop.verifiedBadge && (
                          <span className="px-2.5 py-1 rounded-full bg-tertiary text-on-tertiary text-label-sm flex items-center gap-1 shadow">
                            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">verified</span>
                            Verified
                          </span>
                        )}
                        <span className="px-2.5 py-1 rounded-full bg-surface-container-lowest/90 text-on-surface text-label-sm uppercase shadow">
                          {prop.gender}
                        </span>
                      </div>

                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleToggleSave(prop._id)}
                          title={isSaved ? 'Remove from saved properties' : 'Save property'}
                          aria-label={isSaved ? `Remove ${prop.name} from saved properties` : `Save ${prop.name}`}
                          aria-pressed={isSaved}
                          className={`w-8 h-8 rounded-full flex items-center justify-center shadow ${
                            isSaved ? 'bg-secondary-container text-on-secondary' : 'bg-surface-container-lowest/90 text-on-surface'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            {isSaved ? 'bookmark' : 'bookmark_border'}
                          </span>
                        </button>
                      </div>

                      <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary text-label-sm shadow">
                        ₹9 Visit Ready
                      </span>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            to={`/properties/${prop._id}`}
                            className="text-headline-sm text-on-surface hover:text-primary transition-colors"
                          >
                            {prop.name}
                          </Link>
                          <span className="inline-flex items-center gap-0.5 text-label-md text-on-surface shrink-0">
                            <span className="material-symbols-outlined material-symbols-filled text-[16px] text-secondary-container" aria-hidden="true">
                              star
                            </span>
                            {prop.rating ? prop.rating.toFixed(1) : 'New'}
                          </span>
                        </div>
                        <p className="text-body-sm text-on-surface-variant mt-1 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px] text-outline" aria-hidden="true">location_on</span>
                          <span>
                            {prop.locality}, {prop.city}
                            {location && prop.location?.coordinates?.length === 2
                              ? ` • ${calcDistanceKm(location.lat, location.lng, prop.location.coordinates[1], prop.location.coordinates[0]).toFixed(1)} km away`
                              : ''}
                          </span>
                        </p>

                        <div className="flex flex-wrap gap-1.5 mt-3">
                          <span className="px-2 py-0.5 rounded bg-surface-container-low text-label-sm text-tertiary">
                            {availableBeds} Beds Left
                          </span>
                          {amenities.map((a) => (
                            <span
                              key={a}
                              className="px-2 py-0.5 rounded bg-surface-container-low text-label-sm text-on-surface-variant"
                            >
                              {a}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="pt-3 border-t border-outline-variant/30 space-y-3">
                        <div className="flex items-baseline justify-between">
                          <div>
                            <span className="text-headline-md font-extrabold text-on-surface tabular-nums">
                              {formatINR(minRent)}
                            </span>
                            <span className="text-body-sm text-on-surface-variant">/mo onwards</span>
                          </div>
                          <span className="text-body-sm text-on-surface-variant tabular-nums">
                            Deposit: <strong>{formatINR(minDeposit)}</strong>
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => toggleCompare(prop._id)}
                            aria-pressed={isCompared}
                            aria-label={isCompared ? `Remove ${prop.name} from comparison` : `Add ${prop.name} to comparison`}
                            className={`h-9 rounded-lg text-label-md border flex items-center justify-center gap-1 transition-colors ${
                              isCompared
                                ? 'bg-primary-fixed border-primary text-primary'
                                : 'bg-surface-container-low border-outline-variant/50 text-on-surface-variant hover:text-on-surface'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                              {isCompared ? 'check' : 'compare_arrows'}
                            </span>
                            {isCompared ? 'Compared' : 'Compare'}
                          </button>
                          <Link
                            to={`/properties/${prop._id}`}
                            aria-label={`Inspect and book ${prop.name}`}
                            className="h-9 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-label-md flex items-center justify-center gap-1 transition-colors"
                          >
                            Inspect &amp; Book
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Three Pillar Value Bento */}
          <div className="pt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant/30">
              <div className="w-11 h-11 rounded-lg bg-secondary-fixed text-on-secondary-fixed-variant flex items-center justify-center mb-4" aria-hidden="true">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">calendar_month</span>
              </div>
              <h2 className="text-headline-md text-on-surface mb-2">The ₹9 Property Visit</h2>
              <p className="text-body-md text-on-surface-variant">
                Reserve an exact inspection slot with verified property owners for ₹9. Instant refund protection if the host cancels.
              </p>
            </div>
            <div className="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant/30">
              <div className="w-11 h-11 rounded-lg bg-tertiary-fixed text-on-tertiary-fixed-variant flex items-center justify-center mb-4" aria-hidden="true">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">shield_lock</span>
              </div>
              <h2 className="text-headline-md text-on-surface mb-2">Audit-Grade Security Deposits</h2>
              <p className="text-body-md text-on-surface-variant">
                Co-signed move-in &amp; move-out inspection checklists with photo evidence vault and Ombudsman dispute arbitration.
              </p>
            </div>
            <div className="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant/30">
              <div className="w-11 h-11 rounded-lg bg-primary-fixed text-on-primary-fixed-variant flex items-center justify-center mb-4" aria-hidden="true">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">receipt_long</span>
              </div>
              <h2 className="text-headline-md text-on-surface mb-2">All-Inclusive Pricing Ledger</h2>
              <p className="text-body-md text-on-surface-variant">
                Upfront monthly rent, security deposit, and additional charges before you book—zero hidden brokerage fees.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Brand Showcase & Trust Section */}
      <section className="relative w-full bg-gradient-to-b from-transparent via-surface-container-low/50 to-surface-container-low/80 px-4 lg:px-10 py-10 sm:py-14 border-t border-outline-variant/30">
        <div className="max-w-7xl mx-auto flex flex-col items-center text-center">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-container-highest shadow-sm mb-5">
            <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" aria-hidden="true" />
            <span className="text-label-sm text-tertiary font-bold tracking-wide uppercase">
              Verified Student Housing Protocol Live
            </span>
            <span className="text-outline-variant" aria-hidden="true">•</span>
            <span className="text-label-sm text-on-surface-variant flex items-center gap-1">
              <span className="material-symbols-outlined material-symbols-filled text-[14px] text-tertiary" aria-hidden="true">
                verified
              </span>
              Zero Brokerage • Direct Owner Payment
            </span>
          </div>

          <h2 className="text-display-lg text-on-surface max-w-4xl tracking-tight mb-4">
            Find Verified PGs &amp; Hostels Near Your University.{' '}
            <span className="text-primary underline decoration-primary-fixed decoration-wavy decoration-2 underline-offset-8">
              Zero Brokerage.
            </span>
          </h2>
          <p className="text-body-lg text-on-surface-variant max-w-2xl mb-8">
            Book in-person room inspections for just <span className="font-bold text-secondary">₹9</span> with
            guaranteed slot confirmation. Move in with our Verified Move-In Checklist &amp; Direct Owner Payment.
          </p>

          {/* Trust Bar */}
          <div className="w-full max-w-5xl grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-center gap-3 p-3.5 bg-surface-container rounded-lg shadow-sm">
              <div className="w-10 h-10 rounded-lg bg-surface-container-lowest flex items-center justify-center text-primary shadow-sm" aria-hidden="true">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">domain_verification</span>
              </div>
              <div className="text-left">
                <div className="text-title-md font-bold text-on-surface">Verified Properties</div>
                <div className="text-body-sm text-on-surface-variant">Owner KYC &amp; Photos Verified</div>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3.5 bg-surface-container rounded-lg shadow-sm">
              <div className="w-10 h-10 rounded-lg bg-surface-container-lowest flex items-center justify-center text-tertiary shadow-sm" aria-hidden="true">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">account_balance</span>
              </div>
              <div className="text-left">
                <div className="text-title-md font-bold text-on-surface">Verified Move-In &amp; Direct Pay</div>
                <div className="text-body-sm text-on-surface-variant">Owner UPI Receipt &amp; Checklists</div>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3.5 bg-surface-container rounded-lg shadow-sm">
              <div className="w-10 h-10 rounded-lg bg-surface-container-lowest flex items-center justify-center text-secondary shadow-sm" aria-hidden="true">
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">verified_user</span>
              </div>
              <div className="text-left">
                <div className="text-title-md font-bold text-on-surface">₹9 Visit Shield</div>
                <div className="text-body-sm text-on-surface-variant">Scheduled Slots • Refundable on Cancel</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
