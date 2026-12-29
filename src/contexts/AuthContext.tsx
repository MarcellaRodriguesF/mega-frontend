"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { registerSessionExpiredHandler } from "@/services/api/session-handler";
import { authApi } from "@/services/api/auth/auth.api";
import type { AuthUser } from "@/services/api/auth/auth.types";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
  handleSessionExpired: () => void;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const hasPermission = useCallback(
    (permission: string) => {
      return user?.permissions?.includes(permission) ?? false;
    },
    [user],
  );

  const refreshUser = useCallback(async () => {
    try {
      const response = await authApi.me();
      setUser(response.data.user);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleSessionExpired = useCallback(() => {
    setUser(null);
    // Volta para a mesma página depois de entrar de novo.
    const current = `${window.location.pathname}${window.location.search}`;
    const next = current.startsWith("/login") ? "" : `?next=${encodeURIComponent(current)}`;
    router.replace(`/login${next}`);
  }, [router]);

  // Sessão inicial: o estado só muda quando a resposta chega (sem setState
  // síncrono no efeito); `refreshUser` continua disponível para recarregar.
  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((response) => {
        if (active) setUser(response.data.user);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return registerSessionExpiredHandler(handleSessionExpired);
  }, [handleSessionExpired]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        refreshUser,
        handleSessionExpired,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth deve ser utilizado dentro de AuthProvider.");
  }

  return context;
}
