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
    winning_number_2?: string | null;
    winning_number_3?: string | null;
    is_settled: boolean;
    description?: string | null;
    is_extraordinary?: boolean;
    price_per_number?: number | null;
    prize_count?: number | null;
    prize_description_1?: string | null;
    prize_description_2?: string | null;
    prize_description_3?: string | null;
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
    const [winningNumber2, setWinningNumber2] = useState('');
    const [winningNumber3, setWinningNumber3] = useState('');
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

    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [deletePassword, setDeletePassword] = useState('');
    const [deleteDrawTarget, setDeleteDrawTarget] = useState<Draw | null>(null);

    const [showExtraModal, setShowExtraModal] = useState(false);
    const [extraDescription, setExtraDescription] = useState('');
    const [extraDate, setExtraDate] = useState('');
    const [extraTime, setExtraTime] = useState('');
    const [extraPrice, setExtraPrice] = useState('');
    const [extraMaxExposure, setExtraMaxExposure] = useState('50000');
    const [extraPrizeCount, setExtraPrizeCount] = useState<1 | 2 | 3>(1);
    const [extraPrize1, setExtraPrize1] = useState('');
    const [extraPrize2, setExtraPrize2] = useState('');
    const [extraPrize3, setExtraPrize3] = useState('');

    // 🆕 Modal números vendidos
    const [showSoldModal, setShowSoldModal] = useState(false);
    const [soldDrawTarget, setSoldDrawTarget] = useState<Draw | null>(null);
    const [soldNumbers, setSoldNumbers] = useState<any[]>([]);
    const [soldLoading, setSoldLoading] = useState(false);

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
        setWinningNumber2('');
        setWinningNumber3('');
        setAdminPassword('');
        setCorrectionReason('');
        
        if (esCorreccion) {
            setWinningNumber(draw.winning_number || '');
            setWinningNumber2(draw.winning_number_2 || '');
            setWinningNumber3(draw.winning_number_3 || '');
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
        
        const isRifa = currentDrawForAction.is_extraordinary === true;
        const prizeCount = currentDrawForAction.prize_count || 1;
        
        if (!winningNumber || winningNumber.length !== 2) {
            setMessage({ type: 'error', text: 'Ingrese un número de 2 dígitos (00-99) para el 1er lugar' });
            return;
        }
        
        if (isRifa && prizeCount >= 2 && (!winningNumber2 || winningNumber2.length !== 2)) {
            setMessage({ type: 'error', text: 'Ingrese el número ganador del 2do lugar (00-99)' });
            return;
        }
        
        if (isRifa && prizeCount >= 3 && (!winningNumber3 || winningNumber3.length !== 2)) {
            setMessage({ type: 'error', text: 'Ingrese el número ganador del 3er lugar (00-99)' });
            return;
        }

        setSubmitting(true);
        setMessage(null);

        try {
            const token = sessionStorage.getItem('token');
            const response = await api.post(`/admin/draws/set-winner/${currentDrawForAction.id}`, {
                winning_number: winningNumber,
                winning_number_2: winningNumber2 || null,
                winning_number_3: winningNumber3 || null,
                admin_password: adminPassword,
                is_correction: isCorrection,
                reason: correctionReason
            }, token);

            if (response.error) {
                setMessage({ type: 'error', text: response.error });
            } else {
                setMessage({ type: 'success', text: response.message || `✅ Ganador registrado` });
                setWinningNumber('');
                setWinningNumber2('');
                setWinningNumber3('');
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
                setMessage({ type: 'success', text: `🎉 Sorteo liquidado correctamente.` });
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

    const openDeleteModal = (draw: Draw) => {
        setDeleteDrawTarget(draw);
        setDeletePassword('');
        setShowDeleteModal(true);
    };

    const handleDeleteDraw = async () => {
        if (!deleteDrawTarget) return;
        if (!deletePassword) {
            setMessage({ type: 'error', text: 'Debe ingresar la contraseña del administrador' });
            return;
        }

        setSubmitting(true);
        setMessage(null);

        try {
            const token = sessionStorage.getItem('token');
            const response = await api.post(`/draws/${deleteDrawTarget.id}/delete`, {
                admin_password: deletePassword
            }, token);

            if (response.error) {
                setMessage({ type: 'error', text: response.error });
            } else {
                setMessage({ type: 'success', text: response.message || '🗑️ Rifa borrada definitivamente' });
                setShowDeleteModal(false);
                setDeleteDrawTarget(null);
                setDeletePassword('');
                fetchDraws();
            }
        } catch (err) {
            setMessage({ type: 'error', text: 'Error al borrar la rifa' });
        } finally {
            setSubmitting(false);
        }
    };

    // 🆕 Ver números vendidos de una rifa
    const openSoldModal = async (draw: Draw) => {
        setSoldDrawTarget(draw);
        setSoldNumbers([]);
        setShowSoldModal(true);
        setSoldLoading(true);
        try {
            const token = sessionStorage.getItem('token');
            const response = await api.get(`/bets/draw/${draw.id}/sold-numbers`, token);
            if (Array.isArray(response)) {
                setSoldNumbers(response);
            }
        } catch (err) {
            console.error('Error fetching sold numbers:', err);
        } finally {
            setSoldLoading(false);
        }
    };

    const openExtraModal = () => {
        setExtraDescription('');
        setExtraDate('');
        setExtraTime('');
        setExtraPrice('');
        setExtraMaxExposure('50000');
        setExtraPrizeCount(1);
        setExtraPrize1('');
        setExtraPrize2('');
        setExtraPrize3('');
        setShowExtraModal(true);
    };

    const handleCreateExtra = async () => {
        if (!extraDescription || !extraDate || !extraTime || !extraPrice) {
            setMessage({ type: 'error', text: 'Complete todos los campos obligatorios de la rifa' });
            return;
        }
        if (!extraPrize1) {
            setMessage({ type: 'error', text: 'Ingrese la descripción del primer premio' });
            return;
        }
        if (extraPrizeCount >= 2 && !extraPrize2) {
            setMessage({ type: 'error', text: 'Ingrese la descripción del segundo premio' });
            return;
        }
        if (extraPrizeCount >= 3 && !extraPrize3) {
            setMessage({ type: 'error', text: 'Ingrese la descripción del tercer premio' });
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
                max_exposure_limit: Number(extraMaxExposure),
                prize_count: extraPrizeCount,
                prize_description_1: extraPrize1,
                prize_description_2: extraPrizeCount >= 2 ? extraPrize2 : null,
                prize_description_3: extraPrizeCount >= 3 ? extraPrize3 : null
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
                setExtraPrizeCount(1);
                setExtraPrize1('');
                setExtraPrize2('');
                setExtraPrize3('');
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
        const prizeCount = draw.prize_count || 1;
        const canDelete = isCancelled && isExtra;

        return (
            <div 
                className={`border rounded-xl p-2.5 transition-all relative overflow-hidden ${
                    isCancelled
                        ? 'bg-red-500/5 border-red-500/30'
                        : isExtra
                            ? 'bg-purple-500/5 border-purple-500/30'
                            : hasWinner 
                                ? 'bg-green-500/5 border-green-500/30' 
                                : 'bg-yellow-500/5 border-yellow-500/30'
                }`}
            >
                <div className="relative z-10">
                    {/* Fila 1: nombre + hora + estado */}
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex-1 min-w-0">
                            <p className={`font-black text-sm truncate ${isExtra ? 'text-purple-400' : 'text-white'}`}>
                                {isExtra ? `🎁 ${draw.description || 'Rifa'}` : `${meta.emoji} ${meta.label}`}
                            </p>
                            <p className="text-gray-400 text-[11px] font-bold">{draw.draw_time} · {formatDrawDate(draw.draw_date)}</p>
                        </div>
                        {isCancelled && (
                            <span className="text-[10px] bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full font-black shrink-0">
                                CANCELADO
                            </span>
                        )}
                        {!isCancelled && hasWinner && !isExtra && (
                            <span className="text-emerald-400 text-lg font-black shrink-0">{draw.winning_number}</span>
                        )}
                        {!isCancelled && hasWinner && isExtra && (
                            <span className="text-[10px] bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full font-black shrink-0">
                                FINALIZADA
                            </span>
                        )}
                        {!isCancelled && !hasWinner && (
                            <span className="text-[10px] bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full font-black shrink-0">
                                Pendiente
                            </span>
                        )}
                    </div>

                    {/* Info rifa (premios) */}
                    {isExtra && !isExpanded && (
                        <div className="text-[10px] text-gray-300 space-y-0.5 mb-1.5">
                            {draw.prize_description_1 && <p>🥇 {draw.prize_description_1}</p>}
                            {prizeCount >= 2 && draw.prize_description_2 && <p>🥈 {draw.prize_description_2}</p>}
                            {prizeCount >= 3 && draw.prize_description_3 && <p>🥉 {draw.prize_description_3}</p>}
                            {draw.price_per_number && (
                                <p className="text-purple-400 font-black">₡{Number(draw.price_per_number).toLocaleString()} / número</p>
                            )}
                        </div>
                    )}

                    {/* Modo expandido para ingresar ganadores (no rifa) */}
                    {!isCancelled && !hasWinner && !isExpanded && (
                        <div className="flex gap-1.5">
                            <button
                                onClick={() => openWinnerModal(draw)}
                                className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-white font-bold text-[11px]"
                            >
                                {isExtra ? 'Ganadores' : 'Ganador'}
                            </button>
                            {isExtra && (
                                <button
                                    onClick={() => openSoldModal(draw)}
                                    className="px-2 py-1.5 bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/50 text-purple-300 rounded-lg font-bold text-[11px]"
                                    title="Ver números vendidos"
                                >
                                    👁️
                                </button>
                            )}
                            {canCancel && (
                                <button
                                    onClick={() => openCancelModal(draw)}
                                    className="px-2 py-1.5 bg-red-600/20 hover:bg-red-600/40 border border-red-500/50 text-red-400 rounded-lg font-bold text-[11px]"
                                    title="Cancelar"
                                >
                                    🚫
                                </button>
                            )}
                        </div>
                    )}

                    {!isCancelled && !hasWinner && isExpanded && (
                        <div className="space-y-2 mt-1.5">
                            <div>
                                <label className="text-gray-400 text-[10px] block mb-0.5">🥇 1er lugar</label>
                                <input
                                    type="text"
                                    maxLength={2}
                                    value={winningNumber}
                                    onChange={(e) => setWinningNumber(e.target.value.replace(/[^0-9]/g, ''))}
                                    placeholder="00-99"
                                    className="w-full p-1.5 bg-black/40 border border-white/10 rounded-lg text-white text-center text-lg font-black"
                                    autoFocus
                                />
                            </div>
                            {isExtra && prizeCount >= 2 && (
                                <div>
                                    <label className="text-gray-400 text-[10px] block mb-0.5">🥈 2do lugar</label>
                                    <input
                                        type="text"
                                        maxLength={2}
                                        value={winningNumber2}
                                        onChange={(e) => setWinningNumber2(e.target.value.replace(/[^0-9]/g, ''))}
                                        placeholder="00-99"
                                        className="w-full p-1.5 bg-black/40 border border-white/10 rounded-lg text-white text-center text-lg font-black"
                                    />
                                </div>
                            )}
                            {isExtra && prizeCount >= 3 && (
                                <div>
                                    <label className="text-gray-400 text-[10px] block mb-0.5">🥉 3er lugar</label>
                                    <input
                                        type="text"
                                        maxLength={2}
                                        value={winningNumber3}
                                        onChange={(e) => setWinningNumber3(e.target.value.replace(/[^0-9]/g, ''))}
                                        placeholder="00-99"
                                        className="w-full p-1.5 bg-black/40 border border-white/10 rounded-lg text-white text-center text-lg font-black"
                                    />
                                </div>
                            )}
                            <div className="flex gap-1.5">
                                <button
                                    onClick={() => setSelectedDrawId(null)}
                                    className="flex-1 py-1.5 bg-white/10 rounded-lg text-gray-400 text-[11px]"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={() => {
                                        setCurrentDrawForAction(draw);
                                        handleSetWinner();
                                    }}
                                    disabled={submitting || !winningNumber}
                                    className="flex-1 py-1.5 bg-emerald-600 rounded-lg text-white font-bold text-[11px] disabled:opacity-50"
                                >
                                    {submitting ? '...' : 'Guardar'}
                                </button>
                            </div>
                        </div>
                    )}

                    {!isCancelled && hasWinner && !isExtra && (
                        <div className="flex gap-1.5">
                            <button
                                onClick={() => openWinnerModal(draw)}
                                disabled={submitting}
                                className="flex-1 py-1.5 bg-yellow-500/20 border border-yellow-500/50 text-yellow-400 rounded-lg font-bold text-[11px]"
                            >
                                ✏️ Modificar
                            </button>
                            {!isSettled && (
                                <button
                                    onClick={() => handleLiquidate(draw)}
                                    disabled={submitting}
                                    className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-white font-bold text-[11px]"
                                >
                                    Liquidar
                                </button>
                            )}
                        </div>
                    )}

                    {!isCancelled && hasWinner && isExtra && (
                        <div className="text-[10px] text-gray-300 space-y-0.5 mb-1.5">
                            <p>🥇 <span className="text-emerald-400 font-black">{draw.winning_number}</span> — {draw.prize_description_1}</p>
                            {prizeCount >= 2 && draw.winning_number_2 && (
                                <p>🥈 <span className="text-emerald-400 font-black">{draw.winning_number_2}</span> — {draw.prize_description_2}</p>
                            )}
                            {prizeCount >= 3 && draw.winning_number_3 && (
                                <p>🥉 <span className="text-emerald-400 font-black">{draw.winning_number_3}</span> — {draw.prize_description_3}</p>
                            )}
                            <div className="flex gap-1.5 mt-1.5">
                                <button
                                    onClick={() => openWinnerModal(draw)}
                                    disabled={submitting}
                                    className="flex-1 py-1.5 bg-yellow-500/20 border border-yellow-500/50 text-yellow-400 rounded-lg font-bold text-[11px]"
                                >
                                    ✏️ Modificar
                                </button>
                                <button
                                    onClick={() => openSoldModal(draw)}
                                    className="px-2 py-1.5 bg-purple-600/30 hover:bg-purple-600/50 border border-purple-500/50 text-purple-300 rounded-lg font-bold text-[11px]"
                                    title="Ver números vendidos"
                                >
                                    👁️
                                </button>
                            </div>
                        </div>
                    )}

                    {canDelete && (
                        <button
                            onClick={() => openDeleteModal(draw)}
                            disabled={submitting}
                            className="w-full mt-1.5 py-1.5 bg-red-600 border border-red-400 text-white rounded-lg font-black text-[11px]"
                        >
                            🗑️ Borrar rifa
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

    const todasLasRifas = allDraws
        .filter(d => d.is_extraordinary && d.draw_date >= today)
        .sort((a, b) => (a.draw_date + a.draw_time).localeCompare(b.draw_date + b.draw_time));

    return (
        <main className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-800 p-3">
            <div className="max-w-7xl mx-auto">
                <div className="flex justify-between items-center mb-4 p-3 bg-white/5 rounded-xl">
                    <div>
                        <h1 className="text-white text-xl font-black">🎰 Liquidación de Sorteos</h1>
                        <p className="text-gray-400 text-[10px]">Registro de números ganadores</p>
                    </div>
                    <div className="text-right">
                        <p className="text-gray-400 text-[10px]">Hora CR</p>
                        <p className="text-emerald-400 text-xs font-black">{currentTime}</p>
                    </div>
                </div>

                {message && (
                    <div className={`mb-4 p-2.5 rounded-xl text-sm ${
                        message.type === 'success' 
                            ? 'bg-emerald-500/20 border border-emerald-500/50 text-emerald-400' 
                            : 'bg-red-500/20 border border-red-500/50 text-red-400'
                    }`}>
                        {message.text}
                    </div>
                )}

                <div className="mb-4">
                    <button
                        onClick={() => setShowRifas(!showRifas)}
                        className="w-full py-2.5 bg-gradient-to-r from-purple-600 to-purple-500 rounded-xl text-white font-black text-sm flex items-center justify-between px-4"
                    >
                        <span>🎁 RIFAS ({todasLasRifas.length})</span>
                        <span>{showRifas ? '▲' : '▼'}</span>
                    </button>

                    {showRifas && (
                        <div className="mt-3 p-3 bg-purple-500/5 border border-purple-500/20 rounded-xl">
                            <button
                                onClick={openExtraModal}
                                className="w-full mb-3 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg text-white font-black text-xs"
                            >
                                ➕ CREAR NUEVA RIFA
                            </button>

                            {todasLasRifas.length === 0 ? (
                                <div className="py-4 text-center">
                                    <p className="text-gray-400 text-xs">No hay rifas activas.</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                                    {todasLasRifas.map(draw => <DrawCard key={draw.id} draw={draw} />)}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 mb-3">
                    <button
                        onClick={() => setShowDateSearch(!showDateSearch)}
                        className="w-full flex justify-between items-center text-white font-bold text-sm"
                    >
                        <span>📅 BUSCAR SORTEOS ANTIGUOS</span>
                        <span className="text-gray-400">{showDateSearch ? '▲' : '▼'}</span>
                    </button>
                    
                    {showDateSearch && (
                        <div className="mt-2 flex gap-2">
                            <input
                                type="date"
                                value={searchDate}
                                onChange={(e) => setSearchDate(e.target.value)}
                                className="flex-1 p-2 bg-black/40 border border-white/10 rounded-lg text-white text-sm"
                            />
                            <button
                                onClick={() => {
                                    if (searchDate) {
                                        setFilterDate(searchDate);
                                        setShowDateSearch(false);
                                        setSelectedDrawId(null);
                                    }
                                }}
                                className="px-4 py-2 bg-emerald-600 rounded-lg text-white font-bold text-sm"
                            >
                                Buscar
                            </button>
                        </div>
                    )}
                </div>

                <div className="text-center mb-3">
                    <p className="text-gray-400 text-[10px]">Mostrando sorteos del:</p>
                    <p className="text-white font-black text-base">{formatDrawDate(filterDate)}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {Object.keys(groupedDraws).map(lotteryType => {
                        const meta = lotteryMeta(lotteryType);
                        const list = groupedDraws[lotteryType];
                        return (
                            <div key={lotteryType}>
                                <div className="flex items-center gap-1.5 mb-2 pb-1 border-b border-white/10">
                                    <span className="text-xl">{meta.emoji}</span>
                                    <h2 className="text-white font-black text-sm uppercase">{meta.label}</h2>
                                    <span className="text-gray-500 text-[10px] ml-auto">{list.length}</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {list.length === 0 ? (
                                        <div className="col-span-full bg-white/5 border border-white/10 rounded-xl p-4 text-center">
                                            <p className="text-gray-400 text-xs">No hay sorteos {meta.label}</p>
                                        </div>
                                    ) : (
                                        list.map(draw => <DrawCard key={draw.id} draw={draw} />)
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                <div className="text-center mt-6 pt-3 border-t border-white/10">
                    <p className="text-gray-600 text-[10px]">© 2026 Tiempos Pro. Todos los derechos reservados.</p>
                </div>
            </div>

            {/* Modales (los mismos de antes, sin cambios) */}

            {showPasswordModal && currentDrawForAction && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1e293b] rounded-2xl p-6 max-w-md w-full">
                        <h3 className="text-white font-black text-lg mb-4">
                            {isCorrection ? '✏️ Modificar Ganadores' : '⚠️ Fuera de Horario'}
                        </h3>
                        <p className="text-gray-300 text-sm mb-4">
                            {isCorrection 
                                ? `Sorteo: ${currentDrawForAction.is_extraordinary ? `🎁 ${currentDrawForAction.description}` : `${lotteryMeta(currentDrawForAction.lottery_type).label} - ${currentDrawForAction.draw_time}`}`
                                : `El horario de gracia ha expirado. Ingrese su contraseña de administrador.`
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
                        <div className="mb-3">
                            <label className="text-gray-400 text-xs block mb-1">🥇 1er lugar</label>
                            <input
                                type="text"
                                maxLength={2}
                                placeholder="Número (00-99)"
                                value={winningNumber}
                                onChange={(e) => setWinningNumber(e.target.value.replace(/[^0-9]/g, ''))}
                                className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white text-center text-2xl font-black"
                            />
                        </div>
                        {currentDrawForAction.is_extraordinary && (currentDrawForAction.prize_count || 1) >= 2 && (
                            <div className="mb-3">
                                <label className="text-gray-400 text-xs block mb-1">🥈 2do lugar</label>
                                <input
                                    type="text"
                                    maxLength={2}
                                    placeholder="Número (00-99)"
                                    value={winningNumber2}
                                    onChange={(e) => setWinningNumber2(e.target.value.replace(/[^0-9]/g, ''))}
                                    className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white text-center text-2xl font-black"
                                />
                            </div>
                        )}
                        {currentDrawForAction.is_extraordinary && (currentDrawForAction.prize_count || 1) >= 3 && (
                            <div className="mb-4">
                                <label className="text-gray-400 text-xs block mb-1">🥉 3er lugar</label>
                                <input
                                    type="text"
                                    maxLength={2}
                                    placeholder="Número (00-99)"
                                    value={winningNumber3}
                                    onChange={(e) => setWinningNumber3(e.target.value.replace(/[^0-9]/g, ''))}
                                    className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white text-center text-2xl font-black"
                                />
                            </div>
                        )}
                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowPasswordModal(false);
                                    setCurrentDrawForAction(null);
                                    setAdminPassword('');
                                    setWinningNumber('');
                                    setWinningNumber2('');
                                    setWinningNumber3('');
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

            {showDeleteModal && deleteDrawTarget && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1e293b] rounded-2xl p-6 max-w-md w-full">
                        <h3 className="text-red-400 font-black text-lg mb-4">
                            🗑️ Borrar Rifa Definitivamente
                        </h3>
                        <p className="text-gray-300 text-sm mb-4">
                            <span className="font-bold text-white">🎁 {deleteDrawTarget.description}</span><br />
                            Fecha: {formatDrawDate(deleteDrawTarget.draw_date)}<br /><br />
                            <span className="text-red-400 font-bold">⚠️ Esta acción BORRARÁ la rifa y todas sus apuestas canceladas de la base de datos. Desaparecerá del panel admin y del panel del jugador. NO se puede deshacer.</span>
                        </p>
                        <input
                            type="password"
                            placeholder="Contraseña del administrador"
                            value={deletePassword}
                            onChange={(e) => setDeletePassword(e.target.value)}
                            className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-4"
                            autoFocus
                        />
                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowDeleteModal(false);
                                    setDeleteDrawTarget(null);
                                    setDeletePassword('');
                                }}
                                className="flex-1 py-2 bg-white/10 rounded-xl text-gray-400"
                            >
                                No borrar
                            </button>
                            <button
                                onClick={handleDeleteDraw}
                                disabled={submitting || !deletePassword}
                                className="flex-1 py-2 bg-red-600 rounded-xl text-white font-bold disabled:opacity-50"
                            >
                                {submitting ? 'Borrando...' : 'Sí, borrar'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 🆕 Modal números vendidos */}
            {showSoldModal && soldDrawTarget && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1e293b] rounded-2xl p-6 max-w-lg w-full max-h-[85vh] flex flex-col">
                        <div className="flex justify-between items-center mb-4">
                            <h3 className="text-purple-400 font-black text-lg">
                                👁️ Números Vendidos
                            </h3>
                            <button
                                onClick={() => {
                                    setShowSoldModal(false);
                                    setSoldDrawTarget(null);
                                    setSoldNumbers([]);
                                }}
                                className="text-gray-400 hover:text-white text-xl"
                            >
                                ✕
                            </button>
                        </div>
                        <p className="text-gray-300 text-sm mb-3">
                            🎁 {soldDrawTarget.description}
                        </p>
                        {soldLoading ? (
                            <div className="flex justify-center py-8">
                                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-purple-500"></div>
                            </div>
                        ) : soldNumbers.length === 0 ? (
                            <div className="py-8 text-center">
                                <p className="text-gray-400 text-sm">Aún no hay números vendidos.</p>
                            </div>
                        ) : (
                            <>
                                <div className="bg-purple-500/10 border border-purple-500/30 rounded-xl p-3 mb-3 text-center">
                                    <p className="text-purple-400 font-black text-sm">
                                        {soldNumbers.length} números vendidos
                                    </p>
                                </div>
                                <div className="overflow-y-auto flex-1 space-y-1.5">
                                    {soldNumbers.map((s: any, idx: number) => (
                                        <div key={idx} className="flex justify-between items-center bg-black/40 rounded-lg px-3 py-2">
                                            <span className="text-emerald-400 font-black text-lg">{s.number}</span>
                                            <span className="text-white text-sm">{s.full_name}</span>
                                            <span className="text-gray-400 text-xs">₡{Number(s.amount).toLocaleString()}</span>
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}

            {showExtraModal && (
                <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1e293b] rounded-2xl p-6 max-w-md w-full max-h-[90vh] overflow-y-auto">
                        <h3 className="text-purple-400 font-black text-lg mb-4">
                            🎁 Crear Rifa
                        </h3>
                        <p className="text-gray-300 text-xs mb-4">
                            Esta rifa aparecerá en la pestaña "RIFAS" del panel de apuestas del jugador y desaparecerá al día siguiente de su fecha.
                        </p>

                        <label className="text-gray-400 text-xs font-black uppercase block mb-1">Nombre de la rifa</label>
                        <input
                            type="text"
                            placeholder="Ej: Rifa Motocicleta nueva"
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
                            className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-3"
                        />

                        <label className="text-gray-400 text-xs font-black uppercase block mb-1">Cantidad de premios</label>
                        <div className="flex gap-2 mb-4">
                            {[1, 2, 3].map(n => (
                                <button
                                    key={n}
                                    onClick={() => setExtraPrizeCount(n as 1 | 2 | 3)}
                                    className={`flex-1 py-3 rounded-xl font-black text-sm ${
                                        extraPrizeCount === n
                                            ? 'bg-purple-600 text-white'
                                            : 'bg-white/5 text-gray-400 border border-white/10'
                                    }`}
                                >
                                    {n} premio{n > 1 ? 's' : ''}
                                </button>
                            ))}
                        </div>

                        <label className="text-gray-400 text-xs font-black uppercase block mb-1">🥇 Primer lugar</label>
                        <input
                            type="text"
                            placeholder="Ej: Motocicleta nueva"
                            value={extraPrize1}
                            onChange={(e) => setExtraPrize1(e.target.value)}
                            className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-3"
                        />

                        {extraPrizeCount >= 2 && (
                            <>
                                <label className="text-gray-400 text-xs font-black uppercase block mb-1">🥈 Segundo lugar</label>
                                <input
                                    type="text"
                                    placeholder="Ej: Cocina"
                                    value={extraPrize2}
                                    onChange={(e) => setExtraPrize2(e.target.value)}
                                    className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-3"
                                />
                            </>
                        )}

                        {extraPrizeCount >= 3 && (
                            <>
                                <label className="text-gray-400 text-xs font-black uppercase block mb-1">🥉 Tercer lugar</label>
                                <input
                                    type="text"
                                    placeholder="Ej: Colchón"
                                    value={extraPrize3}
                                    onChange={(e) => setExtraPrize3(e.target.value)}
                                    className="w-full p-3 bg-black/40 border border-white/10 rounded-xl text-white mb-3"
                                />
                            </>
                        )}

                        <div className="flex gap-3">
                            <button
                                onClick={() => {
                                    setShowExtraModal(false);
                                    setExtraDescription('');
                                    setExtraDate('');
                                    setExtraTime('');
                                    setExtraPrice('');
                                    setExtraMaxExposure('50000');
                                    setExtraPrizeCount(1);
                                    setExtraPrize1('');
                                    setExtraPrize2('');
                                    setExtraPrize3('');
                                }}
                                className="flex-1 py-2 bg-white/10 rounded-xl text-gray-400"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleCreateExtra}
                                disabled={submitting}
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