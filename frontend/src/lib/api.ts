import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import type {
  AdminDashboardStats,
  ApiMeta,
  ApiResponse,
  AuditLog,
  AuthUser,
  Booking,
  BookingQuote,
  Deposit,
  DirectPayment,
  DirectPaymentPurpose,
  Inspection,
  InspectionChecklistItem,
  InspectionType,
  NotificationItem,
  OwnerDashboardStats,
  OwnerProfile,
  Payment,
  PaymentType,
  PlatformSettings,
  Property,
  Review,
  Role,
  StudentProfile,
  SupportTicket,
  TicketCategory,
  TicketStatus,
  VisitRequest,
  VisitSlot,
} from '../types/api';

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

export const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  timeout: 65000,
});

const TOKEN_KEY = 'roomsplits_access_token';
const USER_KEY = 'roomsplits_user';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: AuthUser | null) {
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_KEY);
  }
}

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ error?: { message?: string; code?: string } }>) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes('/auth/')
    ) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post<ApiResponse<{ accessToken: string }>>(
              `${BASE_URL}/auth/refresh`,
              {},
              { withCredentials: true, timeout: 65000 },
            )
            .then((r) => {
              const next = r.data.data.accessToken;
              setStoredToken(next);
              return next;
            })
            .catch(() => {
              setStoredToken(null);
              setStoredUser(null);
              return null;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const nextToken = await refreshPromise;
        if (nextToken) {
          original.headers.Authorization = `Bearer ${nextToken}`;
          return api(original);
        }
      } catch {
        // Fall through
      }
    }
    return Promise.reject(error);
  },
);

export function extractErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.error?.message || err.response?.data?.message;
    if (msg) return String(msg);
    if (err.code === 'ECONNABORTED') {
      return 'Request timed out. The server may be waking up — please try again.';
    }
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export interface PagedResult<T> {
  items: T[];
  meta?: ApiMeta;
}

function unwrapList<T>(res: { data: ApiResponse<T[] | { items: T[]; meta?: ApiMeta }> }): PagedResult<T> {
  const payload = res.data.data;
  if (Array.isArray(payload)) {
    return { items: payload, meta: res.data.meta };
  }
  if (payload && typeof payload === 'object' && Array.isArray((payload as { items?: T[] }).items)) {
    const obj = payload as { items: T[]; meta?: ApiMeta };
    return { items: obj.items, meta: obj.meta || res.data.meta };
  }
  return { items: [], meta: res.data.meta };
}

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authApi = {
  getCapabilities: () =>
    api
      .get<ApiResponse<{ smsOtpAvailable: boolean; emailOtpAvailable: boolean }>>('/auth/capabilities')
      .then((r) => r.data.data),

  sendOtp: (payload: { mobile?: string; email?: string; mode?: 'login' | 'register' }) =>
    api
      .post<ApiResponse<{ message: string; devOtp?: string; sentVia?: 'sms' | 'email' | 'dev'; maskedEmail?: string }>>(
        '/auth/send-otp',
        payload
      )
      .then((r) => r.data.data),

  register: (payload: {
    name: string;
    mobile: string;
    email?: string;
    otp: string;
    otpChannel?: 'email' | 'mobile';
    role: 'student' | 'owner';
  }) =>
    api.post<ApiResponse<{ accessToken: string; user: AuthUser }>>('/auth/register', payload).then((r) => r.data.data),

  login: (payload: { mobile?: string; email?: string; otp: string }) =>
    api.post<ApiResponse<{ accessToken: string; user: AuthUser }>>('/auth/login', payload).then((r) => r.data.data),

  adminLogin: (payload: { email: string; password: string }) =>
    api.post<ApiResponse<{ accessToken: string; user: AuthUser }>>('/auth/admin/login', payload).then((r) => r.data.data),

  logout: () => api.post('/auth/logout').then((r) => r.data),
};

