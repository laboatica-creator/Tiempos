'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { api } from '@/lib/api';
import { useSearchParams } from 'next/navigation';
import Logo from '@/components/Logo';

interface Owner {
  id: string;
  business_name: string;
  slug: string;
  email?: string;
  is_active: boolean;
  is_blocked: boolean;
}

interface Billing {
  id: string;
  period_start: string;
  period_end: string;
  billing_date: string;
  due_date: string;
  total_sales: number;
  total_prizes: number;
  net_sales: number;
  commission_percentage: number;
  commission_amount: number;
  registered_players: number;
  per_player_fee: number;
  players_fee: number;
  total_to_pay: number;
  status: string;
  paid_at?: string | null;
}

function CommissionsContent() {
  const searchParams = useSearchParams();
  const initialOwnerId = searchParams.get('owner_id') || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [owners, setOwners] = useState<Owner[]>([]);
  const [selectedOwnerId, setSelectedOwnerId] = useState<string>(initialOwnerId);
  const [billing, setBilling] = useState<Billing[]>([]);
  const [loadingBilling, setLoadingBilling] = useState(false);

  useEffect(() => {
    fetchOwners();
  }, []);

  useEffect(() => {
    if (selectedOwnerId) {
      fetchBilling(selectedOwnerId);
    } else {
      setBilling([]);
    }
  }, [selectedOwnerId]);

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
        if (!selectedOwnerId && res.owners.length > 0) {
          setSelectedOwnerId(res.owners[0].id);
        }
      } else if (res && res.error) {
        setError(res.error);
      }
    } catch (err) {
      setError('Falla de conexión con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  const fetchBilling = async (ownerId: string) => {
    setLoadingBilling(true);
    setError(null);
    try {
      const token = sessionStorage.getItem('token');
      const res = await api.get(`/owner/admin/owners/${ownerId}/billing`, token);
      if (res && Array.isArray(res.billing)) {
        setBilling(res.billing);
      } else if (res && res.error) {
        setError(res.error);
        setBilling([]);
      }
    } catch (err) {
      setError('Error al cargar facturas.');
      setBilling([]);
    } finally {
      setLoadingBilling(false);
    }
  };

  const handleMarkPaid = async (billingId: string) => {
    if (!selectedOwnerId) return;
    if (!confirm('¿Marcar esta factura como pagada?')) return;

    try {
      const token = sessionStorage.getItem('token');
      const res = await api.post(`/owner/admin/owners/${selectedOwnerId}/billing/${billingId}/pay`, {}, token);
      if (res && res.error) {
        setError(res.error);
      } else {
        setSuccess('Factura marcada como pagada.');
        await fetchBilling(selectedOwnerId);
      }
    } catch (err) {
      setError('Error al marcar factura como pagada.');
    }
  };

  const selectedOwner = owners.find(o => o.id === selectedOwnerId);

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0f172a] p-8 flex items-center justify-center">
        <p className="text-white text-sm font-black uppercase tracking-widest">Cargando comisiones...</p>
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
              Comisiones y Facturación
            </h1>
            <p className="text-gray-500 text-[10px] font-black uppercase tracking-widest">
              Superadmin • Estado de cuenta por dueño
            </p>
          </div>
        </div>
        <button
          onClick={() => { fetchOwners(); if (selectedOwnerId) fetchBilling(selectedOwnerId); }}
          className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-emerald-500/20 transition-all active:scale-95"
        >
          🔄
        </button>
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

      {/* Selector de dueño */}
      <section className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-4">
        <label className="text-[10px] font-black text-gray-500 uppercase">Seleccionar Dueño</label>
        <select
          value={selectedOwnerId}
          onChange={(e) => setSelectedOwnerId(e.target.value)}
          className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white"
        >
          <option value="">-- Seleccione un dueño --</option>
          {owners.map(o => (
            <option key={o.id} value={o.id}>
              {o.business_name} ({o.slug}) {o.is_blocked ? '🚫' : ''}
            </option>
          ))}
        </select>

        {selectedOwner && (
          <div className="flex flex-wrap gap-4 text-xs text-gray-400">
            <span>Email: <strong className="text-white">{selectedOwner.email}</strong></span>
            <span>Estado: <strong className={selectedOwner.is_blocked ? 'text-red-400' : selectedOwner.is_active ? 'text-emerald-400' : 'text-gray-400'}>
              {selectedOwner.is_blocked ? 'BLOQUEADO' : selectedOwner.is_active ? 'ACTIVO' : 'INACTIVO'}
            </strong></span>
          </div>
        )}
      </section>

      {/* Facturas */}
      <section className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-4">
        <h2 className="text-white font-black uppercase text-xs tracking-widest">Facturas</h2>

        {!selectedOwnerId ? (
          <p className="text-gray-500 text-xs">Selecciona un dueño para ver sus facturas.</p>
        ) : loadingBilling ? (
          <p className="text-gray-500 text-xs">Cargando facturas...</p>
        ) : billing.length === 0 ? (
          <p className="text-gray-500 text-xs">Este dueño no tiene facturas todavía.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-white">
              <thead>
                <tr className="text-gray-500 uppercase text-[10px]">
                  <th className="text-left p-2">Período</th>
                  <th className="text-right p-2">Ventas</th>
                  <th className="text-right p-2">Premios</th>
                  <th className="text-right p-2">Comisión</th>
                  <th className="text-right p-2">Jugadores</th>
                  <th className="text-right p-2">Fee</th>
                  <th className="text-right p-2">Total</th>
                  <th className="text-right p-2">Vence</th>
                  <th className="text-center p-2">Estado</th>
                  <th className="text-right p-2">Acción</th>
                </tr>
              </thead>
              <tbody>
                {billing.map(b => (
                  <tr key={b.id} className="border-t border-white/5">
                    <td className="p-2">{b.period_start} → {b.period_end}</td>
                    <td className="p-2 text-right">₡{Number(b.total_sales).toLocaleString()}</td>
                    <td className="p-2 text-right">₡{Number(b.total_prizes).toLocaleString()}</td>
                    <td className="p-2 text-right">
                      ₡{Number(b.commission_amount).toLocaleString()}
                      <span className="text-gray-500 text-[9px] ml-1">({b.commission_percentage}%)</span>
                    </td>
                    <td className="p-2 text-right">{b.registered_players}</td>
                    <td className="p-2 text-right">₡{Number(b.players_fee).toLocaleString()}</td>
                    <td className="p-2 text-right font-black">₡{Number(b.total_to_pay).toLocaleString()}</td>
                    <td className="p-2 text-right">{b.due_date}</td>
                    <td className="p-2 text-center">
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                        b.status === 'PAID' ? 'bg-emerald-500/20 text-emerald-400' :
                        b.status === 'OVERDUE' ? 'bg-red-500/20 text-red-400' :
                        'bg-yellow-500/20 text-yellow-400'
                      }`}>
                        {b.status}
                      </span>
                    </td>
                    <td className="p-2 text-right">
                      {b.status !== 'PAID' ? (
                        <button
                          onClick={() => handleMarkPaid(b.id)}
                          className="text-emerald-400 hover:text-emerald-300 text-[10px] font-black uppercase"
                        >
                          Marcar Pagada
                        </button>
                      ) : (
                        <span className="text-gray-500 text-[10px]">
                          {b.paid_at ? new Date(b.paid_at).toLocaleDateString('es-CR') : 'Pagada'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <footer className="pt-10 border-t border-white/5 text-center">
        <p className="text-gray-600 text-[9px] font-black uppercase tracking-[0.5em]">
          Tiempos Pro • Comisiones
        </p>
      </footer>
    </main>
  );
}

export default function AdminCommissionsPage() {
  return (
    <Suspense fallback={
      <main className="min-h-screen bg-[#0f172a] p-8 flex items-center justify-center">
        <p className="text-white text-sm font-black uppercase tracking-widest">Cargando...</p>
      </main>
    }>
      <CommissionsContent />
    </Suspense>
  );
}