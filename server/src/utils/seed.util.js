const bcrypt = require('bcryptjs');
const { User } = require('../models/User.model');
const { StudentProfile } = require('../models/StudentProfile.model');
const { OwnerProfile } = require('../models/OwnerProfile.model');
const { Property } = require('../models/Property.model');
const { VisitSlot } = require('../models/VisitSlot.model');
const { VisitRequest } = require('../models/VisitRequest.model');
const { Booking } = require('../models/Booking.model');
const { Deposit } = require('../models/Deposit.model');
const { Inspection } = require('../models/Inspection.model');
const { Payment } = require('../models/Payment.model');
const { Review } = require('../models/Review.model');
const { PlatformSetting } = require('../models/PlatformSetting.model');
const { Notification } = require('../models/Notification.model');
const { Role } = require('../constants/roles');
const {
  VerificationStatus,
  BookingStatus,
  DepositStatus,
  InspectionType,
  PaymentStatus,
  PaymentType,
  VisitStatus,
} = require('../constants/status');
const { env } = require('../config/env');
const { logger } = require('./logger.util');

const ensureAdminAndSettings = async () => {
  const settingsCount = await PlatformSetting.countDocuments();
  if (settingsCount === 0) {
    await PlatformSetting.create({
      visitFeeAmount: 9,
      visitFeeRefundableOnOwnerCancel: true,
      maxCompareProperties: 4,
      supportEmail: 'support@roomsplits.com',
      maintenanceMode: false,
    });
  }

  const adminEmail = env.ADMIN_EMAIL.toLowerCase();
  const existingAdmin = await User.findOne({ role: Role.ADMIN, email: adminEmail });
  if (existingAdmin) return existingAdmin;

  const adminPassword =
    env.ADMIN_INITIAL_PASSWORD ||
    (env.NODE_ENV !== 'production' ? 'Admin@Roomsplits123!' : '');

  if (!adminPassword) {
    logger.warn('⚠️  No admin user found and ADMIN_INITIAL_PASSWORD is not set; skipping admin creation.');
    return null;
  }

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const admin = await User.create({
    name: 'Platform Admin',
    mobile: '9999999999',
    email: adminEmail,
    role: Role.ADMIN,
    passwordHash,
    isVerified: true,
    mobileVerifiedAt: new Date(),
  });
  logger.info(`✅ Bootstrapped admin account: ${adminEmail}`);
  return admin;
};