// ─── Users & Notifications ───────────────────────────────────────────────────
export const usersApi = {
  getMe: () =>
    api.get<ApiResponse<{ user: AuthUser; profile: StudentProfile | OwnerProfile | null }>>('/users/me').then((r) => r.data.data),

  updateMe: (payload: { name?: string; email?: string; college?: string; city?: string; gender?: 'male' | 'female' | 'other' }) =>
    api.patch<ApiResponse<{ user: AuthUser; profile: StudentProfile | null }>>('/users/me', payload).then((r) => r.data.data),

  getSavedProperties: () =>
    api.get<ApiResponse<Property[]>>('/users/me/saved-properties').then((r) => r.data.data),

  saveProperty: (propertyId: string) =>
    api.post<ApiResponse<string[]>>(`/users/me/saved-properties/${propertyId}`).then((r) => r.data.data),

  unsaveProperty: (propertyId: string) =>
    api.delete<ApiResponse<string[]>>(`/users/me/saved-properties/${propertyId}`).then((r) => r.data.data),

  getNotifications: (params?: { page?: number; limit?: number }) =>
    api.get<ApiResponse<NotificationItem[]>>('/users/me/notifications', { params }).then(unwrapList),

  markNotificationRead: (id: string) =>
    api.patch<ApiResponse<NotificationItem>>(`/users/me/notifications/${id}/read`).then((r) => r.data.data),
};

// ─── Properties ──────────────────────────────────────────────────────────────
export const propertiesApi = {
  search: (params?: Record<string, string | number | boolean | undefined>) =>
    api.get<ApiResponse<Property[]>>('/properties', { params }).then(unwrapList),

  compare: (ids: string[]) =>
    api.get<ApiResponse<Property[]>>('/properties/compare', { params: { ids: ids.join(',') } }).then((r) => r.data.data),

  getById: (id: string) =>
    api.get<ApiResponse<Property>>(`/properties/${id}`).then((r) => r.data.data),

  getMyListings: (params?: { page?: number; limit?: number }) =>
    api.get<ApiResponse<Property[]>>('/properties/owner/my-listings', { params }).then(unwrapList),

  create: (
    payload: {
      type: 'pg' | 'hostel';
      name: string;
      description?: string;
      address: string;
      city: string;
      locality: string;
      pincode: string;
      coordinates: [number, number];
      gender: 'male' | 'female' | 'unisex';
      rooms: Array<{ type: string; rent: number; deposit: number; capacity: number; available: number; amenities: string[] }>;
      additionalCharges?: Array<{ label: string; amount: number }>;
      rules?: string[];
      termsAccepted: boolean;
      termsVersion?: string;
    },
    govtPropertyDoc: File,
  ) => {
    const fd = new FormData();
    fd.append('payload', JSON.stringify(payload));
    fd.append('govtPropertyDoc', govtPropertyDoc);
    return api.post<ApiResponse<Property>>('/properties', fd).then((r) => r.data.data);
  },

  update: (id: string, payload: Record<string, unknown>) =>
    api.patch<ApiResponse<Property>>(`/properties/${id}`, payload).then((r) => r.data.data),

  remove: (id: string) =>
    api.delete<ApiResponse<unknown>>(`/properties/${id}`).then((r) => r.data),

  uploadPhotos: (id: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('photos', f));
    return api.post<ApiResponse<Property>>(`/properties/${id}/photos`, fd).then((r) => r.data.data);
  },

  deletePhoto: (id: string, photoKey: string) =>
    api.delete<ApiResponse<Property>>(`/properties/${id}/photos/${encodeURIComponent(photoKey)}`).then((r) => r.data.data),

  uploadGovtDocument: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('govtPropertyDoc', file);
    return api.post<ApiResponse<Property>>(`/properties/${id}/govt-document`, fd).then((r) => r.data.data);
  },

  publish: (id: string) =>
    api.post<ApiResponse<Property>>(`/properties/${id}/publish`).then((r) => r.data.data),

  // Slots
  getSlots: (propertyId: string) =>
    api.get<ApiResponse<VisitSlot[]>>(`/properties/${propertyId}/slots`).then((r) => r.data.data),

  createSlot: (propertyId: string, payload: { date: string; startTime: string; endTime: string; maxBookings?: number }) =>
    api.post<ApiResponse<VisitSlot>>(`/properties/${propertyId}/slots`, payload).then((r) => r.data.data),

  updateSlot: (propertyId: string, slotId: string, payload: { isActive?: boolean; maxBookings?: number }) =>
    api.patch<ApiResponse<VisitSlot>>(`/properties/${propertyId}/slots/${slotId}`, payload).then((r) => r.data.data),

  deleteSlot: (propertyId: string, slotId: string) =>
    api.delete<ApiResponse<unknown>>(`/properties/${propertyId}/slots/${slotId}`).then((r) => r.data),
};

