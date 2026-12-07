import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertBanner, EmptyState, formatINR } from '../../components/Common';
import { SeoHead } from '../../components/SeoHead';
import { useAuth } from '../../context/AuthContext';
import { extractErrorMessage, propertiesApi } from '../../lib/api';
import type { Property } from '../../types/api';

export function ComparePage() {
  const { compareIds, toggleCompare, clearCompare } = useAuth();
  const [compared, setCompared] = useState<Property[]>([]);
  const [allProps, setAllProps] = useState<Property[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    propertiesApi
      .search({ limit: 20 })
      .then((res) => setAllProps(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (compareIds.length < 2) {
      setCompared([]);
      return;
    }
    setLoading(true);
    setError('');
    propertiesApi
      .compare(compareIds.slice(0, 4))
      .then((list) => setCompared(list))
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [compareIds]);

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-10 py-8 space-y-8">
      <SeoHead
        title="Compare Verified Student PGs & Hostels Side-by-Side | Roomsplits"
        description="Compare monthly rent, security deposit, rules, ratings, and amenities across up to 4 verified PGs and hostels on Roomsplits."
        canonicalPath="/compare"
      />
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-label-sm text-primary uppercase tracking-widest">Side-by-Side Matrix</span>
          <h1 className="text-headline-lg text-on-surface mt-1">Compare Accommodation Options</h1>
          <p className="text-body-md text-on-surface-variant mt-1">
            Select 2 to 4 verified properties to compare monthly rent, deposit requirements, amenities, and rules.
          </p>
        </div>
        {compareIds.length > 0 && (
          <button
            type="button"
            onClick={clearCompare}
            className="px-4 py-2 rounded-lg bg-surface-container-low hover:bg-error-container hover:text-on-error-container text-label-md transition-colors"
          >
            Clear Selection ({compareIds.length})
          </button>
        )}
      </div>

      <AlertBanner type="error" message={error} onClose={() => setError('')} />

      {compareIds.length < 2 ? (
        <div className="space-y-6">
          <EmptyState
            icon="compare_arrows"
            title={`Select ${2 - compareIds.length} more propert${2 - compareIds.length === 1 ? 'y' : 'ies'} to compare`}
            description="Pick properties below or from the Explore PGs page to run a live side-by-side comparison."
            action={
              <Link to="/" className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md">
                Browse Explore PGs
              </Link>
            }
          />
          {allProps.length > 0 && (
            <div className="rounded-xl bg-surface-container-lowest p-6 border border-outline-variant/40">
              <h2 className="text-headline-sm text-on-surface mb-4">Quick-Pick From Verified Listings</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {allProps.map((p) => {
                  const selected = compareIds.includes(p._id);
                  return (
                    <button
                      key={p._id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleCompare(p._id)}
                      className={`p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                        selected ? 'border-primary bg-primary-fixed/30' : 'border-outline-variant/40 bg-surface-container-low/50'
                      }`}
                    >
                      <div>
                        <div className="text-title-md text-on-surface">{p.name}</div>
                        <div className="text-body-sm text-on-surface-variant">{p.locality}, {p.city}</div>
                      </div>
                      <span className="material-symbols-outlined text-primary" aria-hidden="true">
                        {selected ? 'check_circle' : 'add_circle_outline'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : loading ? (
        <div className="h-96 rounded-2xl bg-surface-container-low animate-pulse" />
      ) : (
        <>
          {/* Mobile Stacked Comparison Cards */}
          <div className="md:hidden space-y-4">
            {compared.map((p) => {
              const minRent = p.rooms.length ? Math.min(...p.rooms.map((r) => r.rent)) : 0;
              const minDep = p.rooms.length ? Math.min(...p.rooms.map((r) => r.deposit)) : 0;
              const ams = Array.from(new Set(p.rooms.flatMap((r) => r.amenities || [])));
              return (
                <div key={p._id} className="rounded-2xl bg-surface-container-lowest border border-outline-variant/40 p-5 space-y-3 shadow-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/properties/${p._id}`} className="text-title-md text-on-surface font-bold">
                        {p.name}
                      </Link>
                      <p className="text-body-sm text-on-surface-variant">{p.locality}, {p.city}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleCompare(p._id)}
                      aria-label={`Remove ${p.name} from comparison`}
                      className="text-outline hover:text-error"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-body-sm bg-surface-container-low p-3 rounded-xl">
                    <div><span className="text-outline block">Monthly Rent</span><strong className="text-primary tabular-nums">{formatINR(minRent)}/mo</strong></div>
                    <div><span className="text-outline block">Deposit</span><strong className="tabular-nums">{formatINR(minDep)}</strong></div>
                    <div><span className="text-outline block">Category</span><strong className="uppercase">{p.type} • {p.gender}</strong></div>
                    <div><span className="text-outline block">Rating</span><strong>★ {p.rating ? p.rating.toFixed(1) : 'New'}</strong></div>
                  </div>
                  {ams.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {ams.map((a) => (
                        <span key={a} className="px-2 py-0.5 rounded bg-surface-container-low text-label-sm">{a}</span>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Link to={`/properties/${p._id}`} className="py-2 rounded-lg bg-secondary-container text-on-secondary text-label-md text-center">
                      ₹9 Visit
                    </Link>
                    <Link to={`/booking/${p._id}`} className="py-2 rounded-lg bg-primary text-on-primary text-label-md text-center">
                      Reserve
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Side-by-Side Comparison Matrix */}
          <div className="hidden md:block overflow-x-auto rounded-2xl bg-surface-container-lowest border border-outline-variant/40 shadow-sm">
          <table className="w-full min-w-[720px] text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant/40 bg-surface-container-low">
                <th className="p-5 text-label-md text-on-surface-variant w-56">Verified Student Residences</th>
                {compared.map((p) => (
                  <th key={p._id} className="p-5 align-top">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link to={`/properties/${p._id}`} className="text-title-md text-on-surface hover:text-primary">
                          {p.name}
                        </Link>
                        <p className="text-body-sm text-on-surface-variant font-normal">
                          {p.locality}, {p.city}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCompare(p._id)}
                        className="text-outline hover:text-error"
                        title="Remove"
                        aria-label={`Remove ${p.name} from comparison`}
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/30 text-body-md">
              <tr>
                <td className="p-4 font-semibold text-on-surface-variant">Starting Monthly Rent</td>
                {compared.map((p) => {
                  const minRent = p.rooms.length ? Math.min(...p.rooms.map((r) => r.rent)) : 0;
                  return (
                    <td key={p._id} className="p-4 font-bold text-primary text-title-md tabular-nums">
                      {formatINR(minRent)} / mo
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-on-surface-variant">Security Deposit</td>
                {compared.map((p) => {
                  const minDep = p.rooms.length ? Math.min(...p.rooms.map((r) => r.deposit)) : 0;
                  return (
                    <td key={p._id} className="p-4 tabular-nums font-semibold">
                      {formatINR(minDep)}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-on-surface-variant">Category &amp; Type</td>
                {compared.map((p) => (
                  <td key={p._id} className="p-4 uppercase text-label-md">
                    {p.type} • {p.gender}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-on-surface-variant">Room Options</td>
                {compared.map((p) => (
                  <td key={p._id} className="p-4 space-y-1">
                    {p.rooms.map((r) => (
                      <div key={r.type} className="text-body-sm">
                        <strong>{r.type}:</strong> {formatINR(r.rent)} ({r.available} left)
                      </div>
                    ))}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-on-surface-variant">Amenities</td>
                {compared.map((p) => {
                  const ams = Array.from(new Set(p.rooms.flatMap((r) => r.amenities || [])));
                  return (
                    <td key={p._id} className="p-4">
                      <div className="flex flex-wrap gap-1">
                        {ams.length ? (
                          ams.map((a) => (
                            <span key={a} className="px-2 py-0.5 rounded bg-surface-container-low text-label-sm">
                              {a}
                            </span>
                          ))
                        ) : (
                          <span className="text-body-sm text-outline">Standard</span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-on-surface-variant">Additional Charges</td>
                {compared.map((p) => (
                  <td key={p._id} className="p-4 text-body-sm">
                    {p.additionalCharges?.length
                      ? p.additionalCharges.map((c) => `${c.label}: ${formatINR(c.amount)}`).join(', ')
                      : 'None'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-on-surface-variant">Rating &amp; Verification</td>
                {compared.map((p) => (
                  <td key={p._id} className="p-4">
                    <span className="font-semibold">★ {p.rating ? p.rating.toFixed(1) : 'New'}</span>{' '}
                    {p.verifiedBadge && (
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed text-label-sm">
                        Verified
                      </span>
                    )}
                  </td>
                ))}
              </tr>
              <tr className="bg-surface-container-low/40">
                <td className="p-4 font-semibold text-on-surface-variant">Book Visit / Stay</td>
                {compared.map((p) => (
                  <td key={p._id} className="p-4">
                    <div className="flex flex-col gap-2">
                      <Link
                        to={`/properties/${p._id}`}
                        className="px-3 py-2 rounded-lg bg-secondary-container text-on-secondary text-label-md text-center"
                      >
                        Schedule ₹9 Visit
                      </Link>
                      <Link
                        to={`/booking/${p._id}`}
                        className="px-3 py-2 rounded-lg bg-primary text-on-primary text-label-md text-center"
                      >
                        Reserve Stay
                      </Link>
                    </div>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          </div>
        </>
      )}
    </div>
  );
}
