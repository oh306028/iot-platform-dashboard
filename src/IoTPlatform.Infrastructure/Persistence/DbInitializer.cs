using IoTPlatform.Domain.Entities;
using IoTPlatform.Domain.Enums;
using IoTPlatform.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace IoTPlatform.Infrastructure.Persistence;

public static class DbInitializer
{
    public static async Task InitializeAsync(
        AppDbContext context,
        IConfiguration configuration,
        ILogger logger)
    {
        var seedFlag = configuration["SEED_DATA"] ?? configuration["SeedData"] ?? configuration["Database:SeedData"];
        var seedEnabled = bool.TryParse(seedFlag, out var s) && s;

        var resetFlag = configuration["RESET_DATABASE"] ?? configuration["ResetDatabase"] ?? configuration["Database:ResetData"];
        var resetDatabase = bool.TryParse(resetFlag, out var r) && r;

        if (resetDatabase)
        {
            logger.LogWarning("RESET_DATABASE is set to true. Clearing existing data from database...");
            await ClearDatabaseAsync(context, logger);
        }

        var hasUsers = await context.Users.AnyAsync();
        var hasDevices = await context.Devices.AnyAsync();

        if (resetDatabase || seedEnabled || (!hasUsers && !hasDevices))
        {
            if (!hasUsers || resetDatabase)
            {
                logger.LogInformation("Seeding default users...");
                await SeedUsersAsync(context);
            }

            if (!hasDevices || resetDatabase)
            {
                logger.LogInformation("Seeding default devices, telemetry measurements and alerts...");
                await SeedDevicesAndMeasurementsAsync(context);
            }

            await context.SaveChangesAsync();
            logger.LogInformation("Database seeding completed successfully.");
        }
        else
        {
            logger.LogInformation("Database already contains data and SEED_DATA/RESET_DATABASE is not forced. Skipping seed.");
        }
    }

    private static async Task ClearDatabaseAsync(AppDbContext context, ILogger logger)
    {
        context.DeviceLogs.RemoveRange(context.DeviceLogs);
        context.Alerts.RemoveRange(context.Alerts);
        context.Measurements.RemoveRange(context.Measurements);
        context.Devices.RemoveRange(context.Devices);
        context.Users.RemoveRange(context.Users);
        await context.SaveChangesAsync();
        logger.LogWarning("All records removed from Users, Devices, Measurements, Alerts and DeviceLogs.");
    }

    private static async Task SeedUsersAsync(AppDbContext context)
    {
        var defaultPasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin123!");
        var operatorPasswordHash = BCrypt.Net.BCrypt.HashPassword("Operator123!");

        var users = new List<User>
        {
            new()
            {
                Username = "admin",
                Email = "admin@iotplatform.local",
                PasswordHash = defaultPasswordHash,
                Role = "Admin",
                CreatedAt = DateTime.UtcNow
            },
            new()
            {
                Username = "operator",
                Email = "operator@iotplatform.local",
                PasswordHash = operatorPasswordHash,
                Role = "Operator",
                CreatedAt = DateTime.UtcNow
            }
        };

        await context.Users.AddRangeAsync(users);
    }

