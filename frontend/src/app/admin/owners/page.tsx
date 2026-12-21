'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Link from 'next/link';
import Logo from '@/components/Logo';

interface Owner {
  id: string;
  business_name: string;
  slug: string;
  is_active: boolean;
  is_blocked: boolean;
  blocked_reason?: string | null;
  blocked_at?: string | null;
  full_name?: string;
  email?: string;
  phone_number?: string;
  payout_percentage?: number;
  enabled_lotteries?: string[];
  created_at?: string;
}

export default function AdminOwnersPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [owners, setOwners] = useState<Owner[]>([]);

  // Form crear dueño
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newOwner, setNewOwner] = useState({
    email: '',
    password: '',
    full_name: '',
    national_id: '',
    phone_number: '',
    date_of_birth: '',
    business_name: '',
    slug: ''
  });

  // Bloqueo
  const [blockModal, setBlockModal] = useState<Owner | null>(null);
  const [blockReason, setBlockReason] = useState('');

  useEffect(() => {
    fetchOwners();
  }, []);

  const fetchOwners = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = sessionStorage.getItem('token');
      if (!token) {
        window.location.href = '/login';
        return;
      }
      const res = await api.get('/owner/admin/owners', token);
      if (res && Array.isArray(res.owners)) {
        setOwners(res.owners);
      } else if (res && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError('Falla de conexión con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewOwner({ ...newOwner, [e.target.name]: e.target.value });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    setSuccess(null);
    try {
      const token = sessionStorage.getItem('token');
      const res = await api.post('/owner/admin/owners', newOwner, token);
      if (res && res.error) {
        setError(res.error);
      } else {
        setSuccess('Dueño creado exitosamente.');
        setShowCreate(false);
        setNewOwner({
          email: '', password: '', full_name: '', national_id: '',
          phone_number: '', date_of_birth: '', business_name: '', slug: ''
        });
        await fetchOwners();
      }
    } catch (err) {
      setError('Error al crear dueño.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (owner: Owner) => {
    try {
      const token = sessionStorage.getItem('token');
      const res = await api.put(`/owner/admin/owners/${owner.id}`, {
        is_active: !owner.is_active
      }, token);
      if (res && res.error) {
        setError(res.error);
      } else {
        setSuccess(`Dueño ${owner.is_active ? 'desactivado' : 'activado'}.`);
        await fetchOwners();
      }
    } catch (err) {
      setError('Error al actualizar dueño.');
    }
  };

  const handleBlock = async () => {
    if (!blockModal) return;
    try {
      const token = sessionStorage.getItem('token');
      const res = await api.put(`/owner/admin/owners/${blockModal.id}`, {
        is_blocked: true,
        blocked_reason: blockReason || 'Bloqueado por administrador'
      }, token);
      if (res && res.error) {
        setError(res.error);
      } else {
        setSuccess('Dueño bloqueado.');
        setBlockModal(null);
        setBlockReason('');
        await fetchOwners();
      }
    } catch (err) {
      setError('Error al bloquear dueño.');
    }
  };

  const handleUnblock = async (owner: Owner) => {
    try {
      const token = sessionStorage.getItem('token');
      const res = await api.put(`/owner/admin/owners/${owner.id}`, {
        is_blocked: false,
        blocked_reason: null
      }, token);
      if (res && res.error) {
        setError(res.error);
      } else {
        setSuccess('Dueño desbloqueado.');
        await fetchOwners();
      }
    } catch (err) {
      setError('Error al desbloquear dueño.');
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0f172a] p-8 flex items-center justify-center">
        <p className="text-white text-sm font-black uppercase tracking-widest">Cargando dueños...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0f172a] p-4 lg:p-8 space-y-8 pb-32">
      <header className="flex justify-between items-center text-white flex-wrap gap-4">
        <div className="flex items-center gap-6">
          <Logo size="text-4xl" showSub={false} />
          <div className="h-10 w-[1px] bg-white/10 hidden md:block"></div>
          <div>
            <h1 className="text-xl font-black uppercase tracking-tighter italic text-emerald-500">
              Gestión de Dueños
            </h1>
            <p className="text-gray-500 text-[10px] font-black uppercase tracking-widest">
              Superadmin • Dueños registrados
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="px-4 py-3 bg-emerald-500/20 border border-emerald-500/50 rounded-2xl text-emerald-400 text-xs font-black uppercase hover:bg-emerald-500/30 transition-all"
          >
            {showCreate ? 'Cancelar' : '+ Nuevo Dueño'}
          </button>
          <button
            onClick={() => fetchOwners()}
            className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-emerald-500/20 transition-all active:scale-95"
          >
            🔄
          </button>
        </div>
      </header>

      {error && (
        <div className="bg-red-500/10 border border-red-500/50 p-4 rounded-2xl text-red-400 text-xs font-black uppercase text-center">
          ⚠️ {error}
        </div>
      )}

      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/50 p-4 rounded-2xl text-emerald-400 text-xs font-black uppercase text-center">
          ✅ {success}
        </div>
      )}

      {/* Formulario crear dueño */}
      {showCreate && (
        <section className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-4">
          <h2 className="text-white font-black uppercase text-xs tracking-widest">Crear Nuevo Dueño</h2>
          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase">Nombre del negocio</label>
              <input
                type="text"
                name="business_name"
                value={newOwner.business_name}
                onChange={handleCreateChange}
                required
                placeholder="Mi Banca"
                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase">Slug (URL)</label>
              <input
                type="text"
                name="slug"
                value={newOwner.slug}
                onChange={handleCreateChange}
                required
                placeholder="mi-banca"
                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase">Nombre completo del dueño</label>
              <input
                type="text"
                name="full_name"
                value={newOwner.full_name}
                onChange={handleCreateChange}
                required
                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase">Email</label>
              <input
                type="email"
                name="email"
                value={newOwner.email}
                onChange={handleCreateChange}
                required
                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase">Contraseña</label>
              <input
                type="password"
                name="password"
                value={newOwner.password}
                onChange={handleCreateChange}
                required
                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase">Cédula</label>
              <input
                type="text"
                name="national_id"
                value={newOwner.national_id}
                onChange={handleCreateChange}
                required
                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase">Teléfono</label>
              <input
                type="tel"
                name="phone_number"
                value={newOwner.phone_number}
                onChange={handleCreateChange}
                required
                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-gray-500 uppercase">Fecha de nacimiento</label>
              <input
                type="date"
                name="date_of_birth"
                value={newOwner.date_of_birth}
                onChange={handleCreateChange}
                required
                className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={creating}
                className="w-full py-4 rounded-2xl font-black text-sm uppercase bg-gradient-to-r from-emerald-600 to-emerald-400 text-white hover:brightness-110 transition-all disabled:opacity-50"
              >
                {creating ? 'Creando...' : 'Crear Dueño'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Lista de dueños */}
      <section className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-4">
        <h2 className="text-white font-black uppercase text-xs tracking-widest">Dueños Registrados</h2>
        {owners.length === 0 ? (
          <p className="text-gray-500 text-xs">No hay dueños registrados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-white">
              <thead>
                <tr className="text-gray-500 uppercase text-[10px]">
                  <th className="text-left p-2">Negocio</th>
                  <th className="text-left p-2">Slug</th>
                  <th className="text-left p-2">Email</th>
                  <th className="text-center p-2">Estado</th>
                  <th className="text-center p-2">Payout</th>
                  <th className="text-right p-2">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {owners.map(o => (
                  <tr key={o.id} className="border-t border-white/5">
                    <td className="p-2 font-black">{o.business_name}</td>
                    <td className="p-2 text-gray-400">{o.slug}</td>
                    <td className="p-2 text-gray-400">{o.email}</td>
                    <td className="p-2 text-center">
                      {o.is_blocked ? (
                        <span className="px-2 py-1 rounded-lg text-[10px] font-black bg-red-500/20 text-red-400">BLOQUEADO</span>
                      ) : o.is_active ? (
                        <span className="px-2 py-1 rounded-lg text-[10px] font-black bg-emerald-500/20 text-emerald-400">ACTIVO</span>
                      ) : (
                        <span className="px-2 py-1 rounded-lg text-[10px] font-black bg-gray-500/20 text-gray-400">INACTIVO</span>
                      )}
                    </td>
                    <td className="p-2 text-center">{o.payout_percentage ? `${o.payout_percentage}%` : '-'}</td>
                    <td className="p-2 text-right space-x-2">
                      <button
                        onClick={() => handleToggleActive(o)}
                        className="text-emerald-400 hover:text-emerald-300 text-[10px] font-black uppercase"
                      >
                        {o.is_active ? 'Desactivar' : 'Activar'}
                      </button>
                      {o.is_blocked ? (
                        <button
                          onClick={() => handleUnblock(o)}
                          className="text-yellow-400 hover:text-yellow-300 text-[10px] font-black uppercase"
                        >
                          Desbloquear
                        </button>
                      ) : (
                        <button
                          onClick={() => { setBlockModal(o); setBlockReason(''); }}
                          className="text-red-400 hover:text-red-300 text-[10px] font-black uppercase"
                        >
                          Bloquear
                        </button>
                      )}
                      <Link
                        href={`/admin/commissions?owner_id=${o.id}`}
                        className="text-blue-400 hover:text-blue-300 text-[10px] font-black uppercase"
                      >
                        Facturas
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal bloqueo */}
      {blockModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-[#0f172a] border border-white/10 rounded-3xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-white font-black uppercase text-sm">Bloquear Dueño</h3>
            <p className="text-gray-400 text-xs">
              Vas a bloquear a <strong className="text-white">{blockModal.business_name}</strong>. Sus jugadores verán "en construcción".
            </p>
            <textarea
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Motivo del bloqueo..."
              rows={3}
              className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white text-xs"
            />
            <div className="flex gap-2">
              <button
                onClick={() => { setBlockModal(null); setBlockReason(''); }}
                className="flex-1 py-3 rounded-xl bg-white/5 text-gray-400 text-xs font-black uppercase"
              >
                Cancelar
              </button>
              <button
                onClick={handleBlock}
                className="flex-1 py-3 rounded-xl bg-red-500/80 text-white text-xs font-black uppercase hover:bg-red-500"
              >
                Bloquear
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="pt-10 border-t border-white/5 text-center">
        <p className="text-gray-600 text-[9px] font-black uppercase tracking-[0.5em]">
          Tiempos Pro • Gestión de Dueños
        </p>
      </footer>
    </main>
  );
}