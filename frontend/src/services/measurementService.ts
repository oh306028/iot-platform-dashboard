import { apiRequest } from './api';
import type { Measurement, CreateMeasurementRequest, PagedResult, MeasurementChartPoint, MetricType } from '../types/api';

export const measurementService = {
  async getByDevice(
    deviceId: number,
    params: {
      pageNumber?: number;
      pageSize?: number;
      metricType?: string;
      from?: string;
      to?: string;
    } = {}
  ): Promise<PagedResult<Measurement>> {
    const searchParams = new URLSearchParams();
    if (params.pageNumber) searchParams.set('pageNumber', params.pageNumber.toString());
    if (params.pageSize) searchParams.set('pageSize', params.pageSize.toString());
    if (params.metricType) searchParams.set('metricType', params.metricType);
    if (params.from) searchParams.set('from', params.from);
    if (params.to) searchParams.set('to', params.to);

    const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return apiRequest<PagedResult<Measurement>>(`/devices/${deviceId}/measurements${query}`);
  },

  async getLatestByDevice(deviceId: number): Promise<Measurement[]> {
    return apiRequest<Measurement[]>(`/devices/${deviceId}/measurements/latest`);
  },

  async getChartData(
    deviceId: number,
    metricType: MetricType,
    params: {
      from?: string;
      to?: string;
      limit?: number;
    } = {}
  ): Promise<MeasurementChartPoint[]> {
    const searchParams = new URLSearchParams();
    searchParams.set('metricType', metricType);
    if (params.from) searchParams.set('from', params.from);
    if (params.to) searchParams.set('to', params.to);
    if (params.limit) searchParams.set('limit', params.limit.toString());

    return apiRequest<MeasurementChartPoint[]>(`/devices/${deviceId}/measurements/chart?${searchParams.toString()}`);
  },

  async create(deviceId: number, request: CreateMeasurementRequest): Promise<Measurement> {
    return apiRequest<Measurement>(`/devices/${deviceId}/measurements`, {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }
};
