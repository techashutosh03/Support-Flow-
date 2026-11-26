import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1"
).replace(/\/$/, "");

export const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true
});

let accessToken: string | null = null;
let refreshRequest: Promise<string> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

type RetryConfig = InternalAxiosRequestConfig & { _retry?: boolean };

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ error?: string }>) => {
    const original = error.config as RetryConfig | undefined;

    if (
      error.response?.status !== 401 ||
      !original ||
      original._retry ||
      original.url?.startsWith("/auth/")
    ) {
      return Promise.reject(error);
    }

    original._retry = true;

    try {
      refreshRequest ??= axios
        .post<{ accessToken: string }>(
          `${API_BASE}/auth/refresh`,
          {},
          { withCredentials: true }
        )
        .then(({ data }) => {
          setAccessToken(data.accessToken);
          return data.accessToken;
        })
        .finally(() => {
          refreshRequest = null;
        });

      const token = await refreshRequest;
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    } catch (refreshError) {
      setAccessToken(null);
      window.dispatchEvent(new Event("supportflow:expired"));
      return Promise.reject(refreshError);
    }
  }
);

export function errorMessage(error: unknown) {
  if (axios.isAxiosError<{ error?: string }>(error)) {
    return error.response?.data?.error ?? "Request failed. Please try again.";
  }
  return "Something went wrong. Please try again.";
}
