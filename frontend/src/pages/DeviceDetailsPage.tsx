import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { deviceService } from '../services/deviceService';
import { measurementService } from '../services/measurementService';
import { useRealtime } from '../context/RealtimeContext';
import { MeasurementChart } from '../components/MeasurementChart';
import type { Device, Measurement, CreateMeasurementRequest, MetricType, PagedResult, MeasurementChartPoint } from '../types/api';
import {
  Cpu,
  ArrowLeft,
  Activity,
  Plus,
  Thermometer,
  Droplets,
  Gauge,
  Zap,
  Battery,
  Wind,
  Layers,
  ChevronLeft,
  ChevronRight,
  Filter,
  LineChart,
  RefreshCw
} from 'lucide-react';

export const DeviceDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const deviceId = parseInt(id || '0', 10);
  const { connectionState, joinDeviceGroup, leaveDeviceGroup, subscribe } = useRealtime();

  const [device, setDevice] = useState<Device | null>(null);
  const [latestMeasurements, setLatestMeasurements] = useState<Measurement[]>([]);
  const [pagedMeasurements, setPagedMeasurements] = useState<PagedResult<Measurement> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [selectedMetric, setSelectedMetric] = useState<string>('');

  const [chartMetric, setChartMetric] = useState<MetricType>('Temperature');
  const [chartLimit, setChartLimit] = useState<number>(50);
  const [chartPoints, setChartPoints] = useState<MeasurementChartPoint[]>([]);
  const [chartLoading, setChartLoading] = useState<boolean>(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newMetricType, setNewMetricType] = useState<MetricType>('Temperature');
  const [newValue, setNewValue] = useState<number>(22.5);
  const [newUnit, setNewUnit] = useState<string>('°C');
  const [addingMeasurement, setAddingMeasurement] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const metricUnits: Record<MetricType, string> = {
    Temperature: '°C',
    Humidity: '%',
    Pressure: 'hPa',
    Voltage: 'V',
    BatteryLevel: '%',
    AirQuality: 'AQI',
    PowerConsumption: 'W',
  };

  const metricLabels: Record<MetricType, string> = {
    Temperature: 'Temperatura',
    Humidity: 'Wilgotność',
    Pressure: 'Ciśnienie',
    Voltage: 'Napięcie',
    BatteryLevel: 'Poziom baterii',
    AirQuality: 'Jakość powietrza',
    PowerConsumption: 'Zużycie energii',
  };

  const getMetricIcon = (type: MetricType) => {
    switch (type) {
      case 'Temperature': return Thermometer;
      case 'Humidity': return Droplets;
      case 'Pressure': return Gauge;
      case 'Voltage': return Zap;
      case 'BatteryLevel': return Battery;
      case 'AirQuality': return Wind;
      default: return Activity;
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [dev, latest] = await Promise.all([
        deviceService.getById(deviceId),
        measurementService.getLatestByDevice(deviceId),
      ]);
      setDevice(dev);
      setLatestMeasurements(latest);
    } catch (err: any) {
      setError(err.message || 'Błąd podczas pobierania danych urządzenia.');
    } finally {
      setLoading(false);
    }
  };

  const fetchChartData = async () => {
    try {
      setChartLoading(true);
      const data = await measurementService.getChartData(deviceId, chartMetric, {
        limit: chartLimit,
      });
      setChartPoints(data);
    } catch {
      setChartPoints([]);
    } finally {
      setChartLoading(false);
    }
  };

  const fetchHistory = async () => {
    try {
      const paged = await measurementService.getByDevice(deviceId, {
        pageNumber,
        pageSize,
        metricType: selectedMetric || undefined,
      });
      setPagedMeasurements(paged);
    } catch {
    }
  };

  useEffect(() => {
    if (deviceId) {
      fetchData();
    }
  }, [deviceId]);

  useEffect(() => {
    if (deviceId) {
      fetchChartData();
    }
  }, [deviceId, chartMetric, chartLimit]);

  useEffect(() => {
    if (deviceId) {
      fetchHistory();
    }
  }, [deviceId, pageNumber, pageSize, selectedMetric]);

  useEffect(() => {
    if (!deviceId) return;
    joinDeviceGroup(deviceId);
    return () => {
      leaveDeviceGroup(deviceId);
    };
  }, [deviceId, joinDeviceGroup, leaveDeviceGroup]);

  useEffect(() => {
    if (!deviceId) return;

    const unsubMeasurement = subscribe<Measurement>('MeasurementReceived', (incoming) => {
      if (incoming.deviceId !== deviceId) return;

      setLatestMeasurements((prev) => {
        const exists = prev.some((m) => m.metricType === incoming.metricType);
        if (exists) {
          return prev.map((m) => (m.metricType === incoming.metricType ? incoming : m));
        }
        return [...prev, incoming];
      });

      if (incoming.metricType === chartMetric) {
        const nextPoint: MeasurementChartPoint = {
          timestamp: incoming.timestamp,
          value: incoming.value,
          unit: incoming.unit,
          metricType: incoming.metricType,
          metricTypeName: incoming.metricTypeName,
        };
        setChartPoints((prev) => {
          const updated = [...prev, nextPoint];
          return updated.length > chartLimit ? updated.slice(updated.length - chartLimit) : updated;
        });
      }

      if (pageNumber === 1 && (!selectedMetric || selectedMetric === incoming.metricType)) {
        setPagedMeasurements((prev) => {
          if (!prev) return prev;
          if (prev.items.some((item) => item.id === incoming.id)) return prev;
          const items = [incoming, ...prev.items].slice(0, pageSize);
          const totalCount = prev.totalCount + 1;
          return {
            ...prev,
            items,
            totalCount,
            totalPages: Math.max(1, Math.ceil(totalCount / prev.pageSize)),
            hasNextPage: totalCount > prev.pageSize,
          };
        });
      }
    });

    const unsubDeviceUpdated = subscribe<Device>('DeviceUpdated', (updatedDevice) => {
      if (updatedDevice.id === deviceId) {
        setDevice(updatedDevice);
      }
    });

    return () => {
      unsubMeasurement();
      unsubDeviceUpdated();
    };
  }, [deviceId, chartMetric, chartLimit, pageNumber, pageSize, selectedMetric, subscribe]);

  const handleMetricTypeChange = (type: MetricType) => {
    setNewMetricType(type);
    setNewUnit(metricUnits[type] || '');
  };

  const handleAddMeasurement = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingMeasurement(true);
    setAddError(null);

    try {
      const req: CreateMeasurementRequest = {
        metricType: newMetricType,
        value: Number(newValue),
        unit: newUnit,
      };
      await measurementService.create(deviceId, req);
      setIsAddModalOpen(false);
      if (connectionState !== 'connected') {
        fetchData();
        fetchHistory();
        if (newMetricType === chartMetric) {
          fetchChartData();
        }
      }
    } catch (err: any) {
      setAddError(err.message || 'Nie udało się dodać pomiaru.');
    } finally {
      setAddingMeasurement(false);
    }
  };

  if (loading && !device) {
    return <div className="text-center py-20 text-slate-400">Ładowanie szczegółów urządzenia...</div>;
  }

  if (error || !device) {
    return (
      <div className="space-y-4">
        <Link to="/devices" className="inline-flex items-center space-x-2 text-cyan-400 hover:text-cyan-300 text-sm">
          <ArrowLeft className="w-4 h-4" />
          <span>Powrót do listy urządzeń</span>
        </Link>
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          {error || 'Nie znaleziono urządzenia.'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link to="/devices" className="inline-flex items-center space-x-2 text-slate-400 hover:text-cyan-400 text-sm mb-4 transition-colors">
          <ArrowLeft className="w-4 h-4" />
          <span>Wróć do listy urządzeń</span>
        </Link>

        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-800/60 border border-slate-700/80 rounded-2xl p-6 backdrop-blur">
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-cyan-500/10 text-cyan-400 rounded-2xl border border-cyan-500/20">
              <Cpu className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center space-x-3">
                <h1 className="text-2xl font-bold text-white">{device.name}</h1>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    device.isActive
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-slate-700 text-slate-400'
                  }`}
                >
                  {device.isActive ? 'Aktywne' : 'Nieaktywne'}
                </span>
              </div>
              <p className="text-sm font-mono text-slate-400 mt-1">
                Client ID: <span className="text-slate-200">{device.clientIdentifier}</span>
              </p>
              {device.description && (
                <p className="text-xs text-slate-400 mt-2 max-w-2xl">{device.description}</p>
              )}
            </div>
          </div>

          <button
            onClick={() => {
              setIsAddModalOpen(true);
              setAddError(null);
            }}
            className="inline-flex items-center space-x-2 px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold rounded-xl text-sm shadow-lg shadow-cyan-500/20 transition-all duration-200"
          >
            <Plus className="w-4 h-4" />
            <span>Dodaj pomiar testowy</span>
          </button>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center space-x-2">
          <Activity className="w-5 h-5 text-cyan-400" />
          <span>Aktualne Wskaźniki Telemetryczne</span>
        </h2>

        {latestMeasurements.length === 0 ? (
          <div className="p-8 bg-slate-800/30 border border-slate-800 rounded-2xl text-center text-slate-500 text-sm">
            Brak zarejestrowanych odczytów dla tego urządzenia. Użyj przycisku powyżej, aby symulować pierwszy pomiar.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {latestMeasurements.map((m) => {
              const Icon = getMetricIcon(m.metricType);
              const isHighTemp = m.metricType === 'Temperature' && m.value >= 25;
              const isCritTemp = m.metricType === 'Temperature' && m.value >= 30;

              return (
                <div
                  key={m.id}
                  onClick={() => setChartMetric(m.metricType)}
                  className={`p-5 rounded-2xl border transition-all cursor-pointer hover:border-cyan-500/60 ${
                    chartMetric === m.metricType
                      ? 'ring-2 ring-cyan-400/50 '
                      : ''
                  } ${
                    isCritTemp
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                      : isHighTemp
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                      : 'bg-slate-800/70 border-slate-700/60 text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {m.metricTypeName}
                    </span>
                    <Icon className="w-5 h-5 text-cyan-400" />
                  </div>
                  <div className="flex items-baseline space-x-1">
                    <span className="text-3xl font-extrabold tracking-tight text-white">{m.value}</span>
                    <span className="text-sm font-medium text-slate-400">{m.unit}</span>
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-700/40 text-[11px] text-slate-400 flex justify-between items-center">
                    <span>{new Date(m.timestamp).toLocaleTimeString('pl-PL')}</span>
                    {chartMetric === m.metricType && (
                      <span className="text-cyan-400 text-[10px] font-semibold">Aktywny na wykresie</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center space-x-2">
              <LineChart className="w-5 h-5 text-cyan-400" />
              <span>Wizualizacja Danych Telemetrycznych (Wykres)</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Oś X przedstawia czas pomiaru (UTC), a oś Y wybraną metrykę telemetryczną.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-2 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-300">
              <span className="text-slate-400 font-medium">Oś Y (Metryka):</span>
              <select
                value={chartMetric}
                onChange={(e) => setChartMetric(e.target.value as MetricType)}
                className="bg-transparent border-none text-cyan-300 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="Temperature" className="bg-slate-800 text-slate-100">Temperatura</option>
                <option value="Humidity" className="bg-slate-800 text-slate-100">Wilgotność</option>
                <option value="Pressure" className="bg-slate-800 text-slate-100">Ciśnienie</option>
                <option value="Voltage" className="bg-slate-800 text-slate-100">Napięcie</option>
                <option value="BatteryLevel" className="bg-slate-800 text-slate-100">Poziom baterii</option>
                <option value="AirQuality" className="bg-slate-800 text-slate-100">Jakość powietrza</option>
                <option value="PowerConsumption" className="bg-slate-800 text-slate-100">Zużycie energii</option>
              </select>
            </div>

            <div className="flex items-center space-x-2 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-300">
              <span className="text-slate-400 font-medium">Punkty:</span>
              <select
                value={chartLimit}
                onChange={(e) => setChartLimit(Number(e.target.value))}
                className="bg-transparent border-none text-slate-100 focus:outline-none cursor-pointer"
              >
                <option value={20} className="bg-slate-800 text-slate-100">Ostatnie 20</option>
                <option value={50} className="bg-slate-800 text-slate-100">Ostatnie 50</option>
                <option value={100} className="bg-slate-800 text-slate-100">Ostatnie 100</option>
              </select>
            </div>

            <button
              onClick={fetchChartData}
              disabled={chartLoading}
              title="Odśwież dane wykresu"
              className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl border border-slate-700 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${chartLoading ? 'animate-spin text-cyan-400' : ''}`} />
            </button>
          </div>
        </div>

        <MeasurementChart
          data={chartPoints}
          metricLabel={metricLabels[chartMetric] || chartMetric}
          unit={metricUnits[chartMetric] || ''}
          loading={chartLoading}
        />
      </div>

      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <Layers className="w-5 h-5 text-cyan-400" />
            <span>Historia Pomiarów</span>
          </h2>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-2 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-300">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span>Metryka:</span>
              <select
                value={selectedMetric}
                onChange={(e) => {
                  setSelectedMetric(e.target.value);
                  setPageNumber(1);
                }}
                className="bg-transparent border-none text-slate-100 focus:outline-none"
              >
                <option value="" className="bg-slate-800 text-slate-100">Wszystkie</option>
                <option value="Temperature" className="bg-slate-800 text-slate-100">Temperatura</option>
                <option value="Humidity" className="bg-slate-800 text-slate-100">Wilgotność</option>
                <option value="Pressure" className="bg-slate-800 text-slate-100">Ciśnienie</option>
                <option value="Voltage" className="bg-slate-800 text-slate-100">Napięcie</option>
                <option value="BatteryLevel" className="bg-slate-800 text-slate-100">Bateria</option>
                <option value="AirQuality" className="bg-slate-800 text-slate-100">Jakość powietrza</option>
                <option value="PowerConsumption" className="bg-slate-800 text-slate-100">Zużycie energii</option>
              </select>
            </div>

            <div className="flex items-center space-x-2 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-300">
              <span>Na stronę:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPageNumber(1);
                }}
                className="bg-transparent border-none text-slate-100 focus:outline-none"
              >
                <option value={5} className="bg-slate-800 text-slate-100">5</option>
                <option value={10} className="bg-slate-800 text-slate-100">10</option>
                <option value={15} className="bg-slate-800 text-slate-100">15</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-800/90 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700/80">
                <tr>
                  <th className="px-6 py-3.5">ID</th>
                  <th className="px-6 py-3.5">Typ Metryki</th>
                  <th className="px-6 py-3.5">Wartość</th>
                  <th className="px-6 py-3.5">Jednostka</th>
                  <th className="px-6 py-3.5">Data i Godzina (UTC)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/40">
                {pagedMeasurements?.items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                      Brak danych dla wybranych filtrów.
                    </td>
                  </tr>
                ) : (
                  pagedMeasurements?.items.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-700/30 transition-colors">
                      <td className="px-6 py-4 font-mono text-xs text-slate-500">#{row.id}</td>
                      <td className="px-6 py-4 font-medium text-white">{row.metricTypeName}</td>
                      <td className="px-6 py-4 font-bold text-cyan-400">{row.value}</td>
                      <td className="px-6 py-4 text-slate-400">{row.unit}</td>
                      <td className="px-6 py-4 text-xs text-slate-400">
                        {new Date(row.timestamp).toLocaleString('pl-PL')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {pagedMeasurements && pagedMeasurements.totalPages > 1 && (
            <div className="p-4 bg-slate-800/80 border-t border-slate-700/60 flex items-center justify-between text-xs text-slate-400">
              <div>
                Strona <span className="font-semibold text-slate-200">{pagedMeasurements.pageNumber}</span> z{' '}
                <span className="font-semibold text-slate-200">{pagedMeasurements.totalPages}</span>{' '}
                (łącznie {pagedMeasurements.totalCount} pomiarów)
              </div>

              <div className="flex items-center space-x-2">
                <button
                  disabled={!pagedMeasurements.hasPreviousPage}
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg bg-slate-700 text-slate-200 hover:bg-slate-600 disabled:opacity-40 disabled:hover:bg-slate-700 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={!pagedMeasurements.hasNextPage}
                  onClick={() => setPageNumber((p) => p + 1)}
                  className="p-1.5 rounded-lg bg-slate-700 text-slate-200 hover:bg-slate-600 disabled:opacity-40 disabled:hover:bg-slate-700 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-white mb-4">Dodaj Pomiar do Urządzenia</h2>

            {addError && (
              <div className="p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {addError}
              </div>
            )}

            <form onSubmit={handleAddMeasurement} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Typ Metryki
                </label>
                <select
                  value={newMetricType}
                  onChange={(e) => handleMetricTypeChange(e.target.value as MetricType)}
                  className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                >
                  <option value="Temperature">Temperatura</option>
                  <option value="Humidity">Wilgotność</option>
                  <option value="Pressure">Ciśnienie</option>
                  <option value="Voltage">Napięcie</option>
                  <option value="BatteryLevel">Poziom baterii</option>
                  <option value="AirQuality">Jakość powietrza</option>
                  <option value="PowerConsumption">Zużycie energii</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Wartość
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={newValue}
                    onChange={(e) => setNewValue(parseFloat(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Jednostka
                  </label>
                  <input
                    type="text"
                    required
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  />
                </div>
              </div>

              <p className="text-xs text-amber-400/90 bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl">
                Wskazówka: Jeśli wpiszesz temperaturę &gt;= 25°C, system automatycznie wygeneruje alert Warning. Dla &gt;= 30°C powstanie alert Critical!
              </p>

              <div className="flex justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-sm font-medium transition-colors"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={addingMeasurement}
                  className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold rounded-xl text-sm transition-colors disabled:opacity-50"
                >
                  {addingMeasurement ? 'Zapisywanie...' : 'Wyślij Pomiar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};