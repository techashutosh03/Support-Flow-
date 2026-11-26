import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setAccessToken } from "./api";

export type User = {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
};

type AuthResponse = {
  user: User;
  accessToken: string;
};

type AuthContextValue = {
  user: User | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  googleLogin: (credential: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  function store(data: AuthResponse) {
    setAccessToken(data.accessToken);
    setUser(data.user);
  }

  useEffect(() => {
    let active = true;

    api
      .post<AuthResponse>("/auth/refresh")
      .then(({ data }) => {
        if (active) store(data);
      })
      .catch(() => setAccessToken(null))
      .finally(() => {
        if (active) setReady(true);
      });

    const expired = () => {
      setAccessToken(null);
      setUser(null);
    };

    window.addEventListener("supportflow:expired", expired);
    return () => {
      active = false;
      window.removeEventListener("supportflow:expired", expired);
    };
  }, []);

  async function login(email: string, password: string) {
    const { data } = await api.post<AuthResponse>("/auth/login", { email, password });
    store(data);
  }

  async function register(name: string, email: string, password: string) {
    const { data } = await api.post<AuthResponse>("/auth/register", {
      name,
      email,
      password
    });
    store(data);
  }

  async function googleLogin(credential: string) {
    const { data } = await api.post<AuthResponse>("/auth/google", { credential });
    store(data);
  }

  async function logout() {
    try {
      await api.post("/auth/logout");
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{ user, ready, login, register, googleLogin, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