const seedDevDatabase = async () => {
  const admin = await ensureAdminAndSettings();
  const nonAdminUsers = await User.countDocuments({ role: { $ne: Role.ADMIN } });
  if (nonAdminUsers > 0) return;

  logger.info('🌱 Seeding initial Roomsplits development database...');

  const [owner, pendingOwner, student, student2] = await User.create([
    {
      name: 'Rajesh Goel',
      mobile: '9811111111',
      email: 'rajesh@trinityestates.in',
      role: Role.OWNER,
      isVerified: true,
      mobileVerifiedAt: new Date(),
    },
    {
      name: 'Virender Aggarwal',
      mobile: '9833333333',
      email: 'virender@aggarwalpg.in',
      role: Role.OWNER,
      isVerified: true,
      mobileVerifiedAt: new Date(),
    },
    {
      name: 'Aarav Sharma',
      mobile: '9822222222',
      email: 'aarav.sharma@du.ac.in',
      role: Role.STUDENT,
      isVerified: true,
      mobileVerifiedAt: new Date(),
    },
    {
      name: 'Priyanshu Sen',
      mobile: '9844444444',
      email: 'priyanshu.sen@du.ac.in',
      role: Role.STUDENT,
      isVerified: true,
      mobileVerifiedAt: new Date(),
    },
  ]);

  await StudentProfile.create([
    { userId: student._id, college: 'Delhi University (North Campus)', city: 'New Delhi', gender: 'male' },
    { userId: student2._id, college: 'IIT Delhi', city: 'New Delhi', gender: 'male' },
  ]);

  await OwnerProfile.create([
    {
      userId: owner._id,
      businessName: 'Trinity Student Estates',
      verificationStatus: VerificationStatus.APPROVED,
      reviewedBy: admin._id,
      reviewedAt: new Date(),
    },
    {
      userId: pendingOwner._id,
      businessName: 'Aggarwal Boys Residency',
      verificationStatus: VerificationStatus.PENDING,
    },
  ]);

  const props = await Property.create([
    {
      ownerId: owner._id,
      type: 'pg',
      name: 'Trinity House Co-Ed Residency',
      description:
        'Audited collegiate PG 400m from North Campus Arts Faculty with biometric entry, high-speed fiber WiFi, and 3 daily meals.',
      address: '24B Kamla Nagar, Near Clock Tower',
      city: 'New Delhi',
      locality: 'North Campus',
      pincode: '110007',
      location: { type: 'Point', coordinates: [77.2066, 28.6815] },
      gender: 'unisex',
      rooms: [
        {
          type: 'Single Private',
          rent: 17500,
          deposit: 17500,
          capacity: 8,
          available: 2,
          amenities: ['WiFi', 'AC', 'Meals', 'Power Backup', 'Laundry'],
        },
        {
          type: 'Twin Sharing',
          rent: 12500,
          deposit: 12500,
          capacity: 20,
          available: 5,
          amenities: ['WiFi', 'AC', 'Meals', 'Laundry'],
        },
      ],
      additionalCharges: [{ label: 'Electricity (Sub-meter)', amount: 1200 }],
      rules: ['Biometric entry after 11:00 PM', 'No smoking indoors', 'Parents allowed in lounge'],
      photos: [
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1200&q=80',
      ],
      isPublished: true,
      verificationStatus: VerificationStatus.APPROVED,
      verifiedBadge: true,
      rating: 4.8,
      reviewCount: 2,
    },
    {
      ownerId: owner._id,
      type: 'hostel',
      name: 'Oxford Co-Living Scholars Hub',
      description:
        'Modern quiet study-first hostel near IIT Delhi & Hauz Khas Metro with dedicated co-working desk and DG backup.',
      address: '112 Jia Sarai, Hauz Khas',
      city: 'New Delhi',
      locality: 'Hauz Khas',
      pincode: '110016',
      location: { type: 'Point', coordinates: [77.1926, 28.5459] },
      gender: 'male',
      rooms: [
        {
          type: 'Twin Sharing',
          rent: 11800,
          deposit: 11800,
          capacity: 18,
          available: 4,
          amenities: ['WiFi', 'AC', 'Power Backup', 'Study Desk'],
        },
        {
          type: 'Triple Sharing',
          rent: 9200,
          deposit: 9200,
          capacity: 15,
          available: 3,
          amenities: ['WiFi', 'Meals', 'Power Backup'],
        },
      ],
      additionalCharges: [{ label: 'Laundry & Housekeeping', amount: 600 }],
      rules: ['Quiet hours 10:30 PM – 6:30 AM', 'Visitor sign-in at reception'],
      photos: [
        'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=1200&q=80',
      ],
      isPublished: true,
      verificationStatus: VerificationStatus.APPROVED,
      verifiedBadge: true,
      rating: 4.6,
      reviewCount: 1,
    },
    {
      ownerId: owner._id,
      type: 'pg',
      name: 'Christ Gardenia Premier Girls PG',
      description:
        '24x7 female warden, CCTV perimeter, homemade South & North Indian meals, 5 minutes walk from Christ University.',
      address: '44 SG Palya Main Road, Koramangala',
      city: 'Bengaluru',
      locality: 'Koramangala',
      pincode: '560029',
      location: { type: 'Point', coordinates: [77.6062, 12.9345] },
      gender: 'female',
      rooms: [
        {
          type: 'Single Private',
          rent: 18900,
          deposit: 20000,
          capacity: 10,
          available: 3,
          amenities: ['WiFi', 'AC', 'Meals', 'Laundry', 'Power Backup'],
        },
        {
          type: 'Twin Sharing',
          rent: 13500,
          deposit: 15000,
          capacity: 24,
          available: 6,
          amenities: ['WiFi', 'Meals', 'Laundry'],
        },
      ],
      additionalCharges: [],
      rules: ['Digital gate pass for overnight leave', 'No unauthorized guests in rooms'],
      photos: [
        'https://images.unsplash.com/photo-1598928506311-c55ded91a20c?auto=format&fit=crop&w=1200&q=80',
      ],
      isPublished: true,
      verificationStatus: VerificationStatus.APPROVED,
      verifiedBadge: true,
      rating: 4.9,
      reviewCount: 1,
    },
    {
      ownerId: pendingOwner._id,
      type: 'pg',
      name: 'Aggarwal Boys Residency (Pending Moderation)',
      description: 'Newly onboarded student residence awaiting admin verification.',
      address: '89 Vijay Nagar Double Storey',
      city: 'New Delhi',
      locality: 'Vijay Nagar',
      pincode: '110009',
      location: { type: 'Point', coordinates: [77.2035, 28.6938] },
      gender: 'male',
      rooms: [
        {
          type: 'Twin Sharing',
          rent: 10500,
          deposit: 10500,
          capacity: 12,
          available: 6,
          amenities: ['WiFi', 'Meals'],
        },
      ],
      additionalCharges: [],
      rules: ['Zero smoking'],
      photos: [],
      isPublished: false,
      verificationStatus: VerificationStatus.PENDING,
      verifiedBadge: false,
    },
  ]);

  // Create visit slots for the next 5 days for published properties
  const slots = [];
  for (let dayOffset = 1; dayOffset <= 4; dayOffset += 1) {
    const slotDate = new Date();
    slotDate.setDate(slotDate.getDate() + dayOffset);
    slotDate.setHours(0, 0, 0, 0);
    for (const prop of props.slice(0, 3)) {
      slots.push(
        { propertyId: prop._id, ownerId: prop.ownerId, date: slotDate, startTime: '11:00', endTime: '11:30', maxBookings: 5, currentBookings: 0, isActive: true },
        { propertyId: prop._id, ownerId: prop.ownerId, date: slotDate, startTime: '16:00', endTime: '16:30', maxBookings: 5, currentBookings: 0, isActive: true },
      );
    }
  }
  const createdSlots = await VisitSlot.create(slots);

  // Sample ₹9 visit + payment
  const visitPay = await Payment.create({
    userId: student._id,
    type: PaymentType.VISIT_FEE,
    amount: 9,
    currency: 'INR',
    status: PaymentStatus.CAPTURED,
    provider: 'razorpay_dev',
    providerOrderId: 'order_dev_seed_visit1',
    providerPaymentId: 'pay_dev_seed_visit1',
    idempotencyKey: 'seed_visit_pay_1',
    refEntityType: 'VisitRequest',
  });

  await VisitRequest.create({
    studentId: student._id,
    propertyId: props[1]._id,
    slotId: createdSlots[2]._id,
    status: VisitStatus.CONFIRMED,
    visitFee: 9,
    paymentId: visitPay._id,
    idempotencyKey: 'seed_visit_req_1',
  });

  // Active Checked-In Booking + Inspection + Held Deposit for Student 1
  const activeBooking = await Booking.create({
    studentId: student._id,
    propertyId: props[0]._id,
    ownerId: owner._id,
    roomType: 'Twin Sharing',
    status: BookingStatus.CHECKED_IN,
    checkInDate: new Date(Date.now() - 15 * 86400000),
    rentAmount: 12500,
    depositAmount: 12500,
  });

  await Payment.create({
    userId: student._id,
    type: PaymentType.DEPOSIT,
    amount: 12500,
    currency: 'INR',
    status: PaymentStatus.CAPTURED,
    provider: 'razorpay_dev',
    providerOrderId: 'order_dev_seed_dep1',
    providerPaymentId: 'pay_dev_seed_dep1',
    idempotencyKey: 'seed_dep_pay_1',
    refEntityType: 'Booking',
    refEntityId: activeBooking._id,
  });

  await Deposit.create({
    bookingId: activeBooking._id,
    studentId: student._id,
    ownerId: owner._id,
    amount: 12500,
    status: DepositStatus.HELD,
  });

  await Inspection.create({
    bookingId: activeBooking._id,
    type: InspectionType.MOVE_IN,
    checklist: [
      { item: 'Study Desk & Ergonomic Chair', condition: 'Mint / Undamaged' },
      { item: 'Split AC & Sub-Meter (0412 kWh)', condition: 'Working / Sealed' },
      { item: 'Wardrobe Lock & Hinges', condition: 'Intact' },
    ],
    ownerAck: true,
    studentAck: false,
    conductedAt: new Date(Date.now() - 14 * 86400000),
  });

  // Completed Booking + Disputed Deposit for Admin Tribunal demo
  const disputedBooking = await Booking.create({
    studentId: student2._id,
    propertyId: props[0]._id,
    ownerId: owner._id,
    roomType: 'Single Private',
    status: BookingStatus.COMPLETED,
    checkInDate: new Date(Date.now() - 180 * 86400000),
    checkOutDate: new Date(Date.now() - 3 * 86400000),
    rentAmount: 17500,
    depositAmount: 17500,
  });

  await Deposit.create({
    bookingId: disputedBooking._id,
    studentId: student2._id,
    ownerId: owner._id,
    amount: 17500,
    status: DepositStatus.DISPUTED,
    proposedDeductions: [
      { reason: 'Wall Repainting & Minor Scuff', amount: 4500, evidencePublicIds: [] },
    ],
    studentResponse: 'disputed',
    disputeReason: 'Normal wear and tear over 6-month tenancy; move-in checklist confirms minor marks existed.',
  });

  await Review.create({
    propertyId: props[0]._id,
    studentId: student2._id,
    bookingId: disputedBooking._id,
    rating: 5,
    comment: 'Super clean twin rooms near North Campus and transparent ₹9 walkthrough experience.',
  });

  await Notification.create({
    userId: student._id,
    type: 'INSPECTION_CREATED',
    title: 'Move-In Inspection Ready to Co-Sign',
    body: 'Trinity House Co-Ed Residency uploaded your baseline move-in checklist. Review and acknowledge in My Tenancy.',
  });

  logger.info('✅ Seeded Roomsplits dev data (Admin: admin@roomsplits.com, Owner: 9811111111, Student: 9822222222)');
};

module.exports = { ensureAdminAndSettings, seedDevDatabase };
