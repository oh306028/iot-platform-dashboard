import React, { useEffect, useState } from 'react';
import { authService } from '../services/authService';
import type { UserResponse } from '../types/api';
import { Users, Shield, Calendar, Mail } from 'lucide-react';

export const UsersPage: React.FC = () => {
  const [users, setUsers] = useState<UserResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await authService.getUsers();
        setUsers(data);
      } catch (err: any) {
        setError(err.message || 'Brak uprawnień lub błąd podczas pobierania użytkowników.');
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, []);

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-white flex items-center space-x-3">
          <Users className="w-7 h-7 text-cyan-400" />
          <span>Zarządzanie Użytkownikami</span>
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Widok dostępny tylko dla administratorów systemu. Lista kont z przypisanymi rolami.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-16 text-slate-400 text-sm">Ładowanie użytkowników...</div>
      ) : (
        <div className="bg-slate-800/50 border border-slate-700/60 rounded-2xl overflow-hidden shadow-xl">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-800/90 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700/80">
              <tr>
                <th className="px-6 py-3.5">ID</th>
                <th className="px-6 py-3.5">Użytkownik</th>
                <th className="px-6 py-3.5">Email</th>
                <th className="px-6 py-3.5">Rola</th>
                <th className="px-6 py-3.5">Data rejestracji</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/40">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-700/30 transition-colors">
                  <td className="px-6 py-4 font-mono text-xs text-slate-500">#{u.id}</td>
                  <td className="px-6 py-4 font-semibold text-white">{u.username}</td>
                  <td className="px-6 py-4 text-slate-300 flex items-center space-x-1.5">
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    <span>{u.email}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        u.role === 'Admin'
                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          : u.role === 'Operator'
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                      }`}
                    >
                      <Shield className="w-3 h-3" />
                      <span>{u.role}</span>
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-400 flex items-center space-x-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" />
                    <span>{new Date(u.createdAt).toLocaleDateString('pl-PL')}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
