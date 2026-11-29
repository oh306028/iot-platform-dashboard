export type Role = 'Admin' | 'Operator' | 'Viewer' | string;

export interface UserResponse {
  id: number;
  username: string;
  email: string;
  role: Role;
  createdAt: string;
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  user: UserResponse;
}

export interface RegisterUserRequest {
  username: string;
  email: string;
  password: string;
  role?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface Device {
  id: number;
  name: string;
  clientIdentifier: string;
  isActive: boolean;
  description?: string;
  createdAt: string;
}

export interface CreateDeviceRequest {
  name: string;
  clientIdentifier: string;
  description?: string;
}

export interface UpdateDeviceRequest {
  name: string;
  description?: string;
  isActive: boolean;
}

export type MetricType =
  | 'Temperature'
  | 'Humidity'
  | 'Pressure'
  | 'Voltage'
  | 'BatteryLevel'
  | 'AirQuality'
  | 'PowerConsumption';

export interface Measurement {
  id: number;
  deviceId: number;
  metricType: MetricType;
  metricTypeName: string;
  value: number;
  unit: string;
  timestamp: string;
}

export interface CreateMeasurementRequest {
  metricType: MetricType;
  value: number;
  unit: string;
  timestamp?: string;
}

export type AlertSeverity = 'Info' | 'Warning' | 'Critical';

export interface Alert {
  id: number;
  deviceId?: number;
  deviceName?: string;
  severity: AlertSeverity;
  severityName: string;
  message: string;
  isAcknowledged: boolean;
  createdAt: string;
}

export interface MeasurementChartPoint {
  timestamp: string;
  value: number;
  unit: string;
  metricType: MetricType;
  metricTypeName: string;
}

export interface PagedResult<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}
