export type Role = 'student' | 'owner' | 'admin';

export type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'more_info_required';
export type VisitStatus = 'pending' | 'confirmed' | 'rescheduled' | 'cancelled' | 'completed';
export type BookingStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'checked_in' | 'completed';
export type PaymentType = 'visit_fee' | 'booking_token' | 'rent' | 'deposit' | 'platform_fee' | 'refund';
export type PaymentStatus = 'pending' | 'captured' | 'failed' | 'refunded' | 'partially_refunded';
export type DirectPaymentPurpose = 'move_in' | 'monthly_rent' | 'deposit_topup';
export type DirectPaymentStatus = 'submitted_utr' | 'owner_confirmed' | 'mismatch_flagged';
export type DepositStatus = 'held' | 'settlement_proposed' | 'disputed' | 'settled' | 'refunded';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type TicketCategory = 'visit' | 'booking' | 'payment' | 'deposit' | 'listing' | 'other';
export type InspectionType = 'move_in' | 'move_out';

export interface ApiMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: ApiMeta;
}

export interface AuthUser {
  _id: string;
  role: Role;
  mobile?: string;
  name?: string;
  email?: string;
  isVerified?: boolean;
  isSuspended?: boolean;
  createdAt?: string;
}

export interface StudentProfile {
  _id: string;
  userId: string;
  college?: string;
  city?: string;
  gender?: 'male' | 'female' | 'other';
  savedProperties?: Property[] | string[];
}

