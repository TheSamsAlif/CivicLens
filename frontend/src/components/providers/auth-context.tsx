"use client";

import * as React from "react";
import {
  apiRequest,
  getStoredToken,
  setStoredToken,
  type ApiTokenResponse,
  type ApiUser,
} from "@/lib/api";

interface RegisterInput {
  full_name: string;
  email: string;
  password: string;
  phone?: string;
  city_code?: string;
  assigned_zone?: string;
}

interface UpdateProfileInput {
  full_name?: string;
  phone?: string;
  city_code?: string;
  assigned_zone?: string;
}

interface AuthContextValue {
  user: ApiUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<ApiUser>;
  register: (input: RegisterInput) => Promise<ApiUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (input: UpdateProfileInput) => Promise<ApiUser>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<ApiUser | null>(null);
  const [loading, setLoading] = React.useState(true);

  const refreshUser = React.useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiRequest<ApiUser>("/auth/me");
      setUser(me);
    } catch {
      setStoredToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = React.useCallback(async (email: string, password: string) => {
    const res = await apiRequest<ApiTokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.access_token);
    setUser(res.user);
    return res.user;
  }, []);

  const register = React.useCallback(async (input: RegisterInput) => {
    const res = await apiRequest<ApiTokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setStoredToken(res.access_token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = React.useCallback(async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch {
      // Clear local session even if backend is unreachable
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  }, []);

  const updateProfile = React.useCallback(async (input: UpdateProfileInput) => {
    const updated = await apiRequest<ApiUser>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
    setUser(updated);
    return updated;
  }, []);

  const value = React.useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      refreshUser,
      updateProfile,
    }),
    [user, loading, login, register, logout, refreshUser, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
