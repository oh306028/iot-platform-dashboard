using IoTPlatform.Application.DTOs.Common;
using IoTPlatform.Application.DTOs.Measurements;
using IoTPlatform.Application.Interfaces;
using IoTPlatform.Application.Mapping;
using IoTPlatform.Domain.Entities;
using IoTPlatform.Domain.Enums;
using IoTPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace IoTPlatform.Infrastructure.Services;

public class MeasurementService : IMeasurementService
{
    private readonly AppDbContext _context;
    private readonly IRealtimeNotificationService _realtimeNotifier;
    private readonly MeasurementMapper _mapper = new();
    private readonly AlertMapper _alertMapper = new();

    public MeasurementService(AppDbContext context, IRealtimeNotificationService realtimeNotifier)
    {
        _context = context;
        _realtimeNotifier = realtimeNotifier;
    }

    public async Task<PagedResult<MeasurementResponse>> GetByDeviceIdAsync(
        int deviceId,
        MetricType? metricType = null,
        DateTime? from = null,
        DateTime? to = null,
        int pageNumber = 1,
        int pageSize = 10)
    {
        if (pageNumber < 1)
            pageNumber = 1;

        if (pageSize < 1)
            pageSize = 10;

        var query = _context.Measurements
            .AsNoTracking()
            .Where(m => m.DeviceId == deviceId);

        if (metricType.HasValue)
            query = query.Where(m => m.MetricType == metricType.Value);

        if (from.HasValue)
            query = query.Where(m => m.Timestamp >= from.Value);

        if (to.HasValue)
            query = query.Where(m => m.Timestamp <= to.Value);

        var totalCount = await query.CountAsync();

        var measurements = await query
            .OrderByDescending(m => m.Timestamp)
            .Skip((pageNumber - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return new PagedResult<MeasurementResponse>
        {
            Items = _mapper.ToResponseList(measurements),
            PageNumber = pageNumber,
            PageSize = pageSize,
            TotalCount = totalCount
        };
    }

    public async Task<IEnumerable<MeasurementResponse>> GetLatestByDeviceIdAsync(int deviceId)
    {
        var latestMeasurements = await _context.Measurements
            .AsNoTracking()
            .Where(m => m.DeviceId == deviceId)
            .GroupBy(m => m.MetricType)
            .Select(g => g.OrderByDescending(m => m.Timestamp).First())
            .ToListAsync();

        return _mapper.ToResponseList(latestMeasurements);
    }

    public async Task<IEnumerable<MeasurementChartPointResponse>> GetChartDataAsync(
        int deviceId,
        MetricType metricType,
        DateTime? from = null,
        DateTime? to = null,
        int limit = 100)
    {
        if (limit < 1)
            limit = 100;
        if (limit > 500)
            limit = 500;

        var query = _context.Measurements
            .AsNoTracking()
            .Where(m => m.DeviceId == deviceId && m.MetricType == metricType);

        if (from.HasValue)
            query = query.Where(m => m.Timestamp >= from.Value);

        if (to.HasValue)
            query = query.Where(m => m.Timestamp <= to.Value);

        var points = await query
            .OrderByDescending(m => m.Timestamp)
            .Take(limit)
            .OrderBy(m => m.Timestamp)
            .Select(m => new MeasurementChartPointResponse
            {
                Timestamp = m.Timestamp,
                Value = m.Value,
                Unit = m.Unit,
                MetricType = m.MetricType,
                MetricTypeName = m.MetricType.GetDisplayName()
            })
            .ToListAsync();

        return points;
    }

    public async Task<MeasurementResponse> CreateAsync(int deviceId, CreateMeasurementRequest request)
    {
        var device = await _context.Devices.FirstOrDefaultAsync(d => d.Id == deviceId);
        if (device is null)
            throw new KeyNotFoundException($"Device with id {deviceId} was not found.");

        var measurement = new Measurement
        {
            DeviceId = deviceId,
            MetricType = request.MetricType,
            Value = request.Value,
            Unit = request.Unit,
            Timestamp = request.Timestamp ?? DateTime.UtcNow
        };

        _context.Measurements.Add(measurement);

        var triggeredAlert = EvaluateMeasurementRules(device, measurement);

        await _context.SaveChangesAsync();

        var measurementResponse = _mapper.ToResponse(measurement);
        await _realtimeNotifier.NotifyMeasurementCreatedAsync(deviceId, measurementResponse);

        if (triggeredAlert is not null)
        {
            triggeredAlert.Device = device;
            await _realtimeNotifier.NotifyAlertCreatedAsync(_alertMapper.ToResponse(triggeredAlert));
        }

        return measurementResponse;
    }

    private Alert? EvaluateMeasurementRules(Device device, Measurement measurement)
    {
        if (measurement.MetricType == MetricType.Temperature)
        {
            if (measurement.Value >= 30.0)
            {
                var alert = new Alert
                {
                    DeviceId = device.Id,
                    Severity = AlertSeverity.Critical,
                    Message = $"Krytyczna temperatura na urządzeniu '{device.Name}': {measurement.Value}{measurement.Unit} (próg: >= 30{measurement.Unit})",
                    IsAcknowledged = false,
                    CreatedAt = DateTime.UtcNow
                };
                _context.Alerts.Add(alert);
                return alert;
            }
            else if (measurement.Value >= 25.0)
            {
                var alert = new Alert
                {
                    DeviceId = device.Id,
                    Severity = AlertSeverity.Warning,
                    Message = $"Ostrzeżenie o wysokiej temperaturze na urządzeniu '{device.Name}': {measurement.Value}{measurement.Unit} (próg: >= 25{measurement.Unit})",
                    IsAcknowledged = false,
                    CreatedAt = DateTime.UtcNow
                };
                _context.Alerts.Add(alert);
                return alert;
            }
        }

        return null;
    }
}
