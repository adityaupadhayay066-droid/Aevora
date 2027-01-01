import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Fingerprint,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getSafeRedirectPath } from '../../utils/safeUrl';
import { startPasskeyAuthentication } from '../../utils/webauthn';

/**
 * Shared 2FA / OTP & Backup Code Verification (/verify-otp, /mfa)
 */
export function VerifyOtpPage() {
  const { pendingChallenge, verifyTwoFactor, resendOtp, clearPendingChallenge } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [otpCode, setOtpCode] = useState('');
  const [trustDevice, setTrustDevice] = useState(true);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const redirectTarget = getSafeRedirectPath(
    location.state?.from?.pathname || searchParams.get('redirect'),
    '/dashboard'
  );

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  if (!pendingChallenge?.challengeToken || !pendingChallenge?.userId) {
    return (
      <div className="space-y-6 text-center">
        <header className="space-y-2">
          <span className="text-[10px] font-sans uppercase tracking-[0.26em] text-[#C7AD85] block">
            Multi-Factor Challenge
          </span>
          <h1 className="font-atelier text-3xl text-white">No Active Challenge</h1>
          <p className="text-xs text-[#B8BEC7] leading-relaxed">
            Sign in with your Aveora email and password first to initiate a 2FA verification challenge.
          </p>
        </header>
        <Link
          to="/login"
          className="w-full h-11 rounded-[2px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-colors"
        >
          <span>Return to Sign In</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!otpCode.trim() || busy) return;
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');

    const res = await verifyTwoFactor({
      userId: pendingChallenge.userId,
      otpCode: otpCode.trim(),
      challengeToken: pendingChallenge.challengeToken,
      trustDevice,
    });

    setBusy(false);
    if (res.success) {
      navigate(redirectTarget, { replace: true });
    } else {
      setErrorMsg(res.error || 'Verification code invalid or expired.');
    }
  };

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    setResending(true);
    setErrorMsg('');
    setStatusMsg('');
    const res = await resendOtp({
      userId: pendingChallenge.userId,
      challengeToken: pendingChallenge.challengeToken,
      purpose: 'login_2fa',
    });
    setResending(false);
    if (res.success) {
      setStatusMsg(res.message || 'Fresh 6-digit verification code sent.');
      setCooldown(30);
    } else {
      setErrorMsg(res.error || 'Unable to resend verification code.');
    }
  };

  return (
    <div className="space-y-5">
      <header className="text-center space-y-1.5">
        <span className="text-[10px] font-sans uppercase tracking-[0.26em] text-[#C7AD85] block">
          Two-Factor Authentication
        </span>
        <h1 className="font-atelier text-3xl text-white">Verify Identity</h1>
        <p className="text-xs text-[#B8BEC7]">
          Enter the 6-digit email OTP or a single-use backup code for{' '}
          <span className="text-white font-mono">{pendingChallenge.email}</span>.
        </p>
      </header>

      {errorMsg && (
        <div role="alert" className="p-3 rounded-[2px] bg-[#1D0B0E]/90 border border-[#EF4444]/40 text-xs text-[#FCA5A5] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {statusMsg && (
        <div role="status" className="p-3 rounded-[2px] bg-[#0B1711]/90 border border-[#4E8B63]/45 text-xs text-[#91B39A] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{statusMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="mfa-otp" className="block text-[10px] uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5">
            Verification / Backup Code
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="mfa-otp"
              type="text"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              placeholder="6-digit OTP or backup code"
              autoComplete="one-time-code"
              required
              className="w-full h-11 pl-10 pr-3 rounded-[2px] bg-[#05080D]/60 border border-white/[0.16] focus:border-[#C7AD85] focus:outline-none text-sm font-mono tracking-[0.18em] text-white"
            />
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="inline-flex items-center gap-2 text-[#B8BEC7] cursor-pointer">
            <input
              type="checkbox"
              checked={trustDevice}
              onChange={(e) => setTrustDevice(e.target.checked)}
              className="w-3.5 h-3.5 accent-[#C7AD85]"
            />
            <span>Trust this device for 30 days</span>
          </label>

          <button
            type="button"
            disabled={resending || cooldown > 0}
            onClick={handleResend}
            className="text-[#C7AD85] hover:text-white disabled:opacity-50 font-mono text-[11px] cursor-pointer"
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending...' : 'Resend Code'}
          </button>
        </div>

        <button
          type="submit"
          disabled={busy || !otpCode.trim()}
          className="w-full h-11 rounded-[2px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <span>{busy ? 'Verifying...' : 'Verify Security Code'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </form>

      <div className="pt-3 border-t border-white/[0.12] text-center">
        <button
          type="button"
          onClick={() => {
            clearPendingChallenge();
            navigate('/login');
          }}
          className="text-[11px] uppercase tracking-[0.18em] text-[#858D99] hover:text-[#C7AD85] cursor-pointer"
        >
          Cancel &amp; Return to Sign In
        </button>
      </div>
    </div>
  );
}

/**
 * Forgot Password & Token Password Reset (/forgot-password, /reset-password)
 */
export function ForgotPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { forgotPassword, verifyResetOtp, resetPassword } = useAuth();

  const tokenFromUrl = searchParams.get('token') || '';
  const emailFromUrl = searchParams.get('email') || '';

  const [step, setStep] = useState(tokenFromUrl ? 'reset' : 'request');
  const [email, setEmail] = useState(emailFromUrl);
  const [otp, setOtp] = useState('');
  const [token, setToken] = useState(tokenFromUrl);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (tokenFromUrl) {
      setToken(tokenFromUrl);
      setStep('reset');
    }
    if (emailFromUrl) setEmail(emailFromUrl);
  }, [tokenFromUrl, emailFromUrl]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleRequestReset = async (e) => {
    e?.preventDefault();
    if (!email.trim() || busy || cooldown > 0) return;
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    const res = await forgotPassword(email.trim());
    setBusy(false);
    if (res.success) {
      setCooldown(60);
      setStep('verify');
      setSuccessMsg(
        res.message ||
          'If an account exists for that email, a 6-digit password reset code has been sent.'
      );
    } else {
      if (res.retryAfterSeconds) setCooldown(Number(res.retryAfterSeconds));
      setErrorMsg(res.error || 'Could not process password reset request.');
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6 || busy) {
      setErrorMsg('Please enter the 6-digit verification code sent to your email.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    const res = await verifyResetOtp({ email: email.trim(), otp: cleanOtp });
    setBusy(false);
    if (res.success && res.resetToken) {
      setToken(res.resetToken);
      setStep('reset');
      setSuccessMsg(res.message || 'Verification code confirmed. Choose your new password.');
    } else {
      setErrorMsg(res.error || 'Invalid or expired verification code.');
    }
  };

  const handleApplyReset = async (e) => {
    e.preventDefault();
    if (!token.trim() || !password) return;
    if (password !== confirmPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    const res = await resetPassword({
      resetToken: token.trim(),
      email: email.trim() || undefined,
      newPassword: password,
    });
    setBusy(false);
    if (res.success) {
      setSuccessMsg(res.message || 'Password updated successfully.');
      window.setTimeout(() => navigate('/login'), 1600);
    } else {
      setErrorMsg(res.error || 'Password reset failed.');
    }
  };

  return (
    <div className="space-y-5">
      <header className="text-center space-y-1.5">
        <span className="text-[10px] font-sans uppercase tracking-[0.26em] text-[#C7AD85] block">
          Account Recovery
        </span>
        <h1 className="font-atelier text-3xl text-white">
          {step === 'reset'
            ? 'Set New Password'
            : step === 'verify'
              ? 'Verify Security Code'
              : 'Reset Password'}
        </h1>
        <p className="text-xs text-[#B8BEC7] leading-relaxed">
          {step === 'reset'
            ? 'Choose a strong new password for your Aveora account.'
            : step === 'verify'
              ? `Enter the 6-digit verification code sent to ${email.trim() || 'your email'}.`
              : 'Provide your registered email address to receive a 6-digit verification code.'}
        </p>
      </header>

      {errorMsg && (
        <div role="alert" className="p-3 rounded-[2px] bg-[#1D0B0E]/90 border border-[#EF4444]/40 text-xs text-[#FCA5A5] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div role="status" className="p-3 rounded-[2px] bg-[#0B1711]/90 border border-[#4E8B63]/45 text-xs text-[#91B39A] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {step === 'request' && (
        <form onSubmit={handleRequestReset} className="space-y-4">
          <div>
            <label htmlFor="recover-email" className="block text-[10px] uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5">
              Registered Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="recover-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="w-full h-11 pl-10 pr-3 rounded-[2px] bg-[#05080D]/60 border border-white/[0.16] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy || cooldown > 0}
            className="w-full h-11 rounded-[2px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span>{busy ? 'Sending OTP...' : cooldown > 0 ? `Wait ${cooldown}s` : 'Send Verification OTP'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      {step === 'verify' && (
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div>
            <label htmlFor="reset-otp-code" className="block text-[10px] uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5">
              6-Digit Verification Code
            </label>
            <input
              id="reset-otp-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full h-12 px-3 rounded-[2px] bg-[#05080D]/60 border border-white/[0.16] focus:border-[#C7AD85] focus:outline-none text-center text-lg font-mono tracking-[0.45em] text-white"
            />
          </div>

          <button
            type="submit"
            disabled={busy || otp.length !== 6}
            className="w-full h-11 rounded-[2px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span>{busy ? 'Verifying...' : 'Verify OTP'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center justify-between text-[11px] font-mono">
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setStep('request');
              }}
              className="text-[#858D99] hover:text-[#C7AD85] cursor-pointer"
            >
              Change email
            </button>
            <button
              type="button"
              disabled={busy || cooldown > 0}
              onClick={handleRequestReset}
              className="text-[#C7AD85] hover:underline disabled:opacity-45 cursor-pointer"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
            </button>
          </div>
        </form>
      )}

      {step === 'reset' && (
        <form onSubmit={handleApplyReset} className="space-y-3.5">
          <div>
            <label htmlFor="reset-pass" className="block text-[10px] uppercase tracking-[0.2em] text-[#B8BEC7] mb-1">
              New Password
            </label>
            <input
              id="reset-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Must include at least one special character (e.g. @, #, !)"
              className="w-full h-10 px-3 rounded-[2px] bg-[#05080D]/60 border border-white/[0.16] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
            />
          </div>
          <div>
            <label htmlFor="reset-pass-confirm" className="block text-[10px] uppercase tracking-[0.2em] text-[#B8BEC7] mb-1">
              Confirm Password
            </label>
            <input
              id="reset-pass-confirm"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-10 px-3 rounded-[2px] bg-[#05080D]/60 border border-white/[0.16] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full h-11 rounded-[2px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span>{busy ? 'Updating...' : 'Update Password'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      <div className="pt-3 border-t border-white/[0.12] text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-[#B8BEC7] hover:text-[#C7AD85]"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Return to Sign In</span>
        </Link>
      </div>
    </div>
  );
}

/**
 * Biometric Passkey Sign-In (/passkey)
 */
export function PasskeySignInPage() {
  const { getPasskeyChallenge, completePasskeyLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const redirectTarget = location.state?.from?.pathname || '/';

  const handlePasskeySignIn = async (e) => {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setErrorMsg('');

    try {
      const chalRes = await getPasskeyChallenge(email.trim());
      if (!chalRes.success || !chalRes.options) {
        setErrorMsg(chalRes.error || 'Unable to generate passkey challenge.');
        setBusy(false);
        return;
      }

      const { challengeToken, ...webauthnOptions } = chalRes.options;
      const assertion = await startPasskeyAuthentication(webauthnOptions);

      const verifyRes = await completePasskeyLogin({
        challengeToken,
        response: assertion,
        credentialId: assertion.id,
      });

      setBusy(false);
      if (verifyRes.success) {
        navigate(redirectTarget, { replace: true });
      } else {
        setErrorMsg(verifyRes.error || 'Passkey verification failed.');
      }
    } catch (err) {
      setBusy(false);
      setErrorMsg(
        err?.message ||
          'Passkey prompt cancelled or no credential registered for this device/origin.'
      );
    }
  };

  return (
    <div className="space-y-5">
      <header className="text-center space-y-1.5">
        <span className="text-[10px] font-sans uppercase tracking-[0.26em] text-[#C7AD85] block">
          WebAuthn Biometric Access
        </span>
        <h1 className="font-atelier text-3xl text-white">Passkey Sign In</h1>
        <p className="text-xs text-[#B8BEC7] leading-relaxed">
          Authenticate passwordlessly using your registered security key, Touch ID, or Windows Hello passkey.
        </p>
      </header>

      {errorMsg && (
        <div role="alert" className="p-3 rounded-[2px] bg-[#1D0B0E]/90 border border-[#EF4444]/40 text-xs text-[#FCA5A5] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handlePasskeySignIn} className="space-y-4">
        <div>
          <label htmlFor="passkey-email" className="block text-[10px] uppercase tracking-[0.2em] text-[#B8BEC7] mb-1.5">
            Account Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="passkey-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="traveler@aveora.in"
              className="w-full h-11 pl-10 pr-3 rounded-[2px] bg-[#05080D]/60 border border-white/[0.16] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full h-11 rounded-[2px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Fingerprint className="w-4 h-4" />
          <span>{busy ? 'Awaiting Authenticator...' : 'Authenticate With Passkey'}</span>
        </button>
      </form>

      <div className="pt-3 border-t border-white/[0.12] text-center">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-[#B8BEC7] hover:text-[#C7AD85]"
        >
          <ArrowLeft className="w-3 h-3" />
          <span>Use Email &amp; Password</span>
        </Link>
      </div>
    </div>
  );
}

/**
 * Session Expired Inline Re-Authentication (/session-expired)
 */
export function SessionExpiredPage() {
  const { login, sessionExpiredRedirect, clearSessionExpiredRedirect } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem('aveora_remembered_email') || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const targetPath = getSafeRedirectPath(
    searchParams.get('redirect') || sessionExpiredRedirect,
    '/dashboard'
  );

  const handleResume = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password || busy) return;
    setBusy(true);
    setErrorMsg('');

    const res = await login(email.trim(), password);
    setBusy(false);

    if (res.twoFactorRequired) {
      navigate('/verify-otp', { state: { from: { pathname: targetPath } } });
      return;
    }

    if (res.success) {
      clearSessionExpiredRedirect();
      navigate(targetPath, { replace: true });
    } else {
      setErrorMsg(res.error || 'Sign-in failed. Verify credentials.');
    }
  };

  return (
    <div className="space-y-5">
      <header className="text-center space-y-1.5">
        <div className="inline-flex items-center justify-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.24em] text-[#C7AD85]">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Session Expired</span>
        </div>
        <h1 className="font-atelier text-3xl text-white">Re-Authenticate</h1>
        <p className="text-xs text-[#B8BEC7] leading-relaxed">
          Your encrypted Aveora session expired. Sign back in to resume{' '}
          <span className="text-[#C7AD85] font-mono">{targetPath}</span>.
        </p>
      </header>

      {errorMsg && (
        <div role="alert" className="p-3 rounded-[2px] bg-[#1D0B0E]/90 border border-[#EF4444]/40 text-xs text-[#FCA5A5] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleResume} className="space-y-3.5">
        <div>
          <label htmlFor="exp-email" className="block text-[10px] uppercase tracking-[0.2em] text-[#B8BEC7] mb-1">
            Email
          </label>
          <input
            id="exp-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full h-10 px-3 rounded-[2px] bg-[#05080D]/60 border border-white/[0.16] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
          />
        </div>
        <div>
          <label htmlFor="exp-pass" className="block text-[10px] uppercase tracking-[0.2em] text-[#B8BEC7] mb-1">
            Password
          </label>
          <div className="relative">
            <Lock className="w-3.5 h-3.5 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id="exp-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 pl-9 pr-3 rounded-[2px] bg-[#05080D]/60 border border-white/[0.16] focus:border-[#C7AD85] focus:outline-none text-xs text-white"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={busy}
          className="w-full h-11 rounded-[2px] bg-[#C7AD85] hover:bg-[#d6be96] text-[#05080D] text-[11px] font-semibold uppercase tracking-[0.2em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
          <span>{busy ? 'Restoring Session...' : 'Login Again'}</span>
        </button>
      </form>

      <div className="pt-3 border-t border-white/[0.1] flex items-center justify-between text-xs text-[#B8BEC7]">
        <Link
          to={`/login?redirect=${encodeURIComponent(targetPath)}`}
          className="hover:text-[#C7AD85] transition-colors"
        >
          Go to Login Page
        </Link>
        <Link
          to={`/signup?redirect=${encodeURIComponent(targetPath)}`}
          className="text-[#C7AD85] hover:underline"
        >
          New user? Sign Up
        </Link>
      </div>
    </div>
  );
}
