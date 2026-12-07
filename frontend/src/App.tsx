import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LocationModal } from './components/LocationModal';
import { PaymentModal } from './components/PaymentModal';
import { AuthProvider } from './context/AuthContext';
import { LocationProvider } from './context/LocationContext';
import { StudentLayout } from './layouts/StudentLayout';
import { ExplorePage } from './pages/student/ExplorePage';

const OwnerLayout = lazy(() => import('./layouts/OwnerLayout').then((m) => ({ default: m.OwnerLayout })));
const AdminLayout = lazy(() => import('./layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AuthPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.AuthPage })));
const AdminLoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.AdminLoginPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage })));
const TermsPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.TermsPage })));
const PropertyDetailPage = lazy(() =>
  import('./pages/student/PropertyDetailPage').then((m) => ({ default: m.PropertyDetailPage })),
);
const ComparePage = lazy(() => import('./pages/student/ComparePage').then((m) => ({ default: m.ComparePage })));
const BookingCheckoutPage = lazy(() =>
  import('./pages/student/BookingCheckoutPage').then((m) => ({ default: m.BookingCheckoutPage })),
);
const VisitsPage = lazy(() =>
  import('./pages/student/TenancyAndVisitsPages').then((m) => ({ default: m.VisitsPage })),
);
const TenancyPage = lazy(() =>
  import('./pages/student/TenancyAndVisitsPages').then((m) => ({ default: m.TenancyPage })),
);
const SupportPage = lazy(() =>
  import('./pages/student/TenancyAndVisitsPages').then((m) => ({ default: m.SupportPage })),
);

const OwnerDashboardPage = lazy(() =>
  import('./pages/owner/OwnerDashboardPage').then((m) => ({ default: m.OwnerDashboardPage })),
);
const OwnerPropertiesPage = lazy(() =>
  import('./pages/owner/OwnerPropertiesPage').then((m) => ({ default: m.OwnerPropertiesPage })),
);
const OwnerVisitsPage = lazy(() =>
  import('./pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerVisitsPage })),
);
const OwnerBookingsPage = lazy(() =>
  import('./pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerBookingsPage })),
);
const OwnerInspectionsPage = lazy(() =>
  import('./pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerInspectionsPage })),
);
const OwnerDepositsPage = lazy(() =>
  import('./pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerDepositsPage })),
);
const OwnerVerificationPage = lazy(() =>
  import('./pages/owner/OwnerOperationsPages').then((m) => ({ default: m.OwnerVerificationPage })),
);

const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
);
const AdminVerificationsPage = lazy(() =>
  import('./pages/admin/AdminQueuesPages').then((m) => ({ default: m.AdminVerificationsPage })),
);
const AdminDisputesPage = lazy(() =>
  import('./pages/admin/AdminQueuesPages').then((m) => ({ default: m.AdminDisputesPage })),
);
const AdminPaymentsPage = lazy(() =>
  import('./pages/admin/AdminQueuesPages').then((m) => ({ default: m.AdminPaymentsPage })),
);
const AdminAuditSettingsPage = lazy(() =>
  import('./pages/admin/AdminQueuesPages').then((m) => ({ default: m.AdminAuditSettingsPage })),
);

function RouteFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-10 py-12">
      <div className="h-64 rounded-2xl bg-surface-container-low animate-pulse" aria-hidden="true" />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <LocationProvider>
        <BrowserRouter>
          <LocationModal />
          <PaymentModal />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Student & Public Portal */}
              <Route element={<StudentLayout />}>
                <Route path="/" element={<ExplorePage />} />
                <Route path="/properties/:id" element={<PropertyDetailPage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/visits" element={<VisitsPage />} />
                <Route path="/booking/:propertyId" element={<BookingCheckoutPage />} />
                <Route path="/tenancy" element={<TenancyPage />} />
                <Route path="/support" element={<SupportPage />} />
                <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/login" element={<AuthPage />} />
              </Route>

              {/* Owner Host Hub */}
              <Route path="/owner" element={<OwnerLayout />}>
                <Route index element={<OwnerDashboardPage />} />
                <Route path="properties" element={<OwnerPropertiesPage />} />
                <Route path="visits" element={<OwnerVisitsPage />} />
                <Route path="bookings" element={<OwnerBookingsPage />} />
                <Route path="inspections" element={<OwnerInspectionsPage />} />
                <Route path="deposits" element={<OwnerDepositsPage />} />
                <Route path="verification" element={<OwnerVerificationPage />} />
              </Route>

              {/* Admin / Ombudsman Portal */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminDashboardPage />} />
                <Route path="verifications" element={<AdminVerificationsPage />} />
                <Route path="disputes" element={<AdminDisputesPage />} />
                <Route path="payments" element={<AdminPaymentsPage />} />
                <Route path="audit-settings" element={<AdminAuditSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </LocationProvider>
    </AuthProvider>
  );
}
