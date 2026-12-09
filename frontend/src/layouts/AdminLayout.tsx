import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { RoomsplitsLogo } from '../components/RoomsplitsLogo';
import { SeoHead } from '../components/SeoHead';
import { SiteFooter } from '../components/SiteFooter';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';

export function AdminLayout() {
  const { user, logout } = useAuth();
  const { location, openLocationModal } = useLocationContext();
  const navigate = useNavigate();

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? 'px-3.5 py-2 rounded-lg bg-primary-fixed/60 text-primary font-bold text-label-md whitespace-nowrap transition-colors'
      : 'px-3.5 py-2 rounded-lg text-label-md text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface whitespace-nowrap transition-colors';

  return (
    <div className="min-h-screen flex flex-col doodle-wallpaper text-on-surface overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-on-primary focus:text-label-md focus:shadow-lg"
      >
        Skip to main content
      </a>
      <SeoHead title="Governance & Trust Console | Roomsplits" canonicalPath="/admin" noIndex />
      <header className="fixed top-0 left-0 w-full z-50 bg-surface-container-lowest/95 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-outline-variant/40 pt-safe">
        {/* Top Row: Brand + Location on left, Status & Actions on right */}
        <div className="h-16 max-w-[1440px] mx-auto px-2.5 sm:px-6 lg:px-10 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <Link to="/admin" className="shrink-0" aria-label="Roomsplits Governance Console">
              <RoomsplitsLogo badgeText="Governance & Trust" />
            </Link>

            <button
              type="button"
              onClick={openLocationModal}
              aria-label={location ? `Current location: ${location.label}. Change location` : 'Set or auto-fetch live location'}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container border border-outline-variant/50 text-label-sm text-on-surface max-w-[180px]"
            >
              <span className="material-symbols-outlined text-primary text-[15px] shrink-0" aria-hidden="true">my_location</span>
              <span className="truncate">{location ? location.label : 'Set Location'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-surface-container-low rounded-lg">
              <span className="w-2 h-2 rounded-full bg-tertiary-container animate-pulse" aria-hidden="true" />
              <span className="text-label-sm text-on-surface-variant">
                Payment Rails: <strong className="text-tertiary">Healthy</strong>
              </span>
            </div>

            <Link
              to="/"
              className="h-9 px-2.5 sm:px-3 rounded-lg bg-surface-container-low text-label-sm sm:text-label-md text-on-surface-variant hover:text-on-surface flex items-center whitespace-nowrap"
            >
              Public Site
            </Link>

            {user?.role === 'admin' ? (
              <div className="flex items-center gap-2 pl-2 border-l border-outline-variant/40">
                <div className="text-right hidden sm:block">
                  <p className="text-label-md text-on-surface leading-tight">{user.name || user.email || 'Admin'}</p>
                  <p className="text-label-sm text-on-surface-variant">Ombudsman</p>
                </div>
                <button
                  type="button"
                  onClick={() => void logout().then(() => navigate('/admin/login'))}
                  className="h-9 px-2.5 rounded-lg bg-surface-container-low hover:bg-error-container hover:text-on-error-container text-label-sm whitespace-nowrap"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <Link
                to="/admin/login"
                className="h-9 px-3 rounded-lg bg-primary text-on-primary text-label-sm sm:text-label-md flex items-center whitespace-nowrap"
              >
                Admin Sign In
              </Link>
            )}
          </div>
        </div>

        {/* Second Row: Clean Horizontal Navigation Strip */}
        <nav
          aria-label="Admin Portal Navigation"
          className="border-t border-outline-variant/30 bg-surface-container-lowest"
        >
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-10 py-1.5 flex items-center gap-1 overflow-x-auto">
            <NavLink to="/admin" end className={navLinkClass}>
              Overview &amp; Metrics
            </NavLink>
            <NavLink to="/admin/verifications" className={navLinkClass}>
              Verification &amp; Moderation
            </NavLink>
            <NavLink to="/admin/disputes" className={navLinkClass}>
              Deposit Tribunal &amp; Disputes
            </NavLink>
            <NavLink to="/admin/payments" className={navLinkClass}>
              Payments &amp; Ops
            </NavLink>
            <NavLink to="/admin/audit-settings" className={navLinkClass}>
              Audit Logs &amp; Settings
            </NavLink>
          </div>
        </nav>
      </header>

      <main id="main-content" className="w-full pt-[106px] sm:pt-[112px] flex-1">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
          <Outlet />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
