import { createContext, useContext, useEffect, useState, useCallback } from "react";
import api from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading, null = logged out
  const [booting, setBooting] = useState(true);

  const refresh = useCallback(async () => {
    const token = localStorage.getItem("cac_token");
    if (!token) {
      setUser(null);
      setBooting(false);
      return;
    }
    try {
      const { data } = await api.get("/auth/me");
      setUser(data);
    } catch {
      localStorage.removeItem("cac_token");
      setUser(null);
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const loginWithToken = (token, u) => {
    localStorage.setItem("cac_token", token);
    setUser(u);
  };

  const logout = () => {
    localStorage.removeItem("cac_token");
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, booting, refresh, loginWithToken, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
