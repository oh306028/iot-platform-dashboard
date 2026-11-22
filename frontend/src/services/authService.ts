import { apiRequest, setAuthSession, clearAuthSession } from './api';
import type { LoginRequest, LoginResponse, RegisterUserRequest, UserResponse } from '../types/api';

export const authService = {
  async login(request: LoginRequest): Promise<LoginResponse> {
    const response = await apiRequest<LoginResponse>('/users/login', {
      method: 'POST',
      body: JSON.stringify(request),
    });
    setAuthSession(response.token, response.user);
    return response;
  },

  async register(request: RegisterUserRequest): Promise<UserResponse> {
    return apiRequest<UserResponse>('/users/register', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  },

  async getUsers(): Promise<UserResponse[]> {
    return apiRequest<UserResponse[]>('/users');
  },

  logout() {
    clearAuthSession();
  }
};
