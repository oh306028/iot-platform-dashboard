using IoTPlatform.Api.Hubs;
using IoTPlatform.Application.DTOs.Alerts;
using IoTPlatform.Application.DTOs.Devices;
using IoTPlatform.Application.DTOs.Measurements;
using IoTPlatform.Application.Interfaces;
using Microsoft.AspNetCore.SignalR;

namespace IoTPlatform.Api.Services;

public class SignalRNotificationService : IRealtimeNotificationService
{
    private readonly IHubContext<TelemetryHub> _hubContext;

    public SignalRNotificationService(IHubContext<TelemetryHub> hubContext)
    {
        _hubContext = hubContext;
    }

    public Task NotifyMeasurementCreatedAsync(
        int deviceId,
        MeasurementResponse measurement,
        CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients
            .Group(TelemetryHub.GetDeviceGroupName(deviceId))
            .SendAsync("MeasurementReceived", measurement, cancellationToken);
    }

    public Task NotifyDeviceCreatedAsync(DeviceResponse device, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients.All.SendAsync("DeviceCreated", device, cancellationToken);
    }

    public Task NotifyDeviceUpdatedAsync(DeviceResponse device, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients.All.SendAsync("DeviceUpdated", device, cancellationToken);
    }

    public Task NotifyDeviceDeletedAsync(int deviceId, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients.All.SendAsync("DeviceDeleted", deviceId, cancellationToken);
    }

    public Task NotifyAlertCreatedAsync(AlertResponse alert, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients.All.SendAsync("AlertCreated", alert, cancellationToken);
    }

    public Task NotifyAlertAcknowledgedAsync(AlertResponse alert, CancellationToken cancellationToken = default)
    {
        return _hubContext.Clients.All.SendAsync("AlertAcknowledged", alert, cancellationToken);
    }
}
