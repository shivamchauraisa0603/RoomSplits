export const OWNER_TERMS_VERSION = '2026-12-10';
export const OWNER_TERMS_TITLE = 'RoomSplits – Owner Terms & Conditions';
export const OWNER_TERMS_UPDATED = 'Last Updated: 10 December 2026';
export const OWNER_TERMS_INTRO =
  'By registering as a Property Owner, Hostel Owner, or PG Owner on RoomSplits, you agree to the following Terms & Conditions.';

export interface OwnerTermsSection {
  heading: string;
  lead?: string;
  bullets: string[];
}

export const OWNER_TERMS_SECTIONS: OwnerTermsSection[] = [
  {
    heading: '1. Accurate Property Information',
    bullets: [
      'The owner must provide correct and complete information about the property.',
      'All photographs, room details, rent, facilities, food services, and other amenities must be genuine and accurate.',
      'The owner must not upload misleading information or fake photographs.',
      'Any changes in rent, availability, facilities, or property details must be updated on RoomSplits.',
    ],
  },
  {
    heading: '2. Ownership and Authorization',
    bullets: [
      'The person registering the property must be its legal owner or an authorized representative.',
      'The owner must provide valid identity and property-related documents whenever requested.',
      'The owner is responsible for ensuring they have the legal right and authorization to list and offer the property for accommodation.',
    ],
  },
  {
    heading: '3. Transparent Pricing',
    bullets: [
      'The owner must clearly mention monthly rent, security deposit, maintenance charges, electricity charges, food charges, and any other applicable fees.',
      'No hidden charges or unexpected fees may be imposed on students.',
      'Any changes to the agreed charges must be communicated to students before they take effect.',
    ],
  },
  {
    heading: '4. Security Deposit and Payments',
    bullets: [
      'The owner agrees to follow the payment process established by RoomSplits.',
      'Where payments are collected through RoomSplits, the owner must not demand duplicate payment for an amount already paid.',
      'Security deposit terms, including amount, deductions, and refund conditions, must be clearly disclosed before booking.',
      'The owner must refund the security deposit according to the agreed terms and applicable laws.',
      'Any deduction from the security deposit must have a valid reason and supporting evidence.',
      "The owner must not unfairly withhold a student's security deposit.",
    ],
  },
  {
    heading: '5. Property Visits and Bookings',
    bullets: [
      'The owner agrees to cooperate with students who book property visits through RoomSplits.',
      'The owner must provide accurate property availability and visit timings.',
      'A visit-booking fee paid by a student to RoomSplits is not automatically a property booking fee or security deposit.',
      'The owner must not misrepresent a visit booking as a confirmed accommodation booking.',
    ],
  },
  {
    heading: '6. Student Safety and Accommodation',
    bullets: [
      'The owner must provide a reasonably safe, hygienic, and habitable accommodation environment.',
      'Basic facilities advertised on RoomSplits must be available to residents.',
      'The owner must follow applicable safety, fire, sanitation, and local accommodation regulations.',
      'The owner must not discriminate against students unlawfully.',
      "The owner must respect students' privacy and must not enter occupied rooms without appropriate notice or a genuine emergency, subject to applicable law and agreed house rules.",
    ],
  },
  {
    heading: '7. Prohibition of Illegal Activities and Legal Responsibility',
    bullets: [
      'The owner is responsible for ensuring that the hostel or PG premises are not knowingly used for illegal activities.',
      'The owner must take reasonable steps to prevent and address unlawful activities, including criminal activities, harassment, exploitation, possession or distribution of prohibited substances, and other activities prohibited under applicable Indian laws.',
      'The owner must ensure that their employees and staff do not engage in illegal activities within the property.',
      'If any illegal activity is discovered or reported, the owner must take appropriate action and notify the relevant authorities whenever required by law.',
      'The owner must cooperate with lawful investigations and provide necessary information to the appropriate authorities.',
      'RoomSplits shall not be responsible for independently monitoring or controlling activities taking place inside the hostel or PG premises.',
      'The owner acknowledges that any liability arising from their own unlawful conduct, negligence, or failure to fulfil legal obligations will be determined under applicable law.',
      'RoomSplits reserves the right to suspend or remove a property listing if credible reports of serious illegal activities or safety violations are received.',
    ],
  },
  {
    heading: '8. Respectful Conduct',
    bullets: [
      'The owner and their staff must treat students respectfully.',
      'Harassment, threats, intimidation, abusive behaviour, and unfair treatment are prohibited.',
      'The owner must address genuine student complaints appropriately.',
      'Students must not be subjected to unreasonable restrictions beyond the disclosed and legally permissible property rules.',
    ],
  },
  {
    heading: '9. Cancellation and Refund Policy',
    bullets: [
      'The owner must clearly communicate cancellation rules before accepting a booking.',
      'Refunds must be processed according to the agreed booking policy.',
      'The owner must not cancel a confirmed booking without a valid reason.',
      'Any refund obligation must be fulfilled within the applicable agreed timeframe.',
      'The owner must not impose undisclosed cancellation charges on students.',
    ],
  },
  {
    heading: '10. Reviews and Complaints',
    bullets: [
      'The owner agrees that students may submit genuine reviews and ratings based on their experience.',
      'The owner must not threaten, pressure, or offer incentives to students to remove genuine negative reviews.',
      'RoomSplits may investigate complaints and request supporting documents from the owner.',
      'The owner agrees to cooperate during complaint resolution.',
    ],
  },
  {
    heading: '11. Platform Rules and Verification',
    bullets: [
      'RoomSplits reserves the right to verify property information and documents.',
      'The owner agrees to cooperate with the verification process.',
      'RoomSplits may temporarily suspend or remove a listing if misleading information, fraud, safety concerns, or policy violations are identified.',
      'The owner must not misuse the RoomSplits platform or attempt to manipulate bookings, reviews, or payments.',
    ],
  },
  {
    heading: '12. Privacy and Data Protection',
    bullets: [
      'The owner must handle student information responsibly.',
      'Student contact details and personal information must not be shared with unauthorized persons or used for unrelated purposes.',
      'The owner must comply with applicable data protection and privacy laws.',
      'Student information must be used only for legitimate accommodation-related purposes.',
    ],
  },
  {
    heading: '13. Limitation of Responsibility',
    bullets: [
      'RoomSplits provides a platform to help students discover, compare, visit, and book accommodation.',
      'The owner remains responsible for the property, its condition, facilities, legal compliance, and services provided to residents.',
      'The owner is responsible for fulfilling their obligations towards students under the agreed accommodation arrangements.',
      "RoomSplits' responsibilities regarding payments, bookings, refunds, and disputes will be governed by its applicable policies and agreements.",
      'Nothing in these terms excludes or limits liability that cannot legally be excluded under applicable law.',
    ],
  },
  {
    heading: '14. Termination and Suspension',
    bullets: [
      "RoomSplits may suspend or terminate an owner's account for fraudulent activity, repeated complaints, misleading listings, payment violations, serious misconduct, or breaches of these terms.",
      'The owner may request removal of their property, subject to pending bookings, payment obligations, and applicable policies.',
      'Suspension or removal of a listing does not eliminate any outstanding obligations towards students.',
    ],
  },
  {
    heading: '15. Agreement and Acceptance',
    lead: 'By ticking the acceptance checkbox and submitting the property registration form, I confirm that:',
    bullets: [
      'I have read and understood these Terms & Conditions.',
      'All information and documents provided by me are accurate and genuine.',
      'I am legally authorized to list this property.',
      "I agree to follow RoomSplits' payment, security deposit, booking, cancellation, and refund policies.",
      'I agree to provide students with the accommodation and facilities advertised.',
      'I agree to maintain a safe and lawful environment within my property.',
      'I accept responsibility for fulfilling my obligations as a property owner under applicable laws.',
      'I understand that violations may result in suspension or removal of my property listing.',
    ],
  },
];

export const OWNER_TERMS_CLOSING =
  'I voluntarily agree to these Terms & Conditions and authorize RoomSplits to process my property registration.';
