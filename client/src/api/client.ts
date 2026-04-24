import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? '';

export const apiClient = axios.create({
  baseURL: API_BASE,
});

// Set up token + ETag injection at runtime via interceptors
let _getToken: (() => Promise<string>) | null = null;
let _currentEtag: string = '';

export function setTokenProvider(fn: () => Promise<string>) {
  _getToken = fn;
}

export function setCurrentEtag(etag: string) {
  _currentEtag = etag;
}

export function getCurrentEtag(): string {
  return _currentEtag;
}

apiClient.interceptors.request.use(async (config) => {
  if (_getToken) {
    try {
      const token = await _getToken();
      config.headers.Authorization = `Bearer ${token}`;
    } catch (err) {
      console.warn('[API] Failed to get access token:', err);
    }
  }
  if (_currentEtag) {
    config.headers['X-Blob-ETag'] = _currentEtag;
  }
  return config;
});

apiClient.interceptors.response.use((response) => {
  const etag = response.headers['x-blob-etag'];
  if (etag) {
    _currentEtag = etag;
  }
  return response;
});
