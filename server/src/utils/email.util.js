const { sendTransactionalEmail } = require('./otp.util');
const { getSignedUrl } = require('./cloudinary.util');
const { env } = require('../config/env');
const {
  OWNER_TERMS_TITLE,
  OWNER_TERMS_UPDATED,
  OWNER_TERMS_INTRO,
  OWNER_TERMS_SECTIONS,
  OWNER_TERMS_CLOSING,
} = require('../constants/ownerTerms');

const SEVEN_DAYS_SECONDS = 7 * 24 * 3600;

const escapeHtml = (val) =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatINR = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const maskAccount = (num) => {
  const s = String(num || '').trim();
  if (!s) return '—';
  return s.length > 4 ? `${'X'.repeat(s.length - 4)}${s.slice(-4)}` : s;
};

const sendPropertyApprovedEmail = async ({ ownerUser, ownerProfile, property, formattedProperty, reviewNote }) => {
  if (!ownerUser?.email) return { skipped: true, reason: 'no_owner_email' };

  const siteBase = (env.FRONTEND_URL || 'https://roomsplits.in').split(',')[0].trim().replace(/\/$/, '');
  const listingUrl = `${siteBase}/properties/${property._id}`;

  const ownerPhotoUrl = ownerProfile?.ownerPhotoPublicId
    ? getSignedUrl(ownerProfile.ownerPhotoPublicId, SEVEN_DAYS_SECONDS)
    : null;
  const aadhaarUrl = ownerProfile?.idDocumentPublicId
    ? getSignedUrl(ownerProfile.idDocumentPublicId, SEVEN_DAYS_SECONDS)
    : null;
  const panUrl = ownerProfile?.panDocumentPublicId
    ? getSignedUrl(ownerProfile.panDocumentPublicId, SEVEN_DAYS_SECONDS)
    : null;
  const govtPropertyDocUrl = property.govtDocumentPublicId
    ? getSignedUrl(property.govtDocumentPublicId, SEVEN_DAYS_SECONDS)
    : null;

  const photoUrls = (formattedProperty?.photoUrls || []).map((p) => p.url).filter(Boolean);
  const coords = property.location?.coordinates;
  const coordText = Array.isArray(coords) && coords.length === 2 ? `${coords[1]}, ${coords[0]}` : '—';
  const acceptedDateText = property.termsAcceptedAt
    ? new Date(property.termsAcceptedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

  const roomsHtml = (property.rooms || [])
    .map(
      (r) => `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;font-weight:600;">${escapeHtml(r.type)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${formatINR(r.rent)}/mo</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${formatINR(r.deposit)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${r.available} / ${r.capacity} beds</td>
          <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;font-size:12px;color:#475569;">${escapeHtml((r.amenities || []).join(', ') || '—')}</td>
        </tr>`,
    )
    .join('');

  const extraChargesHtml =
    property.additionalCharges && property.additionalCharges.length > 0
      ? `<p style="margin:8px 0 0;font-size:13px;color:#334155;"><strong>Additional Charges:</strong> ${property.additionalCharges
          .map((c) => `${escapeHtml(c.label)}: ${formatINR(c.amount)}`)
          .join(' • ')}</p>`
      : '';

  const photosHtml =
    photoUrls.length > 0
      ? `<div style="margin-top:12px;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#475569;margin-bottom:8px;">Property Photos (${photoUrls.length})</div>
          <div>
            ${photoUrls
              .slice(0, 6)
              .map(
                (url) =>
                  `<a href="${escapeHtml(url)}" target="_blank" style="display:inline-block;margin:0 8px 8px 0;"><img src="${escapeHtml(url)}" alt="Property photo" style="width:120px;height:86px;object-fit:cover;border-radius:8px;border:1px solid #cbd5e1;" /></a>`,
              )
              .join('')}
          </div>
        </div>`
      : '';

  const termsHtml = OWNER_TERMS_SECTIONS.map(
    (sec) => `
      <div style="margin-top:12px;">
        <h4 style="margin:0 0 6px;font-size:13px;color:#0f172a;">${escapeHtml(sec.heading)}</h4>
        ${sec.lead ? `<p style="margin:0 0 4px;font-size:12px;color:#334155;">${escapeHtml(sec.lead)}</p>` : ''}
        <ul style="margin:0;padding-left:18px;font-size:12px;color:#334155;line-height:1.55;">
          ${sec.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
        </ul>
      </div>`,
  ).join('');

  const subject = `Property Successfully Listed: ${property.name} is Now Live on RoomSplits`;

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:720px;margin:0 auto;padding:24px;background:#f8fafc;color:#0f172a;">
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
        <div style="background:#0037b0;color:#ffffff;padding:22px 24px;">
          <div style="font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:0.85;font-weight:700;">RoomSplits • Official Listing Confirmation</div>
          <h1 style="margin:6px 0 4px;font-size:22px;">Your Property is Successfully Listed!</h1>
          <p style="margin:0;font-size:14px;opacity:0.95;">Both your Owner KYC and <strong>${escapeHtml(property.name)}</strong> have been verified and approved by RoomSplits.</p>
        </div>

        <div style="padding:24px;space-y:20px;">
          <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:14px 16px;margin-bottom:20px;">
            <strong style="color:#065f46;">Status: LIVE &amp; VERIFIED</strong><br/>
            <span style="font-size:13px;color:#064e3b;">Students can now discover your property, book ₹9 visits, and submit room bookings.</span><br/>
            <a href="${escapeHtml(listingUrl)}" style="display:inline-block;margin-top:8px;padding:8px 14px;background:#0037b0;color:#ffffff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:700;">View Live Property Listing ↗</a>
          </div>

          <h2 style="font-size:16px;margin:0 0 10px;border-bottom:1px solid #e2e8f0;padding-bottom:6px;color:#0037b0;">1. Listed Property Summary</h2>
          <table style="width:100%;border-collapse:collapse;font-size:13px;color:#334155;margin-bottom:14px;">
            <tr><td style="padding:4px 0;width:170px;"><strong>Property Name:</strong></td><td>${escapeHtml(property.name)}</td></tr>
            <tr><td style="padding:4px 0;"><strong>Type &amp; Category:</strong></td><td>${escapeHtml(String(property.type).toUpperCase())} • ${escapeHtml(property.gender)}</td></tr>
            <tr><td style="padding:4px 0;"><strong>Address:</strong></td><td>${escapeHtml(property.address)}, ${escapeHtml(property.locality)}, ${escapeHtml(property.city)} - ${escapeHtml(property.pincode)}</td></tr>
            <tr><td style="padding:4px 0;"><strong>GPS Coordinates:</strong></td><td>${escapeHtml(coordText)}</td></tr>
            <tr><td style="padding:4px 0;"><strong>House Rules:</strong></td><td>${escapeHtml((property.rules || []).join(', ') || '—')}</td></tr>
            ${property.description ? `<tr><td style="padding:4px 0;vertical-align:top;"><strong>Description:</strong></td><td>${escapeHtml(property.description)}</td></tr>` : ''}
            ${reviewNote ? `<tr><td style="padding:4px 0;"><strong>Verification Note:</strong></td><td>${escapeHtml(reviewNote)}</td></tr>` : ''}
            ${govtPropertyDocUrl ? `<tr><td style="padding:4px 0;"><strong>Govt-Recognised Property Doc:</strong></td><td><a href="${escapeHtml(govtPropertyDocUrl)}" target="_blank" style="color:#0037b0;font-weight:700;">View Govt Property Paper (7-day link) ↗</a></td></tr>` : ''}
          </table>

          <table style="width:100%;border-collapse:collapse;font-size:13px;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
            <thead>
              <tr style="background:#f1f5f9;text-align:left;font-size:12px;text-transform:uppercase;color:#475569;">
                <th style="padding:8px 10px;">Room Type</th>
                <th style="padding:8px 10px;">Monthly Rent</th>
                <th style="padding:8px 10px;">Deposit</th>
                <th style="padding:8px 10px;">Availability</th>
                <th style="padding:8px 10px;">Amenities</th>
              </tr>
            </thead>
            <tbody>${roomsHtml}</tbody>
          </table>
          ${extraChargesHtml}
          ${photosHtml}

          <h2 style="font-size:16px;margin:24px 0 10px;border-bottom:1px solid #e2e8f0;padding-bottom:6px;color:#0037b0;">2. Verified Owner KYC &amp; Direct Payout Record</h2>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;">
            ${
              ownerPhotoUrl
                ? `<div style="margin-bottom:12px;"><img src="${escapeHtml(ownerPhotoUrl)}" alt="Verified Owner Photograph" style="width:88px;height:88px;object-fit:cover;border-radius:50%;border:2px solid #0037b0;" /><div style="font-size:11px;color:#475569;margin-top:4px;">Verified Owner Photograph</div></div>`
                : ''
            }
            <table style="width:100%;border-collapse:collapse;font-size:13px;color:#334155;">
              <tr><td style="padding:4px 0;width:170px;"><strong>Owner Name:</strong></td><td>${escapeHtml(ownerUser.name || '—')}</td></tr>
              <tr><td style="padding:4px 0;"><strong>Business / Group Name:</strong></td><td>${escapeHtml(ownerProfile?.businessName || '—')}</td></tr>
              <tr><td style="padding:4px 0;"><strong>Registered Email:</strong></td><td>${escapeHtml(ownerUser.email)}</td></tr>
              <tr><td style="padding:4px 0;"><strong>Mobile Number:</strong></td><td>${escapeHtml(ownerUser.mobile || '—')}</td></tr>
              <tr><td style="padding:4px 0;"><strong>KYC Status:</strong></td><td><strong style="color:#059669;">APPROVED</strong></td></tr>
              <tr><td style="padding:4px 0;"><strong>Direct Payout UPI ID:</strong></td><td style="font-family:monospace;">${escapeHtml(ownerProfile?.upiId || '—')}</td></tr>
              <tr><td style="padding:4px 0;"><strong>Bank Account:</strong></td><td>${escapeHtml(ownerProfile?.bankAccountHolder || '—')} (${escapeHtml(maskAccount(ownerProfile?.bankAccountNumber))} • IFSC ${escapeHtml(ownerProfile?.ifscCode || '—')})</td></tr>
            </table>
            <div style="margin-top:10px;font-size:12px;">
              <strong>Submitted KYC Documents (links valid 7 days):</strong><br/>
              ${aadhaarUrl ? `<a href="${escapeHtml(aadhaarUrl)}" target="_blank" style="color:#0037b0;margin-right:14px;">View Aadhaar Card ↗</a>` : ''}
              ${panUrl ? `<a href="${escapeHtml(panUrl)}" target="_blank" style="color:#0037b0;margin-right:14px;">View PAN Card ↗</a>` : ''}
              ${ownerPhotoUrl ? `<a href="${escapeHtml(ownerPhotoUrl)}" target="_blank" style="color:#0037b0;">View Owner Photo ↗</a>` : ''}
            </div>
          </div>

          <h2 style="font-size:16px;margin:24px 0 10px;border-bottom:1px solid #e2e8f0;padding-bottom:6px;color:#0037b0;">3. ${escapeHtml(OWNER_TERMS_TITLE)}</h2>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:16px;">
            <p style="margin:0 0 6px;font-size:12px;color:#475569;"><strong>${escapeHtml(OWNER_TERMS_UPDATED)}</strong> • Accepted by Owner on ${escapeHtml(acceptedDateText)}</p>
            <p style="margin:0 0 10px;font-size:12px;color:#334155;">${escapeHtml(OWNER_TERMS_INTRO)}</p>
            ${termsHtml}
            <p style="margin:14px 0 0;font-size:12px;font-weight:700;color:#0f172a;">${escapeHtml(OWNER_TERMS_CLOSING)}</p>
          </div>

          <p style="margin:20px 0 0;font-size:12px;color:#64748b;text-align:center;">
            Sent by RoomSplits (roomsplits@gmail.com) • https://roomsplits.in
          </p>
        </div>
      </div>
    </div>
  `;

  const text = [
    `RoomSplits — Your Property "${property.name}" is Successfully Listed!`,
    `Live URL: ${listingUrl}`,
    '',
    '=== LISTED PROPERTY DETAILS ===',
    `Name: ${property.name} (${String(property.type).toUpperCase()} / ${property.gender})`,
    `Address: ${property.address}, ${property.locality}, ${property.city} - ${property.pincode}`,
    `GPS: ${coordText}`,
    `Rooms: ${(property.rooms || []).map((r) => `${r.type}: ${formatINR(r.rent)}/mo, Deposit ${formatINR(r.deposit)}, ${r.available}/${r.capacity} beds`).join(' | ')}`,
    `Rules: ${(property.rules || []).join(', ') || '—'}`,
    govtPropertyDocUrl ? `Government-Recognised Property Document: ${govtPropertyDocUrl}` : '',
    '',
    '=== OWNER KYC & PAYOUT DETAILS ===',
    `Owner Name: ${ownerUser.name || '—'} | Email: ${ownerUser.email} | Mobile: ${ownerUser.mobile || '—'}`,
    `Business Name: ${ownerProfile?.businessName || '—'} | KYC Status: APPROVED`,
    `UPI ID: ${ownerProfile?.upiId || '—'} | Bank: ${ownerProfile?.bankAccountHolder || '—'} (${maskAccount(ownerProfile?.bankAccountNumber)}, IFSC ${ownerProfile?.ifscCode || '—'})`,
    ownerPhotoUrl ? `Owner Photo: ${ownerPhotoUrl}` : '',
    aadhaarUrl ? `Aadhaar Card: ${aadhaarUrl}` : '',
    panUrl ? `PAN Card: ${panUrl}` : '',
    '',
    `=== ${OWNER_TERMS_TITLE} (${OWNER_TERMS_UPDATED}) ===`,
    `Accepted on: ${acceptedDateText}`,
    OWNER_TERMS_INTRO,
    ...OWNER_TERMS_SECTIONS.flatMap((sec) => [
      '',
      sec.heading,
      ...(sec.lead ? [sec.lead] : []),
      ...sec.bullets.map((b) => `- ${b}`),
    ]),
    '',
    OWNER_TERMS_CLOSING,
  ]
    .filter(Boolean)
    .join('\n');

  return sendTransactionalEmail({
    to: ownerUser.email,
    subject,
    text,
    html,
  });
};

module.exports = { sendPropertyApprovedEmail };
