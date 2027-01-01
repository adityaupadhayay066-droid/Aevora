import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { authApi, clearAuthTokens, persistAuthTokens, registerSessionHandlers } from '../services/api';

const AuthContext = createContext(null);
const IDLE_TIMEOUT_MS = 2 * 60 * 1000; // 2 minutes inactivity auto-logout

export function extractAuthError(err, fallback) {
  if (!err?.response) {
    return 'Unable to reach Aveora authentication service. Ensure the backend server is online.';
  }
  const { data } = err.response;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors.map((item) => String(item).replace(/^[^:]+:\s*/, '')).join(' · ');
  }
  return data?.error || data?.message || fallback;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializingAuth, setIsInitializingAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [error, setError] = useState(null);
  const [pendingChallenge, setPendingChallenge] = useState(null);
  const [sessionExpiredRedirect, setSessionExpiredRedirect] = useState(null);

  const userRef = useRef(user);
  userRef.current = user;

  // Auto-logout after 2 minutes of inactivity when authenticated
  useEffect(() => {
    if (!user) return undefined;

    let idleTimerId = null;

    const handleIdleLogout = () => {
      const currentPath =
        typeof window !== 'undefined'
          ? `${window.location.pathname}${window.location.search}`
          : '/dashboard';

      authApi.logout().catch(() => {});
      clearAuthTokens();
      setPendingChallenge(null);
      setUser(null);

      if (
        !currentPath.startsWith('/login') &&
        !currentPath.startsWith('/register') &&
        !currentPath.startsWith('/signup') &&
        !currentPath.startsWith('/session-expired')
      ) {
        setSessionExpiredRedirect(currentPath);
      }
    };

    const resetIdleTimer = () => {
      if (idleTimerId) {
        window.clearTimeout(idleTimerId);
      }
      idleTimerId = window.setTimeout(handleIdleLogout, IDLE_TIMEOUT_MS);
    };

    const activityEvents = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];
    activityEvents.forEach((evt) => window.addEventListener(evt, resetIdleTimer, { passive: true }));
    resetIdleTimer();

    return () => {
      if (idleTimerId) {
        window.clearTimeout(idleTimerId);
      }
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetIdleTimer));
    };
  }, [user]);

  // Register Axios 401 session-expiry handler for authenticated sessions
  useEffect(() => {
    registerSessionHandlers({
      isSessionActive: () => Boolean(userRef.current),
      onSessionExpired: () => {
        const currentPath =
          typeof window !== 'undefined'
            ? `${window.location.pathname}${window.location.search}`
            : '/dashboard';
        setUser(null);
        setPendingChallenge(null);
        clearAuthTokens();
        if (!currentPath.startsWith('/login') && !currentPath.startsWith('/session-expired')) {
          setSessionExpiredRedirect(currentPath);
        }
      },
    });
  }, []);

  // Check existing session on mount via GET /api/auth/me
  const refreshUser = useCallback(async () => {
    try {
      const response = await authApi.getMe();
      if (response?.data) {
        setUser(response.data);
        return response.data;
      }
      setUser(null);
      return null;
    } catch (_err) {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const checkSession = async () => {
      // Skip unnecessary /auth/me cold-start round-trip for anonymous cross-origin visitors with no stored token
      try {
        const hasAccess = Boolean(localStorage.getItem('traveliq_token'));
        const hasRefresh = Boolean(localStorage.getItem('traveliq_refresh_token'));
        const isLocal =
          typeof window !== 'undefined' &&
          (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
        if (!hasAccess && !hasRefresh && !isLocal) {
          if (isMounted) setIsInitializingAuth(false);
          return;
        }
      } catch {
        // Proceed with /auth/me if storage is restricted
      }

      try {
        const response = await authApi.getMe();
        if (isMounted && response?.data) {
          setUser(response.data);
        }
      } catch (_err) {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsInitializingAuth(false);
        }
      }
    };

    checkSession();
    return () => {
      isMounted = false;
    };
  }, []);

  const login = async (email, password, deviceId) => {
    setError(null);
    setSessionExpiredRedirect(null);
    setIsLoggingIn(true);
    try {
      const response = await authApi.login({ email, password, device_id: deviceId });
      const userData = response.data;

      if (userData?.two_factor_required) {
        const challenge = {
          ...userData,
          email: userData.email || email,
        };
        setPendingChallenge(challenge);
        return {
          success: false,
          twoFactorRequired: true,
          challenge,
        };
      }

      if (!userData || (!userData.id && !userData.email)) {
        const msg = 'Unexpected response from authentication service.';
        setError(msg);
        return { success: false, error: msg };
      }

      persistAuthTokens(userData);
      setPendingChallenge(null);
      setUser(userData);
      return { success: true, user: userData };
    } catch (err) {
      const message = extractAuthError(err, 'Login failed. Please verify your credentials.');
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsLoggingIn(false);
    }
  };

  const verifyTwoFactor = async ({ userId, otpCode, challengeToken, deviceId, trustDevice = true }) => {
    setError(null);
    setSessionExpiredRedirect(null);
    setIsLoggingIn(true);
    try {
      const response = await authApi.verify2FA({ userId, otpCode, challengeToken, deviceId, trustDevice });
      const userData = response.data;
      persistAuthTokens(userData);
      setPendingChallenge(null);
      setUser(userData);
      return { success: true, user: userData };
    } catch (err) {
      const message = extractAuthError(err, 'Two-factor verification failed. Check your code and try again.');
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsLoggingIn(false);
    }
  };

  const register = async ({ name, email, password, phone }) => {
    setError(null);
    setSessionExpiredRedirect(null);
    setIsSigningUp(true);
    try {
      const response = await authApi.register({
        name,
        email,
        password,
        phone: phone?.trim() ? phone.trim() : undefined,
      });
      const userData = response.data;
      persistAuthTokens(userData);
      setPendingChallenge(null);
      setUser(userData);
      return { success: true, user: userData };
    } catch (err) {
      const message = extractAuthError(err, 'Registration failed. Please try again.');
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsSigningUp(false);
    }
  };

  const getPasskeyChallenge = async (email) => {
    setError(null);
    try {
      const res = await authApi.passkeyLoginChallenge(email);
      return { success: true, options: res.data };
    } catch (err) {
      const message = extractAuthError(err, 'Unable to request passkey challenge from server.');
      setError(message);
      return { success: false, error: message };
    }
  };

  const completePasskeyLogin = async ({ challengeToken, response, credentialId, deviceId }) => {
    setError(null);
    setSessionExpiredRedirect(null);
    setIsLoggingIn(true);
    try {
      const res = await authApi.passkeyLoginVerify({ challengeToken, response, credentialId, deviceId });
      const userData = res.data;
      persistAuthTokens(userData);
      setPendingChallenge(null);
      setUser(userData);
      return { success: true, user: userData };
    } catch (err) {
      const message = extractAuthError(err, 'Biometric passkey verification failed.');
      setError(message);
      return { success: false, error: message };
    } finally {
      setIsLoggingIn(false);
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (_err) {
      // Ignore logout errors and clear local state
    } finally {
      clearAuthTokens();
      setPendingChallenge(null);
      setUser(null);
    }
  };

  const forgotPassword = async (email) => {
    setError(null);
    try {
      const res = await authApi.forgotPassword(email);
      return { success: true, message: res?.data?.message };
    } catch (err) {
      const message = extractAuthError(err, 'Unable to initiate password reset.');
      setError(message);
      return {
        success: false,
        error: message,
        retryAfterSeconds: err?.response?.data?.retryAfterSeconds,
      };
    }
  };

  const verifyResetOtp = async ({ email, otp }) => {
    setError(null);
    try {
      const res = await authApi.verifyResetOtp({ email, otp });
      return {
        success: true,
        message: res?.data?.message,
        resetToken: res?.data?.resetToken,
      };
    } catch (err) {
      const message = extractAuthError(err, 'Invalid or expired verification code.');
      setError(message);
      return { success: false, error: message };
    }
  };

  const resetPassword = async ({ token, resetToken, email, password, newPassword }) => {
    setError(null);
    try {
      const res = await authApi.resetPassword({ token, resetToken, email, password, newPassword });
      return { success: true, message: res?.data?.message };
    } catch (err) {
      const message = extractAuthError(err, 'Password reset failed.');
      setError(message);
      return { success: false, error: message };
    }
  };

  const resendOtp = async ({ userId, challengeToken, purpose }) => {
    setError(null);
    try {
      const res = await authApi.resendOtp({ userId, challengeToken, purpose });
      return { success: true, message: res?.data?.message };
    } catch (err) {
      const message = extractAuthError(err, 'Failed to resend verification code.');
      setError(message);
      return { success: false, error: message };
    }
  };

  const isAdmin = Boolean(user && (user.role === 'admin' || user.admin_role === 'super_admin'));

  const value = {
    user,
    setUser,
    loading: isInitializingAuth,
    isInitializingAuth,
    isLoggingIn,
    isSigningUp,
    error,
    isAuthenticated: Boolean(user),
    isAdmin,
    pendingChallenge,
    setPendingChallenge,
    clearPendingChallenge: () => setPendingChallenge(null),
    sessionExpiredRedirect,
    clearSessionExpiredRedirect: () => setSessionExpiredRedirect(null),
    refreshUser,
    login,
    verifyTwoFactor,
    register,
    getPasskeyChallenge,
    completePasskeyLogin,
    forgotPassword,
    verifyResetOtp,
    resetPassword,
    resendOtp,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
