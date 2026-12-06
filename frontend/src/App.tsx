import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LocationModal } from './components/LocationModal';
import { PaymentModal } from './components/PaymentModal';
import { AuthProvider } from './context/AuthContext';
import { LocationProvider } from './context/LocationContext';
import { AdminLayout } from './layouts/AdminLayout';
import { OwnerLayout } from './layouts/OwnerLayout';
import { StudentLayout } from './layouts/StudentLayout';
import { AdminLoginPage, AuthPage } from './pages/AuthPages';
import { PrivacyPolicyPage, TermsPage } from './pages/LegalPages';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import {
  AdminAuditSettingsPage,
  AdminDisputesPage,
  AdminPaymentsPage,
  AdminVerificationsPage,
} from './pages/admin/AdminQueuesPages';
import { OwnerDashboardPage } from './pages/owner/OwnerDashboardPage';
import {
  OwnerBookingsPage,
  OwnerDepositsPage,
  OwnerInspectionsPage,
  OwnerVerificationPage,
  OwnerVisitsPage,
} from './pages/owner/OwnerOperationsPages';
import { OwnerPropertiesPage } from './pages/owner/OwnerPropertiesPage';
import { BookingCheckoutPage } from './pages/student/BookingCheckoutPage';
import { ComparePage } from './pages/student/ComparePage';
import { ExplorePage } from './pages/student/ExplorePage';
import { PropertyDetailPage } from './pages/student/PropertyDetailPage';
import { SupportPage, TenancyPage, VisitsPage } from './pages/student/TenancyAndVisitsPages';

export default function App() {
  return (
    <AuthProvider>
      <LocationProvider>
        <BrowserRouter>
          <LocationModal />
          <PaymentModal />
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
        </BrowserRouter>
      </LocationProvider>
    </AuthProvider>
  );
}
