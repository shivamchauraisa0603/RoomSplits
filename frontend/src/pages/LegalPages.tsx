import React from 'react';
import { Link } from 'react-router-dom';
import { SeoHead } from '../components/SeoHead';

export function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12">
      <SeoHead
        title="Privacy Policy | Roomsplits — Verified Student Housing & Direct Owner Payment"
        description="Read how Roomsplits collects, protects, and uses account details, Email/Mobile OTPs, optional GPS location, owner KYC documents, and Cashfree platform payments."
        canonicalPath="/privacy-policy"
      />

      <article className="rounded-2xl bg-surface-container-lowest border border-outline-variant/40 shadow-lg p-6 sm:p-10 space-y-8">
        <header className="space-y-2 border-b border-outline-variant/30 pb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-label-sm uppercase tracking-wider">
            Legal &amp; Data Protection
          </div>
          <h1 className="text-headline-lg text-on-surface">Privacy Policy</h1>
          <p className="text-body-sm text-on-surface-variant">
            Last updated: December 7, 2026 • Applies to <strong>https://roomsplits.in</strong> and the Roomsplits PWA
          </p>
        </header>

        <section className="space-y-2.5 text-body-md text-on-surface-variant leading-relaxed">
          <h2 className="text-headline-sm text-on-surface">1. Overview</h2>
          <p>
            Roomsplits (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) operates a student accommodation discovery, ₹9 scheduled visit, and Verified Move-In Checklist &amp; Direct Owner Payment platform. We respect your privacy and process personal data in accordance with applicable Indian data protection laws (including the Digital Personal Data Protection Act, 2023).
          </p>
        </section>

        <section className="space-y-2.5 text-body-md text-on-surface-variant leading-relaxed">
          <h2 className="text-headline-sm text-on-surface">2. Information We Collect</h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              <strong className="text-on-surface">Account &amp; Profile Details:</strong> Name, email address and/or 10-digit mobile number, account role (Student or PG/Hostel Owner), and optional profile details (college, city, gender preference) provided during registration or profile updates.
            </li>
            <li>
              <strong className="text-on-surface">Optional Location Data:</strong> If you grant GPS permission or choose a campus/city manually, coordinates and city/locality labels are used solely to show nearby hostels and calculate distances. Coordinates are stored in your browser for convenience and are never sold to advertisers.
            </li>
            <li>
              <strong className="text-on-surface">Owner KYC &amp; Property Records:</strong> Property photos, room pricing, rules, government ID proofs (Aadhaar &amp; PAN), and owner verification photos submitted by hostel owners. Private KYC and agreement documents are stored with restricted access and served via time-limited signed URLs.
            </li>
            <li>
              <strong className="text-on-surface">Bookings, Inspections &amp; Disputes:</strong> Visit slot bookings, move-in/move-out checklist acknowledgements, inspection photos, reviews, and support ticket attachments used for tenancy management and fair deposit arbitration.
            </li>
            <li>
              <strong className="text-on-surface">Payment Metadata:</strong> Online platform booking fees and ₹9 visit shield payments are processed through PCI-DSS compliant payment gateways (Cashfree / Razorpay), while monthly rent and security deposits are transferred directly by students to the verified property owner&apos;s UPI/bank account with UTR receipt tracking. Roomsplits stores payment order IDs, UTR references, amounts, and statuses—we <strong>never store raw debit/credit card numbers, CVVs, or UPI PINs</strong>.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5 text-body-md text-on-surface-variant leading-relaxed">
          <h2 className="text-headline-sm text-on-surface">3. How We Use Your Data</h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>Deliver single-use 6-digit verification OTPs via email or SMS to authenticate your account securely.</li>
            <li>Verify PG/hostel listings, prevent fake brokerage or scam listings, and manage ₹9 visit confirmations.</li>
            <li>Maintain Verified Move-In Checklist &amp; Direct Owner Payment records, and Ombudsman dispute resolution.</li>
            <li>Send essential account notifications regarding visit confirmations, bookings, and support tickets.</li>
          </ul>
        </section>

        <section className="space-y-2.5 text-body-md text-on-surface-variant leading-relaxed">
          <h2 className="text-headline-sm text-on-surface">4. Third-Party Service Providers</h2>
          <p>
            To run Roomsplits reliably, strictly necessary data is processed through trusted infrastructure partners under secure HTTPS/TLS encryption:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li><strong className="text-on-surface">MongoDB Atlas &amp; Upstash Redis:</strong> Encrypted cloud database storage, OTP expiry caching, and session validation.</li>
            <li><strong className="text-on-surface">Brevo:</strong> Transactional delivery of 6-digit verification OTP emails.</li>
            <li><strong className="text-on-surface">Cashfree Payments / Razorpay:</strong> PCI-DSS compliant payment processing and refunds for platform visit &amp; booking confirmation fees.</li>
            <li><strong className="text-on-surface">Cloudinary:</strong> Hosting property galleries and private signed verification documents.</li>
            <li><strong className="text-on-surface">OpenStreetMap Nominatim:</strong> Converting permitted GPS coordinates into readable city/locality names.</li>
          </ul>
        </section>

        <section className="space-y-2.5 text-body-md text-on-surface-variant leading-relaxed">
          <h2 className="text-headline-sm text-on-surface">5. Cookies, Local Storage &amp; PWA</h2>
          <p>
            Roomsplits uses essential authentication tokens (`localStorage` access token and an `httpOnly` session refresh cookie) strictly to keep you signed in securely, along with local browser preferences for saved compare lists and location. Our Service Worker caches only static app assets for fast PWA loading and <strong>never caches private API or payment responses</strong>. We do not use third-party advertising trackers.
          </p>
        </section>

        <section className="space-y-2.5 text-body-md text-on-surface-variant leading-relaxed">
          <h2 className="text-headline-sm text-on-surface">6. Data Retention &amp; Your Rights</h2>
          <p>
            OTP codes expire automatically within 5 minutes. You may update your name, email, college, or city anytime on the{' '}
            <Link to="/support" className="text-primary font-semibold hover:underline">
              Support &amp; Profile
            </Link>{' '}
            page. You may also request access, correction, or deletion of your account data (subject to statutory transaction/audit record obligations) by opening a support ticket or emailing{' '}
            <a href="mailto:support@roomsplits.com" className="text-primary font-semibold hover:underline">
              support@roomsplits.com
            </a>
            .
          </p>
        </section>

        <footer className="pt-6 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-3 text-body-sm">
          <Link to="/" className="text-primary font-semibold hover:underline">
            ← Back to Explore PGs
          </Link>
          <Link to="/terms" className="text-primary font-semibold hover:underline">
            View Terms &amp; Refund Policy →
          </Link>
        </footer>
      </article>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12">
      <SeoHead
        title="Terms of Service & Refund Policy | Roomsplits"
        description="Roomsplits Terms of Service, ₹9 Anti-Scam Visit Shield refund rules, and Verified Move-In Checklist & Direct Owner Payment dispute guidelines."
        canonicalPath="/terms"
      />

      <article className="rounded-2xl bg-surface-container-lowest border border-outline-variant/40 shadow-lg p-6 sm:p-10 space-y-8">
        <header className="space-y-2 border-b border-outline-variant/30 pb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-fixed text-on-primary-fixed text-label-sm uppercase tracking-wider">
            Platform Terms &amp; Direct Payment Rules
          </div>
          <h1 className="text-headline-lg text-on-surface">Terms of Service &amp; Refund Policy</h1>
          <p className="text-body-sm text-on-surface-variant">
            Last updated: December 7, 2026 • Roomsplits (<strong>https://roomsplits.in</strong>)
          </p>
        </header>

        <section className="space-y-2.5 text-body-md text-on-surface-variant leading-relaxed">
          <h2 className="text-headline-sm text-on-surface">1. Eligibility &amp; Zero-Brokerage Marketplace</h2>
          <p>
            Roomsplits connects students directly with PG/hostel owners without brokerage fees. Owners must provide truthful pricing, room availability, rules, and authentic KYC/property documents before listings go live.
          </p>
        </section>

        <section className="space-y-2.5 text-body-md text-on-surface-variant leading-relaxed">
          <h2 className="text-headline-sm text-on-surface">2. ₹9 Visit Shield &amp; Cancellation / Refund Policy</h2>
          <ul className="list-disc pl-5 space-y-2">
            <li>
              Students pay a ₹9 anti-scam verification token to reserve a confirmed in-person inspection slot. A visit request is only forwarded to the owner once payment is verified.
            </li>
            <li>
              <strong className="text-on-surface">100% Refund on Host Cancellation:</strong> If an owner cancels or fails to honor a confirmed visit slot, the ₹9 visit fee is eligible for full refund to the original payment source via Cashfree / Razorpay (typically settled in 5–7 business days).
            </li>
            <li>
              Students may reschedule a visit slot in advance from the{' '}
              <Link to="/visits" className="text-primary font-semibold hover:underline">
                ₹9 Visits
              </Link>{' '}
              dashboard when alternate slots are available.
            </li>
          </ul>
        </section>

        <section className="space-y-2.5 text-body-md text-on-surface-variant leading-relaxed">
          <h2 className="text-headline-sm text-on-surface">3. Verified Move-In Checklist &amp; Direct Owner Payment</h2>
          <p>
            Rent and security deposits are paid directly by students to the verified property owner&apos;s UPI ID or bank account after booking confirmation, with UTR references and payment screenshots logged on Roomsplits alongside time-stamped move-in and move-out inspection checklists. Owners propose itemized settlements at move-out; students can approve or raise a formal dispute with photo/document evidence for review by the Roomsplits Governance Ombudsman.
          </p>
        </section>

        <section className="space-y-2.5 text-body-md text-on-surface-variant leading-relaxed">
          <h2 className="text-headline-sm text-on-surface">4. Contact &amp; Grievance Support</h2>
          <p>
            For booking issues, refund status, or account assistance, submit a ticket at{' '}
            <Link to="/support" className="text-primary font-semibold hover:underline">
              Support Center
            </Link>{' '}
            or email{' '}
            <a href="mailto:support@roomsplits.com" className="text-primary font-semibold hover:underline">
              support@roomsplits.com
            </a>
            .
          </p>
        </section>

        <footer className="pt-6 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-3 text-body-sm">
          <Link to="/" className="text-primary font-semibold hover:underline">
            ← Back to Explore PGs
          </Link>
          <Link to="/privacy-policy" className="text-primary font-semibold hover:underline">
            View Privacy Policy →
          </Link>
        </footer>
      </article>
    </div>
  );
}
