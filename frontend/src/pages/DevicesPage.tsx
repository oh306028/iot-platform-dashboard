import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { deviceService } from '../services/deviceService';
import { useRealtime } from '../context/RealtimeContext';
import type { Device, CreateDeviceRequest } from '../types/api';
import { Cpu, Plus, CheckCircle, XCircle, ChevronRight, Activity, Search } from 'lucide-react';

export const DevicesPage: React.FC = () => {
  const { subscribe } = useRealtime();
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newClientId, setNewClientId] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const fetchDevices = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await deviceService.getAll();
      setDevices(data);
    } catch (err: any) {
      setError(err.message || 'Nie udało się pobrać urządzeń.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDevices();
  }, []);

  useEffect(() => {
    const unsubCreated = subscribe<Device>('DeviceCreated', (created) => {
      setDevices((prev) => (prev.some((d) => d.id === created.id) ? prev : [...prev, created]));
    });

    const unsubUpdated = subscribe<Device>('DeviceUpdated', (updated) => {
      setDevices((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    });

    const unsubDeleted = subscribe<number>('DeviceDeleted', (deletedId) => {
      setDevices((prev) => prev.filter((d) => d.id !== deletedId));
    });

    return () => {
      unsubCreated();
      unsubUpdated();
      unsubDeleted();
    };
  }, [subscribe]);

  const handleCreateDevice = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateLoading(true);
    setCreateError(null);

    try {
      const request: CreateDeviceRequest = {
        name: newName,
        clientIdentifier: newClientId,
        description: newDescription || undefined,
      };
      await deviceService.create(request);
      setIsModalOpen(false);
      setNewName('');
      setNewClientId('');
      setNewDescription('');
      fetchDevices();
    } catch (err: any) {
      setCreateError(err.message || 'Błąd podczas tworzenia urządzenia.');
    } finally {
      setCreateLoading(false);
    }
  };

  const filteredDevices = devices.filter(
    (d) =>
      d.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      d.clientIdentifier.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center space-x-3">
            <Cpu className="w-7 h-7 text-cyan-400" />
            <span>Urządzenia Pomiarowe</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Zarządzaj flotą urządzeń IoT, monitoruj ich status oraz przypisane metryki
          </p>
        </div>

        <button
          onClick={() => {
            setIsModalOpen(true);
            setCreateError(null);
          }}
          className="inline-flex items-center space-x-2 px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold rounded-xl text-sm shadow-lg shadow-cyan-500/20 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          <span>Dodaj urządzenie</span>
        </button>
      </div>

      <div className="flex items-center space-x-3 max-w-md bg-slate-800/80 border border-slate-700/80 rounded-xl px-3.5 py-2">
        <Search className="w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Szukaj po nazwie lub Client Identifier..."
          className="bg-transparent border-none text-sm text-slate-100 placeholder-slate-400 focus:outline-none w-full"
        />
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-44 bg-slate-800/50 rounded-2xl border border-slate-800" />
          ))}
        </div>
      ) : filteredDevices.length === 0 ? (
        <div className="text-center py-16 bg-slate-800/30 border border-slate-800 rounded-2xl">
          <Activity className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-medium text-slate-300">Brak zarejestrowanych urządzeń</h3>
          <p className="text-sm text-slate-500 mt-1">
            Kliknij przycisk powyżej, aby zarejestrować swoje pierwsze urządzenie IoT.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDevices.map((device) => (
            <Link
              key={device.id}
              to={`/devices/${device.id}`}
              className="group block bg-slate-800/70 hover:bg-slate-800 border border-slate-700/60 hover:border-cyan-500/40 rounded-2xl p-5 transition-all duration-200 shadow-lg hover:shadow-cyan-500/5"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 bg-cyan-500/10 text-cyan-400 rounded-xl border border-cyan-500/20 group-hover:scale-110 transition-transform">
                    <Cpu className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white group-hover:text-cyan-300 transition-colors">
                      {device.name}
                    </h3>
                    <span className="text-xs font-mono text-slate-400">
                      ID: {device.clientIdentifier}
                    </span>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-medium ${
                    device.isActive
                      ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                      : 'bg-slate-700 text-slate-400'
                  }`}
                >
                  {device.isActive ? (
                    <>
                      <CheckCircle className="w-3 h-3" />
                      <span>Aktywne</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3 h-3" />
                      <span>Nieaktywne</span>
                    </>
                  )}
                </span>
              </div>

              <p className="mt-4 text-xs text-slate-400 line-clamp-2 min-h-[32px]">
                {device.description || 'Brak opisu urządzenia.'}
              </p>

              <div className="mt-4 pt-4 border-t border-slate-700/60 flex items-center justify-between text-xs text-slate-400">
                <span>Dodano: {new Date(device.createdAt).toLocaleDateString('pl-PL')}</span>
                <span className="text-cyan-400 font-medium flex items-center group-hover:translate-x-1 transition-transform">
                  Szczegóły <ChevronRight className="w-4 h-4 ml-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-white mb-4">Dodaj Nowe Urządzenie</h2>

            {createError && (
              <div className="p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateDevice} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Nazwa Urządzenia
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  placeholder="np. Stacja Pogodowa Hala 1"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Client Identifier (np. MQTT Client ID)
                </label>
                <input
                  type="text"
                  required
                  value={newClientId}
                  onChange={(e) => setNewClientId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50 font-mono"
                  placeholder="np. DEV-STATION-001"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                  Opis (opcjonalnie)
                </label>
                <textarea
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  rows={3}
                  className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                  placeholder="Główny czujnik temperatury i ciśnienia..."
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-sm font-medium transition-colors"
                >
                  Anuluj
                </button>
                <button
                  type="submit"
                  disabled={createLoading}
                  className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold rounded-xl text-sm transition-colors disabled:opacity-50"
                >
                  {createLoading ? 'Zapisywanie...' : 'Zapisz'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
