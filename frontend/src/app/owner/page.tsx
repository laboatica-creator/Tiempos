'use client';

import React, { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Link from 'next/link';
import Logo from '@/components/Logo';

interface OwnerProfile {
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
}

interface OwnerSettings {
  owner_id: string;
  payout_percentage: number;
  min_bet: number;
  max_bet_per_number: number;
  max_exposure_per_draw: number;
  close_minutes_before: number;
  enabled_lotteries: string[];
  sinpe_numbers: any[];
  whatsapp_support?: string | null;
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
  commission_amount: number;
  registered_players: number;
  players_fee: number;
  total_to_pay: number;
  status: string;
  paid_at?: string | null;
}

interface NumberLimit {
  id: string;
  draw_id: string;
  number: string;
  max_amount: number;
  current_amount: number;
  lottery_type?: string;
  draw_date?: string;
  draw_time?: string;
}

interface SinpeConfig {
  number: string;
  bank: string;
  owner: string;
}

const LOTTERIES = [
  { value: 'TICA', label: 'TICA 🇨🇷' },
  { value: 'NICA', label: 'NICA 🇳🇮' },
  { value: 'PANAMA', label: 'PANAMEÑA 🌴' },
  { value: 'DOMINICANA', label: 'DOMINICANA 🇩🇴' }
];

export default function OwnerPanelPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [profile, setProfile] = useState<OwnerProfile | null>(null);
  const [settings, setSettings] = useState<OwnerSettings | null>(null);
  const [billing, setBilling] = useState<Billing[]>([]);
  const [limits, setLimits] = useState<NumberLimit[]>([]);

  const [form, setForm] = useState({
    payout_percentage: 90,
    min_bet: 100,
    max_bet_per_number: 20000,
    max_exposure_per_draw: 50000,
    close_minutes_before: 20,
    enabled_lotteries: ['TICA', 'NICA'] as string[],
    whatsapp_support: ''
  });

  // 🔥 NUEVO: SINPE del dueño (3 slots)
  const [sinpeList, setSinpeList] = useState<SinpeConfig[]>([
    { number: '', bank: '', owner: '' },
    { number: '', bank: '', owner: '' },
    { number: '', bank: '', owner: '' }
  ]);

  const [savingSettings, setSavingSettings] = useState(false);
  const [savingSinpe, setSavingSinpe] = useState(false);

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = sessionStorage.getItem('token');
      if (!token) {
        window.location.href = '/login';
        return;
      }

      const [meRes, billingRes, limitsRes] = await Promise.all([
        api.get('/owner/me', token),
        api.get('/owner/me/billing', token),
        api.get('/owner/me/limits', token)
      ]);

      if (meRes && meRes.owner) {
        setProfile(meRes.owner);
        if (meRes.settings) {
          const s = meRes.settings;
          setSettings(s);
          setForm({
            payout_percentage: Number(s.payout_percentage) || 90,
            min_bet: Number(s.min_bet) || 100,
            max_bet_per_number: Number(s.max_bet_per_number) || 20000,
            max_exposure_per_draw: Number(s.max_exposure_per_draw) || 50000,
            close_minutes_before: Number(s.close_minutes_before) || 20,
            enabled_lotteries: Array.isArray(s.enabled_lotteries) ? s.enabled_lotteries : ['TICA', 'NICA'],
            whatsapp_support: s.whatsapp_support || ''
          });

          // 🔥 Cargar SINPE del dueño
          let sinpeData: any[] = [];
          try {
            const raw = s.sinpe_numbers;
            if (Array.isArray(raw)) {
              sinpeData = raw;
            } else if (typeof raw === 'string') {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) sinpeData = parsed;
            }
          } catch (e) {
            console.error('Error parsing sinpe_numbers:', e);
          }
          const list = [...sinpeData];
          while (list.length < 3) list.push({ number: '', bank: '', owner: '' });
          setSinpeList(list.slice(0, 3).map((x: any) => ({
            number: String(x.number || ''),
            bank: String(x.bank || ''),
            owner: String(x.owner || '')
          })));
        }
      } else if (meRes && meRes.error) {
        setError(meRes.error);
      }

      if (billingRes && Array.isArray(billingRes.billing)) {
        setBilling(billingRes.billing);
      }

      if (limitsRes && Array.isArray(limitsRes.limits)) {
        setLimits(limitsRes.limits);
      }
    } catch (err) {
      setError('Falla de conexión con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  const handleFormChange = (field: string, value: any) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const toggleLottery = (value: string) => {
    setForm(prev => {
      const has = prev.enabled_lotteries.includes(value);
      return {
        ...prev,
        enabled_lotteries: has
          ? prev.enabled_lotteries.filter(l => l !== value)
          : [...prev.enabled_lotteries, value]
      };
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setError(null);
    setSuccess(null);
    try {
      const token = sessionStorage.getItem('token');
      const res = await api.put('/owner/me/settings', form, token);
      if (res && res.error) {
        setError(res.error);
      } else {
        setSuccess('Configuración guardada correctamente.');
        await fetchAll();
      }
    } catch (err) {
      setError('Error al guardar configuración.');
    } finally {
      setSavingSettings(false);
    }
  };

  // 🔥 Guardar SINPE del dueño
  const updateSinpe = (index: number, field: keyof SinpeConfig, value: string) => {
    const newList = [...sinpeList];
    newList[index][field] = value;
    setSinpeList(newList);
  };

  const handleSaveSinpe = async () => {
    setSavingSinpe(true);
    setError(null);
    setSuccess(null);
    try {
      const token = sessionStorage.getItem('token');
      const cleaned = sinpeList.filter(s => s.number && s.number.trim() !== '');
      const res = await api.put('/owner/me/settings', { sinpe_numbers: cleaned }, token);
      if (res && res.error) {
        setError(res.error);
      } else {
        setSuccess('Números SINPE guardados correctamente.');
        await fetchAll();
      }
    } catch (err) {
      setError('Error al guardar SINPE.');
    } finally {
      setSavingSinpe(false);
    }
  };

  const handleDeleteLimit = async (id: string) => {
    if (!confirm('¿Eliminar este límite?')) return;
    try {
      const token = sessionStorage.getItem('token');
      const res = await api.delete(`/owner/me/limits/${id}`, token);
      if (res && res.error) {
        setError(res.error);
      } else {
        setSuccess('Límite eliminado.');
        await fetchAll();
      }
    } catch (err) {
      setError('Error al eliminar límite.');
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#0f172a] p-8 flex items-center justify-center">
        <p className="text-white text-sm font-black uppercase tracking-widest">Cargando panel del dueño...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0f172a] p-4 lg:p-8 space-y-8 pb-32">
      {/* Header */}
      <header className="flex justify-between items-center text-white flex-wrap gap-4">
        <div className="flex items-center gap-6">
          <Logo size="text-4xl" showSub={false} />
          <div className="h-10 w-[1px] bg-white/10 hidden md:block"></div>
          <div>
            <h1 className="text-xl font-black uppercase tracking-tighter italic text-emerald-500">
              Panel del Dueño
            </h1>
            <p className="text-gray-500 text-[10px] font-black uppercase tracking-widest">
              {profile?.business_name || 'Mi Negocio'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin"
            className="px-5 py-3 bg-gradient-to-r from-emerald-600 to-emerald-500 rounded-2xl text-white font-black text-xs uppercase tracking-wider hover:brightness-110 transition-all active:scale-95 flex items-center gap-2"
          >
            🎛️ Ir al Panel de Administración
          </Link>
          <button
            onClick={() => fetchAll()}
            className="p-3 bg-white/5 border border-white/10 rounded-2xl hover:bg-emerald-500/20 transition-all active:scale-95"
            title="Refrescar datos"
          >
            🔄
          </button>
        </div>
      </header>

      {/* Banner de bloqueo */}
      {profile?.is_blocked && (
        <div className="bg-red-500/20 border-2 border-red-500 p-6 rounded-3xl text-red-200">
          <p className="font-black text-lg uppercase">🚫 Cuenta bloqueada</p>
          <p className="text-sm mt-2">
            {profile.blocked_reason || 'Tu cuenta ha sido bloqueada. Contacta al administrador.'}
          </p>
        </div>
      )}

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

      {/* Resumen */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white/5 border border-white/5 rounded-3xl p-6">
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Factura Pendiente</p>
          <p className="text-white text-3xl font-black mt-2">
            ₡{billing.filter(b => b.status === 'PENDING' || b.status === 'OVERDUE').reduce((s, b) => s + Number(b.total_to_pay), 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-white/5 border border-white/5 rounded-3xl p-6">
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Jugadores Registrados</p>
          <p className="text-white text-3xl font-black mt-2">
            {billing.length > 0 ? billing[0].registered_players : 0}
          </p>
        </div>
        <div className="bg-white/5 border border-white/5 rounded-3xl p-6">
          <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Límites por Número</p>
          <p className="text-white text-3xl font-black mt-2">{limits.length}</p>
        </div>
      </section>

      {/* Configuración */}
      <section className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-4">
        <h2 className="text-white font-black uppercase text-xs tracking-widest">Configuración</h2>
        <form onSubmit={handleSaveSettings} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-[10px] font-black text-gray-500 uppercase">Payout %</label>
            <input
              type="number"
              value={form.payout_percentage}
              onChange={(e) => handleFormChange('payout_percentage', Number(e.target.value))}
              className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
            />
          </div>
          <div>
            <label className="text-[10px] font-black text-gray-500 uppercase">Cierre (min antes)</label>
            <input
              type="number"
              value={form.close_minutes_before}
              onChange={(e) => handleFormChange('close_minutes_before', Number(e.target.value))}
              className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
            />
          </div>
          <div>
            <label className="text-[10px] font-black text-gray-500 uppercase">Mínimo por apuesta</label>
            <input
              type="number"
              value={form.min_bet}
              onChange={(e) => handleFormChange('min_bet', Number(e.target.value))}
              className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
            />
          </div>
          <div>
            <label className="text-[10px] font-black text-gray-500 uppercase">Máximo por número (jugador)</label>
            <input
              type="number"
              value={form.max_bet_per_number}
              onChange={(e) => handleFormChange('max_bet_per_number', Number(e.target.value))}
              className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
            />
          </div>
          <div>
            <label className="text-[10px] font-black text-gray-500 uppercase">Máxima exposición por sorteo</label>
            <input
              type="number"
              value={form.max_exposure_per_draw}
              onChange={(e) => handleFormChange('max_exposure_per_draw', Number(e.target.value))}
              className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
            />
          </div>
          <div>
            <label className="text-[10px] font-black text-gray-500 uppercase">WhatsApp soporte</label>
            <input
              type="text"
              value={form.whatsapp_support}
              onChange={(e) => handleFormChange('whatsapp_support', e.target.value)}
              className="w-full bg-black/20 border border-white/10 rounded-xl p-3 text-white mt-1"
            />
          </div>

          <div className="md:col-span-2">
            <label className="text-[10px] font-black text-gray-500 uppercase">Loterías habilitadas</label>
            <div className="flex flex-wrap gap-2 mt-2">
              {LOTTERIES.map(l => (
                <button
                  key={l.value}
                  type="button"
                  onClick={() => toggleLottery(l.value)}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase transition-all ${
                    form.enabled_lotteries.includes(l.value)
                      ? 'bg-emerald-500 text-white'
                      : 'bg-white/5 text-gray-400 hover:bg-white/10'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={savingSettings}
              className="w-full py-4 rounded-2xl font-black text-sm uppercase bg-gradient-to-r from-emerald-600 to-emerald-400 text-white hover:brightness-110 transition-all disabled:opacity-50"
            >
              {savingSettings ? 'Guardando...' : 'Guardar Configuración'}
            </button>
          </div>
        </form>
      </section>

      {/* 🔥 NUEVA SECCIÓN: Números SINPE del dueño */}
      <section className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-4">
        <div>
          <h2 className="text-white font-black uppercase text-xs tracking-widest">Números SINPE (Máx. 3)</h2>
          <p className="text-gray-500 text-[10px] font-bold uppercase tracking-widest mt-1">
            Estos son los números que verán TUS jugadores al recargar
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {sinpeList.map((s, i) => (
            <div key={i} className="p-4 bg-black/20 border border-white/10 rounded-2xl">
              <h3 className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-3">Opción #{i + 1}</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-[9px] font-black text-gray-500 uppercase">Número</label>
                  <input
                    type="text"
                    value={s.number}
                    onChange={(e) => updateSinpe(i, 'number', e.target.value)}
                    placeholder="Ej: 88887777"
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-white text-sm mt-1"
                  />
                </div>
                <div>
                  <label className="text-[9px] font-black text-gray-500 uppercase">Banco</label>
                  <input
                    type="text"
                    value={s.bank}
                    onChange={(e) => updateSinpe(i, 'bank', e.target.value)}
                    placeholder="BN, BAC, BCR"
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-white text-sm mt-1"
                  />
                </div>
                <div>
                  <label className="text-[9px] font-black text-gray-500 uppercase">A nombre de</label>
                  <input
                    type="text"
                    value={s.owner}
                    onChange={(e) => updateSinpe(i, 'owner', e.target.value)}
                    placeholder="Nombre completo"
                    className="w-full bg-black/30 border border-white/10 rounded-lg px-3 py-2 text-white text-sm mt-1"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSaveSinpe}
          disabled={savingSinpe}
          className="w-full py-4 rounded-2xl font-black text-sm uppercase bg-gradient-to-r from-blue-600 to-blue-400 text-white hover:brightness-110 transition-all disabled:opacity-50"
        >
          {savingSinpe ? 'Guardando...' : 'Guardar Números SINPE'}
        </button>
      </section>

      {/* Facturas */}
      <section className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-4">
        <h2 className="text-white font-black uppercase text-xs tracking-widest">Facturas</h2>
        {billing.length === 0 ? (
          <p className="text-gray-500 text-xs">No hay facturas todavía.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-white">
              <thead>
                <tr className="text-gray-500 uppercase text-[10px]">
                  <th className="text-left p-2">Período</th>
                  <th className="text-right p-2">Ventas</th>
                  <th className="text-right p-2">Comisión</th>
                  <th className="text-right p-2">Jugadores</th>
                  <th className="text-right p-2">Total</th>
                  <th className="text-right p-2">Vence</th>
                  <th className="text-right p-2">Estado</th>
                </tr>
              </thead>
              <tbody>
                {billing.map(b => (
                  <tr key={b.id} className="border-t border-white/5">
                    <td className="p-2">{b.period_start} → {b.period_end}</td>
                    <td className="p-2 text-right">₡{Number(b.total_sales).toLocaleString()}</td>
                    <td className="p-2 text-right">₡{Number(b.commission_amount).toLocaleString()}</td>
                    <td className="p-2 text-right">{b.registered_players}</td>
                    <td className="p-2 text-right font-black">₡{Number(b.total_to_pay).toLocaleString()}</td>
                    <td className="p-2 text-right">{b.due_date}</td>
                    <td className="p-2 text-right">
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-black ${
                        b.status === 'PAID' ? 'bg-emerald-500/20 text-emerald-400' :
                        b.status === 'OVERDUE' ? 'bg-red-500/20 text-red-400' :
                        'bg-yellow-500/20 text-yellow-400'
                      }`}>
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Límites por número */}
      <section className="bg-white/5 border border-white/5 rounded-3xl p-6 space-y-4">
        <h2 className="text-white font-black uppercase text-xs tracking-widest">Límites por Número</h2>
        {limits.length === 0 ? (
          <p className="text-gray-500 text-xs">No hay límites configurados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-white">
              <thead>
                <tr className="text-gray-500 uppercase text-[10px]">
                  <th className="text-left p-2">Sorteo</th>
                  <th className="text-center p-2">Número</th>
                  <th className="text-right p-2">Máximo</th>
                  <th className="text-right p-2">Actual</th>
                  <th className="text-right p-2">Acción</th>
                </tr>
              </thead>
              <tbody>
                {limits.map(l => (
                  <tr key={l.id} className="border-t border-white/5">
                    <td className="p-2">{l.lottery_type} {l.draw_date} {l.draw_time}</td>
                    <td className="p-2 text-center font-black">{l.number}</td>
                    <td className="p-2 text-right">₡{Number(l.max_amount).toLocaleString()}</td>
                    <td className="p-2 text-right">₡{Number(l.current_amount).toLocaleString()}</td>
                    <td className="p-2 text-right">
                      <button
                        onClick={() => handleDeleteLimit(l.id)}
                        className="text-red-400 hover:text-red-300 text-[10px] font-black uppercase"
                      >
                        Eliminar
                      </button>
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
          Tiempos Pro • Panel del Dueño
        </p>
      </footer>
    </main>
  );
}