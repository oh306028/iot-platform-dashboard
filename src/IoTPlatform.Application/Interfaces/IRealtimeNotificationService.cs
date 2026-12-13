using IoTPlatform.Application.DTOs.Alerts;
using IoTPlatform.Application.DTOs.Devices;
using IoTPlatform.Application.DTOs.Measurements;

namespace IoTPlatform.Application.Interfaces;

public interface IRealtimeNotificationService
{
    Task NotifyMeasurementCreatedAsync(int deviceId, MeasurementResponse measurement, CancellationToken cancellationToken = default);

    Task NotifyDeviceCreatedAsync(DeviceResponse device, CancellationToken cancellationToken = default);

    Task NotifyDeviceUpdatedAsync(DeviceResponse device, CancellationToken cancellationToken = default);

    Task NotifyDeviceDeletedAsync(int deviceId, CancellationToken cancellationToken = default);

    Task NotifyAlertCreatedAsync(AlertResponse alert, CancellationToken cancellationToken = default);

    Task NotifyAlertAcknowledgedAsync(AlertResponse alert, CancellationToken cancellationToken = default);
}
