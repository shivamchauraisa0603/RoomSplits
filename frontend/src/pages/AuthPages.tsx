import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertBanner } from '../components/Common';
import { RoomsplitsKeyMark, RoomsplitsLogo } from '../components/RoomsplitsLogo';
import { SeoHead } from '../components/SeoHead';
import { SiteFooter } from '../components/SiteFooter';
import { useAuth } from '../context/AuthContext';
import { useLocationContext } from '../context/LocationContext';
import { authApi, extractErrorMessage } from '../lib/api';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'owner' ? 'owner' : 'student';
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [authMethod, setAuthMethod] = useState<'email' | 'mobile'>('email');
  const [role, setRole] = useState<'student' | 'owner'>(initialRole);
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [smsOtpAvailable, setSmsOtpAvailable] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const { loginWithOtp, registerWithOtp } = useAuth();
  const { location, openLocationModal } = useLocationContext();
  const navigate = useNavigate();

  useEffect(() => {
    authApi
      .getCapabilities()
      .then((cap) => setSmsOtpAvailable(Boolean(cap.smsOtpAvailable)))
      .catch(() => setSmsOtpAvailable(false));
  }, []);

  const resetOtpState = () => {
    setOtp('');
    setOtpSent(false);
    setError('');
    setInfo('');
  };

  const handleSendOtp = async () => {
    setError('');
    setInfo('');
    const trimmedEmail = email.trim().toLowerCase();
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);

    if (authMethod === 'email') {
      if (!isValidEmail) {
        setError('Enter a valid email address to receive your OTP.');
        return;
      }
    } else {
      if (!smsOtpAvailable) {
        setError('Mobile OTP service is unavailable for now. Please use Email OTP instead.');
        return;
      }
      if (!/^[6-9]\d{9}$/.test(mobile)) {
        setError('Enter a valid 10-digit Indian mobile number starting with 6-9.');
        return;
      }
    }

    setSendingOtp(true);
    try {
      const payload =
        authMethod === 'email'
          ? { email: trimmedEmail, mode }
          : { mobile, mode };
      const res = await authApi.sendOtp(payload);
      setOtpSent(true);
      if (res.devOtp) {
        setOtp(res.devOtp);
        setInfo(`${res.message}. Dev OTP auto-filled: ${res.devOtp}`);
      } else if (res.sentVia === 'email') {
        setInfo(`OTP sent to ${res.maskedEmail || trimmedEmail} — check your inbox/spam.`);
      } else if (res.sentVia === 'sms') {
        setInfo(`${res.message}. Check your SMS on ${mobile} for the 6-digit OTP.`);
      } else {
        setInfo(`${res.message} (Check server logs for your 6-digit OTP.)`);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const trimmedEmail = email.trim().toLowerCase();
    try {
      const trimmedMobile = mobile.replace(/\D/g, '').slice(0, 10);
      if (mode === 'register' && role === 'owner' && !/^[6-9]\d{9}$/.test(trimmedMobile)) {
        setError('Enter a valid 10-digit Indian mobile number starting with 6-9 (required for Owner registration).');
        setBusy(false);
        return;
      }
      const u =
        mode === 'login'
          ? await loginWithOtp(
              authMethod === 'email' ? { email: trimmedEmail, otp } : { mobile: trimmedMobile, otp }
            )
          : await registerWithOtp({
              name,
              otp,
              otpChannel: authMethod,
              role,
              ...(authMethod === 'email'
                ? {
                    email: trimmedEmail,
                    ...(trimmedMobile.length === 10 ? { mobile: trimmedMobile } : {}),
                  }
                : { mobile: trimmedMobile }),
            });
      navigate(u.role === 'owner' ? '/owner' : u.role === 'admin' ? '/admin' : '/');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-10">
      <SeoHead title="Sign In or Register | Roomsplits" canonicalPath="/login" noIndex />
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden bg-surface-container-lowest border border-outline-variant/40 shadow-xl">
        {/* Left white-theme trust panel (shown below form on mobile) */}
        <div className="order-2 lg:order-1 lg:col-span-5 bg-surface-container-low p-5 sm:p-8 flex flex-col justify-between gap-6 border-t lg:border-t-0 lg:border-r border-outline-variant/40">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#131829] text-white shadow-sm">
              <RoomsplitsKeyMark className="w-8 h-5 text-white" />
              <span className="text-label-sm uppercase tracking-widest font-extrabold">Roomsplits</span>
            </div>
            <h1 className="text-headline-md sm:text-headline-lg text-on-surface">
              Verified Student Housing &amp; Host Access
            </h1>
            <p className="text-body-md text-on-surface-variant">
              Passwordless Email &amp; Mobile OTP sign-in for students booking ₹9 visits &amp; stays, and hostel owners managing verified inventory.
            </p>

            <div className="space-y-3 pt-2">
              <div className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 flex items-start gap-3">
                <span className="material-symbols-outlined text-secondary-container text-[20px]" aria-hidden="true">calendar_month</span>
                <div>
                  <p className="text-label-lg text-on-surface">₹9 Anti-Scam Visit Shield</p>
                  <p className="text-body-sm text-on-surface-variant">Guaranteed walkthrough slots with instant refund protection.</p>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 flex items-start gap-3">
                <span className="material-symbols-outlined text-tertiary text-[20px]" aria-hidden="true">shield_lock</span>
                <div>
                  <p className="text-label-lg text-on-surface">Verified Move-In Checklist &amp; Direct Owner Payment</p>
                  <p className="text-body-sm text-on-surface-variant">Co-signed move-in checklists &amp; fair dispute arbitration.</p>
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={openLocationModal}
            className="w-full p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 hover:border-primary/50 text-left flex items-center justify-between gap-2 transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">my_location</span>
              <span className="text-body-sm text-on-surface truncate">
                {location ? `Location: ${location.label}` : 'Auto-fetch live location'}
              </span>
            </div>
            <span className="text-label-sm text-primary shrink-0">Change</span>
          </button>
        </div>

        {/* Right Form (primary first on mobile) */}
        <div className="order-1 lg:order-2 lg:col-span-7 p-4 sm:p-8 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <span className="text-label-sm uppercase tracking-wider text-primary font-bold">
                OTP Passwordless Access
              </span>
              <h2 className="text-headline-md text-on-surface mt-0.5">
                {mode === 'login' ? 'Sign in to Roomsplits' : 'Create your Roomsplits account'}
              </h2>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary-fixed text-primary flex items-center justify-center shrink-0" aria-hidden="true">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">login</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface-container-low">
            <button
              type="button"
              aria-pressed={mode === 'login'}
              onClick={() => {
                setMode('login');
                resetOtpState();
              }}
              className={`min-h-[40px] py-2 rounded-lg text-label-md transition-all ${
                mode === 'login' ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-on-surface-variant'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              aria-pressed={mode === 'register'}
              onClick={() => {
                setMode('register');
                resetOtpState();
              }}
              className={`min-h-[40px] py-2 rounded-lg text-label-md transition-all ${
                mode === 'register' ? 'bg-surface-container-lowest text-primary shadow-sm' : 'text-on-surface-variant'
              }`}
            >
              Register
            </button>
          </div>

          <AlertBanner type="error" message={error} onClose={() => setError('')} />
          <AlertBanner type="info" message={info} onClose={() => setInfo('')} />

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <span id="auth-account-type-label" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                    Account Type
                  </span>
                  <div role="group" aria-labelledby="auth-account-type-label" className="grid grid-cols-2 gap-2">
                    {(['student', 'owner'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={role === r}
                        onClick={() => setRole(r)}
                        className={`min-h-[44px] py-2.5 px-3 rounded-xl border text-label-md capitalize transition-all ${
                          role === r
                            ? 'border-primary bg-primary-fixed/40 text-primary'
                            : 'border-outline-variant/50 bg-surface-container-low text-on-surface-variant'
                        }`}
                      >
                        {r === 'student' ? 'Student Tenant' : 'PG / Hostel Owner'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-full-name" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="auth-full-name"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="w-full h-12 min-h-[48px] px-4 rounded-xl bg-surface-container-low border border-outline-variant/50 focus:outline-none focus:border-primary text-base sm:text-body-md"
                  />
                </div>
              </>
            )}

            <div>
              <span id="auth-method-label" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                {mode === 'login' ? 'Sign In With (Student & Owner)' : 'Verify With (Choose Email or Mobile)'}
              </span>
              <div role="group" aria-labelledby="auth-method-label" className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  aria-pressed={authMethod === 'email'}
                  onClick={() => {
                    setAuthMethod('email');
                    resetOtpState();
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-label-md flex items-center justify-center gap-1.5 transition-all ${
                    authMethod === 'email'
                      ? 'border-primary bg-primary-fixed/40 text-primary'
                      : 'border-outline-variant/50 bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">mail</span>
                  <span>Email OTP</span>
                </button>
                <button
                  type="button"
                  aria-pressed={authMethod === 'mobile'}
                  onClick={() => {
                    setAuthMethod('mobile');
                    resetOtpState();
                  }}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-label-md flex items-center justify-center gap-1.5 transition-all ${
                    authMethod === 'mobile'
                      ? 'border-primary bg-primary-fixed/40 text-primary'
                      : 'border-outline-variant/50 bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">smartphone</span>
                  <span>Mobile OTP</span>
                  {!smsOtpAvailable && (
                    <span className="px-1.5 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed text-[10px] font-bold uppercase">
                      Soon
                    </span>
                  )}
                </button>
              </div>
            </div>

            {authMethod === 'email' ? (
              <div className="space-y-3">
                <div>
                  <label htmlFor="auth-email" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                    {mode === 'login' ? 'Registered Email Address' : 'Email Address (OTP sent here)'}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      id="auth-email"
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@hostelname.in"
                      className="w-full sm:flex-1 h-12 min-h-[48px] px-4 rounded-xl bg-surface-container-low border border-outline-variant/50 focus:outline-none focus:border-primary text-base sm:text-body-md"
                    />
                    <button
                      type="button"
                      disabled={sendingOtp || busy}
                      onClick={handleSendOtp}
                      className="w-full sm:w-auto px-5 h-12 min-h-[48px] rounded-xl bg-secondary-container hover:bg-secondary text-on-secondary text-label-md font-bold transition-colors shrink-0 disabled:opacity-50"
                    >
                      {sendingOtp ? 'Sending...' : otpSent ? 'Resend OTP' : 'Send OTP'}
                    </button>
                  </div>
                </div>
                {mode === 'register' && (
                  <div>
                    <label htmlFor="auth-contact-mobile" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                      10-Digit Mobile Number {role === 'owner' ? '* (Required for Owner Contact)' : '(Optional)'}
                    </label>
                    <input
                      id="auth-contact-mobile"
                      inputMode="numeric"
                      required={role === 'owner'}
                      pattern={role === 'owner' ? '[6-9]\\d{9}' : undefined}
                      title={role === 'owner' ? 'Enter a valid 10-digit Indian mobile number starting with 6-9' : undefined}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="9876543210"
                      className="w-full h-12 min-h-[48px] px-4 rounded-xl bg-surface-container-low border border-outline-variant/50 focus:outline-none focus:border-primary text-base sm:text-body-md tabular-nums"
                    />
                  </div>
                )}
              </div>
            ) : !smsOtpAvailable ? (
              <div
                role="status"
                className="rounded-xl bg-secondary-fixed/50 border border-secondary/40 p-4 space-y-2.5"
              >
                <div className="flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-secondary text-[20px] shrink-0 mt-0.5" aria-hidden="true">
                    sms_failed
                  </span>
                  <div className="space-y-1">
                    <p className="text-title-sm text-on-surface font-bold">
                      Mobile OTP Service Unavailable for Now
                    </p>
                    <p className="text-body-sm text-on-surface-variant">
                      SMS OTP verification is temporarily unavailable. Please use <strong>Email OTP</strong> to{' '}
                      {mode === 'login' ? 'sign in' : 'register'} right now
                      {mode === 'register' ? ' (you can also save your mobile number right below Email).' : '.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('email');
                    resetOtpState();
                  }}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-md font-semibold"
                >
                  Use Email OTP Instead →
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <label htmlFor="auth-mobile" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                  {mode === 'login' ? 'Registered Mobile Number' : '10-Digit Mobile Number (OTP sent here)'}
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    id="auth-mobile"
                    required
                    inputMode="numeric"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    className="w-full sm:flex-1 h-12 min-h-[48px] px-4 rounded-xl bg-surface-container-low border border-outline-variant/50 focus:outline-none focus:border-primary text-base sm:text-body-md tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={sendingOtp || busy}
                    onClick={handleSendOtp}
                    className="w-full sm:w-auto px-5 h-12 min-h-[48px] rounded-xl bg-secondary-container hover:bg-secondary text-on-secondary text-label-md font-bold transition-colors shrink-0 disabled:opacity-50"
                  >
                    {sendingOtp ? 'Sending...' : otpSent ? 'Resend OTP' : 'Send OTP'}
                  </button>
                </div>
              </div>
            )}

            {(authMethod === 'email' || smsOtpAvailable) && (
              <>
                <div>
                  <label htmlFor="auth-otp" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                    6-Digit OTP
                  </label>
                  <input
                    id="auth-otp"
                    required
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    className="w-full h-12 min-h-[48px] px-4 rounded-xl bg-surface-container-low border border-outline-variant/50 focus:outline-none focus:border-primary text-base sm:text-body-md tracking-widest tabular-nums"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy || otp.length !== 6}
                  className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-lg shadow-md transition-colors disabled:opacity-50"
                >
                  {busy ? 'Verifying...' : mode === 'login' ? 'Verify OTP & Sign In' : 'Create Account'}
                </button>
              </>
            )}
            <p className="text-body-sm text-on-surface-variant text-center">
              By continuing, you agree to our{' '}
              <Link to="/privacy-policy" className="text-primary font-semibold hover:underline">
                Privacy Policy
              </Link>{' '}
              and{' '}
              <Link to="/terms" className="text-primary font-semibold hover:underline">
                Terms &amp; Refund Policy
              </Link>
              .
            </p>
          </form>

          {import.meta.env.DEV && (
            <div className="p-3 rounded-xl bg-surface-container-low text-body-sm text-on-surface-variant flex flex-wrap items-center justify-between gap-2">
              <span>Demo accounts:</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setMobile('9822222222');
                    setEmail('aarav.sharma@du.ac.in');
                    resetOtpState();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-label-sm text-primary"
                >
                  Student (aarav.sharma@du.ac.in)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setMobile('9811111111');
                    setEmail('rajesh@trinityestates.in');
                    resetOtpState();
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-label-sm text-primary"
                >
                  Owner (rajesh@trinityestates.in)
                </button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-outline-variant/30 flex flex-wrap items-center justify-between gap-2 text-body-sm text-on-surface-variant">
            <span>Are you a Governance Ombudsman?</span>
            <Link to="/admin/login" className="text-primary font-semibold hover:underline">
              Admin Console Login →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { loginAdmin } = useAuth();
  const { location, openLocationModal } = useLocationContext();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await loginAdmin(email, password);
      navigate('/admin');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col doodle-wallpaper text-on-surface overflow-x-clip">
      <SeoHead title="Governance Console Login | Roomsplits" canonicalPath="/admin/login" noIndex />
      {/* Matching White Header */}
      <header className="sticky top-0 z-40 h-16 sm:h-20 border-b border-outline-variant/40 bg-surface-container-lowest/90 backdrop-blur-xl px-2.5 sm:px-6 lg:px-10 flex items-center justify-between gap-2 sm:gap-3 pt-safe">
        <div className="flex items-center gap-2 min-w-0">
          <Link to="/" className="shrink-0">
            <RoomsplitsLogo badgeText="Governance & Trust" />
          </Link>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openLocationModal}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-label-md text-on-surface-variant"
          >
            <span className="material-symbols-outlined text-primary text-[16px]">my_location</span>
            <span className="max-w-[140px] truncate">{location ? location.label : 'Set Location'}</span>
          </button>
          <Link
            to="/login"
            className="px-2.5 sm:px-3.5 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-label-sm sm:text-label-md text-on-surface whitespace-nowrap"
          >
            <span className="sm:hidden">User Login</span>
            <span className="hidden sm:inline">Student / Owner Login</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden shadow-xl bg-surface-container-lowest border border-outline-variant/40">
          {/* Left White-Theme Info Panel */}
          <div className="lg:col-span-5 bg-surface-container-low p-6 sm:p-8 flex flex-col justify-between gap-6 border-b lg:border-b-0 lg:border-r border-outline-variant/40">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-lowest text-primary text-label-sm uppercase shadow-sm">
                <span className="material-symbols-outlined text-[14px]">gavel</span>
                <span>Statutory Access • Ombudsman Desk</span>
              </div>
              <h1 className="text-headline-md sm:text-headline-lg text-on-surface">
                Governance &amp; Settlement Tribunal Sign In
              </h1>
              <p className="text-body-md text-on-surface-variant">
                Authorized access for Roomsplits compliance officers, property verification auditors, and deposit tribunal arbitrators.
              </p>

              <div className="space-y-3 pt-2">
                <div className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 flex items-start gap-3">
                  <span className="material-symbols-outlined text-primary text-[20px]">security_key</span>
                  <div>
                    <p className="text-label-lg text-on-surface">Role-Gated Admin JWT</p>
                    <p className="text-body-sm text-on-surface-variant">
                      Enforced via /api/v1/auth/admin/login with rotating refresh cookies.
                    </p>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/30 flex items-start gap-3">
                  <span className="material-symbols-outlined text-tertiary text-[20px]">fingerprint</span>
                  <div>
                    <p className="text-label-lg text-on-surface">Immutable Audit Trail</p>
                    <p className="text-body-sm text-on-surface-variant">
                      All admin sign-ins and tribunal rulings are recorded in AuditLog.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 self-start px-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant/40 text-label-sm text-on-surface-variant">
              <span className="w-2 h-2 rounded-full bg-tertiary animate-pulse" />
              <span>Verified Payouts &amp; Model Tenancy Act Ready</span>
            </div>
          </div>

          {/* Right Form */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center gap-5">
            <div>
              <span className="text-label-sm uppercase tracking-wider text-primary font-bold">
                Ombudsman Credentials
              </span>
              <h2 className="text-headline-md text-on-surface mt-0.5">Sign in to Governance Console</h2>
            </div>

            <AlertBanner type="error" message={error} onClose={() => setError('')} />

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                  Official Admin Email
                </label>
                <div className="flex items-center bg-surface-container-low border border-outline-variant/50 rounded-lg px-3.5 h-11 focus-within:border-primary">
                  <span className="material-symbols-outlined text-outline text-[20px] mr-2.5" aria-hidden="true">badge</span>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@roomsplits.in"
                    className="w-full bg-transparent text-on-surface focus:outline-none text-body-md"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-password" className="text-label-sm uppercase text-on-surface-variant block mb-1.5">
                  Passphrase
                </label>
                <div className="flex items-center bg-surface-container-low border border-outline-variant/50 rounded-lg px-3.5 h-11 focus-within:border-primary">
                  <span className="material-symbols-outlined text-outline text-[20px] mr-2.5" aria-hidden="true">lock</span>
                  <input
                    id="admin-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full bg-transparent text-on-surface focus:outline-none text-body-md"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((s) => !s)}
                    className="text-outline hover:text-primary ml-2"
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {showPw ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-bold text-label-lg flex items-center justify-center gap-2 shadow-md transition-colors disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">verified_user</span>
                <span>{busy ? 'Authenticating...' : 'Verify & Enter Governance Console'}</span>
              </button>
            </form>

            {import.meta.env.DEV && (
              <div className="p-3 rounded-xl bg-surface-container-low text-body-sm text-on-surface-variant flex flex-wrap items-center justify-between gap-2">
                <span>Dev Admin: admin@roomsplits.com</span>
                <button
                  type="button"
                  onClick={() => {
                    setEmail('admin@roomsplits.com');
                    setPassword('Admin@Roomsplits123!');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-label-sm text-primary"
                >
                  Fill Demo Admin
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm text-on-surface-variant pt-2 border-t border-outline-variant/30">
              <Link to="/login" className="hover:text-primary font-medium">
                ← Student / Owner OTP Login
              </Link>
              <Link to="/" className="hover:text-primary font-medium">
                Return to Public Site
              </Link>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
