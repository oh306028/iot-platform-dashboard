import { apiRequest } from './api';
import type { Alert, PagedResult } from '../types/api';

export const alertService = {
  async getAll(
    params: {
      deviceId?: number;
      severity?: string;
      isAcknowledged?: boolean;
      pageNumber?: number;
      pageSize?: number;
    } = {}
  ): Promise<PagedResult<Alert>> {
    const searchParams = new URLSearchParams();
    if (params.deviceId !== undefined) searchParams.set('deviceId', params.deviceId.toString());
    if (params.severity) searchParams.set('severity', params.severity);
    if (params.isAcknowledged !== undefined) searchParams.set('isAcknowledged', params.isAcknowledged.toString());
    if (params.pageNumber) searchParams.set('pageNumber', params.pageNumber.toString());
    if (params.pageSize) searchParams.set('pageSize', params.pageSize.toString());

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return apiRequest<PagedResult<Alert>>(`/alerts${query}`);
  },

  async getUnreadCount(deviceId?: number): Promise<number> {
    const query = deviceId ? `?deviceId=${deviceId}` : '';
    const res = await apiRequest<{ count: number }>(`/alerts/unread-count${query}`);
    return res.count;
  },

  async acknowledge(id: number): Promise<Alert> {
    return apiRequest<Alert>(`/alerts/${id}/acknowledge`, {
      method: 'PATCH',
    });
  }
};