// ─── Visits ──────────────────────────────────────────────────────────────────
export const visitsApi = {
  create: (payload: { propertyId: string; slotId: string; idempotencyKey?: string }) =>
    api.post<ApiResponse<{ visitRequest: VisitRequest; payment: Payment }>>('/visits', payload).then((r) => r.data.data),

  pay: (
    id: string,
    payload:
      | { provider?: 'cashfree'; cashfreeOrderId: string; providerOrderId?: string }
      | { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string },
  ) =>
    api.post<ApiResponse<VisitRequest>>(`/visits/${id}/pay`, payload).then((r) => r.data.data),

  listMine: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<VisitRequest[]>>('/visits', { params }).then(unwrapList),

  getById: (id: string) =>
    api.get<ApiResponse<VisitRequest>>(`/visits/${id}`).then((r) => r.data.data),

  cancel: (id: string, reason?: string) =>
    api.post<ApiResponse<VisitRequest>>(`/visits/${id}/cancel`, { reason }).then((r) => r.data.data),

  reschedule: (id: string, newSlotId: string) =>
    api.post<ApiResponse<VisitRequest>>(`/visits/${id}/reschedule`, { newSlotId }).then((r) => r.data.data),

  listOwner: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<VisitRequest[]>>('/visits/owner/requests', { params }).then(unwrapList),

  confirmOwner: (id: string) =>
    api.post<ApiResponse<VisitRequest>>(`/visits/owner/${id}/confirm`).then((r) => r.data.data),

  rejectOwner: (id: string, reason?: string) =>
    api.post<ApiResponse<VisitRequest>>(`/visits/owner/${id}/reject`, { reason }).then((r) => r.data.data),

  completeOwner: (id: string) =>
    api.post<ApiResponse<VisitRequest>>(`/visits/owner/${id}/complete`).then((r) => r.data.data),
};

// ─── Bookings ────────────────────────────────────────────────────────────────
export const bookingsApi = {
  getQuote: (propertyId: string, roomType?: string) =>
    api.get<ApiResponse<BookingQuote>>('/bookings/quote', { params: { propertyId, roomType } }).then((r) => r.data.data),

  create: (payload: { propertyId: string; roomType: string; checkInDate?: string }) =>
    api.post<ApiResponse<Booking>>('/bookings', payload).then((r) => r.data.data),

  listMine: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<Booking[]>>('/bookings', { params }).then(unwrapList),

  getById: (id: string) =>
    api.get<ApiResponse<Booking>>(`/bookings/${id}`).then((r) => r.data.data),

  cancel: (id: string) =>
    api.post<ApiResponse<Booking>>(`/bookings/${id}/cancel`).then((r) => r.data.data),

  listOwner: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<Booking[]>>('/bookings/owner/requests', { params }).then(unwrapList),

  acceptOwner: (id: string) =>
    api.post<ApiResponse<Booking>>(`/bookings/owner/${id}/accept`).then((r) => r.data.data),

  rejectOwner: (id: string, reason?: string) =>
    api.post<ApiResponse<Booking>>(`/bookings/owner/${id}/reject`, { reason }).then((r) => r.data.data),

  checkInOwner: (id: string) =>
    api.post<ApiResponse<Booking>>(`/bookings/owner/${id}/check-in`).then((r) => r.data.data),

  checkOutOwner: (id: string) =>
    api.post<ApiResponse<Booking>>(`/bookings/owner/${id}/check-out`).then((r) => r.data.data),

  uploadAgreement: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('agreement', file);
    return api.post<ApiResponse<Booking>>(`/bookings/${id}/upload-agreement`, fd).then((r) => r.data.data);
  },

  listDirectPayments: (bookingId: string) =>
    api.get<ApiResponse<DirectPayment[]>>(`/bookings/${bookingId}/direct-payments`).then((r) => r.data.data),

  submitDirectPayment: (
    bookingId: string,
    payload: {
      purpose: DirectPaymentPurpose;
      utrNumber: string;
      billingMonth?: string;
      amount?: number;
      studentNote?: string;
      proofFile?: File;
    },
  ) => {
    const fd = new FormData();
    fd.append('purpose', payload.purpose);
    fd.append('utrNumber', payload.utrNumber);
    if (payload.billingMonth) fd.append('billingMonth', payload.billingMonth);
    if (payload.amount !== undefined) fd.append('amount', String(payload.amount));
    if (payload.studentNote) fd.append('studentNote', payload.studentNote);
    if (payload.proofFile) fd.append('proof', payload.proofFile);
    return api.post<ApiResponse<DirectPayment>>(`/bookings/${bookingId}/direct-payments`, fd).then((r) => r.data.data);
  },

  confirmDirectPayment: (directPaymentId: string, note?: string) =>
    api.post<ApiResponse<DirectPayment>>(`/bookings/owner/direct-payments/${directPaymentId}/confirm`, { note }).then((r) => r.data.data),

  flagDirectPayment: (directPaymentId: string, reason: string) =>
    api.post<ApiResponse<DirectPayment>>(`/bookings/owner/direct-payments/${directPaymentId}/flag`, { reason }).then((r) => r.data.data),
};

