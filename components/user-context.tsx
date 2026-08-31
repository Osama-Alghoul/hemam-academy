"use client";

import { createContext, useContext, useMemo, useState } from "react";
import type { UserResource } from "@/lib/auth";

type UserContextValue = {
  user: UserResource | null;
  isAuthenticated: boolean;
  setUser: (user: UserResource | null) => void;
  updateUser: (patch: Partial<UserResource>) => void;
  clearUser: () => void;
};

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({
  initialUser = null,
  children,
}: {
  initialUser?: UserResource | null;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<UserResource | null>(initialUser);

  const value = useMemo<UserContextValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      setUser,
      updateUser: (patch) =>
        setUser((prev) => (prev ? { ...prev, ...patch } : prev)),
      clearUser: () => setUser(null),
    }),
    [user],
  );

  return (
    <UserContext.Provider value={value}>{children}</UserContext.Provider>
  );
}

export function useUser() {
  const context = useContext(UserContext);
  if (!context) throw new Error("useUser must be used inside UserProvider");
  return context;
}
