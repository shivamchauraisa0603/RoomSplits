import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  authApi,
  getStoredToken,
  getStoredUser,
  setStoredToken,
  setStoredUser,
  usersApi,
} from '../lib/api';
import type { AuthUser, OwnerProfile, StudentProfile } from '../types/api';

interface AuthContextValue {
  user: AuthUser | null;
  profile: StudentProfile | OwnerProfile | null;
  loading: boolean;
  compareIds: string[];
  toggleCompare: (propertyId: string) => void;
  clearCompare: () => void;
  refreshMe: () => Promise<void>;
  loginWithOtp: (payload: { mobile?: string; email?: string; otp: string }) => Promise<AuthUser>;
  registerWithOtp: (payload: {
    name: string;
    mobile?: string;
    email?: string;
    otp: string;
    otpChannel?: 'email' | 'mobile';
    role: 'student' | 'owner';
  }) => Promise<AuthUser>;
  loginAdmin: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const COMPARE_KEY = 'roomsplits_compare_ids';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(getStoredUser);
  const [profile, setProfile] = useState<StudentProfile | OwnerProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(!!getStoredToken());
  const [compareIds, setCompareIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(COMPARE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const refreshMe = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const data = await usersApi.getMe();
      setUser(data.user);
      setProfile(data.profile);
      setStoredUser(data.user);
    } catch {
      setUser(null);
      setProfile(null);
      setStoredToken(null);
      setStoredUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const loginWithOtp = async (payload: { mobile?: string; email?: string; otp: string }) => {
    const res = await authApi.login(payload);
    setStoredToken(res.accessToken);
    setStoredUser(res.user);
    setUser(res.user);
    await refreshMe();
    return res.user;
  };

  const registerWithOtp = async (payload: {
    name: string;
    mobile?: string;
    email?: string;
    otp: string;
    otpChannel?: 'email' | 'mobile';
    role: 'student' | 'owner';
  }) => {
    const res = await authApi.register(payload);
    setStoredToken(res.accessToken);
    setStoredUser(res.user);
    setUser(res.user);
    await refreshMe();
    return res.user;
  };

  const loginAdmin = async (email: string, password: string) => {
    const res = await authApi.adminLogin({ email, password });
    setStoredToken(res.accessToken);
    setStoredUser(res.user);
    setUser(res.user);
    await refreshMe();
    return res.user;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore network errors on logout
    }
    setStoredToken(null);
    setStoredUser(null);
    setUser(null);
    setProfile(null);
  };

  const toggleCompare = (propertyId: string) => {
    setCompareIds((prev) => {
      const exists = prev.includes(propertyId);
      const next = exists
        ? prev.filter((id) => id !== propertyId)
        : prev.length >= 4
          ? [...prev.slice(1), propertyId]
          : [...prev, propertyId];
      localStorage.setItem(COMPARE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const clearCompare = () => {
    setCompareIds([]);
    localStorage.removeItem(COMPARE_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        compareIds,
        toggleCompare,
        clearCompare,
        refreshMe,
        loginWithOtp,
        registerWithOtp,
        loginAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
