using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace IoTPlatform.Api.Hubs;

[Authorize]
public class TelemetryHub : Hub
{
    public static string GetDeviceGroupName(int deviceId) => $"device-{deviceId}";

    public Task JoinDeviceGroup(int deviceId)
    {
        return Groups.AddToGroupAsync(Context.ConnectionId, GetDeviceGroupName(deviceId));
    }

    public Task LeaveDeviceGroup(int deviceId)
    {
        return Groups.RemoveFromGroupAsync(Context.ConnectionId, GetDeviceGroupName(deviceId));
    }
}
