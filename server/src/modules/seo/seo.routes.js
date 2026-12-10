const { Router } = require('express');
const mongoose = require('mongoose');
const cloudinary = require('../../config/cloudinary');
const { Property } = require('../../models/Property.model');
const { VerificationStatus } = require('../../constants/status');
const { getSignedUrl } = require('../../utils/cloudinary.util');

const SITE_URL = 'https://www.roomsplits.in';
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.jpg?v=2`;

const escapeHtml = (val) =>
  String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const safeJsonLd = (data) => JSON.stringify(data).replace(/</g, '\\u003c');

const resolvePhotoUrl = (publicId) => {
  if (!publicId) return DEFAULT_OG_IMAGE;
  if (publicId.startsWith('http://') || publicId.startsWith('https://')) {
    return publicId;
  }
  if (publicId.startsWith('local:')) {
    return DEFAULT_OG_IMAGE;
  }
  return cloudinary.url(publicId, { secure: true, quality: 'auto', fetch_format: 'auto' }) || getSignedUrl(publicId) || DEFAULT_OG_IMAGE;
};

const renderHtmlDocument = ({ title, description, canonical, ogImage, ogType = 'website', noIndex = false, jsonLd, bodyHtml }) => `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="${noIndex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1'}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta property="og:type" content="${escapeHtml(ogType)}" />
    <meta property="og:site_name" content="Roomsplits" />
    <meta property="og:locale" content="en_IN" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${escapeHtml(ogImage || DEFAULT_OG_IMAGE)}" />
    <meta property="og:image:secure_url" content="${escapeHtml(ogImage || DEFAULT_OG_IMAGE)}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${escapeHtml(ogImage || DEFAULT_OG_IMAGE)}" />
    <link rel="icon" href="${SITE_URL}/favicon.ico" sizes="48x48" />
    <link rel="icon" type="image/svg+xml" href="${SITE_URL}/favicon.svg" />
    <link rel="icon" type="image/png" sizes="48x48" href="${SITE_URL}/icons/favicon-48.png" />
    <link rel="icon" type="image/png" sizes="96x96" href="${SITE_URL}/icons/favicon-96.png" />
    <link rel="icon" type="image/png" sizes="192x192" href="${SITE_URL}/icons/icon-192.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="${SITE_URL}/icons/apple-touch-icon.png" />
    ${jsonLd ? `<script type="application/ld+json">${safeJsonLd(jsonLd)}</script>` : ''}
  </head>
  <body>
    <main>${bodyHtml}</main>
  </body>
</html>`;

const sitemapHandler = async (_req, res, next) => {
  try {
    const props = await Property.find({
      isPublished: true,
      verificationStatus: VerificationStatus.APPROVED,
      isDeleted: false,
    })
      .select('_id city updatedAt')
      .sort({ updatedAt: -1 })
      .limit(1000)
      .lean();

    const cities = Array.from(
      new Set(props.map((p) => (p.city || '').trim()).filter(Boolean)),
    );

    const urls = [
      { loc: `${SITE_URL}/`, changefreq: 'daily', priority: '1.0' },
      { loc: `${SITE_URL}/compare`, changefreq: 'weekly', priority: '0.7' },
      { loc: `${SITE_URL}/support`, changefreq: 'monthly', priority: '0.6' },
      { loc: `${SITE_URL}/privacy-policy`, changefreq: 'monthly', priority: '0.5' },
      { loc: `${SITE_URL}/terms`, changefreq: 'monthly', priority: '0.5' },
      ...cities.map((city) => ({
        loc: `${SITE_URL}/?city=${encodeURIComponent(city)}`,
        changefreq: 'daily',
        priority: '0.8',
      })),
      ...props.map((p) => ({
        loc: `${SITE_URL}/properties/${p._id}`,
        lastmod: p.updatedAt ? new Date(p.updatedAt).toISOString() : undefined,
        changefreq: 'daily',
        priority: '0.9',
      })),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u) =>
          `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
      )
      .join('\n')}\n</urlset>`;

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.status(200).send(xml);
  } catch (err) {
    next(err);
  }
};

const seoRouter = Router();

seoRouter.get('/home', async (req, res, next) => {
  try {
    const city = typeof req.query.city === 'string' ? req.query.city.trim() : '';
    const filter = {
      isPublished: true,
      verificationStatus: VerificationStatus.APPROVED,
      isDeleted: false,
      ...(city ? { city: new RegExp(city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') } : {}),
    };

    const props = await Property.find(filter)
      .select('_id name type gender city locality rooms rating reviewCount verifiedBadge')
      .sort({ createdAt: -1 })
      .limit(24)
      .lean();

    const title = city
      ? `Verified Student PGs & Hostels in ${city} | Zero Brokerage — Roomsplits`
      : 'Roomsplits — Verified Student PGs & Hostels Near Campus | Zero Brokerage';
    const description = city
      ? `Browse verified boys, girls & co-ed PGs and student hostels in ${city}. Zero brokerage, transparent room rents, ₹9 visit shield, and verified move-in checklist & direct owner payment.`
      : 'Find verified student PGs & hostels across India with zero brokerage. Book ₹9 in-person inspections, compare transparent rents, and protect security deposits.';
    const canonical = city ? `${SITE_URL}/?city=${encodeURIComponent(city)}` : `${SITE_URL}/`;

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          name: 'Roomsplits',
          url: SITE_URL,
          potentialAction: {
            '@type': 'SearchAction',
            target: `${SITE_URL}/?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        },
        {
          '@type': 'ItemList',
          name: title,
          itemListElement: props.map((p, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            url: `${SITE_URL}/properties/${p._id}`,
            name: `${p.name} — ${p.locality}, ${p.city}`,
          })),
        },
      ],
    };

    const itemsHtml = props
      .map((p) => {
        const minRent = p.rooms && p.rooms.length ? Math.min(...p.rooms.map((r) => r.rent || 0)) : 0;
        return `<article><h2><a href="${SITE_URL}/properties/${p._id}">${escapeHtml(p.name)}</a></h2><p>${escapeHtml(
          `${String(p.type || 'pg').toUpperCase()} • ${p.gender} • ${p.locality}, ${p.city}${minRent ? ` • From ₹${minRent}/month` : ''}`,
        )}</p></article>`;
      })
      .join('');

    const html = renderHtmlDocument({
      title,
      description,
      canonical,
      ogImage: DEFAULT_OG_IMAGE,
      jsonLd,
      bodyHtml: `<h1>${escapeHtml(title)}</h1><p>${escapeHtml(description)}</p><section>${itemsHtml}</section>`,
    });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).send(html);
  } catch (err) {
    next(err);
  }
});