export interface OwnerProfile {
  _id: string;
  userId: AuthUser | string;
  businessName?: string;
  upiId?: string;
  bankAccountHolder?: string;
  bankAccountNumber?: string;
  ifscCode?: string;
  verificationStatus: VerificationStatus;
  adminReviewNote?: string;
  idDocumentUrl?: string | null;
  panDocumentUrl?: string | null;
  ownerPhotoUrl?: string | null;
  reviewedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface OwnerPayoutInfo {
  businessName?: string;
  upiId?: string | null;
  bankAccountHolder?: string | null;
  bankAccountMasked?: string | null;
  bankAccountNumber?: string | null;
  ifscCode?: string | null;
}

export interface DirectPayment {
  _id: string;
  bookingId: string;
  propertyId: Property | string;
  studentId: AuthUser | string;
  ownerId: AuthUser | string;
  purpose: DirectPaymentPurpose;
  billingMonth?: string;
  amount: number;
  ownerUpiId?: string;
  utrNumber: string;
  proofUrl?: string | null;
  status: DirectPaymentStatus;
  studentNote?: string;
  ownerNote?: string;
  confirmedAt?: string;
  createdAt: string;
}

export interface BookingQuote {
  propertyId: string;
  roomType: string;
  rentAmount: number;
  depositAmount: number;
  isCommissionWaived: boolean;
  commissionRate: number;
  commissionAmount: number;
  ownerDirectDueAmount: number;
  ownerVerifiedPayoutReady: boolean;
}

export interface RoomTypeItem {
  _id?: string;
  type: string;
  rent: number;
  deposit: number;
  capacity: number;
  available: number;
  amenities: string[];
}

export interface AdditionalCharge {
  label: string;
  amount: number;
}

export interface PhotoUrl {
  publicId: string;
  url: string;
}

export interface Property {
  _id: string;
  ownerId: AuthUser | string;
  ownerProfile?: OwnerProfile | null;
  type: 'pg' | 'hostel';
  name: string;
  description?: string;
  address: string;
  city: string;
  locality: string;
  pincode: string;
  location?: {
    type: 'Point';
    coordinates: [number, number];
  };
  gender: 'male' | 'female' | 'unisex';
  rooms: RoomTypeItem[];
  additionalCharges: AdditionalCharge[];
  rules: string[];
  photos: string[];
  photoUrls?: PhotoUrl[];
  govtDocumentUrl?: string | null;
  govtDocumentUploadedAt?: string;
  isPublished: boolean;
  isDeleted?: boolean;
  verificationStatus: VerificationStatus;
  verifiedBadge: boolean;
  adminNote?: string;
  rating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface VisitSlot {
  _id: string;
  propertyId: string;
  ownerId: string;
  date: string;
  startTime: string;
  endTime: string;
  maxBookings: number;
  currentBookings: number;
  isActive: boolean;
}

export interface VisitRequest {
  _id: string;
  studentId: AuthUser | string;
  propertyId: Property | string;
  slotId: VisitSlot | string;
  status: VisitStatus;
  visitFee: number;
  paymentId?: Payment | string;
  cancellationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  _id: string;
  studentId: AuthUser | string;
  propertyId: Property | string;
  ownerId: AuthUser | string;
  roomType: string;
  status: BookingStatus;
  checkInDate?: string;
  checkedInAt?: string;
  checkedOutAt?: string;
  rentAmount: number;
  depositAmount: number;
  isCommissionWaived?: boolean;
  commissionRate?: number;
  commissionAmount?: number;
  commissionPaid?: boolean;
  commissionPaymentId?: string;
  ownerDirectDueAmount?: number;
  ownerDirectPaid?: boolean;
  ownerPayout?: OwnerPayoutInfo | null;
  directPayments?: DirectPayment[];
  agreementUrl?: string | null;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  _id: string;
  userId: AuthUser | string;
  type: PaymentType;
  amount: number;
  currency: string;
  status: PaymentStatus;
  provider: string;
  providerOrderId?: string;
  providerPaymentId?: string;
  refEntityType?: string;
  refEntityId?: string;
  metadata?: {
    paymentSessionId?: string;
    cashfreeMode?: 'sandbox' | 'production';
    devSimulated?: boolean;
  };
  createdAt: string;
}

export interface DeductionItem {
  reason: string;
  amount: number;
}

export interface Deposit {
  _id: string;
  bookingId: Booking | string;
  studentId: AuthUser | string;
  ownerId: AuthUser | string;
  amount: number;
  status: DepositStatus;
  proposedDeductions: Array<{
    reason: string;
    amount: number;
    evidencePublicIds?: string[];
    evidenceUrls?: Array<{ publicId: string; url: string }>;
  }>;
  studentResponse?: 'accepted' | 'disputed';
  disputeReason?: string;
  settledAmount?: number;
  adminDecision?: string;
  settledAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InspectionChecklistItem {
  item: string;
  condition: string;
  notes?: string;
}

export interface Inspection {
  _id: string;
  bookingId: string;
  type: InspectionType;
  checklist: InspectionChecklistItem[];
  mediaPublicIds?: string[];
  mediaUrls?: Array<{ publicId: string; url: string }>;
  conductedAt?: string;
  studentAck?: boolean;
  ownerAck?: boolean;
  createdAt: string;
}

export interface Review {
  _id: string;
  propertyId: string;
  studentId: AuthUser | string;
  bookingId: string;
  rating: number;
  comment?: string;
  createdAt: string;
}

export interface SupportTicket {
  _id: string;
  raisedBy: AuthUser | string;
  category: TicketCategory;
  description: string;
  status: TicketStatus;
  evidenceUrls?: Array<{ publicId: string; url: string }>;
  responses?: Array<{
    by: AuthUser | string;
    message: string;
    at: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  _id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  _id: string;
  actorId?: AuthUser | string;
  action: string;
  targetType?: string;
  targetId?: string;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface PlatformSettings {
  visitFeeAmount: number;
  visitFeeRefundableOnOwnerCancel: boolean;
  maxCompareProperties: number;
  supportEmail: string;
  maintenanceMode: boolean;
}

export interface AdminDashboardStats {
  totalUsers: number;
  totalProperties: number;
  pendingOwnerVerifications: number;
  pendingProperties: number;
  totalVisits: number;
  totalBookings: number;
  paymentExceptions: number;
  disputedDeposits: number;
  openTickets: number;
}

export interface OwnerDashboardStats {
  totalProperties: number;
  publishedProperties: number;
  totalRoomsAvailable: number;
  pendingVisits: number;
  pendingBookings: number;
  activeResidents: number;
}
