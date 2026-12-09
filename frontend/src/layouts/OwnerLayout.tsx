import React from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { RoomsplitsLogo } from '../components/RoomsplitsLogo';
import { SeoHead } from '../components/SeoHead';
import { SiteFooter } from '../components/SiteFooter';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';

export function OwnerLayout() {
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
      <SeoHead title="Owner Host Hub | Roomsplits" canonicalPath="/owner" noIndex />
      <header className="fixed top-0 left-0 right-0 z-50 bg-surface-container-lowest/95 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] border-b border-outline-variant/40 pt-safe">
        {/* Top Row: Brand + Location on left, Actions on right */}
        <div className="h-16 max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-10 flex items-center justify-between gap-1.5 sm:gap-3">
          <div className="flex items-center gap-1.5 sm:gap-4 min-w-0">
            <Link to="/owner" className="shrink-0" aria-label="Roomsplits Owner Host Hub">
              <RoomsplitsLogo badgeText="Host Hub" subtitle="Owner & Property Portal" />
            </Link>

            <button
              type="button"
              onClick={openLocationModal}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container border border-outline-variant/50 text-label-sm text-on-surface max-w-[84px] sm:max-w-[200px] min-w-0"
              title="Set or auto-fetch live location"
              aria-label={location ? `Current location: ${location.label}. Change location` : 'Set or auto-fetch live location'}
            >
              <span className="material-symbols-outlined text-primary text-[15px] shrink-0" aria-hidden="true">my_location</span>
              <span className="truncate">{location ? location.label : 'Location'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/owner/properties?new=1"
              aria-label="Add Property"
              className="h-8 sm:h-9 px-2 sm:px-3.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-label-sm sm:text-label-md flex items-center gap-1 transition-colors shadow-sm whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">add</span>
              <span className="hidden sm:inline">Add Property</span>
            </Link>
            <Link
              to="/"
              className="h-8 sm:h-9 px-2 sm:px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-label-sm sm:text-label-md text-on-surface flex items-center whitespace-nowrap"
            >
              <span className="sm:hidden">Explore</span>
              <span className="hidden sm:inline">Student View</span>
            </Link>
            {user ? (
              <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 border-l border-outline-variant/50">
                <div className="hidden md:flex flex-col text-right">
                  <span className="text-label-md text-on-surface font-semibold leading-tight">
                    {user.name || user.mobile || user.email || 'Owner'}
                  </span>
                  <span className="text-label-sm text-tertiary uppercase leading-tight">{user.role}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void logout().then(() => navigate('/login'))}
                  className="h-8 sm:h-9 px-2 sm:px-2.5 rounded-lg bg-surface-container-low hover:bg-error-container hover:text-on-error-container text-label-sm whitespace-nowrap"
                >
                  Logout
                </button>
              </div>
            ) : (
              <Link
                to="/login?role=owner"
                className="h-8 sm:h-9 px-2.5 sm:px-4 rounded-lg bg-secondary-container hover:bg-secondary text-on-secondary text-label-sm sm:text-label-md flex items-center whitespace-nowrap"
              >
                <span className="sm:hidden">Sign In</span>
                <span className="hidden sm:inline">Host Sign In</span>
              </Link>
            )}
          </div>
        </div>

        {/* Second Row: Clean Horizontal Navigation Strip (never overlaps buttons) */}
        <nav
          aria-label="Owner Portal Navigation"
          className="border-t border-outline-variant/30 bg-surface-container-lowest"
        >
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 py-1.5 flex items-center gap-1 overflow-x-auto">
            <NavLink to="/owner" end className={navLinkClass}>
              Overview &amp; Dashboard
            </NavLink>
            <NavLink to="/owner/properties" className={navLinkClass}>
              Properties &amp; Rooms
            </NavLink>
            <NavLink to="/owner/visits" className={navLinkClass}>
              Visit Requests
            </NavLink>
            <NavLink to="/owner/bookings" className={navLinkClass}>
              Bookings &amp; Tenancy
            </NavLink>
            <NavLink to="/owner/inspections" className={navLinkClass}>
              Inspections &amp; Vault
            </NavLink>
            <NavLink to="/owner/deposits" className={navLinkClass}>
              Settlement &amp; Payouts
            </NavLink>
            <NavLink to="/owner/verification" className={navLinkClass}>
              KYC &amp; Profile
            </NavLink>
          </div>
        </nav>
      </header>

      <main id="main-content" className="w-full pt-[106px] sm:pt-[112px] flex-1">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
          <Outlet />
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
