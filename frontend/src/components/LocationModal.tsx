import React, { useState } from 'react';
import { CAMPUS_PRESETS, useLocationContext } from '../context/LocationContext';

export function LocationModal() {
  const {
    location,
    detecting,
    detectError,
    modalOpen,
    dismissPrompt,
    detectLiveLocation,
    setPresetLocation,
    setRadiusKm,
    clearLocation,
  } = useLocationContext();

  const [manualCity, setManualCity] = useState(location?.city || '');
  const [radius, setRadius] = useState(location?.radiusKm || 10);

  if (!modalOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualCity.trim();
    if (!cleaned) return;
    setPresetLocation({
      lat: 28.6139,
      lng: 77.209,
      city: cleaned,
      locality: cleaned,
      label: cleaned,
      radiusKm: radius,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-on-surface/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-primary-fixed text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">my_location</span>
            </div>
            <div>
              <span className="text-label-sm uppercase tracking-wider text-primary font-bold">
                Auto-Fetch Live Location
              </span>
              <h2 id="location-modal-title" className="text-headline-sm text-on-surface">
                Set Your Campus or Live GPS Location
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissPrompt}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-outline hover:bg-surface-container-low"
            aria-label="Close location modal"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
          </button>
        </div>

        <p className="text-body-md text-on-surface-variant">
          Capture your live GPS coordinates to discover nearby verified PGs &amp; hostels, calculate campus distance, and auto-fill property addresses.
        </p>

        {detectError && (
          <div role="alert" className="rounded-xl bg-error-container text-on-error-container px-4 py-3 text-body-sm flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">error</span>
            <span>{detectError}</span>
          </div>
        )}

        {location && (
          <div className="rounded-xl bg-tertiary-fixed/40 border border-tertiary/20 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-label-sm uppercase text-tertiary font-bold">
                Active ({location.source === 'gps' ? 'Live GPS' : 'Selected Campus'})
              </div>
              <div className="text-body-md font-semibold text-on-surface truncate">{location.label}</div>
              <div className="text-body-sm text-on-surface-variant tabular-nums">
                {location.lat.toFixed(4)}, {location.lng.toFixed(4)} • Within {location.radiusKm} km
              </div>
            </div>
            <button
              type="button"
              onClick={clearLocation}
              className="px-3 py-1.5 rounded-lg bg-surface-container-lowest text-label-sm text-error border border-error/20 shrink-0"
            >
              Clear
            </button>
          </div>
        )}

        {/* Primary Live GPS Button */}
        <button
          type="button"
          disabled={detecting}
          onClick={() => void detectLiveLocation()}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-lg flex items-center justify-center gap-2 shadow-md transition-colors disabled:opacity-60"
        >
          <span className={`material-symbols-outlined text-[20px] ${detecting ? 'animate-spin' : ''}`} aria-hidden="true">
            {detecting ? 'progress_activity' : 'my_location'}
          </span>
          <span>{detecting ? 'Fetching Live GPS Location...' : 'Auto-Fetch My Live GPS Location'}</span>
        </button>

        {/* Search Radius */}
        <div className="flex items-center justify-between gap-4 px-3 py-2.5 rounded-xl bg-surface-container-low">
          <span id="location-radius-label" className="text-label-md text-on-surface-variant">Search Radius</span>
          <div role="group" aria-labelledby="location-radius-label" className="flex items-center gap-1.5">
            {[2, 5, 10, 25].map((km) => (
              <button
                key={km}
                type="button"
                aria-pressed={radius === km}
                onClick={() => {
                  setRadius(km);
                  setRadiusKm(km);
                }}
                className={`px-2.5 py-1 rounded-lg text-label-sm transition-colors ${
                  radius === km
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest text-on-surface-variant'
                }`}
              >
                {km} km
              </button>
            ))}
          </div>
        </div>

        {/* Popular Campus Presets */}
        <div className="space-y-2">
          <div className="text-label-sm uppercase tracking-wider text-outline">Quick-Select Popular Campuses</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {CAMPUS_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setPresetLocation({ ...preset, radiusKm: radius })}
                className="p-3 rounded-xl bg-surface-container-low hover:bg-surface-container text-left border border-outline-variant/40 transition-colors"
              >
                <div className="text-label-md text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">school</span>
                  <span className="truncate">{preset.label}</span>
                </div>
                <div className="text-body-sm text-on-surface-variant mt-0.5">{preset.city}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Manual City Input */}
        <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-outline-variant/30">
          <label htmlFor="location-manual-city" className="sr-only">
            City or campus name
          </label>
          <input
            id="location-manual-city"
            value={manualCity}
            onChange={(e) => setManualCity(e.target.value)}
            placeholder="Or type any city (e.g. Kota, Mumbai, Jaipur)..."
            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-body-md focus:outline-none focus:border-primary"
          />
          <button
            type="submit"
            className="px-4 min-h-[44px] rounded-xl bg-surface-container-high text-primary text-label-md font-bold shrink-0"
          >
            Set City
          </button>
        </form>
      </div>
    </div>
  );
}
