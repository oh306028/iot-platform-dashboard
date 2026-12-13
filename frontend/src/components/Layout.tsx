import React, { useEffect, useState } from 'react';
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import { alertService } from '../services/alertService';
import type { Alert } from '../types/api';
import { Cpu, Bell, Users, LogOut, Activity, Radio, X } from 'lucide-react';

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const { connectionState, subscribe } = useRealtime();
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadAlerts, setUnreadAlerts] = useState<number>(0);
  const [liveAlertToast, setLiveAlertToast] = useState<Alert | null>(null);

  const fetchUnreadCount = async () => {
    try {
      const count = await alertService.getUnreadCount();
      setUnreadAlerts(count);
    } catch {
    }
  };

  useEffect(() => {
    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let toastTimer: number | undefined;

    const unsubscribeCreated = subscribe<Alert>('AlertCreated', (newAlert) => {
      if (!newAlert.isAcknowledged) {
        setUnreadAlerts((prev) => prev + 1);
      }
      setLiveAlertToast(newAlert);
      if (toastTimer) window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        setLiveAlertToast(null);
      }, 6000);
    });

    const unsubscribeAck = subscribe<Alert>('AlertAcknowledged', () => {
      setUnreadAlerts((prev) => Math.max(0, prev - 1));
    });

    return () => {
      unsubscribeCreated();
      unsubscribeAck();
      if (toastTimer) window.clearTimeout(toastTimer);
    };
  }, [subscribe]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { label: 'Urządzenia', path: '/devices', icon: Cpu },
    { label: 'Alerty', path: '/alerts', icon: Bell, badge: unreadAlerts },
    ...(user?.role === 'Admin' ? [{ label: 'Użytkownicy', path: '/users', icon: Users }] : []),
  ];

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans">
      <header className="bg-slate-800/80 backdrop-blur border-b border-slate-700 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-8">
            <Link to="/devices" className="flex items-center space-x-2 text-cyan-400 hover:text-cyan-300 font-bold text-xl">
              <Activity className="w-6 h-6 text-cyan-400" />
              <span>IoT Platform</span>
            </Link>
            <nav className="hidden md:flex space-x-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname.startsWith(item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                        : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                    {Boolean(item.badge && item.badge > 0) && (
                      <span className="bg-rose-500 text-white text-xs px-2 py-0.5 rounded-full font-bold animate-pulse">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center space-x-4">
            <div
              className={`hidden sm:inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${
                connectionState === 'connected'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                  : connectionState === 'connecting'
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  : 'bg-slate-700/60 text-slate-400 border-slate-600'
              }`}
              title="Status połączenia WebSocket (SignalR)"
            >
              <Radio className={`w-3.5 h-3.5 ${connectionState === 'connected' ? 'animate-pulse' : ''}`} />
              <span>
                {connectionState === 'connected'
                  ? 'Live'
                  : connectionState === 'connecting'
                  ? 'Łączenie...'
                  : 'Offline'}
              </span>
            </div>

            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium text-slate-200">{user?.username}</div>
              <div className="text-xs text-slate-400">{user?.role}</div>
            </div>
            <button
              onClick={handleLogout}
              title="Wyloguj się"
              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-700/50 rounded-lg transition-colors"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Outlet context={{ refreshUnread: fetchUnreadCount }} />
      </main>

      {liveAlertToast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm w-full bg-slate-900 border border-rose-500/40 rounded-2xl p-4 shadow-2xl shadow-rose-500/10 backdrop-blur">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start space-x-3">
              <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-rose-400">
                  Nowy Alert ({liveAlertToast.severityName})
                </div>
                <p className="text-xs text-slate-200 mt-1">{liveAlertToast.message}</p>
                <Link
                  to="/alerts"
                  onClick={() => setLiveAlertToast(null)}
                  className="inline-block mt-2 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
                >
                  Przejdź do alertów →
                </Link>
              </div>
            </div>
            <button
              onClick={() => setLiveAlertToast(null)}
              className="text-slate-400 hover:text-slate-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
