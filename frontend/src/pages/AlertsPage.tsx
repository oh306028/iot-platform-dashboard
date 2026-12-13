import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { alertService } from '../services/alertService';
import { useRealtime } from '../context/RealtimeContext';
import type { Alert, AlertSeverity, PagedResult } from '../types/api';
import {
  Bell,
  Check,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Info,
  ChevronLeft,
  ChevronRight,
  Filter
} from 'lucide-react';

export const AlertsPage: React.FC = () => {
  const { refreshUnread } = useOutletContext<{ refreshUnread?: () => void }>();
  const { subscribe } = useRealtime();
  const [alerts, setAlerts] = useState<PagedResult<Alert> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [severityFilter, setSeverityFilter] = useState<string>('');
  const [ackFilter, setAckFilter] = useState<string>('false');
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [acknowledgingId, setAcknowledgingId] = useState<number | null>(null);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      setError(null);
      const isAck = ackFilter === '' ? undefined : ackFilter === 'true';
      const data = await alertService.getAll({
        severity: severityFilter || undefined,
        isAcknowledged: isAck,
        pageNumber,
        pageSize,
      });
      setAlerts(data);
    } catch (err: any) {
      setError(err.message || 'Błąd podczas pobierania alertów.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [severityFilter, ackFilter, pageNumber, pageSize]);

  useEffect(() => {
    const unsubCreated = subscribe<Alert>('AlertCreated', (newAlert) => {
      const matchesAck =
        ackFilter === '' || (ackFilter === 'true' ? newAlert.isAcknowledged : !newAlert.isAcknowledged);
      const matchesSeverity = !severityFilter || severityFilter === newAlert.severity;

      if (!matchesAck || !matchesSeverity) return;

      setAlerts((prev) => {
        if (!prev) return prev;
        if (prev.items.some((a) => a.id === newAlert.id)) return prev;
        const totalCount = prev.totalCount + 1;
        const items = pageNumber === 1 ? [newAlert, ...prev.items].slice(0, pageSize) : prev.items;
        return {
          ...prev,
          items,
          totalCount,
          totalPages: Math.max(1, Math.ceil(totalCount / prev.pageSize)),
          hasNextPage: totalCount > prev.pageNumber * prev.pageSize,
        };
      });
    });

    const unsubAck = subscribe<Alert>('AlertAcknowledged', (ackedAlert) => {
      setAlerts((prev) => {
        if (!prev) return prev;
        if (ackFilter === 'false') {
          const filtered = prev.items.filter((a) => a.id !== ackedAlert.id);
          const removed = filtered.length !== prev.items.length;
          const totalCount = removed ? Math.max(0, prev.totalCount - 1) : prev.totalCount;
          return {
            ...prev,
            items: filtered,
            totalCount,
            totalPages: Math.max(1, Math.ceil(totalCount / prev.pageSize)),
            hasNextPage: totalCount > prev.pageNumber * prev.pageSize,
          };
        }
        return {
          ...prev,
          items: prev.items.map((a) => (a.id === ackedAlert.id ? ackedAlert : a)),
        };
      });
    });

    return () => {
      unsubCreated();
      unsubAck();
    };
  }, [ackFilter, severityFilter, pageNumber, pageSize, subscribe]);

  const handleAcknowledge = async (id: number) => {
    try {
      setAcknowledgingId(id);
      await alertService.acknowledge(id);
      fetchAlerts();
      if (refreshUnread) {
        refreshUnread();
      }
    } catch (err: any) {
      alert(err.message || 'Nie udało się potwierdzić alertu.');
    } finally {
      setAcknowledgingId(null);
    }
  };

  const getSeverityBadge = (sev: AlertSeverity, label: string) => {
    switch (sev) {
      case 'Critical':
        return (
          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/30">
            <AlertOctagon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </span>
        );
      case 'Warning':
        return (
          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{label}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
            <Info className="w-3.5 h-3.5" />
            <span>{label}</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white flex items-center space-x-3">
            <Bell className="w-7 h-7 text-cyan-400" />
            <span>Dziennik Alertów Systemowych</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Rejestr zdarzeń nietypowych, progów alarmowych i powiadomień telemetrycznych
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center space-x-2 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-300">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span>Status:</span>
            <select
              value={ackFilter}
              onChange={(e) => {
                setAckFilter(e.target.value);
                setPageNumber(1);
              }}
              className="bg-transparent border-none text-slate-100 focus:outline-none"
            >
              <option value="false" className="bg-slate-800 text-slate-100">Niepotwierdzone (Aktywne)</option>
              <option value="true" className="bg-slate-800 text-slate-100">Potwierdzone</option>
              <option value="" className="bg-slate-800 text-slate-100">Wszystkie</option>
            </select>
          </div>

          <div className="flex items-center space-x-2 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-300">
            <span>Poziom:</span>
            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value);
                setPageNumber(1);
              }}
              className="bg-transparent border-none text-slate-100 focus:outline-none"
            >
              <option value="" className="bg-slate-800 text-slate-100">Wszystkie</option>
              <option value="Critical" className="bg-slate-800 text-slate-100">Krytyczny</option>
              <option value="Warning" className="bg-slate-800 text-slate-100">Ostrzeżenie</option>
              <option value="Info" className="bg-slate-800 text-slate-100">Informacja</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          {error}
        </div>
      )}

      {loading && !alerts ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 bg-slate-800/50 rounded-2xl border border-slate-800" />
          ))}
        </div>
      ) : alerts?.items.length === 0 ? (
        <div className="text-center py-16 bg-slate-800/30 border border-slate-800 rounded-2xl">
          <CheckCircle2 className="w-12 h-12 text-emerald-500/60 mx-auto mb-3" />
          <h3 className="text-base font-medium text-slate-300">Brak alertów dla wybranych kryteriów</h3>
          <p className="text-sm text-slate-500 mt-1">
            Wszystkie parametry urządzeń mieszczą się w normie.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts?.items.map((alertItem) => (
            <div
              key={alertItem.id}
              className={`p-5 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                !alertItem.isAcknowledged
                  ? 'bg-slate-800/80 border-slate-700/80 shadow-md'
                  : 'bg-slate-900/40 border-slate-800/60 opacity-60'
              }`}
            >
              <div className="flex items-start space-x-4">
                <div className="mt-1">
                  {getSeverityBadge(alertItem.severity, alertItem.severityName)}
                </div>
                <div>
                  <div className="text-sm font-semibold text-white">
                    {alertItem.message}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-400">
                    {alertItem.deviceName && (
                      <span className="font-medium text-cyan-400">
                        Urządzenie: {alertItem.deviceName}
                      </span>
                    )}
                    <span>Czas zdarzenia: {new Date(alertItem.createdAt).toLocaleString('pl-PL')}</span>
                  </div>
                </div>
              </div>

              <div>
                {!alertItem.isAcknowledged ? (
                  <button
                    onClick={() => handleAcknowledge(alertItem.id)}
                    disabled={acknowledgingId === alertItem.id}
                    className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 bg-slate-700 hover:bg-cyan-500 hover:text-slate-950 text-slate-200 rounded-xl text-xs font-semibold transition-colors disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{acknowledgingId === alertItem.id ? 'Potwierdzanie...' : 'Potwierdź'}</span>
                  </button>
                ) : (
                  <span className="text-xs text-slate-500 flex items-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Potwierdzono</span>
                  </span>
                )}
              </div>
            </div>
          ))}

          {alerts && alerts.totalPages > 1 && (
            <div className="p-4 bg-slate-800/60 border border-slate-700/60 rounded-2xl flex items-center justify-between text-xs text-slate-400 mt-6">
              <div>
                Strona <span className="font-semibold text-slate-200">{alerts.pageNumber}</span> z{' '}
                <span className="font-semibold text-slate-200">{alerts.totalPages}</span>{' '}
                (łącznie {alerts.totalCount} alertów)
              </div>

              <div className="flex items-center space-x-2">
                <button
                  disabled={!alerts.hasPreviousPage}
                  onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg bg-slate-700 text-slate-200 hover:bg-slate-600 disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={!alerts.hasNextPage}
                  onClick={() => setPageNumber((p) => p + 1)}
                  className="p-1.5 rounded-lg bg-slate-700 text-slate-200 hover:bg-slate-600 disabled:opacity-40 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
