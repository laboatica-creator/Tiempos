'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../../lib/api';
import { formatDrawDate, getCurrentCostaRicaTime } from '../../../lib/dateUtils';

interface Draw {
    id: string;
    lottery_type: string;
    draw_date: string;
    draw_time: string;
    status: string;
    winning_number: string | null;
    is_settled: boolean;
    description?: string | null;
    is_extraordinary?: boolean;
    price_per_number?: number | null;
}

const LOTTERY_ORDER = ['TICA', 'NICA', 'PANAMA', 'DOMINICANA'] as const;

const lotteryMeta = (type: string): { label: string; emoji: string } => {
    switch (type) {
        case 'TICA': return { label: 'TICA', emoji: '🇨🇷' };
        case 'NICA': return { label: 'NICA', emoji: '🇳🇮' };
        case 'PANAMA': return { label: 'PANAMEÑA', emoji: '🌴' };
        case 'DOMINICANA': return { label: 'DOMINICANA', emoji: '🇩🇴' };
        default: return { label: type, emoji: '🎲' };
    }
};

export default function AdminResultsPage() {
    const [draws, setDraws] = useState<Draw[]>([]);
    const [allDraws, setAllDraws] = useState<Draw[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedDrawId, setSelectedDrawId] = useState<string | null>(null);
    const [winningNumber, setWinningNumber] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [currentTime, setCurrentTime] = useState('');
    const [searchDate, setSearchDate] = useState('');
    const [showDateSearch, setShowDateSearch] = useState(false);
    const [adminPassword, setAdminPassword] = useState('');
    const [correctionReason, setCorrectionReason] = useState('');
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [currentDrawForAction, setCurrentDrawForAction] = useState<Draw | null>(null);
    const [isCorrection, setIsCorrection] = useState(false);

    const [showCancelModal, setShowCancelModal] = useState(false);
    const [cancelPassword, setCancelPassword] = useState('');
    const [cancelDrawTarget, setCancelDrawTarget] = useState<Draw | null>(null);

    const [showExtraModal, setShowExtraModal] = useState(false);
    const [extraDescription, setExtraDescription] = useState('');
    const [extraDate, setExtraDate] = useState('');
    const [extraTime, setExtraTime] = useState('');
    const [extraPrice, setExtraPrice] = useState('');
    const [extraMaxExposure, setExtraMaxExposure] = useState('50000');

    // 🆕 Sección RIFAS desplegable
    const [showRifas, setShowRifas] = useState(false);

    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Costa_Rica' });
    const [filterDate, setFilterDate] = useState(today);

    useEffect(() => {
        fetchDraws();
        const interval = setInterval(() => {
            setCurrentTime(getCurrentCostaRicaTime());
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        fetchDraws();
    }, [filterDate]);

    const fetchDraws = async () => {
        try {
            setLoading(true);
            const token = sessionStorage.getItem('token');
            if (!token) {
                window.location.href = '/login';
                return;
            }

            const response = await api.get('/draws', token);
            
            if (Array.isArray(response)) {
                setAllDraws(response);
                const filtered = response.filter((draw: Draw) => draw.draw_date === filterDate);
                setDraws(filtered);
            } else if (response.error) {
                setMessage({ type: 'error', text: response.error });
            }
        } catch (err) {
            console.error('Error fetching draws:', err);
            setMessage({ type: 'error', text: 'Error al cargar los sorteos' });
        } finally {
            setLoading(false);
        }
    };

    const openWinnerModal = (draw: Draw) => {
        const esCorreccion = draw.winning_number !== null;
        setIsCorrection(esCorreccion);
        setCurrentDrawForAction(draw);
        setWinningNumber('');
        setAdminPassword('');
        setCorrectionReason('');
        
        if (esCorreccion) {
            setShowPasswordModal(true);
        } else {
            const ahora = new Date();
            const horaSorteo = new Date(`${draw.draw_date}T${draw.draw_time}:00`);
            const horaGracia = new Date(horaSorteo.getTime() + 60 * 60 * 1000);
            const fueraDeTiempo = ahora > horaGracia;
            
            if (fueraDeTiempo) {
                setShowPasswordModal(true);
            } else {
                setSelectedDrawId(draw.id);
                setWinningNumber('');
            }
        }
    };

    const handleSetWinner = async () => {
        if (!currentDrawForAction) return;
        
        if (!winningNumber || winningNumber.length !== 2) {
            setMessage({ type: 'error', text: 'Ingrese un número de 2 dígitos (00-99)' });
            return;
        }

        setSubmitting(true);
        setMessage(null);

        try {
            const token = sessionStorage.getItem('token');
            const response = await api.post(`/admin/draws/set-winner/${currentDrawForAction.id}`, {
                winning_number: winningNumber,
                admin_password: adminPassword,
                is_correction: isCorrection,
                reason: correctionReason
            }, token);

            if (response.error) {
                setMessage({ type: 'error', text: response.error });
            } else {
                setMessage({ type: 'success', text: response.message || `✅ Número ganador ${winningNumber} registrado` });
                setWinningNumber('');
                setSelectedDrawId(null);
                setShowPasswordModal(false);
                setCurrentDrawForAction(null);
                setAdminPassword('');
                setCorrectionReason('');
                fetchDraws();
            }
        } catch (err) {
            setMessage({ type: 'error', text: 'Error al registrar el número' });
        } finally {
            setSubmitting(false);
        }
    };

    const handleLiquidate = async (draw: Draw) => {
        if (!draw.winning_number) {
            setMessage({ type: 'error', text: 'Este sorteo no tiene número ganador aún' });
            return;
        }

        if (draw.is_settled) {
            setMessage({ type: 'error', text: 'Este sorteo ya fue liquidado' });
            return;
        }

        setSubmitting(true);
        setMessage(null);

        try {
            const token = sessionStorage.getItem('token');
            const response = await api.post('/admin/draws/liquidate', {
                draw_id: draw.id
            }, token);

            if (response.error) {
                setMessage({ type: 'error', text: response.error });
            } else {
                setMessage({ type: 'success', text: `🎉 Sorteo liquidado correctamente. Premios distribuidos.` });
                fetchDraws();
            }
        } catch (err) {
            setMessage({ type: 'error', text: 'Error al liquidar el sorteo' });
        } finally {
            setSubmitting(false);
        }
    };

    const openCancelModal = (draw: Draw) => {
        setCancelDrawTarget(draw);
        setCancelPassword('');
        setShowCancelModal(true);
    };

    const handleCancelDraw = async () => {
        if (!cancelDrawTarget) return;
        if (!cancelPassword) {
            setMessage({ type: 'error', text: 'Debe ingresar la contraseña del administrador' });
            return;
        }

        setSubmitting(true);
        setMessage(null);

        try {
            const token = sessionStorage.getItem('token');
            const response = await api.post(`/draws/${cancelDrawTarget.id}/cancel`, {
                admin_password: cancelPassword
            }, token);

            if (response.error) {
                setMessage({ type: 'error', text: response.error });
            } else {
                setMessage({ type: 'success', text: response.message || '✅ Sorteo cancelado y apuestas reembolsadas' });
                setShowCancelModal(false);
                setCancelDrawTarget(null);
                setCancelPassword('');
                fetchDraws();
            }
        } catch (err) {
            setMessage({ type: 'error', text: 'Error al cancelar el sorteo' });
        } finally {
            setSubmitting(false);
        }
    };

    const openExtraModal = () => {
        setExtraDescription('');
        setExtraDate('');
        setExtraTime('');
        setExtraPrice('');
        setExtraMaxExposure('50000');
        setShowExtraModal(true);
    };

    const handleCreateExtra = async () => {
        if (!extraDescription || !extraDate || !extraTime || !extraPrice) {
            setMessage({ type: 'error', text: 'Complete todos los campos de la rifa' });
            return;
        }

        setSubmitting(true);
        setMessage(null);

        try {
            const token = sessionStorage.getItem('token');
            const response = await api.post('/draws/create', {
                lottery_type: 'TICA',
                draw_date: extraDate,
                draw_time: extraTime,
                description: extraDescription,
                is_extraordinary: true,
                price_per_number: Number(extraPrice),
                min_bet: Number(extraPrice),
                max_bet: Number(extraPrice),
                max_exposure_limit: Number(extraMaxExposure)
            }, token);

            if (response.error) {
                setMessage({ type: 'error', text: response.error });
            } else {
                setMessage({ type: 'success', text: `🎁 Rifa creada: ${extraDescription}` });
                setShowExtraModal(false);
                setExtraDescription('');
                setExtraDate('');
                setExtraTime('');
                setExtraPrice('');
                setExtraMaxExposure('50000');
                setShowRifas(true);
                fetchDraws();
            }
        } catch (err) {
            setMessage({ type: 'error', text: 'Error al crear la rifa' });
        } finally {
            setSubmitting(false);
        }
    };

    const DrawCard = ({ draw }: { draw: Draw }) => {
        const isExpanded = selectedDrawId === draw.id;
        const hasWinner = draw.winning_number !== null;
        const isSettled = draw.is_settled;
        const isCancelled = draw.status === 'CANCELLED';
        const meta = lotteryMeta(draw.lottery_type);
        const canCancel = !isCancelled && draw.status !== 'FINISHED' && !isSettled;
        const isExtra = draw.is_extraordinary === true;

        return (
            <div 
                className={`border rounded-2xl p-4 transition-all relative overflow-hidden ${
                    isCancelled
                        ? 'bg-red-500/5 border-red-500/30'
                        : isExtra
                            ? 'bg-purple-500/5 border-purple-500/30'
                            : hasWinner 
                                ? 'bg-green-500/5 border-green-500/30' 
                                : 'bg-yellow-500/5 border-yellow-500/30'
                }`}
            >
                <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none">
                    <span className="text-8xl">{isExtra ? '🎁' : meta.emoji}</span>
                </div>

                <div className="relative z-10">
                    <div className="flex justify-between items-center mb-3">
                        <div className="flex-1">
                            <p className={`font-black text-lg ${isExtra ? 'text-purple-400' : 'text-white'}`}>
                                {isExtra ? `🎁 ${draw.description || 'Rifa'}` : `${meta.emoji} ${meta.label}`}
                            </p>
                            <p className="text-gray-400 text-sm font-bold">{draw.draw_time}</p>
                            <p className="text-gray-500 text-xs">{formatDrawDate(draw.draw_date)}</p>
                            {isExtra && draw.price_per_number && (
                                <p className="text-purple-400 text-xs font-black mt-1">₡{Number(draw.price_per_number).toLocaleString()} por número</p>
                            )}
                        </div>
                        {isCancelled && (
                            <span className="text-xs bg-red-500/20 text-red-400 px-3 py-1 rounded-full font-black">
                                CANCELADO
                            </span>
                        )}
                        {!isCancelled && hasWinner && (
                            <div className="text-right">
                                <p className="text-emerald-400 text-2xl font-black">{draw.winning_number}</p>
                                <p className={`text-xs ${isSettled ? 'text-green-400' : 'text-yellow-400'}`}>
                                    {isSettled ? 'Liquidado' : 'Por liquidar'}
                                </p>
                            </div>
                        )}
                        {!isCancelled && !hasWinner && (
                            <span className="text-xs bg-yellow-500/20 text-yellow-400 px-3 py-1 rounded-full">
                                Pendiente
                            </span>
                        )}
                    </div>

                    {!isCancelled && !hasWinner && !isExpanded && (
                        <button
                            onClick={() => openWinnerModal(draw)}
                            className="w-full py-3 bg-gradient-to-r from-emerald-600 to-emerald-500 rounded-xl text-white font-bold text-sm"
                        >
                            Ingresar Número Ganador
                        </button>
                    )}

                    {!isCancelled && !hasWinner && isExpanded && (
                        <div className="space-y-3 mt-2">
                            <input
                                type="text"
                                maxLength={2}
                                value={winningNumber}
                                onChange={(e) => setWinningNumber(e.target.value.replace(/[^0-9]/g, ''))}
                                placeholder="N° (00-99)"
                                className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white text-center text-2xl font-black"
                                autoFocus
                            />
                            <div className="flex gap-3">
                                <button
                                    onClick={() => setSelectedDrawId(null)}
                                    className="flex-1 py-2 bg-white/10 rounded-xl text-gray-400 text-sm"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={() => {
                                        setCurrentDrawForAction(draw);
                                        handleSetWinner();
                                    }}
                                    disabled={submitting || !winningNumber}
                                    className="flex-1 py-2 bg-emerald-600 rounded-xl text-white font-bold text-sm disabled:opacity-50"
                                >
                                    {submitting ? 'Guardando...' : 'Guardar'}
                                </button>
                            </div>
                        </div>
                    )}

                    {!isCancelled && hasWinner && (
                        <div className="flex gap-3 mt-3">
                            <button
                                onClick={() => openWinnerModal(draw)}
                                disabled={submitting}
                                className="flex-1 py-2 bg-yellow-500/20 border border-yellow-500/50 text-yellow-400 rounded-xl font-bold text-sm"
                            >
                                ✏️ Modificar
                            </button>
                            {!isSettled && (
                                <button
                                    onClick={() => handleLiquidate(draw)}
                                    disabled={submitting}
                                    className="flex-1 py-2 bg-gradient-to-r from-blue-600 to-blue-500 rounded-xl text-white font-bold text-sm"
                                >
                                    Liquidar Premios
                                </button>
                            )}
                        </div>
                    )}

                    {canCancel && (
                        <button
                            onClick={() => openCancelModal(draw)}
                            disabled={submitting}
                            className="w-full mt-3 py-2 bg-red-600/20 border border-red-500/50 text-red-400 rounded-xl font-bold text-sm"
                        >
                            🚫 Cancelar
                        </button>
                    )}
                </div>
            </div>
        );
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-screen bg-[#0f172a]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-500"></div>
            </div>
        );
    }

    const groupedDraws: Record<string, Draw[]> = {};
    LOTTERY_ORDER.forEach(t => { groupedDraws[t] = []; });
    draws.forEach(d => {
        if (d.is_extraordinary) return;
        if (!groupedDraws[d.lottery_type]) groupedDraws[d.lottery_type] = [];
        groupedDraws[d.lottery_type].push(d);
    });
    Object.keys(groupedDraws).forEach(k => {
        groupedDraws[k].sort((a, b) => a.draw_time.localeCompare(b.draw_time));
    });

    // 🆕 Todas las rifas (sin importar fecha)
    const todasLasRifas = allDraws
        .filter(d => d.is_extraordinary)
        .sort((a, b) => (a.draw_date + a.draw_time).localeCompare(b.draw_date + b.draw_time));

    return (
        <main className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-800 p-4">
            <div className="max-w-6xl mx-auto">
                <div className="flex justify-between items-center mb-6 p-4 bg-white/5 rounded-2xl">
                    <div>
                        <h1 className="text-white text-2xl font-black">🎰 Liquidación de Sorteos</h1>
                        <p className="text-gray-400 text-xs">Registro de números ganadores</p>
                    </div>
                    <div className="text-right">
                        <p className="text-gray-400 text-xs">Hora CR</p>
                        <p className="text-emerald-400 text-sm font-black">{currentTime}</p>
                    </div>
                </div>

                {message && (
                    <div className={`mb-6 p-4 rounded-2xl ${
                        message.type === 'success' 
                            ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-400' 
                            : 'bg-red-500/20 border border-red-500/50 text-red-400'
                    }`}>
                        {message.text}
                    </div>
                )}

                {/* 🆕 Botón RIFAS desplegable */}
                <div className="mb-6">
                    <button
                        onClick={() => setShowRifas(!showRifas)}
                        className="w-full py-4 bg-gradient-to-r from-purple-600 to-purple-500 rounded-2xl text-white font-black text-lg flex items-center justify-between px-6"
                    >
                        <span>🎁 RIFAS ({todasLasRifas.length})</span>
                        <span>{showRifas ? '▲' : '▼'}</span>
                    </button>

                    {showRifas && (
                        <div className="mt-4 p-4 bg-purple-500/5 border border-purple-500/20 rounded-2xl">
                            <button
                                onClick={openExtraModal}
                                className="w-full mb-4 py-3 bg-purple-600 hover:bg-purple-500 rounded-xl text-white font-black text-sm"
                            >
                                ➕ CREAR NUEVA RIFA
                            </button>

                            {todasLasRifas.length === 0 ? (
                                <div className="py-8 text-center">
                                    <p className="text-gray-400 text-sm">No hay rifas creadas. Crea la primera con el botón de arriba.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {todasLasRifas.map(draw => <DrawCard key={draw.id} draw={draw} />)}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-6">
                    <button
                        onClick={() => setShowDateSearch(!showDateSearch)}
                        className="w-full flex justify-between items-center text-white font-bold"
                    >
                        <span>📅 BUSCAR SORTEOS ANTIGUOS</span>
                        <span className="text-gray-400">{showDateSearch ? '▲' : '▼'}</span>
                    </button>
                    
                    {showDateSearch && (
                        <div className="mt-4">
                            <input
                                type="date"
                                value={searchDate}
                                onChange={(e) => setSearchDate(e.target.value)}
                                className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white"
                            />
                            <button
                                onClick={() => {
                                    if (searchDate) {
                                        setFilterDate(searchDate);
                                        setShowDateSearch(false);
                                        setSelectedDrawId(null);
                                    }
                                }}
                                className="w-full mt-3 py-3 bg-emerald-600 rounded-xl text-white font-bold"
                            >
                                Buscar
                            </button>
                        </div>
                    )}
                </div>

                <div className="text-center mb-6">
                    <p className="text-gray-400 text-sm">Mostrando sorteos del:</p>
                    <p className="text-white font-black text-2xl">{formatDrawDate(filterDate)}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {Object.keys(groupedDraws).map(lotteryType => {
                        const meta = lotteryMeta(lotteryType);
                        const list = groupedDraws[lotteryType];
                        return (
                            <div key={lotteryType}>
                                <div className="flex items-center gap-2 mb-4 pb-2 border-b border-white/10">
                                    <span className="text-3xl">{meta.emoji}</span>
                                    <h2 className="text-white font-black text-xl uppercase">{meta.label}</h2>
                                    <span className="text-gray-500 text-sm ml-auto">{list.length} sorteos</span>
                                </div>
                                <div className="space-y-4">
                                    {list.length === 0 ? (
                                        <div className="bg-white/5 border border-white/10 rounded-2xl p-8 text-center">
                                            <p className="text-gray-400">No hay sorteos {meta.label} para esta fecha</p>
                                        </div>
                                    ) : (
                                        list.map(draw => <DrawCard key={draw.id} draw={draw} />)
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="text-center mt-8 pt-4 border-t border-white/10">
                    <p className="text-gray-600 text-xs">© 2026 Tiempos Pro. Todos los derechos reservados.</p>
                </div>
            </div>

            {showPasswordModal && currentDrawForAction && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1e293b] rounded-2xl p-6 max-w-md w-full">
                        <h3 className="text-white font-black text-lg mb-4">
                            {isCorrection ? '✏️ Modificar Número Ganador' : '⚠️ Fuera de Horario'}
                        </h3>
                        <p className="text-gray-300 text-sm mb-4">
                            {isCorrection 
                                ? `Sorteo: ${lotteryMeta(currentDrawForAction.lottery_type).label} - ${currentDrawForAction.draw_time}\nNúmero actual: ${currentDrawForAction.winning_number}`
                                : `El horario de gracia (1 hora después del sorteo) ha expirado. Ingrese su contraseña de administrador.`
                            }
                        </p>
                        {isCorrection && (
                            <input
                                type="text"
                                placeholder="Motivo de la corrección"
                                value={correctionReason}
                                onChange={(e) => setCorrectionReason(e.target.value)}
                                className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-3"
                            />
                        )}
                        <input
                            type="password"
                            placeholder="Contraseña de administrador"
                            value={adminPassword}
                            onChange={(e) => setAdminPassword(e.target.value)}
                            className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-4"
                            autoFocus
                        />
                        <input
                            type="text"
                            maxLength={2}
                            placeholder="Número ganador (00-99)"
                            value={winningNumber}
                            onChange={(e) => setWinningNumber(e.target.value.replace(/[^0-9]/g, ''))}
                            className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white text-center text-2xl font-black mb-4"
                        />
                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowPasswordModal(false);
                                    setCurrentDrawForAction(null);
                                    setAdminPassword('');
                                    setWinningNumber('');
                                    setCorrectionReason('');
                                }}
                                className="flex-1 py-2 bg-white/10 rounded-xl text-gray-400"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleSetWinner}
                                disabled={submitting || !winningNumber || !adminPassword || (isCorrection && !correctionReason)}
                                className="flex-1 py-2 bg-emerald-600 rounded-xl text-white font-bold disabled:opacity-50"
                            >
                                {submitting ? 'Procesando...' : 'Confirmar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showCancelModal && cancelDrawTarget && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1e293b] rounded-2xl p-6 max-w-md w-full">
                        <h3 className="text-white font-black text-lg mb-4">
                            🚫 Cancelar {cancelDrawTarget.is_extraordinary ? 'Rifa' : 'Sorteo'}
                        </h3>
                        <p className="text-gray-300 text-sm mb-4">
                            {cancelDrawTarget.is_extraordinary ? `🎁 ${cancelDrawTarget.description}` : `${lotteryMeta(cancelDrawTarget.lottery_type).label} - ${cancelDrawTarget.draw_time}`}<br />
                            Fecha: {formatDrawDate(cancelDrawTarget.draw_date)}<br /><br />
                            <span className="text-red-400 font-bold">⚠️ Esta acción devolverá automáticamente todas las apuestas a los jugadores y NO se puede deshacer.</span>
                        </p>
                        <input
                            type="password"
                            placeholder="Contraseña del administrador"
                            value={cancelPassword}
                            onChange={(e) => setCancelPassword(e.target.value)}
                            className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-4"
                            autoFocus
                        />
                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowCancelModal(false);
                                    setCancelDrawTarget(null);
                                    setCancelPassword('');
                                }}
                                className="flex-1 py-2 bg-white/10 rounded-xl text-gray-400"
                            >
                                No cancelar
                            </button>
                            <button
                                onClick={handleCancelDraw}
                                disabled={submitting || !cancelPassword}
                                className="flex-1 py-2 bg-red-600 rounded-xl text-white font-bold disabled:opacity-50"
                            >
                                {submitting ? 'Cancelando...' : 'Sí, cancelar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showExtraModal && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1e293b] rounded-2xl p-6 max-w-md w-full">
                        <h3 className="text-purple-400 font-black text-lg mb-4">
                            🎁 Crear Rifa
                        </h3>
                        <p className="text-gray-300 text-xs mb-4">
                            Esta rifa aparecerá en la pestaña "RIFAS" del panel de apuestas del jugador y desaparecerá al día siguiente de su fecha.
                        </p>

                        <label className="text-gray-400 text-xs font-black uppercase block mb-1">Descripción (ej: Motocicleta nueva)</label>
                        <input
                            type="text"
                            placeholder="¿Qué se rifa?"
                            value={extraDescription}
                            onChange={(e) => setExtraDescription(e.target.value)}
                            className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-3"
                        />

                        <div className="grid grid-cols-2 gap-3 mb-3">
                            <div>
                                <label className="text-gray-400 text-xs font-black uppercase block mb-1">Fecha</label>
                                <input
                                    type="date"
                                    value={extraDate}
                                    onChange={(e) => setExtraDate(e.target.value)}
                                    className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white"
                                />
                            </div>
                            <div>
                                <label className="text-gray-400 text-xs font-black uppercase block mb-1">Hora</label>
                                <input
                                    type="time"
                                    value={extraTime}
                                    onChange={(e) => setExtraTime(e.target.value)}
                                    className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white"
                                />
                            </div>
                        </div>

                        <label className="text-gray-400 text-xs font-black uppercase block mb-1">Precio por número (₡)</label>
                        <input
                            type="number"
                            placeholder="Ej: 500"
                            value={extraPrice}
                            onChange={(e) => setExtraPrice(e.target.value)}
                            className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-3"
                        />

                        <label className="text-gray-400 text-xs font-black uppercase block mb-1">Exposición máxima (₡)</label>
                        <input
                            type="number"
                            placeholder="50000"
                            value={extraMaxExposure}
                            onChange={(e) => setExtraMaxExposure(e.target.value)}
                            className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-4"
                        />

                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowExtraModal(false);
                                    setExtraDescription('');
                                    setExtraDate('');
                                    setExtraTime('');
                                    setExtraPrice('');
                                    setExtraMaxExposure('50000');
                                }}
                                className="flex-1 py-2 bg-white/10 rounded-xl text-gray-400"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleCreateExtra}
                                disabled={submitting || !extraDescription || !extraDate || !extraTime || !extraPrice}
                                className="flex-1 py-2 bg-purple-600 rounded-xl text-white font-bold disabled:opacity-50"
                            >
                                {submitting ? 'Creando...' : 'Crear rifa'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}