import axios from "axios";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
export const SOCKET_URL = API_URL.replace(/\/api\/?$/, "");

// Session tokens live in an httpOnly cookie set by the API, so every request
// must include credentials and no token is ever read from or written to JS.
const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

const isAuthEndpoint = (url = "") =>
  url.includes("/auth/login") ||
  url.includes("/auth/register") ||
  url.includes("/auth/forgot-password") ||
  url.includes("/auth/reset-password") ||
  url.includes("/auth/verify-email") ||
  url.includes("/auth/resend-verification") ||
  url.includes("/auth/logout") ||
  url.includes("/auth/me") ||
  url.includes("/auth/password") ||
  url.includes("/auth/profile");

let onSessionExpired = null;
export const setSessionExpiredHandler = (handler) => {
  onSessionExpired = handler;
};

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";
    if (status === 401 && !isAuthEndpoint(url)) {
      try {
        localStorage.removeItem("es_user");
        localStorage.removeItem("es_token"); // clean legacy token from older builds
      } catch {
        /* ignore */
      }
      if (onSessionExpired) {
        onSessionExpired();
      } else if (!window.location.pathname.startsWith("/login")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = "Something went wrong") =>
  error?.response?.data?.message || error?.message || fallback;

/** Upload an image (expo cover, company logo). Returns { url, filename, ... }. */
export const uploadImage = async (file) => {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post("/uploads/image", form);
  return data;
};

/** Upload a supporting document (exhibitor application). Returns { url, ... }. */
export const uploadDocument = async (file) => {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post("/uploads/document", form);
  return data;
};

/** Download a binary response (e.g. analytics CSV) through the authenticated API. */
export const downloadFile = async (url, fallbackName = "download") => {
  const response = await api.get(url, { responseType: "blob" });
  const disposition = response.headers?.["content-disposition"] || "";
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const filename = match?.[1] || fallbackName;
  const blobUrl = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1500);
};

export default api;