// ─── Payments ────────────────────────────────────────────────────────────────
export const paymentsApi = {
  createOrder: (payload: {
    type: PaymentType;
    amount?: number;
    refEntityType?: 'VisitRequest' | 'Booking' | 'Deposit';
    refEntityId?: string;
    idempotencyKey?: string;
  }) => api.post<ApiResponse<Payment>>('/payments/create-order', payload).then((r) => r.data.data),

  verify: (
    payload:
      | { provider?: 'cashfree'; cashfreeOrderId: string; providerOrderId?: string }
      | { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string },
  ) => api.post<ApiResponse<Payment>>('/payments/verify', payload).then((r) => r.data.data),

  listMine: (params?: { page?: number; limit?: number }) =>
    api.get<ApiResponse<Payment[]>>('/payments', { params }).then(unwrapList),

  getById: (id: string) =>
    api.get<ApiResponse<Payment>>(`/payments/${id}`).then((r) => r.data.data),
};

// ─── Deposits ────────────────────────────────────────────────────────────────
export const depositsApi = {
  listMine: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<Deposit[]>>('/deposits', { params }).then(unwrapList),

  getById: (id: string) =>
    api.get<ApiResponse<Deposit>>(`/deposits/${id}`).then((r) => r.data.data),

  acceptDeduction: (id: string) =>
    api.post<ApiResponse<Deposit>>(`/deposits/${id}/accept-deduction`).then((r) => r.data.data),

  dispute: (id: string, reason: string) =>
    api.post<ApiResponse<Deposit>>(`/deposits/${id}/dispute`, { reason }).then((r) => r.data.data),

  proposeDeduction: (id: string, deductions: Array<{ reason: string; amount: number }>, files?: File[]) => {
    const fd = new FormData();
    fd.append('deductions', JSON.stringify(deductions));
    files?.forEach((f) => fd.append('evidence', f));
    return api.post<ApiResponse<Deposit>>(`/deposits/owner/${id}/propose-deduction`, fd).then((r) => r.data.data);
  },
};

// ─── Inspections ─────────────────────────────────────────────────────────────
export const inspectionsApi = {
  create: (payload: {
    bookingId: string;
    type: InspectionType;
    checklist: InspectionChecklistItem[];
    conductedAt?: string;
  }) => api.post<ApiResponse<Inspection>>('/inspections', payload).then((r) => r.data.data),

  getByBooking: (bookingId: string) =>
    api.get<ApiResponse<Inspection[]>>(`/inspections/${bookingId}`).then((r) => r.data.data),

  acknowledge: (id: string) =>
    api.post<ApiResponse<Inspection>>(`/inspections/${id}/acknowledge`).then((r) => r.data.data),

  uploadMedia: (id: string, files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append('media', f));
    return api.post<ApiResponse<Inspection>>(`/inspections/${id}/upload-media`, fd).then((r) => r.data.data);
  },
};

