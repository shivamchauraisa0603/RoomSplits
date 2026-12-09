import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { RoomsplitsLogo } from './RoomsplitsLogo';

const PAYMENT_REDIRECT_PARAMS = [
  'cf_order_id',
  'order_id',
  'payment_id',
  'razorpay_payment_id',
  'razorpay_order_id',
  'payment_status',
  'txStatus',
];

function isPaymentOrRedirectPage(pathname: string, search: string): boolean {
  if (pathname.startsWith('/booking')) return true;
  const params = new URLSearchParams(search);
  return PAYMENT_REDIRECT_PARAMS.some((key) => params.has(key));
}

const SOCIAL_LINKS = [
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/roomsplits?fqnt=d3V4ZWZldHVsNDV0',
    hoverClass: 'hover:text-[#E1306C] hover:border-[#E1306C]/40',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2Zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5Zm9.65 1.35a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4ZM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 1.8a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4Z" />
      </svg>
    ),
  },
  {
    name: 'X',
    href: 'https://x.com/roomsplits_in',
    hoverClass: 'hover:text-on-surface hover:border-on-surface/40',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    name: 'LinkedIn',
    href: 'https://www.linkedin.com/company/roomsplits/',
    hoverClass: 'hover:text-[#0A66C2] hover:border-[#0A66C2]/40',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
      </svg>
    ),
  },
] as const;

export function SiteFooter({ hasMobileTabBar = false }: { hasMobileTabBar?: boolean }) {
  const { pathname, search } = useLocation();

  if (isPaymentOrRedirectPage(pathname, search)) {
    return null;
  }

  return (
    <footer
      className={`bg-surface-container-low border-t border-outline-variant/40 mt-12 ${
        hasMobileTabBar ? 'pb-24 lg:pb-0' : 'pb-safe'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5">
            <RoomsplitsLogo compact badgeText="Zero Brokerage" />
          </div>
          <p className="text-body-sm text-on-surface-variant mt-2">
            Verified student PGs &amp; hostels, ₹9 scheduled inspections, and Verified Move-In Checklist &amp; Direct Owner Payment.
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-4">
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-4 text-label-md text-on-surface-variant">
            <Link to="/" className="hover:text-primary">Explore PGs</Link>
            <Link to="/compare" className="hover:text-primary">Compare</Link>
            <Link to="/owner" className="hover:text-primary">Host Hub</Link>
            <Link to="/privacy-policy" className="hover:text-primary">Privacy Policy</Link>
            <Link to="/terms" className="hover:text-primary">Terms &amp; Refunds</Link>
            <Link to="/admin/login" className="hover:text-primary">Governance Console</Link>
          </nav>

          <div className="flex items-center gap-2.5" aria-label="Roomsplits social media links">
            <span className="text-label-sm text-on-surface-variant">Connect with us:</span>
            {SOCIAL_LINKS.map((item) => (
              <a
                key={item.name}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Roomsplits on ${item.name}`}
                title={`Roomsplits on ${item.name}`}
                className={`w-9 h-9 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-on-surface-variant flex items-center justify-center shadow-sm transition-colors ${item.hoverClass}`}
              >
                {item.icon}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
