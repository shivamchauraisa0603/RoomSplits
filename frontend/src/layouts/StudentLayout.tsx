import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { RoomsplitsLogo } from '../components/RoomsplitsLogo';
import { SiteFooter } from '../components/SiteFooter';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';
import { usersApi } from '../lib/api';
import type { NotificationItem } from '../types/api';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function StudentLayout() {
  const { user, compareIds, logout } = useAuth();
  const { location, openLocationModal } = useLocationContext();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    usersApi
      .getNotifications({ limit: 8 })
      .then((res) => setNotifications(res.items))
      .catch(() => {});
  }, [user]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/${quickQuery.trim() ? `?q=${encodeURIComponent(quickQuery.trim())}` : ''}`);
  };

  const handleMarkRead = async (id: string) => {
    try {
      await usersApi.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    } catch {
      // Ignore
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? 'px-3.5 py-2 rounded-xl bg-primary text-on-primary font-extrabold text-label-md shadow-sm transition-all flex items-center gap-1.5 whitespace-nowrap'
      : 'px-3.5 py-2 rounded-xl bg-surface-container-low hover:bg-primary-fixed/40 border border-outline-variant/50 hover:border-primary/40 text-on-surface hover:text-primary font-bold text-label-md transition-all flex items-center gap-1.5 whitespace-nowrap';

  const mobileTabClass = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? 'flex flex-col items-center justify-center py-1.5 px-1 mx-0.5 my-1 rounded-xl bg-primary-fixed/80 text-primary font-extrabold shadow-sm transition-all'
      : 'flex flex-col items-center justify-center py-1.5 px-1 mx-0.5 my-1 rounded-xl text-on-surface font-bold hover:bg-surface-container-low transition-all';

  return (
    <div className="min-h-screen flex flex-col doodle-wallpaper text-on-surface overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[200] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-primary focus:text-on-primary focus:text-label-md focus:shadow-lg"
      >
        Skip to main content
      </a>
      <header className="fixed top-0 w-full z-50 bg-surface-container-lowest/95 backdrop-blur-xl border-b border-outline-variant/40 pt-safe">
        <div className="h-16 sm:h-20 max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-10 flex items-center justify-between gap-1.5 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <Link to="/" className="shrink-0" aria-label="Roomsplits Home">
              <RoomsplitsLogo subtitle="Student Housing" />
            </Link>

            {/* Live Location Pill */}
            <button
              type="button"
              onClick={openLocationModal}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container border border-outline-variant/50 text-label-sm sm:text-label-md text-on-surface transition-colors max-w-[92px] sm:max-w-[160px] min-w-0"
              title="Set or auto-fetch live location"
              aria-label={location ? `Current location: ${location.label}. Change location` : 'Set or auto-fetch live location'}
            >
              <span className="material-symbols-outlined text-primary text-[16px] shrink-0" aria-hidden="true">
                {location?.source === 'gps' ? 'my_location' : 'location_on'}
              </span>
              <span className="truncate">{location ? location.label : 'Set Location'}</span>
            </button>

            <form
              onSubmit={handleQuickSearch}
              role="search"
              aria-label="Quick property search"
              className="hidden 2xl:flex items-center bg-surface-container-low border border-outline-variant/60 rounded-lg px-3 py-1.5 w-48"
            >
              <span className="material-symbols-outlined text-outline text-[18px] mr-2" aria-hidden="true">search</span>
              <input
                id="header-quick-search"
                name="quickQuery"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                aria-label="Quick search by campus, city or PG"
                className="bg-transparent w-full text-on-surface text-body-sm placeholder:text-outline focus:outline-none"
                placeholder="Campus, city or PG..."
                type="text"
              />
            </form>
          </div>

          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex flex-1 justify-center items-center gap-1.5 min-w-0 overflow-x-auto"
          >
            <NavLink to="/" end className={navLinkClass}>
              Explore PGs
            </NavLink>
            <NavLink to="/compare" className={navLinkClass}>
              {({ isActive }) => (
                <>
                  <span>Compare</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-label-sm font-extrabold ${
                      isActive ? 'bg-on-primary text-primary' : 'bg-primary-fixed text-primary'
                    }`}
                  >
                    {compareIds.length}
                  </span>
                </>
              )}
            </NavLink>
            <NavLink to="/visits" className={navLinkClass}>
              {({ isActive }) => (
                <>
                  <span>₹9 Visits</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-label-sm font-extrabold ${
                      isActive
                        ? 'bg-secondary-container text-on-secondary'
                        : 'bg-secondary-fixed text-on-secondary-fixed-variant'
                    }`}
                  >
                    Live
                  </span>
                </>
              )}
            </NavLink>
            <NavLink to="/tenancy" className={navLinkClass}>
              My Tenancy &amp; Checklists
            </NavLink>
            <NavLink to="/support" className={navLinkClass}>
              Support
            </NavLink>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <Link
              to={user?.role === 'owner' ? '/owner' : user?.role === 'admin' ? '/admin' : '/owner'}
              className="hidden sm:inline-flex items-center px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant hover:bg-surface-container-high text-label-md text-on-surface transition-colors shadow-sm"
            >
              {user?.role === 'admin' ? 'Admin Console' : 'Host Portal'}
            </Link>

            {user && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high transition-colors relative"
                  aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
                  aria-expanded={notifOpen}
                  aria-haspopup="true"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">notifications</span>
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-secondary-container ring-2 ring-surface" aria-hidden="true" />
                  )}
                </button>
                {notifOpen && (
                  <div className="fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-16 sm:top-auto sm:mt-2 sm:w-80 rounded-xl bg-surface-container-lowest border border-outline-variant/50 shadow-xl p-3 z-50">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-outline-variant/30">
                      <span className="text-label-md text-on-surface">Notifications</span>
                      <span className="text-label-sm text-primary">{unreadCount} unread</span>
                    </div>
                    <div className="max-h-72 overflow-y-auto flex flex-col gap-2">
                      {notifications.length === 0 ? (
                        <p className="text-body-sm text-on-surface-variant py-4 text-center">No notifications yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n._id}
                            type="button"
                            onClick={() => void handleMarkRead(n._id)}
                            className={`text-left p-2.5 rounded-lg transition-colors ${
                              n.isRead ? 'bg-surface-container-low/50 opacity-75' : 'bg-surface-container-low'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-label-md text-on-surface">{n.title}</span>
                              {!n.isRead && <span className="w-2 h-2 rounded-full bg-primary shrink-0" />}
                            </div>
                            <p className="text-body-sm text-on-surface-variant mt-0.5">{n.body}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {user ? (
              <div className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 border-l border-outline-variant/60">
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center shadow-sm" aria-hidden="true">
                  <span className="material-symbols-outlined text-on-primary text-[18px]" aria-hidden="true">person</span>
                </div>
                <div className="hidden md:flex flex-col text-left">
                  <span className="text-label-md font-semibold text-on-surface leading-tight">
                    {user.name || user.mobile || user.email || 'Account'}
                  </span>
                  <span className="text-label-sm text-tertiary flex items-center gap-0.5 leading-tight uppercase">
                    <span className="material-symbols-outlined text-[12px]" aria-hidden="true">verified_user</span>
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void logout().then(() => navigate('/'))}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-container-low hover:bg-error-container hover:text-on-error-container text-label-sm transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  to="/login"
                  className="px-2.5 sm:px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm sm:text-label-md hover:bg-primary-container transition-colors shadow-sm whitespace-nowrap"
                >
                  Sign In
                </Link>
                <Link
                  to="/admin/login"
                  className="hidden md:inline-flex px-3 py-2 rounded-lg bg-surface-container-low text-on-surface-variant hover:text-on-surface text-label-md transition-colors"
                >
                  Admin
                </Link>
              </div>
            )}

            {/* Mobile extra drawer toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((m) => !m)}
              className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center bg-surface-container-low text-on-surface"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-quick-drawer"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                {mobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile quick drawer */}
        {mobileMenuOpen && (
          <div
            id="mobile-quick-drawer"
            className="lg:hidden border-t border-outline-variant/30 bg-surface-container-lowest px-4 py-3 space-y-2.5 shadow-lg"
          >
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-label-md font-bold text-on-surface flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">explore</span>
                Explore PGs
              </Link>
              <Link
                to="/compare"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-label-md font-bold text-on-surface flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">compare_arrows</span>
                Compare ({compareIds.length})
              </Link>
              <Link
                to="/visits"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-label-md font-bold text-on-surface flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-secondary text-[18px]" aria-hidden="true">calendar_month</span>
                ₹9 Visits Live
              </Link>
              <Link
                to="/tenancy"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-label-md font-bold text-on-surface flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-tertiary text-[18px]" aria-hidden="true">shield_lock</span>
                My Tenancy
              </Link>
              <Link
                to="/support"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-label-md font-bold text-on-surface flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">support_agent</span>
                Support
              </Link>
              <Link
                to="/owner"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-label-md font-bold text-on-surface flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">home_work</span>
                Host Portal
              </Link>
            </div>
            <Link
              to="/admin/login"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/40 text-label-md font-bold text-on-surface flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">gavel</span>
              Admin Console
            </Link>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                openLocationModal();
              }}
              className="w-full px-3 py-2.5 rounded-xl bg-primary-fixed/40 text-primary text-label-md flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">my_location</span>
              Auto-Fetch Live GPS Location
            </button>
            {installPrompt && (
              <button
                type="button"
                onClick={async () => {
                  setMobileMenuOpen(false);
                  await installPrompt.prompt();
                  await installPrompt.userChoice;
                  setInstallPrompt(null);
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-[#131829] text-white text-label-md flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">install_mobile</span>
                Install Roomsplits App
              </button>
            )}
          </div>
        )}
      </header>

      <main id="main-content" className="w-full pt-16 sm:pt-20 flex-1">
        <Outlet />
      </main>

      <SiteFooter hasMobileTabBar />

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface-container-lowest/98 backdrop-blur-lg border-t-2 border-primary/20 grid grid-cols-5 px-1 pb-safe shadow-[0_-4px_18px_rgba(19,27,46,0.10)]"
      >
        <NavLink to="/" end className={mobileTabClass}>
          {({ isActive }) => (
            <>
              <span className={`material-symbols-outlined text-[22px] ${isActive ? 'material-symbols-filled' : ''}`} aria-hidden="true">explore</span>
              <span className="text-[11px] font-bold tracking-tight mt-0.5">Explore</span>
            </>
          )}
        </NavLink>
        <NavLink to="/compare" className={mobileTabClass}>
          {({ isActive }) => (
            <>
              <span className={`material-symbols-outlined text-[22px] ${isActive ? 'material-symbols-filled' : ''}`} aria-hidden="true">compare_arrows</span>
              <span className="text-[11px] font-bold tracking-tight mt-0.5">Compare ({compareIds.length})</span>
            </>
          )}
        </NavLink>
        <NavLink to="/visits" className={mobileTabClass}>
          {({ isActive }) => (
            <>
              <span className={`material-symbols-outlined text-[22px] ${isActive ? 'material-symbols-filled' : ''}`} aria-hidden="true">calendar_month</span>
              <span className="text-[11px] font-bold tracking-tight mt-0.5">₹9 Visits</span>
            </>
          )}
        </NavLink>
        <NavLink to="/tenancy" className={mobileTabClass}>
          {({ isActive }) => (
            <>
              <span className={`material-symbols-outlined text-[22px] ${isActive ? 'material-symbols-filled' : ''}`} aria-hidden="true">shield_lock</span>
              <span className="text-[11px] font-bold tracking-tight mt-0.5">Tenancy</span>
            </>
          )}
        </NavLink>
        <NavLink to="/support" className={mobileTabClass}>
          {({ isActive }) => (
            <>
              <span className={`material-symbols-outlined text-[22px] ${isActive ? 'material-symbols-filled' : ''}`} aria-hidden="true">support_agent</span>
              <span className="text-[11px] font-bold tracking-tight mt-0.5">Support</span>
            </>
          )}
        </NavLink>
      </nav>
    </div>
  );
}