// ─── Reviews & Support ───────────────────────────────────────────────────────
export const reviewsApi = {
  getForProperty: (propertyId: string, params?: { page?: number; limit?: number }) =>
    api.get<ApiResponse<Review[]>>(`/reviews/property/${propertyId}`, { params }).then(unwrapList),

  create: (payload: { bookingId: string; rating: number; comment?: string }) =>
    api.post<ApiResponse<Review>>('/reviews', payload).then((r) => r.data.data),
};

export const supportApi = {
  createTicket: (payload: { category: TicketCategory; description: string; files?: File[] }) => {
    const fd = new FormData();
    fd.append('category', payload.category);
    fd.append('description', payload.description);
    payload.files?.forEach((f) => fd.append('evidence', f));
    return api.post<ApiResponse<SupportTicket>>('/support/tickets', fd).then((r) => r.data.data);
  },

  listMyTickets: (params?: { page?: number; limit?: number }) =>
    api.get<ApiResponse<SupportTicket[]>>('/support/tickets', { params }).then(unwrapList),

  getTicketById: (id: string) =>
    api.get<ApiResponse<SupportTicket>>(`/support/tickets/${id}`).then((r) => r.data.data),

  respond: (id: string, message: string) =>
    api.post<ApiResponse<SupportTicket>>(`/support/tickets/${id}/respond`, { message }).then((r) => r.data.data),

  updateStatus: (id: string, status: TicketStatus) =>
    api.patch<ApiResponse<SupportTicket>>(`/support/tickets/${id}/status`, { status }).then((r) => r.data.data),
};

// ─── Owners ──────────────────────────────────────────────────────────────────
export const ownersApi = {
  apply: (payload: {
    businessName?: string;
    upiId?: string;
    bankAccountHolder?: string;
    bankAccountNumber?: string;
    ifscCode?: string;
    idDocument?: File;
    panDocument?: File;
    ownerPhoto?: File;
  }) => {
    const fd = new FormData();
    if (payload.businessName) fd.append('businessName', payload.businessName);
    if (payload.upiId) fd.append('upiId', payload.upiId);
    if (payload.bankAccountHolder) fd.append('bankAccountHolder', payload.bankAccountHolder);
    if (payload.bankAccountNumber) fd.append('bankAccountNumber', payload.bankAccountNumber);
    if (payload.ifscCode) fd.append('ifscCode', payload.ifscCode);
    if (payload.idDocument) fd.append('idDocument', payload.idDocument);
    if (payload.panDocument) fd.append('panDocument', payload.panDocument);
    if (payload.ownerPhoto) fd.append('ownerPhoto', payload.ownerPhoto);
    return api.post<ApiResponse<OwnerProfile>>('/owners/apply', fd).then((r) => r.data.data);
  },

  getProfile: () =>
    api.get<ApiResponse<OwnerProfile>>('/owners/me/profile').then((r) => r.data.data),

  updateProfile: (payload: {
    businessName?: string;
    upiId?: string;
    bankAccountHolder?: string;
    bankAccountNumber?: string;
    ifscCode?: string;
    idDocument?: File;
    panDocument?: File;
    ownerPhoto?: File;
  }) => {
    const fd = new FormData();
    if (payload.businessName) fd.append('businessName', payload.businessName);
    if (payload.upiId) fd.append('upiId', payload.upiId);
    if (payload.bankAccountHolder) fd.append('bankAccountHolder', payload.bankAccountHolder);
    if (payload.bankAccountNumber) fd.append('bankAccountNumber', payload.bankAccountNumber);
    if (payload.ifscCode) fd.append('ifscCode', payload.ifscCode);
    if (payload.idDocument) fd.append('idDocument', payload.idDocument);
    if (payload.panDocument) fd.append('panDocument', payload.panDocument);
    if (payload.ownerPhoto) fd.append('ownerPhoto', payload.ownerPhoto);
    return api.patch<ApiResponse<OwnerProfile>>('/owners/me/profile', fd).then((r) => r.data.data);
  },

  getDashboard: () =>
    api.get<ApiResponse<OwnerDashboardStats>>('/owners/me/dashboard').then((r) => r.data.data),
};

