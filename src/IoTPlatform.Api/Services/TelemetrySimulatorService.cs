using IoTPlatform.Application.DTOs.Measurements;
using IoTPlatform.Application.Interfaces;
using IoTPlatform.Domain.Enums;
using IoTPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IoTPlatform.Api.Services;

public class TelemetrySimulatorService : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<TelemetrySimulatorService> _logger;

    private static readonly (MetricType Type, string Unit, double Min, double Max)[] MetricDefinitions =
    [
        (MetricType.Temperature, "°C", 19.5, 24.8),
        (MetricType.Humidity, "%", 40.0, 62.0),
        (MetricType.Pressure, "hPa", 1005.0, 1022.0),
        (MetricType.Voltage, "V", 227.0, 233.0),
        (MetricType.BatteryLevel, "%", 75.0, 100.0),
        (MetricType.PowerConsumption, "W", 1100.0, 1950.0)
    ];

    public TelemetrySimulatorService(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        ILogger<TelemetrySimulatorService> logger)
    {
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var enabledFlag = _configuration["ENABLE_TELEMETRY_SIMULATOR"] ?? _configuration["EnableTelemetrySimulator"];
        if (!bool.TryParse(enabledFlag, out var isEnabled) || !isEnabled)
        {
            return;
        }

        _logger.LogInformation("Telemetry simulator started (interval: 5s).");
        await Task.Delay(TimeSpan.FromSeconds(3), stoppingToken);

        var tick = 0;
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = _scopeFactory.CreateScope();
                var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();
                var measurementService = scope.ServiceProvider.GetRequiredService<IMeasurementService>();

                var activeDeviceIds = await dbContext.Devices
                    .AsNoTracking()
                    .Where(d => d.IsActive)
                    .Select(d => d.Id)
                    .Take(5)
                    .ToListAsync(stoppingToken);

                if (activeDeviceIds.Count > 0)
                {
                    var metricDef = MetricDefinitions[tick % MetricDefinitions.Length];
                    foreach (var deviceId in activeDeviceIds)
                    {
                        var value = Math.Round(
                            metricDef.Min + Random.Shared.NextDouble() * (metricDef.Max - metricDef.Min),
                            1);

                        await measurementService.CreateAsync(deviceId, new CreateMeasurementRequest
                        {
                            MetricType = metricDef.Type,
                            Value = value,
                            Unit = metricDef.Unit,
                            Timestamp = DateTime.UtcNow
                        });
                    }
                }

                tick++;
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in telemetry simulator tick.");
            }

            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }
}
