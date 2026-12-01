"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { api } from "./api";
import {
  clearToken,
  getToken,
  saveToken,
  subscribeToSession,
  userFromToken,
} from "./session";
import type { SessionUser } from "./types";

const noopSubscribe = () => () => {};

export interface Session {
  /** Usuario de la sesión, o null si no hay sesión válida. */
  user: SessionUser | null;
  /** false durante el render del servidor y la hidratación: aún no se leyó localStorage. */
  ready: boolean;
  isAdmin: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

/**
 * Sesión del usuario leída de localStorage con useSyncExternalStore: se sincroniza entre
 * pestañas y no hay desajustes de hidratación (en el servidor no hay sesión).
 */
export function useSession(): Session {
  const token = useSyncExternalStore(subscribeToSession, getToken, () => null);
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const user = useMemo(() => userFromToken(token), [token]);

  const login = useCallback(async (username: string, password: string) => {
    const { accessToken } = await api.login(username, password);
    saveToken(accessToken);
  }, []);

  // HU-03 #6: el token se descarta y se vuelve al login.
  const logout = useCallback(() => clearToken(), []);

  return { user, ready, isAdmin: user?.role === "admin", login, logout };
}