// ─── Admin ───────────────────────────────────────────────────────────────────
export const adminApi = {
  getDashboard: () =>
    api.get<ApiResponse<AdminDashboardStats>>('/admin/dashboard').then((r) => r.data.data),

  listUsers: (params?: { role?: Role; isSuspended?: string; q?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<AuthUser[]>>('/admin/users', { params }).then(unwrapList),

  suspendUser: (id: string, note?: string) =>
    api.post<ApiResponse<AuthUser>>(`/admin/users/${id}/suspend`, { note }).then((r) => r.data.data),

  restoreUser: (id: string, note?: string) =>
    api.post<ApiResponse<AuthUser>>(`/admin/users/${id}/restore`, { note }).then((r) => r.data.data),

  getOwnerQueue: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<OwnerProfile[]>>('/admin/owners/verification-queue', { params }).then(unwrapList),

  approveOwner: (id: string, note?: string) =>
    api.post<ApiResponse<OwnerProfile>>(`/admin/owners/${id}/approve`, { note }).then((r) => r.data.data),

  rejectOwner: (id: string, note: string) =>
    api.post<ApiResponse<OwnerProfile>>(`/admin/owners/${id}/reject`, { note }).then((r) => r.data.data),

  requestOwnerInfo: (id: string, note: string) =>
    api.post<ApiResponse<OwnerProfile>>(`/admin/owners/${id}/request-info`, { note }).then((r) => r.data.data),

  getPropertyQueue: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<Property[]>>('/admin/properties/moderation-queue', { params }).then(unwrapList),

  approveProperty: (id: string, note?: string) =>
    api.post<ApiResponse<Property>>(`/admin/properties/${id}/approve`, { note }).then((r) => r.data.data),

  rejectProperty: (id: string, note: string) =>
    api.post<ApiResponse<Property>>(`/admin/properties/${id}/reject`, { note }).then((r) => r.data.data),

  suspendProperty: (id: string, note: string) =>
    api.post<ApiResponse<Property>>(`/admin/properties/${id}/suspend`, { note }).then((r) => r.data.data),

  listVisits: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<VisitRequest[]>>('/admin/visits', { params }).then(unwrapList),

  listBookings: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<Booking[]>>('/admin/bookings', { params }).then(unwrapList),

  listPayments: (params?: { status?: string; type?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<Payment[]>>('/admin/payments', { params }).then(unwrapList),

  listDirectPayments: (params?: { status?: string; purpose?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<DirectPayment[]>>('/admin/direct-payments', { params }).then(unwrapList),

  listDeposits: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<Deposit[]>>('/admin/deposits', { params }).then(unwrapList),

  resolveDeposit: (id: string, payload: { settledAmount: number; decision: string }) =>
    api.post<ApiResponse<Deposit>>(`/admin/deposits/${id}/resolve`, payload).then((r) => r.data.data),

  listTickets: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<SupportTicket[]>>('/admin/support/tickets', { params }).then(unwrapList),

  listReviews: (params?: { page?: number; limit?: number }) =>
    api.get<ApiResponse<Review[]>>('/admin/reviews', { params }).then(unwrapList),

  listAuditLogs: (params?: { action?: string; page?: number; limit?: number }) =>
    api.get<ApiResponse<AuditLog[]>>('/admin/audit-logs', { params }).then(unwrapList),

  getSettings: () =>
    api.get<ApiResponse<PlatformSettings>>('/admin/settings').then((r) => r.data.data),

  updateSettings: (payload: Partial<PlatformSettings>) =>
    api.patch<ApiResponse<PlatformSettings>>('/admin/settings', payload).then((r) => r.data.data),
};
