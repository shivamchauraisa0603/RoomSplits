import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface LiveLocationData {
  lat: number;
  lng: number;
  city: string;
  locality: string;
  address?: string;
  pincode?: string;
  label: string;
  radiusKm: number;
  source: 'gps' | 'preset';
}

export const CAMPUS_PRESETS: Array<{
  label: string;
  city: string;
  locality: string;
  lat: number;
  lng: number;
}> = [
  { label: 'Delhi University (North Campus)', city: 'New Delhi', locality: 'North Campus', lat: 28.6863, lng: 77.209 },
  { label: 'IIT Delhi (Hauz Khas)', city: 'New Delhi', locality: 'Hauz Khas', lat: 28.5459, lng: 77.1926 },
  { label: 'Christ University (Koramangala)', city: 'Bengaluru', locality: 'Koramangala', lat: 12.9345, lng: 77.6062 },
  { label: 'Pune University Campus', city: 'Pune', locality: 'Shivajinagar', lat: 18.5529, lng: 73.8249 },
];

const STORAGE_KEY = 'roomsplits_live_location';
const DISMISSED_KEY = 'roomsplits_location_prompt_dismissed';

interface LocationContextValue {
  location: LiveLocationData | null;
  detecting: boolean;
  detectError: string;
  modalOpen: boolean;
  openLocationModal: () => void;
  closeLocationModal: () => void;
  dismissPrompt: () => void;
  detectLiveLocation: () => Promise<LiveLocationData | null>;
  setPresetLocation: (preset: {
    lat: number;
    lng: number;
    city: string;
    locality: string;
    label: string;
    radiusKm?: number;
  }) => void;
  setRadiusKm: (km: number) => void;
  clearLocation: () => void;
}

const LocationContext = createContext<LocationContextValue | null>(null);

async function reverseGeocode(lat: number, lng: number): Promise<Partial<LiveLocationData>> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&accept-language=en`,
      { headers: { Accept: 'application/json', 'Accept-Language': 'en' } },
    );
    if (!res.ok) return {};
    const data = (await res.json()) as {
      display_name?: string;
      address?: {
        suburb?: string;
        neighbourhood?: string;
        city_district?: string;
        city?: string;
        town?: string;
        municipality?: string;
        village?: string;
        state_district?: string;
        county?: string;
        state?: string;
        postcode?: string;
        road?: string;
      };
    };
    const addr = data.address || {};
    const city =
      addr.city ||
      addr.town ||
      addr.municipality ||
      addr.village ||
      addr.state_district ||
      addr.county ||
      addr.state ||
      '';
    const locality = addr.suburb || addr.neighbourhood || addr.city_district || city;
    const parts = Array.from(new Set([locality, city].filter(Boolean)));
    const label = parts.join(', ') || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    return {
      city,
      locality,
      address: data.display_name || [addr.road, locality, city].filter(Boolean).join(', '),
      pincode: addr.postcode,
      label,
    };
  } catch {
    return {};
  }
}

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useState<LiveLocationData | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as LiveLocationData) : null;
    } catch {
      return null;
    }
  });
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  // Auto-open live location capture popup on first visit if not previously set or dismissed
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const dismissed = localStorage.getItem(DISMISSED_KEY);
    if (!saved && !dismissed) {
      const timer = window.setTimeout(() => setModalOpen(true), 600);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, []);

  const persistLocation = (next: LiveLocationData | null) => {
    setLocation(next);
    if (next) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      localStorage.setItem(DISMISSED_KEY, '1');
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const openLocationModal = useCallback(() => {
    setDetectError('');
    setModalOpen(true);
  }, []);

  const closeLocationModal = useCallback(() => {
    setModalOpen(false);
  }, []);

  const dismissPrompt = useCallback(() => {
    localStorage.setItem(DISMISSED_KEY, '1');
    setModalOpen(false);
  }, []);

  const detectLiveLocation = useCallback(async (): Promise<LiveLocationData | null> => {
    setDetectError('');
    if (!('geolocation' in navigator)) {
      setDetectError('Geolocation is not supported by your browser. Choose a campus or city below.');
      return null;
    }

    setDetecting(true);
    try {
      const coords = await new Promise<GeolocationCoordinates>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve(pos.coords),
          (err) => reject(err),
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
        );
      });

      const lat = Number(coords.latitude.toFixed(6));
      const lng = Number(coords.longitude.toFixed(6));
      const geo = await reverseGeocode(lat, lng);

      const next: LiveLocationData = {
        lat,
        lng,
        city: geo.city || '',
        locality: geo.locality || '',
        address: geo.address,
        pincode: geo.pincode,
        label: geo.label || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
        radiusKm: location?.radiusKm || 10,
        source: 'gps',
      };
      persistLocation(next);
      setModalOpen(false);
      return next;
    } catch (err) {
      const geoErr = err as GeolocationPositionError | undefined;
      if (geoErr?.code === 1) {
        setDetectError('Location permission denied. Allow browser location access or pick a campus below.');
      } else if (geoErr?.code === 3) {
        setDetectError('Location request timed out. Try again or pick a campus below.');
      } else {
        setDetectError('Unable to fetch GPS location. Pick a campus or city below.');
      }
      return null;
    } finally {
      setDetecting(false);
    }
  }, [location?.radiusKm]);

  const setPresetLocation = useCallback(
    (preset: {
      lat: number;
      lng: number;
      city: string;
      locality: string;
      label: string;
      radiusKm?: number;
    }) => {
      const next: LiveLocationData = {
        lat: preset.lat,
        lng: preset.lng,
        city: preset.city,
        locality: preset.locality,
        label: preset.label,
        radiusKm: preset.radiusKm || location?.radiusKm || 15,
        source: 'preset',
      };
      persistLocation(next);
      setDetectError('');
      setModalOpen(false);
    },
    [location?.radiusKm],
  );

  const setRadiusKm = useCallback((km: number) => {
    setLocation((prev) => {
      if (!prev) return prev;
      const next = { ...prev, radiusKm: km };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clearLocation = useCallback(() => {
    persistLocation(null);
  }, []);

  return (
    <LocationContext.Provider
      value={{
        location,
        detecting,
        detectError,
        modalOpen,
        openLocationModal,
        closeLocationModal,
        dismissPrompt,
        detectLiveLocation,
        setPresetLocation,
        setRadiusKm,
        clearLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocationContext must be used inside LocationProvider');
  return ctx;
}
