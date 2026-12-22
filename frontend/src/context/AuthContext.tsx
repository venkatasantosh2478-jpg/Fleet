import React, { createContext, useContext, useState } from 'react';

export type Role = 'admin' | 'driver' | 'agent' | 'customer';

export interface AuthUser {
  role: Role;
  name: string;
  email: string;
  badge: string;
  vehicleId?: string;
}

export interface DemoRolePreset extends AuthUser {
  desc: string;
}

/**
 * Single abstracted AuthService interface — swap in real backend JWT/session endpoints here.
 * Passwords are never persisted in localStorage or sessionStorage.
 */
export interface AuthService {
  currentUser(): AuthUser | null;
  signIn(email: string, password: string): Promise<AuthUser | null>;
  signInAsRole(user: AuthUser): void;
  signOut(): void;
}

export const DEMO_ROLE_PRESETS: DemoRolePreset[] = [
  {
    role: 'admin',
    name: 'Fleet Owner',
    email: 'demo@fleetmind.io',
    badge: 'ADMIN',
    desc: 'Routes, map, costs, benchmarks & reports',
  },
  {
    role: 'driver',
    name: 'Ramesh Naidu',
    email: 'driver@fleetmind.in',
    badge: 'DRIVER',
    vehicleId: 'V-01',
    desc: 'Telugu/English route stops & SOS',
  },
  {
    role: 'agent',
    name: 'B. Mohanty',
    email: 'agent@fleetmind.in',
    badge: 'AGENT',
    desc: 'Empty return trucks & bulk loads',
  },
  {
    role: 'customer',
    name: 'Lakshmi Catering',
    email: 'customer@fleetmind.in',
    badge: 'CUSTOMER',
    desc: 'Book bulk trucks & nearby fleet',
  },
];

// Credential verification table (never written to storage)
const DEMO_CREDENTIAL_CHECK: Record<string, { pass: string; user: AuthUser }> = {
  'demo@fleetmind.io': {
    pass: 'fleet123',
    user: { role: 'admin', name: 'Fleet Owner', email: 'demo@fleetmind.io', badge: 'ADMIN' },
  },
  'admin@fleetmind.in': {
    pass: 'admin',
    user: { role: 'admin', name: 'Fleet Owner', email: 'admin@fleetmind.in', badge: 'ADMIN' },
  },
  'driver@fleetmind.in': {
    pass: 'driver',
    user: { role: 'driver', name: 'Ramesh Naidu', email: 'driver@fleetmind.in', badge: 'DRIVER', vehicleId: 'V-01' },
  },
  'agent@fleetmind.in': {
    pass: 'agent',
    user: { role: 'agent', name: 'B. Mohanty', email: 'agent@fleetmind.in', badge: 'AGENT' },
  },
  'customer@fleetmind.in': {
    pass: 'user',
    user: { role: 'customer', name: 'Lakshmi Catering', email: 'customer@fleetmind.in', badge: 'CUSTOMER' },
  },
};

const STORAGE_KEY = 'fm_auth_user';

const readStoredUser = (): AuthUser | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
};

const writeStoredUser = (u: AuthUser | null) => {
  try {
    if (u) localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
};

const demoAuthService: AuthService = {
  currentUser: readStoredUser,
  async signIn(email, password) {
    const entry = DEMO_CREDENTIAL_CHECK[email.trim().toLowerCase()];
    if (!entry || entry.pass !== password) return null;
    writeStoredUser(entry.user);
    return entry.user;
  },
  signInAsRole(user) {
    writeStoredUser(user);
  },
  signOut() {
    writeStoredUser(null);
  },
};

interface AuthContextValue {
  user: AuthUser | null;
  signIn: (email: string, password: string) => Promise<AuthUser | null>;
  signInAsRole: (user: AuthUser) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};

export const AuthProvider: React.FC<{ children: React.ReactNode; service?: AuthService }> = ({
  children,
  service = demoAuthService,
}) => {
  const [user, setUser] = useState<AuthUser | null>(() => service.currentUser());

  const signIn = async (email: string, password: string) => {
    const authed = await service.signIn(email, password);
    if (authed) setUser(authed);
    return authed;
  };

  const signInAsRole = (u: AuthUser) => {
    service.signInAsRole(u);
    setUser(u);
  };

  const signOut = () => {
    service.signOut();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, signIn, signInAsRole, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
