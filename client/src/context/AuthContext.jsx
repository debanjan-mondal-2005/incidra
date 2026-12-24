import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import { TOKEN_STORAGE_KEY } from "../services/apiClient";
import {
  getCurrentUserRequest,
  loginRequest,
  logoutRequest,
  registerRequest
} from "../services/authService";

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const setSession = useCallback((nextUser, nextToken) => {
    if (nextToken) {
      localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
      setToken(nextToken);
    }
    setUser(nextUser || null);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const hydrateUser = async () => {
      if (!token) {
        if (isMounted) {
          setIsLoading(false);
        }
        return;
      }

      if (user) {
        if (isMounted) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const currentUser = await getCurrentUserRequest();
        if (isMounted) {
          setUser(currentUser);
        }
      } catch {
        if (isMounted) {
          clearSession();
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    hydrateUser();

    return () => {
      isMounted = false;
    };
  }, [token, user, clearSession]);

  const login = useCallback(
    async (credentials) => {
      const data = await loginRequest(credentials);
      setSession(data.user, data.token);
      return data;
    },
    [setSession]
  );

  const register = useCallback(
    async (payload) => {
      const data = await registerRequest(payload);
      setSession(data.user, data.token);
      return data;
    },
    [setSession]
  );

  const logout = useCallback(async () => {
    try {
      if (token) {
        await logoutRequest();
      }
    } catch {
    } finally {
      clearSession();
    }
  }, [token, clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      isLoading,
      isAuthenticated: Boolean(token),
      setSession,
      clearSession,
      login,
      register,
      logout
    }),
    [user, token, isLoading, setSession, clearSession, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