seoRouter.get('/property/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      res.status(404).setHeader('Content-Type', 'text/html; charset=utf-8').send(
        renderHtmlDocument({
          title: 'Property Not Found | Roomsplits',
          description: 'Explore verified student PGs and hostels with zero brokerage on Roomsplits.',
          canonical: `${SITE_URL}/`,
          noIndex: true,
          bodyHtml: '<h1>Property not found</h1><p><a href="https://roomsplits.in/">Browse all accommodations</a></p>',
        }),
      );
      return;
    }

    const prop = await Property.findOne({
      _id: id,
      isPublished: true,
      verificationStatus: VerificationStatus.APPROVED,
      isDeleted: false,
    }).lean();

    if (!prop) {
      res.status(404).setHeader('Content-Type', 'text/html; charset=utf-8').send(
        renderHtmlDocument({
          title: 'Listing Unavailable | Roomsplits',
          description: 'Browse verified student PGs and hostels across India on Roomsplits.',
          canonical: `${SITE_URL}/`,
          noIndex: true,
          bodyHtml: '<h1>Listing unavailable</h1><p><a href="https://roomsplits.in/">Explore verified PGs</a></p>',
        }),
      );
      return;
    }

    const minRent = prop.rooms && prop.rooms.length ? Math.min(...prop.rooms.map((r) => r.rent || 0)) : 0;
    const maxRent = prop.rooms && prop.rooms.length ? Math.max(...prop.rooms.map((r) => r.rent || 0)) : 0;
    const coverImage = prop.photos && prop.photos[0] ? resolvePhotoUrl(prop.photos[0]) : DEFAULT_OG_IMAGE;
    const genderLabel = prop.gender === 'male' ? 'Boys' : prop.gender === 'female' ? 'Girls' : 'Co-ed';
    const typeLabel = prop.type === 'hostel' ? 'Hostel' : 'PG';
    const canonical = `${SITE_URL}/properties/${prop._id}`;
    const title = `${prop.name} in ${prop.locality}, ${prop.city}${minRent ? ` — From ₹${minRent}/mo` : ''} | Roomsplits`;
    const description =
      prop.description && prop.description.trim().length > 20
        ? `${prop.description.trim().slice(0, 145)} Book ₹9 verified tour on Roomsplits.`
        : `${genderLabel} ${typeLabel} in ${prop.locality}, ${prop.city}. Starting at ₹${minRent}/month with zero brokerage, ₹9 in-person inspection, and verified move-in checklist & direct owner payment.`;

    const jsonLd = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Hostel',
          name: prop.name,
          description,
          url: canonical,
          image: coverImage,
          priceRange: minRent ? `₹${minRent} - ₹${maxRent || minRent}/month` : undefined,
          address: {
            '@type': 'PostalAddress',
            streetAddress: prop.address,
            addressLocality: prop.locality,
            addressRegion: prop.city,
            postalCode: prop.pincode,
            addressCountry: 'IN',
          },
          ...(prop.location && Array.isArray(prop.location.coordinates) && prop.location.coordinates.length === 2
            ? {
                geo: {
                  '@type': 'GeoCoordinates',
                  latitude: prop.location.coordinates[1],
                  longitude: prop.location.coordinates[0],
                },
              }
            : {}),
          ...(prop.reviewCount > 0 && prop.rating > 0
            ? {
                aggregateRating: {
                  '@type': 'AggregateRating',
                  ratingValue: Number(prop.rating.toFixed(1)),
                  reviewCount: prop.reviewCount,
                },
              }
            : {}),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Explore PGs', item: `${SITE_URL}/` },
            {
              '@type': 'ListItem',
              position: 2,
              name: prop.city,
              item: `${SITE_URL}/?city=${encodeURIComponent(prop.city)}`,
            },
            { '@type': 'ListItem', position: 3, name: prop.name, item: canonical },
          ],
        },
      ],
    };

    const roomsHtml = (prop.rooms || [])
      .map((r) => `<li>${escapeHtml(r.type)}: ₹${r.rent}/mo (Deposit ₹${r.deposit}, ${r.available} beds left)</li>`)
      .join('');

    const html = renderHtmlDocument({
      title,
      description,
      canonical,
      ogImage: coverImage,
      ogType: 'article',
      jsonLd,
      bodyHtml: `<h1>${escapeHtml(prop.name)}</h1><p>${escapeHtml(
        `${genderLabel} ${typeLabel} • ${prop.address}, ${prop.locality}, ${prop.city} - ${prop.pincode}`,
      )}</p><p>${escapeHtml(description)}</p><ul>${roomsHtml}</ul>`,
    });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.status(200).send(html);
  } catch (err) {
    next(err);
  }
});

module.exports = { seoRouter, sitemapHandler };
