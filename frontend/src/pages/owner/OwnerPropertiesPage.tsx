import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertBanner,
  EmptyState,
  StatusPill,
  compressImageForUpload,
  formatDate,
  formatINR,
} from '../../components/Common';
import {
  OWNER_TERMS_CLOSING,
  OWNER_TERMS_INTRO,
  OWNER_TERMS_SECTIONS,
  OWNER_TERMS_TITLE,
  OWNER_TERMS_UPDATED,
  OWNER_TERMS_VERSION,
} from '../../constants/ownerTerms';
import { useLocationContext } from '../../context/LocationContext';
import { extractErrorMessage, ownersApi, propertiesApi } from '../../lib/api';
import type { OwnerProfile, Property, VisitSlot } from '../../types/api';

interface RoomDraft {
  type: string;
  rent: string;
  deposit: string;
  capacity: string;
  available: string;
  amenities: string;
}

export function OwnerPropertiesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { detectLiveLocation, detecting } = useLocationContext();
  const [ownerProfile, setOwnerProfile] = useState<OwnerProfile | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [slotsByProp, setSlotsByProp] = useState<Record<string, VisitSlot[]>>({});
  const [showCreate, setShowCreate] = useState(searchParams.get('new') === '1');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Create form state
  const [form, setForm] = useState({
    type: 'pg' as 'pg' | 'hostel',
    name: '',
    description: '',
    address: '',
    city: '',
    locality: '',
    pincode: '',
    lng: '',
    lat: '',
    gender: 'unisex' as 'male' | 'female' | 'unisex',
    rules: 'No smoking, Quiet hours after 11 PM',
  });
  const [govtDocFile, setGovtDocFile] = useState<File | null>(null);
  const [roomDrafts, setRoomDrafts] = useState<RoomDraft[]>([
    {
      type: 'Twin Sharing',
      rent: '12500',
      deposit: '12500',
      capacity: '10',
      available: '4',
      amenities: 'WiFi, AC, Meals, Laundry',
    },
  ]);

  // Slot creation state per property
  const [slotForm, setSlotForm] = useState<{
    propertyId: string;
    date: string;
    startTime: string;
    endTime: string;
    maxBookings: string;
  } | null>(null);

  // Edit property modal state
  const [editProp, setEditProp] = useState<{
    id: string;
    name: string;
    description: string;
    rooms: RoomDraft[];
    rules: string;
  } | null>(null);

  // Final-step Terms & Conditions modal state
  type CreatePayload = Omit<Parameters<typeof propertiesApi.create>[0], 'termsAccepted' | 'termsVersion'>;
  const [pendingProperty, setPendingProperty] = useState<CreatePayload | null>(null);
  const [termsScrolled, setTermsScrolled] = useState(false);
  const [termsAgreed, setTermsAgreed] = useState(false);
  const termsBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!pendingProperty) return;
    const el = termsBoxRef.current;
    if (el && el.scrollHeight <= el.clientHeight + 24) {
      setTermsScrolled(true);
    }
  }, [pendingProperty]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, prof] = await Promise.all([
        propertiesApi.getMyListings({ limit: 50 }),
        ownersApi.getProfile().catch(() => null),
      ]);
      setOwnerProfile(prof);
      setProperties(res.items);
      const entries = await Promise.all(
        res.items.map(async (p) => {
          try {
            const s = await propertiesApi.getSlots(p._id);
            return [p._id, s] as const;
          } catch {
            return [p._id, []] as const;
          }
        }),
      );
      setSlotsByProp(Object.fromEntries(entries));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateProperty = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!govtDocFile) {
      setError('Please upload a Government-Recognised Property Document before proceeding.');
      return;
    }
    setPendingProperty({
      type: form.type,
      name: form.name,
      description: form.description || undefined,
      address: form.address,
      city: form.city,
      locality: form.locality,
      pincode: form.pincode,
      coordinates: [Number(form.lng), Number(form.lat)],
      gender: form.gender,
      rooms: roomDrafts.map((rd) => ({
        type: rd.type,
        rent: Number(rd.rent),
        deposit: Number(rd.deposit),
        capacity: Number(rd.capacity),
        available: Number(rd.available),
        amenities: rd.amenities.split(',').map((s) => s.trim()).filter(Boolean),
      })),
      rules: form.rules.split(',').map((s) => s.trim()).filter(Boolean),
    });
    setTermsScrolled(false);
    setTermsAgreed(false);
  };

  const handleConfirmTermsAndSubmit = async () => {
    if (!pendingProperty || !termsScrolled || !termsAgreed || !govtDocFile) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const preparedGovtDoc = await compressImageForUpload(govtDocFile);
      await propertiesApi.create(
        {
          ...pendingProperty,
          termsAccepted: true,
          termsVersion: OWNER_TERMS_VERSION,
        },
        preparedGovtDoc,
      );
      setPendingProperty(null);
      setGovtDocFile(null);
      setSuccess('Terms accepted, Government Property Document uploaded & property created! Upload photos and add visit slots while awaiting Admin approval.');
      setShowCreate(false);
      setSearchParams({});
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
      setPendingProperty(null);
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async (id: string) => {
    try {
      await propertiesApi.publish(id);
      setSuccess('Property published live!');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Archive/delete this property?')) return;
    try {
      await propertiesApi.remove(id);
      setSuccess('Property removed.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleUploadPhotos = async (id: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const compressed = await Promise.all(
        Array.from(files).slice(0, 10).map((file) => compressImageForUpload(file)),
      );
      await propertiesApi.uploadPhotos(id, compressed);
      setSuccess(`${compressed.length} photo(s) uploaded.`);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleUploadGovtDoc = async (id: string, file?: File | null) => {
    if (!file) return;
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const prepared = await compressImageForUpload(file);
      await propertiesApi.uploadGovtDocument(id, prepared);
      setSuccess('Government-Recognised Property Document uploaded.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotForm) return;
    setBusy(true);
    try {
      await propertiesApi.createSlot(slotForm.propertyId, {
        date: slotForm.date,
        startTime: slotForm.startTime,
        endTime: slotForm.endTime,
        maxBookings: Number(slotForm.maxBookings),
      });
      setSuccess('₹9 Visit slot added.');
      setSlotForm(null);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-label-sm text-primary uppercase tracking-widest">Inventory &amp; Visit Slots</span>
          <h1 className="text-headline-lg text-on-surface mt-1">Property &amp; Room Inventory Management</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((s) => !s)}
          className="px-4 py-2.5 rounded-lg bg-primary text-on-primary text-label-md flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[18px]">{showCreate ? 'close' : 'add'}</span>
          {showCreate ? 'Cancel Form' : 'Create Property'}
        </button>
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />
      <AlertBanner type="success" message={success} onClose={() => setSuccess('')} />

      {ownerProfile && ownerProfile.verificationStatus !== 'approved' && (
        <div className="rounded-xl bg-secondary-fixed/50 border border-secondary/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-body-sm text-on-secondary-fixed">
            <strong>Owner KYC ({ownerProfile.verificationStatus.replace(/_/g, ' ')}):</strong>{' '}
            {ownerProfile.idDocumentUrl &&
            ownerProfile.panDocumentUrl &&
            ownerProfile.ownerPhotoUrl
              ? 'Your KYC & payout details are submitted. You can create a Draft property & upload photos right now while Admin reviews your KYC.'
              : 'Upload your Aadhaar Card, PAN Card, Owner Photo, and UPI/Bank payout details first to create property listings.'}
          </div>
          <Link to="/owner/verification" className="px-4 py-2 rounded-lg bg-secondary-container text-on-secondary text-label-md shrink-0 text-center">
            {ownerProfile.idDocumentUrl &&
            ownerProfile.panDocumentUrl &&
            ownerProfile.ownerPhotoUrl
              ? 'View KYC Details'
              : 'Complete KYC Now'}
          </Link>
        </div>
      )}

      {showCreate && (
        <form onSubmit={handleCreateProperty} className="rounded-2xl bg-surface-container-lowest p-5 sm:p-6 border border-outline-variant/40 shadow-md space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-headline-sm text-on-surface">New PG / Hostel Listing</h2>
            <button
              type="button"
              disabled={detecting}
              onClick={async () => {
                const loc = await detectLiveLocation();
                if (loc) {
                  setForm((prev) => ({
                    ...prev,
                    lat: String(loc.lat),
                    lng: String(loc.lng),
                    city: loc.city || prev.city,
                    locality: loc.locality || prev.locality,
                    address: loc.address || prev.address,
                    pincode: loc.pincode && /^\d{6}$/.test(loc.pincode) ? loc.pincode : prev.pincode,
                  }));
                  setSuccess(`Auto-filled property address & coordinates from live GPS (${loc.label}).`);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-primary-fixed text-on-primary-fixed text-label-sm flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">my_location</span>
              {detecting ? 'Fetching GPS...' : 'Auto-Fill Live GPS Address'}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Property Name</label>
              <input required minLength={3} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Trinity House Co-Ed" className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Type</label>
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'pg' | 'hostel' })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50">
                <option value="pg">PG</option>
                <option value="hostel">Hostel</option>
              </select>
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Gender Category</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as 'male' | 'female' | 'unisex' })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50">
                <option value="unisex">Unisex / Co-ed</option>
                <option value="male">Boys Only</option>
                <option value="female">Girls Only</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Street Address</label>
              <input required minLength={5} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="24B Kamla Nagar, Near Clock Tower" className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">6-Digit Pincode</label>
              <input required pattern="\d{6}" placeholder="e.g. 834001" value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">City</label>
              <input required placeholder="e.g. Ranchi" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Locality</label>
              <input required placeholder="e.g. Lalpur" value={form.locality} onChange={(e) => setForm({ ...form, locality: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Longitude</label>
                <input required type="number" step="any" placeholder="Use GPS ↑" value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} className="w-full h-10 px-2 rounded-lg bg-surface-container-low border border-outline-variant/50" />
              </div>
              <div>
                <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Latitude</label>
                <input required type="number" step="any" placeholder="Use GPS ↑" value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} className="w-full h-10 px-2 rounded-lg bg-surface-container-low border border-outline-variant/50" />
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-outline-variant/30">
            <div className="flex items-center justify-between">
              <span className="text-label-md text-on-surface">Room Types &amp; Pricing ({roomDrafts.length})</span>
              <button
                type="button"
                onClick={() =>
                  setRoomDrafts((prev) => [
                    ...prev,
                    { type: 'Single Private', rent: '16500', deposit: '16500', capacity: '5', available: '2', amenities: 'WiFi, AC, Meals' },
                  ])
                }
                className="px-3 py-1 rounded-lg bg-surface-container-high text-primary text-label-sm font-bold"
              >
                + Add Room Type
              </button>
            </div>
            {roomDrafts.map((rd, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-surface-container-low/60 border border-outline-variant/40 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                  <div>
                    <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Room Type</label>
                    <input required value={rd.type} onChange={(e) => setRoomDrafts((p) => p.map((item, i) => i === idx ? { ...item, type: e.target.value } : item))} className="w-full h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50" />
                  </div>
                  <div>
                    <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Monthly Rent (₹)</label>
                    <input required type="number" min={1} value={rd.rent} onChange={(e) => setRoomDrafts((p) => p.map((item, i) => i === idx ? { ...item, rent: e.target.value } : item))} className="w-full h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50" />
                  </div>
                  <div>
                    <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Deposit (₹)</label>
                    <input required type="number" min={0} value={rd.deposit} onChange={(e) => setRoomDrafts((p) => p.map((item, i) => i === idx ? { ...item, deposit: e.target.value } : item))} className="w-full h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50" />
                  </div>
                  <div>
                    <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Total Capacity</label>
                    <input required type="number" min={1} value={rd.capacity} onChange={(e) => setRoomDrafts((p) => p.map((item, i) => i === idx ? { ...item, capacity: e.target.value } : item))} className="w-full h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50" />
                  </div>
                  <div>
                    <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Available Beds</label>
                    <input required type="number" min={0} value={rd.available} onChange={(e) => setRoomDrafts((p) => p.map((item, i) => i === idx ? { ...item, available: e.target.value } : item))} className="w-full h-10 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    value={rd.amenities}
                    onChange={(e) => setRoomDrafts((p) => p.map((item, i) => i === idx ? { ...item, amenities: e.target.value } : item))}
                    placeholder="Amenities (comma-separated)"
                    className="flex-1 h-9 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-body-sm"
                  />
                  {roomDrafts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRoomDrafts((p) => p.filter((_, i) => i !== idx))}
                      className="px-2.5 h-9 rounded-lg bg-error-container text-on-error-container text-label-sm"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Description (Optional)</label>
              <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Walking distance to campus, biometric entry..." className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">House Rules (comma-separated)</label>
              <input value={form.rules} onChange={(e) => setForm({ ...form, rules: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
            </div>
          </div>

          <div className="rounded-xl bg-primary-fixed/25 border border-primary/25 p-4 space-y-2">
            <label htmlFor="property-govt-doc-input" className="text-label-sm uppercase text-on-surface block font-bold">
              Government-Recognised Property Documents * (Mandatory)
            </label>
            <p className="text-xs text-on-surface-variant">
              Upload your govt-approved property paper (Registered Sale Deed / Ownership Registry, Municipal Property Tax Receipt, Trade / Hostel License, or Govt Allotment Letter). Accepted: PDF, JPG, PNG, or WEBP.
            </p>
            <input
              id="property-govt-doc-input"
              type="file"
              required
              accept="image/*,application/pdf"
              onChange={(e) => setGovtDocFile(e.target.files?.[0] || null)}
              className="text-body-sm w-full"
            />
            {govtDocFile && (
              <p className="text-xs text-tertiary font-semibold">
                Selected: {govtDocFile.name} ({Math.max(1, Math.round(govtDocFile.size / 1024))} KB)
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy} className="px-6 h-11 rounded-xl bg-primary text-on-primary text-label-lg font-bold">
              Review Owner Terms &amp; Submit Listing →
            </button>
            <span className="text-xs text-on-surface-variant">
              Final step: Read &amp; accept RoomSplits Owner Terms &amp; Conditions.
            </span>
          </div>
        </form>
      )}

      {loading ? (
        <div className="h-64 rounded-2xl bg-surface-container-low animate-pulse" />
      ) : properties.length === 0 ? (
        <EmptyState
          icon="domain_add"
          title="No properties listed yet"
          description="Create your first PG or Hostel draft right after submitting KYC."
        />
      ) : (
        <div className="space-y-5">
          {properties.map((p) => {
            const slots = slotsByProp[p._id] || [];
            return (
              <div key={p._id} className="rounded-2xl bg-surface-container-lowest p-6 border border-outline-variant/40 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-headline-sm text-on-surface">{p.name}</h2>
                      <StatusPill status={p.verificationStatus} />
                      <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low text-label-sm">
                        {p.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <p className="text-body-sm text-on-surface-variant mt-1">
                      {p.address}, {p.locality}, {p.city} • {p.type.toUpperCase()} ({p.gender})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setEditProp({
                          id: p._id,
                          name: p.name,
                          description: p.description || '',
                          rooms: p.rooms.map((r) => ({
                            type: r.type,
                            rent: String(r.rent),
                            deposit: String(r.deposit),
                            capacity: String(r.capacity),
                            available: String(r.available),
                            amenities: (r.amenities || []).join(', '),
                          })),
                          rules: (p.rules || []).join(', '),
                        })
                      }
                      className="px-3 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-label-md"
                    >
                      Edit
                    </button>
                    <label className="px-3 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-label-md cursor-pointer">
                      Upload Photos
                      <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => void handleUploadPhotos(p._id, e.target.files)} />
                    </label>
                    <label className="px-3 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-label-md cursor-pointer">
                      {p.govtDocumentUrl ? 'Update Govt Paper' : 'Upload Govt Paper *'}
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        className="hidden"
                        onChange={(e) => void handleUploadGovtDoc(p._id, e.target.files?.[0])}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setSlotForm({
                          propertyId: p._id,
                          date: new Date().toISOString().slice(0, 10),
                          startTime: '11:00',
                          endTime: '11:30',
                          maxBookings: '5',
                        })
                      }
                      className="px-3 py-2 rounded-lg bg-secondary-fixed text-on-secondary-fixed text-label-md"
                    >
                      + Add Visit Slot
                    </button>
                    {!p.isPublished && p.verificationStatus === 'approved' && (
                      <button
                        type="button"
                        onClick={() => void handlePublish(p._id)}
                        className="px-3 py-2 rounded-lg bg-tertiary text-on-tertiary text-label-md"
                      >
                        Publish Live
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDelete(p._id)}
                      className="px-3 py-2 rounded-lg bg-error-container text-on-error-container text-label-md"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {/* Rooms table */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {p.rooms.map((r, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-surface-container-low">
                      <div className="flex justify-between">
                        <span className="text-title-md text-on-surface">{r.type}</span>
                        <span className="text-label-sm text-tertiary">{r.available}/{r.capacity} beds</span>
                      </div>
                      <div className="text-body-sm text-on-surface-variant mt-1 tabular-nums">
                        Rent: {formatINR(r.rent)}/mo • Deposit: {formatINR(r.deposit)}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Govt Property Document status */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-body-sm">
                  <span className="font-medium text-on-surface">Government-Recognised Property Document:</span>
                  {p.govtDocumentUrl ? (
                    <a
                      href={p.govtDocumentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary font-semibold hover:underline"
                    >
                      View Uploaded Govt Property Paper ↗
                    </a>
                  ) : (
                    <span className="text-error font-semibold">Missing — upload required before approval</span>
                  )}
                </div>

                {/* Photos preview with delete */}
                {p.photoUrls && p.photoUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {p.photoUrls.map((ph) => (
                      <div key={ph.publicId} className="relative group w-24 h-20 rounded-lg overflow-hidden border border-outline-variant/40">
                        <img src={ph.url} alt={p.name} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          title="Delete photo"
                          onClick={async () => {
                            try {
                              await propertiesApi.deletePhoto(p._id, ph.publicId);
                              setSuccess('Photo deleted.');
                              await load();
                            } catch (err) {
                              setError(extractErrorMessage(err));
                            }
                          }}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-on-surface/75 text-surface flex items-center justify-center opacity-90 hover:opacity-100"
                        >
                          <span className="material-symbols-outlined text-[14px]">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Visit Slots */}
                <div className="pt-3 border-t border-outline-variant/30">
                  <div className="text-label-md text-on-surface mb-2">Active ₹9 Visit Slots ({slots.length})</div>
                  {slots.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {slots.map((s) => (
                        <div key={s._id} className="px-3 py-1.5 rounded-lg bg-surface-container-low text-body-sm flex items-center gap-2">
                          <span>{formatDate(s.date)} ({s.startTime}–{s.endTime})</span>
                          <span className="text-label-sm text-primary">{s.currentBookings}/{s.maxBookings}</span>
                          <button
                            type="button"
                            title="Deactivate slot"
                            onClick={async () => {
                              try {
                                await propertiesApi.deleteSlot(p._id, s._id);
                                setSuccess('Visit slot deactivated.');
                                await load();
                              } catch (err) {
                                setError(extractErrorMessage(err));
                              }
                            }}
                            className="text-outline hover:text-error"
                          >
                            <span className="material-symbols-outlined text-[14px]">close</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Property Modal */}
      {editProp && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError('');
              try {
                await propertiesApi.update(editProp.id, {
                  name: editProp.name,
                  description: editProp.description || undefined,
                  rooms: editProp.rooms.map((rd) => ({
                    type: rd.type,
                    rent: Number(rd.rent),
                    deposit: Number(rd.deposit),
                    capacity: Number(rd.capacity),
                    available: Number(rd.available),
                    amenities: rd.amenities.split(',').map((s) => s.trim()).filter(Boolean),
                  })),
                  rules: editProp.rules.split(',').map((s) => s.trim()).filter(Boolean),
                });
                setSuccess('Property updated.');
                setEditProp(null);
                await load();
              } catch (err) {
                setError(extractErrorMessage(err));
              } finally {
                setBusy(false);
              }
            }}
            className="w-full max-w-2xl rounded-2xl bg-surface-container-lowest p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-headline-sm text-on-surface">Edit Property Details &amp; Rooms</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Name</label>
                <input required value={editProp.name} onChange={(e) => setEditProp({ ...editProp, name: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
              </div>
              <div>
                <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Rules (comma-separated)</label>
                <input value={editProp.rules} onChange={(e) => setEditProp({ ...editProp, rules: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
              </div>
            </div>
            <div>
              <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Description</label>
              <input value={editProp.description} onChange={(e) => setEditProp({ ...editProp, description: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
            </div>
            <div className="space-y-2">
              <div className="text-label-md text-on-surface">Rooms</div>
              {editProp.rooms.map((rd, idx) => (
                <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 rounded-xl bg-surface-container-low">
                  <input required value={rd.type} onChange={(e) => setEditProp({ ...editProp, rooms: editProp.rooms.map((r, i) => i === idx ? { ...r, type: e.target.value } : r) })} placeholder="Type" className="h-9 px-2 rounded bg-surface-container-lowest border border-outline-variant/50 text-body-sm" />
                  <input required type="number" min={1} value={rd.rent} onChange={(e) => setEditProp({ ...editProp, rooms: editProp.rooms.map((r, i) => i === idx ? { ...r, rent: e.target.value } : r) })} placeholder="Rent" className="h-9 px-2 rounded bg-surface-container-lowest border border-outline-variant/50 text-body-sm" />
                  <input required type="number" min={0} value={rd.deposit} onChange={(e) => setEditProp({ ...editProp, rooms: editProp.rooms.map((r, i) => i === idx ? { ...r, deposit: e.target.value } : r) })} placeholder="Deposit" className="h-9 px-2 rounded bg-surface-container-lowest border border-outline-variant/50 text-body-sm" />
                  <input required type="number" min={1} value={rd.capacity} onChange={(e) => setEditProp({ ...editProp, rooms: editProp.rooms.map((r, i) => i === idx ? { ...r, capacity: e.target.value } : r) })} placeholder="Cap" className="h-9 px-2 rounded bg-surface-container-lowest border border-outline-variant/50 text-body-sm" />
                  <input required type="number" min={0} value={rd.available} onChange={(e) => setEditProp({ ...editProp, rooms: editProp.rooms.map((r, i) => i === idx ? { ...r, available: e.target.value } : r) })} placeholder="Avail" className="h-9 px-2 rounded bg-surface-container-lowest border border-outline-variant/50 text-body-sm" />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditProp(null)} className="px-4 py-2 rounded-lg bg-surface-container-low">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {/* Owner Terms & Conditions Agreement Modal */}
      {pendingProperty && (
        <div
          className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="owner-terms-modal-title"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="bg-primary text-on-primary px-5 py-4 flex items-start justify-between gap-3">
              <div>
                <span className="text-label-sm uppercase tracking-wider opacity-85 block">{OWNER_TERMS_UPDATED}</span>
                <h2 id="owner-terms-modal-title" className="text-headline-sm font-bold mt-0.5">
                  {OWNER_TERMS_TITLE}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPendingProperty(null)}
                className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
                aria-label="Close terms modal"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div
              ref={termsBoxRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
                  setTermsScrolled(true);
                }
              }}
              className="p-5 overflow-y-auto space-y-4 text-body-sm text-on-surface-variant border-b border-outline-variant/30"
            >
              <p className="text-on-surface font-medium">{OWNER_TERMS_INTRO}</p>
              {OWNER_TERMS_SECTIONS.map((sec) => (
                <section key={sec.heading} className="space-y-1.5">
                  <h3 className="text-title-sm text-on-surface font-bold">{sec.heading}</h3>
                  {sec.lead && <p className="text-on-surface-variant">{sec.lead}</p>}
                  <ul className="list-disc pl-5 space-y-1">
                    {sec.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                </section>
              ))}
              <p className="font-bold text-on-surface pt-2 border-t border-outline-variant/30">
                {OWNER_TERMS_CLOSING}
              </p>
            </div>

            <div className="p-4 sm:p-5 bg-surface-container-low space-y-3">
              <div
                className={`text-xs font-semibold flex items-center gap-1.5 ${
                  termsScrolled ? 'text-tertiary' : 'text-secondary'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  {termsScrolled ? 'check_circle' : 'arrow_downward'}
                </span>
                <span>
                  {termsScrolled
                    ? 'You have scrolled to the end — you may now tick the agreement box.'
                    : 'Please scroll down to the bottom of the Terms & Conditions to enable acceptance.'}
                </span>
              </div>

              <label
                className={`flex items-start gap-2.5 text-body-sm ${
                  termsScrolled ? 'cursor-pointer text-on-surface' : 'cursor-not-allowed text-outline'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!termsScrolled}
                  checked={termsAgreed}
                  onChange={(e) => setTermsAgreed(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-primary"
                />
                <span>
                  I have read all 15 clauses above and voluntarily agree to the{' '}
                  <strong>{OWNER_TERMS_TITLE}</strong>.
                </span>
              </label>

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingProperty(null)}
                  className="px-4 h-10 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-label-md"
                >
                  Back to Edit
                </button>
                <button
                  type="button"
                  disabled={!termsScrolled || !termsAgreed || busy}
                  onClick={() => void handleConfirmTermsAndSubmit()}
                  className="px-5 h-10 rounded-xl bg-primary text-on-primary text-label-md font-bold disabled:opacity-50"
                >
                  {busy ? 'Submitting Listing...' : 'Agree & Submit Property Listing'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Visit Slot Modal */}
      {slotForm && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleCreateSlot} className="w-full max-w-md rounded-2xl bg-surface-container-lowest p-6 space-y-4 shadow-2xl">
            <h3 className="text-headline-sm text-on-surface">Add ₹9 Visit Slot</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Date</label>
                <input type="date" required value={slotForm.date} onChange={(e) => setSlotForm({ ...slotForm, date: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
              </div>
              <div>
                <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Start (HH:mm)</label>
                <input required pattern="\d{2}:\d{2}" value={slotForm.startTime} onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
              </div>
              <div>
                <label className="text-label-sm uppercase text-on-surface-variant block mb-1">End (HH:mm)</label>
                <input required pattern="\d{2}:\d{2}" value={slotForm.endTime} onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
              </div>
              <div className="col-span-2">
                <label className="text-label-sm uppercase text-on-surface-variant block mb-1">Max Visitors</label>
                <input type="number" min={1} max={50} value={slotForm.maxBookings} onChange={(e) => setSlotForm({ ...slotForm, maxBookings: e.target.value })} className="w-full h-10 px-3 rounded-lg bg-surface-container-low border border-outline-variant/50" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSlotForm(null)} className="px-4 py-2 rounded-lg bg-surface-container-low">Cancel</button>
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md">Create Slot</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