    private static async Task SeedDevicesAndMeasurementsAsync(AppDbContext context)
    {
        var device1 = new Device
        {
            Name = "Stacja Pogodowa - Magazyn A",
            ClientIdentifier = "STATION-WAR-001",
            IsActive = true,
            Description = "Stacja monitoringu parametrów mikroklimatu w głównym magazynie A.",
            CreatedAt = DateTime.UtcNow.AddDays(-3)
        };

        var device2 = new Device
        {
            Name = "Czujnik Klimatyzacji - Serwerownia",
            ClientIdentifier = "SRV-RACK-002",
            IsActive = true,
            Description = "Czujnik temperatury, wilgotności oraz napięcia szyny zasilającej w serwerowni głównej.",
            CreatedAt = DateTime.UtcNow.AddDays(-3)
        };

        var device3 = new Device
        {
            Name = "Monitor Zasilania - Rozdzielnica B",
            ClientIdentifier = "PWR-PANEL-003",
            IsActive = true,
            Description = "Agregat pomiaru poboru mocy i napięcia rozdzielnicy elektrycznej B.",
            CreatedAt = DateTime.UtcNow.AddDays(-2)
        };

        var device4 = new Device
        {
            Name = "Bariera Ochronna - Hala Produkcyjna (Backup)",
            ClientIdentifier = "BAR-PROD-004",
            IsActive = false,
            Description = "Zapasowy kontroler optyczny wyłączony z ciągłego nadzoru.",
            CreatedAt = DateTime.UtcNow.AddDays(-1)
        };

        await context.Devices.AddRangeAsync(device1, device2, device3, device4);
        await context.SaveChangesAsync();

        var measurements = new List<Measurement>();
        var now = DateTime.UtcNow;

        for (int i = 24; i >= 0; i--)
        {
            var timestamp = now.AddHours(-i);
            var baseTemp = 21.0 + Math.Sin(i / 3.0) * 3.5;
            var baseHum = 48.0 + Math.Cos(i / 2.5) * 8.0;
            var basePress = 1013.25 + Math.Sin(i / 4.0) * 6.0;

            measurements.Add(new Measurement
            {
                DeviceId = device1.Id,
                MetricType = MetricType.Temperature,
                Value = Math.Round(baseTemp, 1),
                Unit = "°C",
                Timestamp = timestamp
            });

            measurements.Add(new Measurement
            {
                DeviceId = device1.Id,
                MetricType = MetricType.Humidity,
                Value = Math.Round(baseHum, 1),
                Unit = "%",
                Timestamp = timestamp
            });

            measurements.Add(new Measurement
            {
                DeviceId = device1.Id,
                MetricType = MetricType.Pressure,
                Value = Math.Round(basePress, 1),
                Unit = "hPa",
                Timestamp = timestamp
            });
        }

        for (int i = 20; i >= 0; i--)
        {
            var timestamp = now.AddMinutes(-i * 15);
            var srvTemp = 19.5 + (i == 2 ? 11.0 : (i % 5) * 0.4);
            var srvVolt = 230.1 + (i % 3) * 0.8;
            var srvBattery = 98 - i * 0.2;

            measurements.Add(new Measurement
            {
                DeviceId = device2.Id,
                MetricType = MetricType.Temperature,
                Value = Math.Round(srvTemp, 1),
                Unit = "°C",
                Timestamp = timestamp
            });

            measurements.Add(new Measurement
            {
                DeviceId = device2.Id,
                MetricType = MetricType.Voltage,
                Value = Math.Round(srvVolt, 1),
                Unit = "V",
                Timestamp = timestamp
            });

            measurements.Add(new Measurement
            {
                DeviceId = device2.Id,
                MetricType = MetricType.BatteryLevel,
                Value = Math.Round(srvBattery, 1),
                Unit = "%",
                Timestamp = timestamp
            });
        }

        for (int i = 15; i >= 0; i--)
        {
            var timestamp = now.AddMinutes(-i * 30);
            var power = 1450.0 + (i % 4) * 120.0;
            measurements.Add(new Measurement
            {
                DeviceId = device3.Id,
                MetricType = MetricType.PowerConsumption,
                Value = Math.Round(power, 1),
                Unit = "W",
                Timestamp = timestamp
            });
        }

        await context.Measurements.AddRangeAsync(measurements);

        var alerts = new List<Alert>
        {
            new()
            {
                DeviceId = device2.Id,
                Severity = AlertSeverity.Critical,
                Message = "Temperatura w serwerowni przekroczyła dopuszczalny próg (30.5°C)!",
                IsAcknowledged = false,
                CreatedAt = now.AddMinutes(-30)
            },
            new()
            {
                DeviceId = device1.Id,
                Severity = AlertSeverity.Warning,
                Message = "Wykryto podwyższoną wilgotność w Magazynie A (> 55%).",
                IsAcknowledged = true,
                CreatedAt = now.AddHours(-4)
            },
            new()
            {
                DeviceId = device3.Id,
                Severity = AlertSeverity.Info,
                Message = "System zasilania przeszedł pomyślnie test diagnostyczny.",
                IsAcknowledged = true,
                CreatedAt = now.AddDays(-1)
            }
        };

        await context.Alerts.AddRangeAsync(alerts);

        var logs = new List<DeviceLog>
        {
            new()
            {
                DeviceId = device1.Id,
                Protocol = DeviceProtocol.MQTT,
                PayloadSize = 128,
                IpAddress = "192.168.1.101",
                IsSuccess = true,
                ReceivedAt = now.AddMinutes(-10)
            },
            new()
            {
                DeviceId = device2.Id,
                Protocol = DeviceProtocol.HTTP,
                PayloadSize = 256,
                IpAddress = "192.168.1.102",
                IsSuccess = true,
                ReceivedAt = now.AddMinutes(-5)
            }
        };

        await context.DeviceLogs.AddRangeAsync(logs);
    }
}