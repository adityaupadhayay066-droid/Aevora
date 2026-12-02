import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  User,
} from 'lucide-react';
import Container from '../components/ui/Container';
import AuthVerificationOverlay from '../components/auth/AuthVerificationOverlay';
import { AtelierEmblem } from '../features/ai-studio/components/StudioPrimitives';
import { useAuth } from '../context/AuthContext';
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    !candidate.startsWith('/login')
  ) {
    return candidate;
  }
  return '/ai-studio';
}

export default function LoginPage({ defaultMode } = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const reducedMotion = usePrefersReducedMotion();

  const urlMode =
    searchParams.get('mode') === 'register' || defaultMode === 'register'
      ? 'register'
      : 'login';
  const [isRegister, setIsRegister] = useState(urlMode === 'register');

  // Form fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Two-factor verification flow (if backend responds with two_factor_required)
  const [twoFactorChallenge, setTwoFactorChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(true);

  // Interaction & verification sequence state
  const [dirty, setDirty] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [authPhase, setAuthPhase] = useState('idle'); // 'idle' | 'loading' | 'success'
  const [authenticatedName, setAuthenticatedName] = useState('');

  const cardRef = useRef(null);
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const otpRef = useRef(null);

  const { login, register, verifyTwoFactor, isAuthenticated, user } = useAuth();

  const redirectTarget = useMemo(
    () => resolveSafeRedirect(location.state?.from, searchParams.get('redirect')),
    [location.state, searchParams]
  );

  // Sync mode when top navbar links switch between /login and /login?mode=register
  useEffect(() => {
    if (authPhase !== 'idle') return;
    setIsRegister(urlMode === 'register');
    setTwoFactorChallenge(null);
    setOtpCode('');
    setFormError('');
    setFieldErrors({});
    setDirty({});
  }, [urlMode]);

  // Subtle architectural card entrance
  useEffect(() => {
    if (reducedMotion || !cardRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        cardRef.current,
        { y: 16, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.7, ease: 'power3.out', clearProps: 'transform,opacity' }
      );
    }, cardRef);
    return () => ctx.revert();
  }, [reducedMotion]);

  const switchMode = (targetRegister) => {
    if (authPhase !== 'idle') return;
    setIsRegister(targetRegister);
    setTwoFactorChallenge(null);
    setOtpCode('');
    setFormError('');
    setFieldErrors({});
    setDirty({});
    setShowPassword(false);

    const nextParams = new URLSearchParams(searchParams);
    if (targetRegister) {
      nextParams.set('mode', 'register');
    } else {
      nextParams.delete('mode');
    }

    if (location.pathname !== '/login') {
      const qs = nextParams.toString();
      navigate(qs ? `/login?${qs}` : '/login', { replace: true, state: location.state });
    } else {
      setSearchParams(nextParams, { replace: true });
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
      if (isRegister && values.password.length < 6) {
        return 'Password must be at least 6 characters.';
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

  const handleAuthRedirect = () => {
    navigate(redirectTarget, { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (authPhase !== 'idle') return;

    setFormError('');

    // Step A: Two-Factor Challenge Verification
    if (twoFactorChallenge) {
      const otpErr = validateSingleField('otpCode');
      if (otpErr) {
        setDirty((prev) => ({ ...prev, otpCode: true }));
        setFieldErrors({ otpCode: otpErr });
        otpRef.current?.focus();
        return;
      }

      setAuthPhase('loading');
      const res = await verifyTwoFactor({
        userId: twoFactorChallenge.userId,
        otpCode: otpCode.trim(),
        challengeToken: twoFactorChallenge.challengeToken,
        trustDevice,
      });

      if (res.success) {
        setAuthenticatedName(res.user?.name || res.user?.email || '');
        setAuthPhase('success');
      } else {
        setAuthPhase('idle');
        setFormError(res.error || 'Verification code invalid or expired.');
      }
      return;
    }

    // Step B: Validate Primary Sign In / Create Account Fields
    const nextErrors = {};
    if (isRegister) {
      const nameErr = validateSingleField('name');
      if (nameErr) nextErrors.name = nameErr;
    }
    const emailErr = validateSingleField('email');
    if (emailErr) nextErrors.email = emailErr;

    const passErr = validateSingleField('password');
    if (passErr) nextErrors.password = passErr;

    if (Object.keys(nextErrors).length > 0) {
      setDirty({ name: true, email: true, password: true });
      setFieldErrors(nextErrors);
      if (nextErrors.name) nameRef.current?.focus();
      else if (nextErrors.email) emailRef.current?.focus();
      else if (nextErrors.password) passwordRef.current?.focus();
      return;
    }

    // Trigger GSAP circular buffering ring only after validation succeeds and backend call dispatches
    setAuthPhase('loading');

    try {
      if (isRegister) {
        const res = await register({
          name: name.trim(),
          email: email.trim(),
          password,
          phone,
        });

        if (res.success) {
          setAuthenticatedName(res.user?.name || name.trim());
          setAuthPhase('success');
        } else {
          setAuthPhase('idle');
          setFormError(res.error || 'Registration could not be completed.');
        }
      } else {
        const res = await login(email.trim(), password);

        if (res.twoFactorRequired && res.challenge) {
          setAuthPhase('idle');
          setTwoFactorChallenge(res.challenge);
          setOtpCode('');
          setFieldErrors({});
          window.setTimeout(() => otpRef.current?.focus(), 40);
          return;
        }

        if (res.success) {
          setAuthenticatedName(res.user?.name || res.user?.email || '');
          setAuthPhase('success');
        } else {
          setAuthPhase('idle');
          setFormError(res.error || 'Invalid email or password.');
        }
      }
    } catch (_err) {
      setAuthPhase('idle');
      setFormError('Unable to reach Aveora authentication service.');
    }
  };

  const activeMode = twoFactorChallenge ? '2fa' : isRegister ? 'register' : 'login';

  return (
    <div className="min-h-screen pt-28 sm:pt-32 pb-20 flex items-center justify-center bg-[#0B100D] relative px-4 font-atelier-sans">
      {/* Subtle Atmospheric Backdrop & Obsidian-Velvet Silk Grain */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center opacity-[0.14] pointer-events-none"
        style={{
          backgroundImage:
            "url('https://images.unsplash.com/photo-1426604966848-d7adac402bff?auto=format&fit=crop&w=2000&q=80')",
        }}
      />
      <div
        aria-hidden="true"
        className="atelier-grain absolute inset-0 pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#0B100D] via-[#0B100D]/55 to-[#0B100D]/90 pointer-events-none"
      />

      <Container className="relative z-10 w-full max-w-[460px] mx-auto">
        {isAuthenticated && user && authPhase === 'idle' ? (
          <div
            ref={cardRef}
            className="relative rounded-[2px] bg-[#0E1511]/85 backdrop-blur-md border border-[#C4A77D]/[0.22] shadow-[0_28px_70px_rgba(0,0,0,0.75)] p-8 sm:p-10 text-center"
          >
            <div className="flex items-center justify-center gap-2 mb-3">
              <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
              <span className="text-[10px] font-atelier-sans uppercase tracking-[0.24em] text-[#C4A77D]">
                Active Session
              </span>
            </div>

            <div className="w-12 h-12 rounded-[2px] bg-[#142219] border border-[#C4A77D]/35 flex items-center justify-center mx-auto my-5 text-[#F1F3ED]">
              <Check className="w-5 h-5 text-[#C4A77D]" />
            </div>

            <h1 className="font-atelier font-normal text-3xl text-[#F1F3ED] tracking-[-0.02em]">
              Session Verified
            </h1>
            <p className="text-xs text-[#8E9B90] mt-2 leading-relaxed">
              Signed in as{' '}
              <span className="text-[#F1F3ED] font-medium">
                {user.name || user.email}
              </span>
            </p>
            <p className="text-[11px] font-mono text-[#8E9B90] mt-1">{user.email}</p>

            <div className="h-px w-full bg-gradient-to-r from-transparent via-[#C4A77D]/25 to-transparent my-6" />

            <div className="flex flex-col gap-2.5">
              <Link
                to="/ai-studio"
                className="atelier-btn-champagne w-full h-11 flex items-center justify-center gap-2"
              >
                <span>Enter AI Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/explore"
                className="atelier-btn-brass w-full h-11 flex items-center justify-center"
              >
                Open Route Explorer
              </Link>
            </div>
          </div>
        ) : (
          <div
            ref={cardRef}
            className="relative overflow-hidden rounded-[2px] bg-[#0E1511]/85 backdrop-blur-md border border-[#C4A77D]/[0.22] shadow-[0_28px_70px_rgba(0,0,0,0.75)]"
          >
            {/* Top Architectural Champagne Hairline */}
            <div
              aria-hidden="true"
              className="h-[1px] w-full bg-gradient-to-r from-transparent via-[#C4A77D]/60 to-transparent"
            />

            {/* Reusable GSAP + SVG Verification Sequence Overlay */}
            <AuthVerificationOverlay
              phase={authPhase}
              mode={activeMode}
              memberName={authenticatedName}
              onSuccessComplete={handleAuthRedirect}
            />

            <div
              className="p-7 sm:p-10"
              inert={authPhase !== 'idle' ? true : undefined}
              aria-hidden={authPhase !== 'idle' || undefined}
            >
              {/* Understated Tracked Eyebrow & Editorial Serif Header */}
              <header className="text-center">
                <div className="inline-flex items-center justify-center gap-2 mb-3">
                  <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
                  <span className="text-[10px] font-atelier-sans uppercase tracking-[0.24em] text-[#C4A77D]">
                    {twoFactorChallenge
                      ? 'Two-Factor Verification'
                      : isRegister
                      ? 'Private Registration'
                      : 'Member Access'}
                  </span>
                </div>

                <h1 className="font-atelier font-normal text-3xl sm:text-[34px] leading-[1.1] tracking-[-0.02em] text-[#F1F3ED]">
                  {twoFactorChallenge
                    ? 'Security Challenge'
                    : isRegister
                    ? 'Create Account'
                    : 'Member Sign In'}
                </h1>

                <p className="text-xs text-[#8E9B90] mt-2 leading-relaxed max-w-xs mx-auto">
                  {twoFactorChallenge
                    ? `Enter the one-time security code dispatched to ${twoFactorChallenge.email}.`
                    : isRegister
                    ? 'Establish private access to verified multi-modal corridors and concierge intelligence.'
                    : 'Enter your credentials to resume saved corridors and bespoke route dossiers.'}
                </p>
              </header>

              {/* Editorial Rule & Mode Switcher */}
              {!twoFactorChallenge ? (
                <div
                  role="tablist"
                  aria-label="Authentication mode"
                  className="grid grid-cols-2 mt-6 mb-7 border-b border-[#C4A77D]/16"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isRegister}
                    onClick={() => switchMode(false)}
                    className={`pb-2.5 text-[10.5px] uppercase tracking-[0.2em] transition-colors cursor-pointer relative ${
                      !isRegister
                        ? 'text-[#F1F3ED] font-medium'
                        : 'text-[#8E9B90] hover:text-[#D4DDD6]'
                    }`}
                  >
                    Sign In
                    {!isRegister && (
                      <span className="absolute inset-x-4 bottom-0 h-[1.5px] bg-[#C4A77D]" />
                    )}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isRegister}
                    onClick={() => switchMode(true)}
                    className={`pb-2.5 text-[10.5px] uppercase tracking-[0.2em] transition-colors cursor-pointer relative ${
                      isRegister
                        ? 'text-[#F1F3ED] font-medium'
                        : 'text-[#8E9B90] hover:text-[#D4DDD6]'
                    }`}
                  >
                    Create Account
                    {isRegister && (
                      <span className="absolute inset-x-4 bottom-0 h-[1.5px] bg-[#C4A77D]" />
                    )}
                  </button>
                </div>
              ) : (
                <div className="h-px w-full bg-[#C4A77D]/16 my-6" />
              )}

              {/* Server / Authentication Error Notice (Muted Crimson Hairline) */}
              {formError && (
                <div
                  role="alert"
                  className="mb-5 px-3.5 py-3 rounded-[2px] bg-[#1B1212]/90 border border-[#9E5A5A]/55 text-[#E4B8B8] text-xs flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-[#C98B8B] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{formError}</span>
                </div>
              )}

              {/* Accessible Form */}
              <form onSubmit={handleSubmit} method="post" noValidate className="space-y-4">
                {twoFactorChallenge ? (
                  <>
                    <div>
                      <label
                        htmlFor="auth-otp"
                        className="block text-[10px] font-atelier-sans uppercase tracking-[0.2em] text-[#8E9B90] mb-2"
                      >
                        Verification Code
                      </label>
                      <div className="relative group">
                        <KeyRound className="w-4 h-4 text-[#C4A77D]/70 group-focus-within:text-[#C4A77D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                          className="atelier-input w-full h-12 pl-10 pr-4 text-base sm:text-sm tracking-[0.14em] font-mono tabular-nums"
                        />
                      </div>
                      {dirty.otpCode && fieldErrors.otpCode && (
                        <p id="auth-otp-error" className="mt-1.5 text-[11px] text-[#C98B8B]">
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
                        className="w-3.5 h-3.5 rounded-[2px] accent-[#C4A77D] bg-[#111A14] border border-[#C4A77D]/30 cursor-pointer"
                      />
                      <label
                        htmlFor="auth-trust-device"
                        className="text-xs text-[#A6B1A7] cursor-pointer select-none"
                      >
                        Trust this browser for 30 days
                      </label>
                    </div>
                  </>
                ) : (
                  <>
                    {isRegister && (
                      <div>
                        <label
                          htmlFor="auth-name"
                          className="block text-[10px] font-atelier-sans uppercase tracking-[0.2em] text-[#8E9B90] mb-2"
                        >
                          Full Name
                        </label>
                        <div className="relative group">
                          <User className="w-4 h-4 text-[#C4A77D]/70 group-focus-within:text-[#C4A77D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                            placeholder="Elena Conti"
                            className="atelier-input w-full h-12 pl-10 pr-4 text-base sm:text-sm"
                          />
                        </div>
                        {dirty.name && fieldErrors.name && (
                          <p id="auth-name-error" className="mt-1.5 text-[11px] text-[#C98B8B]">
                            {fieldErrors.name}
                          </p>
                        )}
                      </div>
                    )}

                    <div>
                      <label
                        htmlFor="auth-email"
                        className="block text-[10px] font-atelier-sans uppercase tracking-[0.2em] text-[#8E9B90] mb-2"
                      >
                        Email Address
                      </label>
                      <div className="relative group">
                        <Mail className="w-4 h-4 text-[#C4A77D]/70 group-focus-within:text-[#C4A77D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                          placeholder="member@aveora.travel"
                          className="atelier-input w-full h-12 pl-10 pr-4 text-base sm:text-sm"
                        />
                      </div>
                      {dirty.email && fieldErrors.email && (
                        <p id="auth-email-error" className="mt-1.5 text-[11px] text-[#C98B8B]">
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label
                          htmlFor="auth-password"
                          className="block text-[10px] font-atelier-sans uppercase tracking-[0.2em] text-[#8E9B90]"
                        >
                          Password
                        </label>
                        {isRegister && (
                          <span
                            id="auth-password-hint"
                            className="text-[10px] text-[#8E9B90]/80 font-mono"
                          >
                            Min. 6 characters
                          </span>
                        )}
                      </div>
                      <div className="relative group">
                        <Lock className="w-4 h-4 text-[#C4A77D]/70 group-focus-within:text-[#C4A77D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          ref={passwordRef}
                          id="auth-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={isRegister ? 'new-password' : 'current-password'}
                          minLength={isRegister ? 6 : 1}
                          enterKeyHint={isRegister ? 'next' : 'done'}
                          required
                          aria-invalid={Boolean(dirty.password && fieldErrors.password)}
                          aria-describedby={
                            [
                              isRegister ? 'auth-password-hint' : null,
                              dirty.password && fieldErrors.password ? 'auth-password-error' : null,
                            ]
                              .filter(Boolean)
                              .join(' ') || undefined
                          }
                          value={password}
                          onBlur={() => handleFieldBlur('password')}
                          onChange={(e) =>
                            handleFieldChange('password', e.target.value, setPassword)
                          }
                          placeholder={isRegister ? 'Create a private passcode' : 'Enter your password'}
                          className="atelier-input w-full h-12 pl-10 pr-11 text-base sm:text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-pressed={showPassword}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#8E9B90] hover:text-[#C4A77D] transition-colors cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#C4A77D] rounded-[2px]"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                      {dirty.password && fieldErrors.password && (
                        <p id="auth-password-error" className="mt-1.5 text-[11px] text-[#C98B8B]">
                          {fieldErrors.password}
                        </p>
                      )}
                    </div>

                    {isRegister && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label
                            htmlFor="auth-phone"
                            className="block text-[10px] font-atelier-sans uppercase tracking-[0.2em] text-[#8E9B90]"
                          >
                            Phone Number
                          </label>
                          <span className="text-[10px] text-[#8E9B90]/80 uppercase tracking-[0.14em]">
                            Optional
                          </span>
                        </div>
                        <div className="relative group">
                          <Phone className="w-4 h-4 text-[#C4A77D]/70 group-focus-within:text-[#C4A77D] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-phone"
                            name="phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel"
                            enterKeyHint="done"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            className="atelier-input w-full h-12 pl-10 pr-4 text-base sm:text-sm font-mono tabular-nums"
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={authPhase !== 'idle'}
                    className="atelier-btn-champagne w-full h-12 flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <span>
                      {twoFactorChallenge
                        ? 'Verify Security Code'
                        : isRegister
                        ? 'Create Account'
                        : 'Sign In'}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>

              {/* Mode Switch Footer */}
              <div className="mt-7 pt-5 border-t border-[#C4A77D]/16 flex items-center justify-between gap-3">
                {twoFactorChallenge ? (
                  <button
                    type="button"
                    onClick={() => {
                      setTwoFactorChallenge(null);
                      setOtpCode('');
                      setFormError('');
                      setFieldErrors({});
                    }}
                    className="text-[11px] uppercase tracking-[0.18em] text-[#8E9B90] hover:text-[#C4A77D] transition-colors cursor-pointer mx-auto"
                  >
                    Return to Member Sign In
                  </button>
                ) : (
                  <>
                    <span className="text-xs text-[#8E9B90]">
                      {isRegister ? 'Already an Aveora member?' : 'New to Aveora?'}
                    </span>
                    <button
                      type="button"
                      onClick={() => switchMode(!isRegister)}
                      className="atelier-underline py-0.5 text-[10.5px] font-medium uppercase tracking-[0.2em] text-[#C4A77D] hover:text-[#F1F3ED] transition-colors cursor-pointer"
                    >
                      {isRegister ? 'Sign In' : 'Create Account'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
