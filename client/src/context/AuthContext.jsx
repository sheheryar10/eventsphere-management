import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { io } from "socket.io-client";
import api, { SOCKET_URL, setSessionExpiredHandler } from "../api/client";
import { useToast } from "./ToastContext";

const AuthContext = createContext(null);

const NOTIF_LIMIT = 50;

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem("es_user") || "null");
  } catch {
    return null;
  }
};

const storeUser = (nextUser) => {
  try {
    if (nextUser) localStorage.setItem("es_user", JSON.stringify(nextUser));
    else localStorage.removeItem("es_user");
  } catch {
    /* storage may be blocked */
  }
};

const normalizeNotification = (n = {}) => ({
  id: String(n.id || n._id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
  _id: n._id || n.id,
  title: n.title || "Notification",
  message: n.message || "",
  link: n.link || "",
  type: n.type || "info",
  createdAt: n.createdAt || new Date().toISOString(),
  read: Boolean(n.read ?? n.readAt),
});

export const AuthProvider = ({ children }) => {
  const initialStoredUser = useMemo(readStoredUser, []);
  const [user, setUser] = useState(initialStoredUser);
  // The httpOnly cookie is the source of truth, so always confirm the session
  // with the API on first load (also restores a cookie session after storage is cleared).
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(false);
  const [socket, setSocket] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const { toast } = useToast();
  // Set as soon as this tab establishes or clears a session itself, so a slow
  // boot-time /auth/me response can never overwrite e.g. a fresh email-verification login.
  const authTouchedRef = useRef(false);

  /* ---------------------------------------------------------- session boot */
  useEffect(() => {
    // Remove credentials left behind by pre-cookie builds.
    try {
      localStorage.removeItem("es_token");
      if (initialStoredUser?._id) {
        localStorage.removeItem(`es_notifications_${initialStoredUser._id}`);
      }
    } catch {
      /* ignore */
    }

    setSessionExpiredHandler(() => {
      authTouchedRef.current = true;
      storeUser(null);
      setUser(null);
    });

    let active = true;
    (async () => {
      try {
        const { data } = await api.get("/auth/me");
        if (!active || authTouchedRef.current) return;
        storeUser(data.user);
        setUser(data.user);
      } catch {
        if (!active || authTouchedRef.current) return;
        storeUser(null);
        setUser(null);
      } finally {
        if (active) setInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --------------------------------------------------------- notifications */
  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get(`/notifications?limit=${NOTIF_LIMIT}`);
      setNotifications((data.items || []).map(normalizeNotification));
    } catch {
      /* keep whatever we already have */
    }
  }, []);

  useEffect(() => {
    // Wait for the cookie session check before loading account notifications,
    // otherwise a stale cached profile fires a doomed request on first paint.
    if (initializing) return;
    if (!user?._id) {
      setNotifications([]);
      return;
    }
    loadNotifications();
  }, [user?._id, initializing, loadNotifications]);

  /* ------------------------------------------------------- realtime socket */
  useEffect(() => {
    if (!user?._id) {
      setSocket(null);
      return;
    }

    // Auth travels in the httpOnly session cookie (withCredentials).
    const s = io(SOCKET_URL, { withCredentials: true, transports: ["websocket", "polling"] });

    s.on("notification", (n) => {
      const entry = normalizeNotification({ ...n, read: false });
      setNotifications((prev) => {
        if (prev.some((x) => x.id === entry.id)) return prev;
        return [entry, ...prev].slice(0, NOTIF_LIMIT);
      });
      if (n?.message) toast(n.message, n.type === "error" ? "error" : "info", entry.title);
      window.dispatchEvent(new CustomEvent("es:refresh", { detail: { scope: "notifications" } }));
    });

    s.on("message:new", (m) => {
      window.dispatchEvent(new CustomEvent("es:message", { detail: m }));
    });

    s.on("message:read", (payload) => {
      window.dispatchEvent(new CustomEvent("es:read", { detail: payload }));
    });

    s.on("data:changed", (d) => {
      window.dispatchEvent(new CustomEvent("es:refresh", { detail: d }));
    });

    setSocket(s);
    return () => {
      s.removeAllListeners();
      s.disconnect();
    };
  }, [user?._id, toast]);

  /* ------------------------------------------------------------------ auth */
  const setSession = useCallback((nextUser) => {
    authTouchedRef.current = true;
    storeUser(nextUser);
    setUser(nextUser);
  }, []);

  const login = useCallback(
    async (email, password) => {
      setLoading(true);
      try {
        const { data } = await api.post("/auth/login", { email, password });
        setSession(data.user);
        return data.user;
      } finally {
        setLoading(false);
      }
    },
    [setSession]
  );

  const register = useCallback(async (payload) => {
    setLoading(true);
    try {
      const { data } = await api.post("/auth/register", payload);
      // Registration no longer logs the user in: they must verify their email first.
      return data;
    } finally {
      setLoading(false);
    }
  }, []);

  const verifyEmail = useCallback(
    async (token) => {
      const { data } = await api.post(`/auth/verify-email/${token}`);
      if (data.user) setSession(data.user);
      return data;
    },
    [setSession]
  );

  const resendVerification = useCallback(async (email) => {
    const { data } = await api.post("/auth/resend-verification", { email });
    return data;
  }, []);

  const forgotPassword = useCallback(async (email) => {
    const { data } = await api.post("/auth/forgot-password", { email });
    return data;
  }, []);

  const logout = useCallback(async () => {
    authTouchedRef.current = true;
    try {
      await api.post("/auth/logout");
    } catch {
      /* clearing local state is what matters */
    }
    storeUser(null);
    setUser(null);
    setNotifications([]);
  }, []);

  const updateUser = useCallback((nextUser) => {
    storeUser(nextUser);
    setUser(nextUser);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const { data } = await api.get("/auth/me");
      updateUser(data.user);
      return data.user;
    } catch {
      return null;
    }
  }, [updateUser]);

  /* ------------------------------------------------------- notification ops */
  const markNotifsRead = useCallback(() => {
    setNotifications((prev) => {
      if (!prev.some((n) => !n.read)) return prev;
      return prev.map((n) => (n.read ? n : { ...n, read: true }));
    });
    api.put("/notifications/read-all").catch(() => {});
  }, []);

  const markNotifRead = useCallback((id) => {
    if (!id) return;
    setNotifications((prev) => prev.map((n) => (n.id === String(id) ? { ...n, read: true } : n)));
    api.put(`/notifications/${id}/read`).catch(() => {});
  }, []);

  const deleteNotif = useCallback((id) => {
    if (!id) return;
    setNotifications((prev) => prev.filter((n) => n.id !== String(id)));
    api.delete(`/notifications/${id}`).catch(() => {});
  }, []);

  const clearNotifs = useCallback(() => {
    setNotifications([]);
    api.delete("/notifications").catch(() => {});
  }, []);

  const unreadNotifs = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        initializing,
        loading,
        socket,
        login,
        register,
        verifyEmail,
        resendVerification,
        forgotPassword,
        logout,
        setSession,
        updateUser,
        refreshUser,
        notifications,
        unreadNotifs,
        loadNotifications,
        markNotifsRead,
        markNotifRead,
        deleteNotif,
        clearNotifs,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};
