import { apiRequest } from './api';
import type { Device, CreateDeviceRequest, UpdateDeviceRequest } from '../types/api';

export const deviceService = {
  async getAll(): Promise<Device[]> {
    return apiRequest<Device[]>('/devices');
  },

  async getById(id: number): Promise<Device> {
    return apiRequest<Device>(`/devices/${id}`);
  },

  async create(request: CreateDeviceRequest): Promise<Device> {
    return apiRequest<Device>('/devices', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  },

  async update(id: number, request: UpdateDeviceRequest): Promise<Device> {
    return apiRequest<Device>(`/devices/${id}`, {
      method: 'PUT',
      body: JSON.stringify(request),
    });
  },

  async delete(id: number): Promise<void> {
    return apiRequest<void>(`/devices/${id}`, {
      method: 'DELETE',
    });
  }
};
