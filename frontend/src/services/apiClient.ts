import axios, { AxiosError } from 'axios';
import { normalizeApiBaseUrl } from '../utils/url';
import { supabase } from './supabaseClient';

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 500, code = 'api_error') {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export const apiBaseUrl = normalizeApiBaseUrl(
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
);

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ error?: { message?: string; code?: string }; detail?: string }>) => {
    const status = error.response?.status ?? 0;
    const backendMessage =
      error.response?.data?.error?.message ||
      error.response?.data?.detail ||
      (status === 0
        ? 'Unable to reach the SakshyaSetu API server. Verify the backend is running.'
        : error.message);
    const code = error.response?.data?.error?.code || 'request_failed';
    return Promise.reject(new ApiClientError(backendMessage, status, code));
  }
);
