import axios from 'axios';
import type {
  Agent,
  AgentRequest,
  Airline,
  Allocation,
  AuditLog,
  DashboardBlock,
  DashboardSummary,
  FlightBlock,
  MatchingBlock,
  RequestSummary,
  StaffUser,
  User,
} from '../types';

const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (username: string, password: string) =>
    api.post<{ access_token: string }>('/auth/login', { username, password }),
  me: () => api.get<User>('/auth/me'),
  changePassword: (current_password: string, new_password: string) =>
    api.post<User>('/auth/change-password', { current_password, new_password }),
};

export const blocksApi = {
  list: (params?: { airline?: string }) =>
    api.get<FlightBlock[]>('/blocks/list', { params }),
  get: (id: string) => api.get<FlightBlock>(`/blocks/${id}`),
  byCity: (city: string) => api.get<FlightBlock[]>(`/blocks/city/${city}`),
  add: (data: Partial<FlightBlock>) => api.post<FlightBlock>('/blocks/add', data),
  update: (id: string, data: Partial<FlightBlock>) =>
    api.put<FlightBlock>(`/blocks/${id}/update`, data),
  delete: (id: string) => api.delete(`/blocks/${id}`),
};

export const agentsApi = {
  list: () => api.get<Agent[]>('/agents/list'),
  get: (id: string) => api.get<Agent>(`/agents/${id}`),
  byCity: (city: string) => api.get<Agent[]>(`/agents/city/${city}`),
  add: (data: Partial<Agent>) => api.post<Agent>('/agents/add', data),
  update: (id: string, data: Partial<Agent>) =>
    api.put<Agent>(`/agents/${id}/update`, data),
  delete: (id: string) => api.delete(`/agents/${id}`),
};

export const airlinesApi = {
  list: () => api.get<Airline[]>('/airlines/list'),
  get: (id: string) => api.get<Airline>(`/airlines/${id}`),
  add: (data: Partial<Airline>) => api.post<Airline>('/airlines/add', data),
  update: (id: string, data: Partial<Airline>) =>
    api.put<Airline>(`/airlines/${id}/update`, data),
  delete: (id: string) => api.delete(`/airlines/${id}`),
};

export const allocationsApi = {
  list: () => api.get<Allocation[]>('/allocations/list'),
  byBlock: (blockId: string) =>
    api.get<Allocation[]>(`/allocations/block/${blockId}`),
  byAgent: (agentId: string) =>
    api.get<Allocation[]>(`/allocations/agent/${agentId}`),
  add: (data: Partial<Allocation>) =>
    api.post<Allocation>('/allocations/add', data),
  update: (id: string, data: Partial<Allocation>) =>
    api.put<Allocation>(`/allocations/${id}/update`, data),
  delete: (id: string) => api.delete(`/allocations/${id}`),
};

export const dashboardApi = {
  summary: (city?: string, status?: string, airline?: string) =>
    api.get<DashboardSummary>('/dashboard/summary', { params: { city, status, airline } }),
  blocks: (city?: string, status?: string, airline?: string) =>
    api.get<DashboardBlock[]>('/dashboard/blocks', { params: { city, status, airline } }),
};

export const requestsApi = {
  list: (params?: {
    status?: string;
    agent_city?: string;
    departure_city?: string;
    airline?: string;
  }) => api.get<AgentRequest[]>('/requests/list', { params }),
  summary: (city?: string) =>
    api.get<RequestSummary>('/requests/summary', { params: { city } }),
  get: (id: string) => api.get<AgentRequest>(`/requests/${id}`),
  matchingBlocks: (id: string) =>
    api.get<MatchingBlock[]>(`/requests/${id}/matching-blocks`),
  add: (data: Partial<AgentRequest>) =>
    api.post<AgentRequest>('/requests/add', data),
  update: (id: string, data: Partial<AgentRequest>) =>
    api.put<AgentRequest>(`/requests/${id}/update`, data),
  fulfill: (id: string, blockId: string) =>
    api.post<AgentRequest>(`/requests/${id}/fulfill`, { block_id: blockId }),
  cancel: (id: string) => api.post<AgentRequest>(`/requests/${id}/cancel`),
};

export const usersApi = {
  list: () => api.get<StaffUser[]>('/users/list'),
  add: (data: { username: string; password: string; role: 'ADMIN' | 'STAFF' }) =>
    api.post<StaffUser>('/users/add', data),
  update: (
    username: string,
    data: { role?: 'ADMIN' | 'STAFF'; password?: string; is_active?: boolean }
  ) => api.put<StaffUser>(`/users/${username}/update`, data),
  deactivate: (username: string) => api.delete(`/users/${username}`),
};

export const auditApi = {
  list: (params?: {
    entity_type?: string;
    action?: string;
    username?: string;
    entity_id?: string;
    from_date?: string;
    to_date?: string;
    limit?: number;
  }) => api.get<AuditLog[]>('/audit/list', { params }),
};

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.detail || error.message;
  }
  return 'An unexpected error occurred';
}

export default api;
