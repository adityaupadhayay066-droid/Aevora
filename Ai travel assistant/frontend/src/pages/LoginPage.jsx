import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_SPECIAL_CHAR_PATTERN = /[@$!%*?&#^()_\-+=.,:;~]/;
const PASSWORD_SPECIAL_CHAR_MESSAGE = 'Your password must contain at least one special character.';
const REMEMBERED_EMAIL_KEY = 'aveora_remembered_email';
const LOGIN_LOCKOUT_KEY = 'aveora_login_lockout_until';

function resolveSafeRedirect(locationStateFrom, queryRedirect) {
  const candidate =
    (typeof locationStateFrom === 'string'
      ? locationStateFrom
      : locationStateFrom?.pathname
      ? `${locationStateFrom.pathname}${locationStateFrom.search || ''}`
      : null) || queryRedirect;

  if (
    typeof candidate === 'string' &&
    candidate.startsWith('/') &&
    !candidate.startsWith('//') &&
    !candidate.startsWith('/login') &&
    !candidate.startsWith('/register') &&
    !candidate.startsWith('/signup') &&
    !candidate.startsWith('/session-expired')
  ) {
    return candidate;
  }
  return '/';
}

/**
 * Authentic Google G multicolor vector logo.
 */
function GoogleLogo() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export default function LoginPage({ defaultMode } = {}) {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const urlMode =
    searchParams.get('mode') === 'register' || defaultMode === 'register'
      ? 'register'
      : 'login';
  const [isRegister, setIsRegister] = useState(urlMode === 'register');

  // Form fields (with optional Remember Me prefill)
  const [name, setName] = useState('');
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBERED_EMAIL_KEY));
    } catch {
      return true;
    }
  });
  const [showPassword, setShowPassword] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);

  // Two-factor inline challenge
  const [twoFactorChallenge, setTwoFactorChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(true);

  const [dirty, setDirty] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [googleNotice, setGoogleNotice] = useState('');
  const [lockoutUntil, setLockoutUntil] = useState(null);
  const isLoginLocked = false;

  useEffect(() => {
    try {
      localStorage.removeItem(LOGIN_LOCKOUT_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const consentRef = useRef(null);
  const otpRef = useRef(null);

  const {
    login,
    register,
    verifyTwoFactor,
    isAuthenticated,
    user,
    isLoggingIn,
    isSigningUp,
  } = useAuth();
  const isSubmitting = isRegister ? isSigningUp : isLoggingIn;

  const redirectTarget = useMemo(
    () => resolveSafeRedirect(location.state?.from, searchParams.get('redirect')),
    [location.state, searchParams]
  );

  useEffect(() => {
    setIsRegister(urlMode === 'register');
    setTwoFactorChallenge(null);
    setOtpCode('');
    setFormError('');
    setGoogleNotice('');
    setFieldErrors({});
    setDirty({});
    setPrivacyConsent(false);
  }, [urlMode]);

  const switchMode = (targetRegister) => {
    if (isSubmitting) return;
    setIsRegister(targetRegister);
    setTwoFactorChallenge(null);
    setOtpCode('');
    setFormError('');
    setGoogleNotice('');
    setFieldErrors({});
    setDirty({});
    setShowPassword(false);
    setPrivacyConsent(false);

    if (targetRegister) {
      navigate('/register', { replace: true, state: location.state });
    } else {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('mode');
      const qs = nextParams.toString();
      navigate(qs ? `/login?${qs}` : '/login', { replace: true, state: location.state });
    }
  };

  const validateSingleField = (field, values = { name, email, password, otpCode }) => {
    if (field === 'name' && isRegister) {
      const trimmed = values.name.trim();
      if (!trimmed) return 'Full name is required.';
      if (trimmed.length < 2) return 'Name must be at least 2 characters.';
      return '';
    }
    if (field === 'email') {
      const trimmed = values.email.trim();
      if (!trimmed) return 'Email address is required.';
      if (!EMAIL_PATTERN.test(trimmed)) return 'Enter a valid email address.';
      return '';
    }
    if (field === 'password') {
      if (!values.password) return 'Password is required.';
      if (isRegister && !PASSWORD_SPECIAL_CHAR_PATTERN.test(values.password)) {
        return PASSWORD_SPECIAL_CHAR_MESSAGE;
      }
      return '';
    }
    if (field === 'otpCode' && twoFactorChallenge) {
      if (!values.otpCode.trim()) return 'Enter your 6-digit verification code or backup code.';
      return '';
    }
    return '';
  };

  const handleFieldBlur = (field) => {
    setDirty((prev) => ({ ...prev, [field]: true }));
    const err = validateSingleField(field);
    setFieldErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleFieldChange = (field, nextValue, setter) => {
    setter(nextValue);
    if (formError) setFormError('');
    if (googleNotice) setGoogleNotice('');
    if (fieldErrors[field]) {
      const updatedErr = validateSingleField(field, {
        name,
        email,
        password,
        otpCode,
        [field]: nextValue,
      });
      if (!updatedErr) {
        setFieldErrors((prev) => ({ ...prev, [field]: '' }));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setFormError('');
    setGoogleNotice('');

    if (twoFactorChallenge) {
      const otpErr = validateSingleField('otpCode');
      if (otpErr) {
        setDirty((prev) => ({ ...prev, otpCode: true }));
        setFieldErrors({ otpCode: otpErr });
        otpRef.current?.focus();
        return;
      }

      const res = await verifyTwoFactor({
        userId: twoFactorChallenge.userId,
        otpCode: otpCode.trim(),
        challengeToken: twoFactorChallenge.challengeToken,
        trustDevice,
      });

      if (res.success) {
        navigate(redirectTarget, { replace: true });
      } else {
        setFormError(res.error || 'Verification code invalid or expired.');
      }
      return;
    }

    const nextErrors = {};
    if (isRegister) {
      const nameErr = validateSingleField('name');
      if (nameErr) nextErrors.name = nameErr;
    }
    const emailErr = validateSingleField('email');
    if (emailErr) nextErrors.email = emailErr;

    const passErr = validateSingleField('password');
    if (passErr) nextErrors.password = passErr;

    if (!privacyConsent) {
      nextErrors.privacyConsent = 'Please agree to the Privacy Policy to continue.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setDirty({ name: true, email: true, password: true, privacyConsent: true });
      setFieldErrors(nextErrors);
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      else if (nextErrors.privacyConsent) consentRef.current?.focus();
      return;
    }

    try {
      if (isRegister) {
        const res = await register({
          name: name.trim(),
          email: email.trim(),
          password,
          phone,
        });

        if (res.success) {
          navigate(redirectTarget, { replace: true });
        } else {
          setFormError(res.error || 'Registration could not be completed.');
        }
      } else {
        if (isLoginLocked) {
          setFormError('Too many failed login attempts. The website is locked for 24 hours.');
          return;
        }
        const res = await login(email.trim(), password);

        try {
          if (rememberMe && email.trim()) {
            localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
          } else {
            localStorage.removeItem(REMEMBERED_EMAIL_KEY);
          }
        } catch {
          // Ignore storage quota restrictions
        }

        if (res.twoFactorRequired && res.challenge) {
          setTwoFactorChallenge(res.challenge);
          setOtpCode('');
          setFieldErrors({});
          window.setTimeout(() => otpRef.current?.focus(), 40);
          return;
        }

        if (res.success) {
          try {
            localStorage.removeItem(LOGIN_LOCKOUT_KEY);
          } catch {
            // Ignore storage errors
          }
          setLockoutUntil(null);
          navigate(redirectTarget, { replace: true });
        } else {
          const errMsg = res.error || 'The password is incorrect.';
          setFormError(errMsg);
        }
      }
    } catch (_err) {
      setFormError('Unable to reach Aveora authentication service.');
    }
  };

  const handleGoogleAuth = () => {
    setFormError('');
    setGoogleNotice(
      'Google OAuth is not configured on this server. Sign in using your registered email address and password, or use Passkey.'
    );
  };

  if (isAuthenticated && user && !isSubmitting) {
    return (
      <div className="text-center">
        <span className="text-[10px] font-sans uppercase tracking-[0.26em] text-[#C7AD85] block mb-2.5">
          Active Member Session
        </span>

        <div className="w-11 h-11 rounded-[2px] bg-[#0B111A] border border-[#C7AD85]/40 flex items-center justify-center mx-auto my-4 text-white">
          <Check className="w-5 h-5 text-[#C7AD85]" />
        </div>

        <h1 className="font-atelier font-normal text-3xl text-white tracking-[-0.01em]">
          Session Verified
        </h1>
        <p className="text-xs text-[#B8BEC7] mt-2 leading-relaxed">
          Signed in as{' '}
          <span className="text-white font-medium">
            {user.name || user.email}
          </span>
        </p>
        <p className="text-[11px] font-mono text-[#858D99] mt-1">{user.email}</p>

        <div className="h-px w-full bg-white/[0.12] my-6" />

        <div className="flex flex-col gap-2.5">
          <Link
            to="/"
            className="w-full h-11 rounded-[2px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 transition-colors"
          >
            <span>Return to Home</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/dashboard"
            className="w-full h-11 rounded-[2px] border border-white/[0.18] hover:border-[#C7AD85]/70 text-white text-[11px] uppercase tracking-[0.2em] flex items-center justify-center transition-colors"
          >
            Enter Traveler Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Editorial Eyebrow & Serif Header */}
      <header className="text-center">
        <span className="text-[10px] font-sans uppercase tracking-[0.28em] text-[#C7AD85] font-medium block mb-2">
          {twoFactorChallenge
            ? 'Two-Factor Verification'
            : isRegister
            ? 'Join Aveora'
            : 'Welcome Back to Aveora'}
        </span>

        <h1 className="font-atelier font-normal text-3xl sm:text-[34px] leading-[1.1] tracking-[-0.015em] text-white">
          {twoFactorChallenge
            ? 'Security Challenge'
            : isRegister
            ? 'Begin your journey.'
            : 'Your journey continues.'}
        </h1>

        <p className="text-xs text-[#B8BEC7] mt-1.5 leading-relaxed font-light">
          {twoFactorChallenge
            ? `Enter the verification code dispatched to ${twoFactorChallenge.email}.`
            : isRegister
            ? 'Create your profile for bespoke routes and sanctuaries.'
            : 'Welcome back. Sign in to discover what awaits you.'}
        </p>
      </header>

      <div className="h-px w-full bg-white/[0.12] my-3" />

      {/* Authentication Error / Google Capability Notice */}
      {formError && (
        <div
          role="alert"
          className="mb-3.5 px-3 py-2.5 rounded-[2px] bg-[#1B0D10]/90 border border-[#C81E32]/50 text-[#FCA5A5] text-xs flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
          <span className="leading-relaxed">{formError}</span>
        </div>
      )}

      {googleNotice && (
        <div
          role="status"
          className="mb-3.5 px-3 py-2.5 rounded-[2px] bg-[#0B111A] border border-[#C7AD85]/45 text-[#B8BEC7] text-xs flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-[#C7AD85] shrink-0 mt-0.5" />
          <span className="leading-relaxed">{googleNotice}</span>
        </div>
      )}

      {/* Accessible Form */}
      <form onSubmit={handleSubmit} autoComplete="on" noValidate className="space-y-3">
        {twoFactorChallenge ? (
          <>
            <div>
              <label
                htmlFor="auth-otp"
                className="block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5"
              >
                Verification Code
              </label>
              <div className="relative group">
                <KeyRound className="w-4 h-4 text-[#858D99] group-focus-within:text-[#C7AD85] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={otpRef}
                  id="auth-otp"
                  name="otpCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  enterKeyHint="done"
                  required
                  aria-invalid={Boolean(dirty.otpCode && fieldErrors.otpCode)}
                  aria-describedby={
                    dirty.otpCode && fieldErrors.otpCode ? 'auth-otp-error' : undefined
                  }
                  value={otpCode}
                  onBlur={() => handleFieldBlur('otpCode')}
                  onChange={(e) => handleFieldChange('otpCode', e.target.value, setOtpCode)}
                  placeholder="6-digit OTP or recovery code"
                  className="w-full h-11 pl-10 pr-4 rounded-[2px] bg-[#05080D]/38 backdrop-blur-sm border border-white/[0.18] focus:bg-[#05080D]/55 focus:border-[#C7AD85] focus:outline-none text-sm text-white placeholder:text-[#B8BEC7]/65 tracking-[0.14em] font-mono tabular-nums transition-colors"
                />
              </div>
              {dirty.otpCode && fieldErrors.otpCode && (
                <p id="auth-otp-error" className="mt-1.5 text-[11px] text-[#FCA5A5]">
                  {fieldErrors.otpCode}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <input
                id="auth-trust-device"
                type="checkbox"
                checked={trustDevice}
                onChange={(e) => setTrustDevice(e.target.checked)}
                className="w-3.5 h-3.5 rounded-[2px] accent-[#C7AD85] bg-[#0B111A] border border-white/25 cursor-pointer"
              />
              <label
                htmlFor="auth-trust-device"
                className="text-xs text-[#B8BEC7] cursor-pointer select-none"
              >
                Trust this browser for 30 days
              </label>
            </div>
          </>
        ) : (
          <>
            {isRegister && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5"
                  >
                    Full Name
                  </label>
                  <div className="relative group">
                    <User className="w-4 h-4 text-[#858D99] group-focus-within:text-[#C7AD85] transition-colors absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={nameRef}
                      id="auth-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      enterKeyHint="next"
                      required
                      aria-invalid={Boolean(dirty.name && fieldErrors.name)}
                      aria-describedby={
                        dirty.name && fieldErrors.name ? 'auth-name-error' : undefined
                      }
                      value={name}
                      onBlur={() => handleFieldBlur('name')}
                      onChange={(e) => handleFieldChange('name', e.target.value, setName)}
                      placeholder="Full name"
                      className="w-full h-11 pl-9 pr-3 rounded-[2px] bg-[#05080D]/38 backdrop-blur-sm border border-white/[0.18] focus:bg-[#05080D]/55 focus:border-[#C7AD85] focus:outline-none text-base sm:text-sm text-white placeholder:text-[#B8BEC7]/65 transition-colors"
                    />
                  </div>
                  {dirty.name && fieldErrors.name && (
                    <p id="auth-name-error" className="mt-1 text-[11px] text-[#FCA5A5]">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="auth-phone"
                      className="block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7]"
                    >
                      Phone
                    </label>
                    <span className="text-[9.5px] text-[#858D99] uppercase tracking-[0.12em]">
                      Optional
                    </span>
                  </div>
                  <div className="relative group">
                    <Phone className="w-4 h-4 text-[#858D99] group-focus-within:text-[#C7AD85] transition-colors absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      enterKeyHint="next"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full h-11 pl-9 pr-3 rounded-[2px] bg-[#05080D]/38 backdrop-blur-sm border border-white/[0.18] focus:bg-[#05080D]/55 focus:border-[#C7AD85] focus:outline-none text-base sm:text-sm text-white placeholder:text-[#B8BEC7]/65 font-mono tabular-nums transition-colors"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5"
              >
                Email Address
              </label>
              <div className="relative group">
                <Mail className="w-4 h-4 text-[#858D99] group-focus-within:text-[#C7AD85] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={emailRef}
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="none"
                  enterKeyHint="next"
                  required
                  aria-invalid={Boolean(dirty.email && fieldErrors.email)}
                  aria-describedby={
                    dirty.email && fieldErrors.email ? 'auth-email-error' : undefined
                  }
                  value={email}
                  onBlur={() => handleFieldBlur('email')}
                  onChange={(e) => handleFieldChange('email', e.target.value, setEmail)}
                  placeholder="Enter your email address"
                  className="w-full h-11 pl-10 pr-4 rounded-[2px] bg-[#05080D]/38 backdrop-blur-sm border border-white/[0.18] focus:bg-[#05080D]/55 focus:border-[#C7AD85] focus:outline-none text-base sm:text-sm text-white placeholder:text-[#B8BEC7]/65 transition-colors"
                />
              </div>
              {dirty.email && fieldErrors.email && (
                <p id="auth-email-error" className="mt-1.5 text-[11px] text-[#FCA5A5]">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-[10px] font-sans uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5"
              >
                Password
              </label>
              <div className="relative group">
                <Lock className="w-4 h-4 text-[#858D99] group-focus-within:text-[#C7AD85] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={passwordRef}
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  enterKeyHint="done"
                  required
                  aria-invalid={Boolean(dirty.password && fieldErrors.password)}
                  aria-describedby={
                    dirty.password && fieldErrors.password ? 'auth-password-error' : undefined
                  }
                  value={password}
                  onBlur={() => handleFieldBlur('password')}
                  onChange={(e) =>
                    handleFieldChange('password', e.target.value, setPassword)
                  }
                  placeholder="Enter your password"
                  className="w-full h-11 pl-10 pr-11 rounded-[2px] bg-[#05080D]/38 backdrop-blur-sm border border-white/[0.18] focus:bg-[#05080D]/55 focus:border-[#C7AD85] focus:outline-none text-base sm:text-sm text-white placeholder:text-[#B8BEC7]/65 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#858D99] hover:text-[#C7AD85] transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C7AD85] rounded-[2px]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {dirty.password && fieldErrors.password && (
                <p id="auth-password-error" className="mt-1.5 text-[11px] text-[#FCA5A5]">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {/* Remember Me & Forgot Password Row */}
            {!isRegister && (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <label
                  htmlFor="auth-remember"
                  className="inline-flex items-center gap-2 text-xs text-[#B8BEC7] cursor-pointer select-none"
                >
                  <input
                    id="auth-remember"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded-[2px] accent-[#C7AD85] [color-scheme:dark] cursor-pointer"
                  />
                  <span>Remember me</span>
                </label>

                <Link
                  to="/forgot-password"
                  className="text-[11px] text-[#B8BEC7] hover:text-[#C7AD85] transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
            )}

            {/* Required DPDP Explicit Data Processing Consent (Unchecked by default) */}
            <div className="pt-1">
              <label
                htmlFor="auth-privacy-consent"
                className="flex items-start gap-2.5 text-[11.5px] text-[#B8BEC7] cursor-pointer select-none leading-snug"
              >
                <input
                  ref={consentRef}
                  id="auth-privacy-consent"
                  type="checkbox"
                  required
                  checked={privacyConsent}
                  aria-invalid={Boolean(dirty.privacyConsent && fieldErrors.privacyConsent)}
                  aria-describedby={
                    dirty.privacyConsent && fieldErrors.privacyConsent ? 'auth-consent-error' : undefined
                  }
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setPrivacyConsent(checked);
                    if (checked) {
                      setFieldErrors((prev) => ({ ...prev, privacyConsent: '' }));
                    }
                  }}
                  className="mt-0.5 w-3.5 h-3.5 rounded-[2px] accent-[#C7AD85] [color-scheme:dark] cursor-pointer shrink-0"
                />
                <span>
                  I agree to the{' '}
                  <Link
                    to="/privacy-policy"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#C7AD85] hover:underline font-medium"
                  >
                    Privacy Policy
                  </Link>{' '}
                  and consent to the processing of my personal data.
                </span>
              </label>
              {dirty.privacyConsent && fieldErrors.privacyConsent && (
                <p id="auth-consent-error" role="alert" className="mt-1 text-[11px] text-[#FCA5A5]">
                  {fieldErrors.privacyConsent}
                </p>
              )}
            </div>
          </>
        )}

        {/* Primary Champagne-Gold CTA */}
        <div className="pt-1.5">
          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="w-full h-11 rounded-[2px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] font-sans text-[11px] font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {twoFactorChallenge
                    ? 'Verifying...'
                    : isRegister
                    ? 'Creating Account...'
                    : 'Signing In...'}
                </span>
              </>
            ) : (
              <>
                <span>
                  {twoFactorChallenge
                    ? 'Verify Security Code'
                    : isRegister
                    ? 'Create Aveora Account'
                    : 'Sign In to Aveora'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </form>

      {/* Social Authentication & Passkey */}
      {!twoFactorChallenge && (
        <>
          <div className="flex items-center gap-3 my-3">
            <span className="h-px flex-1 bg-white/[0.14]" />
            <span className="text-[9.5px] font-sans uppercase tracking-[0.24em] text-[#858D99]">
              Or Continue With
            </span>
            <span className="h-px flex-1 bg-white/[0.14]" />
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleGoogleAuth}
              className="w-full h-10 rounded-[2px] bg-[#05080D]/38 hover:bg-[#05080D]/60 backdrop-blur-sm border border-white/[0.18] hover:border-[#C7AD85]/60 text-white text-xs font-medium flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <GoogleLogo />
              <span>Continue with Google</span>
            </button>

            {!isRegister && (
              <Link
                to="/passkey"
                state={location.state}
                className="w-full h-10 rounded-[2px] bg-[#05080D]/25 hover:bg-[#05080D]/45 border border-white/[0.14] hover:border-[#C7AD85]/45 text-[#B8BEC7] hover:text-white text-[10.5px] uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors"
              >
                <Fingerprint className="w-3.5 h-3.5 text-[#C7AD85]" />
                <span>Sign In with Passkey</span>
              </Link>
            )}
          </div>
        </>
      )}

      {/* Registration / Switch Footer */}
      <div className="mt-3.5 pt-3 border-t border-white/[0.12] flex items-center justify-center gap-1.5 text-xs">
        {twoFactorChallenge ? (
          <button
            type="button"
            onClick={() => {
              setTwoFactorChallenge(null);
              setOtpCode('');
              setFormError('');
              setFieldErrors({});
            }}
            className="text-[11px] uppercase tracking-[0.18em] text-[#B8BEC7] hover:text-[#C7AD85] transition-colors cursor-pointer"
          >
            Return to Member Sign In
          </button>
        ) : (
          <>
            <span className="text-[#B8BEC7]">
              {isRegister ? 'Already an Aveora member?' : 'New to Aveora?'}
            </span>
            <button
              type="button"
              onClick={() => switchMode(!isRegister)}
              className="text-[#C7AD85] hover:text-white font-medium transition-colors cursor-pointer"
            >
              {isRegister ? 'Sign in' : 'Create account'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
