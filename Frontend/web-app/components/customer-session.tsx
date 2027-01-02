"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { customerAuth, customerAuthPath, CustomerAuthError, type CustomerSession } from "../lib/customer-auth";

async function withSessionLock(callback: () => Promise<void>): Promise<void> {
  await (navigator.locks?.request(customerAuthPath, callback) ?? callback());
}

const SessionContext = createContext<{
  session: CustomerSession | null;
  loading: boolean;
  sessionError: string;
  restoreSession: () => Promise<void>;
  signIn: (credentials: { email: string; password: string }) => Promise<void>;
  signOut: () => Promise<void>;
} | null>(null);

export function CustomerSessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<CustomerSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const channel = useRef<BroadcastChannel>(null);
  const restoring = useRef<Promise<void> | null>(null);

  const restoreSession = useCallback(() => {
    restoring.current ??= withSessionLock(async () => {
      try {
        setSession(await customerAuth<CustomerSession>("refresh"));
        setSessionError("");
      } catch (error) {
        setSession(null);
        setSessionError(error instanceof CustomerAuthError && error.status === 401
          ? ""
          : "Не удалось восстановить сеанс. Попробуйте ещё раз.");
      } finally {
        setLoading(false);
      }
    }).finally(() => { restoring.current = null; });
    return restoring.current;
  }, []);

  useEffect(() => {
    void restoreSession();
    if (typeof BroadcastChannel === "undefined") return;
    const sessionChannel = new BroadcastChannel(customerAuthPath);
    channel.current = sessionChannel;
    sessionChannel.onmessage = ({ data }) => {
      if (data === "login") void restoreSession();
      if (data === "logout") {
        setSession(null);
        setSessionError("");
      }
    };
    return () => {
      sessionChannel.close();
      channel.current = null;
    };
  }, [restoreSession]);

  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(restoreSession, Math.max(1000, (session.expiresIn - 5) * 1000));
    return () => window.clearTimeout(timer);
  }, [restoreSession, session]);

  const signIn = (credentials: { email: string; password: string }) => withSessionLock(async () => {
    setSession(await customerAuth<CustomerSession>("login", credentials));
    setSessionError("");
    channel.current?.postMessage("login");
  });

  const signOut = () => withSessionLock(async () => {
    await customerAuth<void>("logout");
    setSession(null);
    setSessionError("");
    channel.current?.postMessage("logout");
  });

  return (
    <SessionContext.Provider value={{ session, loading, sessionError, restoreSession, signIn, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useCustomerSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("CustomerSessionProvider is required.");
  return session;
}

export function AccountLink({ adminSignedIn = false }: { adminSignedIn?: boolean }) {
  const { session } = useCustomerSession();
  if (session) return <Link className="button button-outline app-account" href="/account">Профиль</Link>;
  if (adminSignedIn) return <Link className="button button-outline app-account" href="/admin">Админ</Link>;
  return <Link className="button button-outline app-account" href="/account">Войти</Link>;
}
