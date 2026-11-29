using IoTPlatform.Domain.Enums;

namespace IoTPlatform.Application.DTOs.Measurements;

public class MeasurementChartPointResponse
{
    public DateTime Timestamp { get; set; }
    public double Value { get; set; }
    public string Unit { get; set; } = string.Empty;
    public MetricType MetricType { get; set; }
    public string MetricTypeName { get; set; } = string.Empty;
}
