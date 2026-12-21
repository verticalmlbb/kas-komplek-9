export class ApiError extends Error {
  constructor(message, { status, code, details = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export async function apiFetch(path, options = {}) {
  const { body, headers, ...rest } = options;
  const res = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    ...rest,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const errPayload = typeof data === 'object' && data?.error ? data.error : null;
    throw new ApiError(errPayload?.message || 'Terjadi kesalahan saat menghubungi server.', {
      status: res.status,
      code: errPayload?.code || 'REQUEST_FAILED',
      details: errPayload?.details || [],
    });
  }

  return data;
}

export const api = {
  auth: {
    me: () => apiFetch('/api/auth/me'),
    login: (payload) => apiFetch('/api/auth/login', { method: 'POST', body: payload }),
    register: (payload) => apiFetch('/api/auth/register', { method: 'POST', body: payload }),
    logout: () => apiFetch('/api/auth/logout', { method: 'POST' }),
    updateProfile: (payload) => apiFetch('/api/auth/me', { method: 'PATCH', body: payload }),
  },
  dashboard: {
    summary: (period) => {
      const qs = period ? `?period=${encodeURIComponent(period)}` : '';
      return apiFetch(`/api/dashboard/summary${qs}`);
    },
  },
  transactions: {
    list: ({ period = 'ALL', type = 'Semua', q = '' } = {}) => {
      const params = new URLSearchParams();
      if (period) params.set('period', period);
      if (type) params.set('type', type);
      if (q) params.set('q', q);
      return apiFetch(`/api/transactions?${params.toString()}`);
    },
    create: (payload) => apiFetch('/api/transactions', { method: 'POST', body: payload }),
    remove: (id) => apiFetch(`/api/transactions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    exportCsvText: ({ period = 'ALL', type = 'Semua', q = '' } = {}) => {
      const params = new URLSearchParams();
      if (period) params.set('period', period);
      if (type) params.set('type', type);
      if (q) params.set('q', q);
      return apiFetch(`/api/transactions/export.csv?${params.toString()}`);
    },
  },
  residents: {
    list: ({ period, status = 'Semua', q = '' } = {}) => {
      const params = new URLSearchParams();
      if (period) params.set('period', period);
      if (status) params.set('status', status);
      if (q) params.set('q', q);
      return apiFetch(`/api/residents?${params.toString()}`);
    },
    create: (payload) => apiFetch('/api/residents', { method: 'POST', body: payload }),
    update: (id, payload) =>
      apiFetch(`/api/residents/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
    remove: (id) => apiFetch(`/api/residents/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    updateDues: (id, payload) =>
      apiFetch(`/api/residents/${encodeURIComponent(id)}/dues`, { method: 'PATCH', body: payload }),
  },
  messages: {
    list: () => apiFetch('/api/messages'),
    create: (payload) => apiFetch('/api/messages', { method: 'POST', body: payload }),
    updateResolved: (id, resolved) =>
      apiFetch(`/api/messages/${encodeURIComponent(id)}`, { method: 'PATCH', body: { resolved } }),
  },
  settings: {
    get: () => apiFetch('/api/settings'),
    update: (payload) => apiFetch('/api/settings', { method: 'PATCH', body: payload }),
  },
  admin: {
    clear: () => apiFetch('/api/admin/clear', { method: 'POST' }),
    reset: () => apiFetch('/api/admin/reset', { method: 'POST' }),
  },
};
