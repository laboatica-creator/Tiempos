'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { formatDrawDate, getCurrentCostaRicaTime } from '../../lib/dateUtils';

interface Draw {
    id: string;
    lottery_type: string;
    draw_date: string;
    draw_time: string;
    status: string;
    description?: string | null;
    is_extraordinary?: boolean;
    price_per_number?: number | null;
    prize_count?: number | null;
    prize_description_1?: string | null;
    prize_description_2?: string | null;
    prize_description_3?: string | null;
}

interface CartItem {
    draw_id: string;
    draw_info: string;
    numbers: string[];
    amount: number;
}

const BET_AMOUNTS = [200, 500, 1000, 5000];

const lotteryLabel = (type: string) => {
    if (type === 'PANAMA') return 'PANAMEÑA';
    if (type === 'DOMINICANA') return 'DOMINICANA';
    return type;
};

export default function BettingPage() {
    const [draws, setDraws] = useState<Draw[]>([]);
    const [selectedLottery, setSelectedLottery] = useState<'TICA' | 'NICA' | 'PANAMA' | 'DOMINICANA' | 'EXTRA'>('TICA');
    const [selectedDraw, setSelectedDraw] = useState<Draw | null>(null);
    const [selectedNumbers, setSelectedNumbers] = useState<Set<string>>(new Set());
    const [selectedAmount, setSelectedAmount] = useState<number>(200);
    const [cart, setCart] = useState<CartItem[]>([]);
    const [balance, setBalance] = useState({ balance: 0, bonus_balance: 0 });
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [currentTime, setCurrentTime] = useState('');
    const [showNumberGrid, setShowNumberGrid] = useState(false);
    const [selectedDate, setSelectedDate] = useState<string>('');
    const [availableDates, setAvailableDates] = useState<string[]>([]);
    // 🆕 Números ya vendidos en la rifa seleccionada
    const [soldNumbers, setSoldNumbers] = useState<Set<string>>(new Set());

    const todayCR = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Costa_Rica' });
    const hasExtras = draws.some(d => d.is_extraordinary && d.draw_date >= todayCR);

    useEffect(() => {
        fetchData();
        const interval = setInterval(() => {
            setCurrentTime(getCurrentCostaRicaTime());
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (selectedLottery && draws.length > 0) {
            const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Costa_Rica' });
            
            const maxDate = new Date();
            maxDate.setDate(maxDate.getDate() + 400);
            const maxDateStr = maxDate.toLocaleDateString('en-CA', { timeZone: 'America/Costa_Rica' });
            
            let lotteryDraws: Draw[];
            if (selectedLottery === 'EXTRA') {
                lotteryDraws = draws.filter(d => 
                    d.is_extraordinary === true && 
                    d.draw_date >= today
                );
            } else {
                lotteryDraws = draws.filter(d => 
                    d.lottery_type === selectedLottery && 
                    d.draw_date >= today && 
                    d.draw_date <= maxDateStr &&
                    !d.is_extraordinary
                );
            }
            
            const dates: string[] = [...new Set(lotteryDraws.map(d => d.draw_date))].sort();
            setAvailableDates(dates);
            if (dates.length > 0 && !selectedDate) {
                setSelectedDate(dates[0]);
            }
        }
    }, [selectedLottery, draws]);

    useEffect(() => {
        if (selectedDate && selectedLottery) {
            const draw = draws.find(d => 
                d.draw_date === selectedDate && 
                (selectedLottery === 'EXTRA' ? d.is_extraordinary === true : d.lottery_type === selectedLottery && !d.is_extraordinary)
            );
            if (draw) {
                setSelectedDraw(draw);
            } else {
                setSelectedDraw(null);
            }
        }
    }, [selectedDate, selectedLottery, draws]);

    useEffect(() => {
        setSelectedDraw(null);
        setShowNumberGrid(false);
        setSelectedNumbers(new Set());
        setSelectedDate('');
        setSoldNumbers(new Set());
    }, [selectedLottery]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const token = sessionStorage.getItem('token');
            if (!token) return;
            
            const [drawsData, balanceData] = await Promise.all([
                api.get('/draws', token),
                api.get('/wallet/balance', token)
            ]);
            
            if (Array.isArray(drawsData)) {
                setDraws(drawsData);
            }
            if (balanceData && !balanceData.error) {
                setBalance(balanceData);
            }
        } catch (err) {
            console.error('Error fetching data:', err);
        } finally {
            setLoading(false);
        }
    };

    // 🆕 Cargar números vendidos cuando es rifa
    const fetchSoldNumbers = async (drawId: string) => {
        try {
            const token = sessionStorage.getItem('token');
            const response = await api.get(`/bets/draw/${drawId}/sold-numbers`, token);
            if (Array.isArray(response)) {
                setSoldNumbers(new Set(response.map((r: any) => r.number)));
            }
        } catch (err) {
            console.error('Error fetching sold numbers:', err);
        }
    };

    const handleDrawClick = (draw: Draw) => {
        if (draw.status === 'CANCELLED') {
            alert('Esta rifa fue cancelada.');
            return;
        }
        setSelectedDraw(draw);
        setShowNumberGrid(true);
        setSelectedNumbers(new Set());
        if (draw.is_extraordinary && draw.price_per_number) {
            setSelectedAmount(Number(draw.price_per_number));
        }
        // 🆕 Si es rifa, cargar números vendidos
        if (draw.is_extraordinary) {
            setSoldNumbers(new Set());
            fetchSoldNumbers(draw.id);
        } else {
            setSoldNumbers(new Set());
        }
    };

    const handleNumberClick = (number: string) => {
        // 🆕 Si el número está vendido en una rifa, no permitir
        if (selectedDraw?.is_extraordinary && soldNumbers.has(number)) {
            return;
        }
        const newSelected = new Set(selectedNumbers);
        if (newSelected.has(number)) {
            newSelected.delete(number);
        } else {
            newSelected.add(number);
        }
        setSelectedNumbers(newSelected);
    };

    const clearSelection = () => {
        setSelectedNumbers(new Set());
    };

    const handleAddToCart = () => {
        if (!selectedDraw) return;
        if (selectedDraw.status === 'CANCELLED') {
            alert('Esta rifa fue cancelada.');
            return;
        }
        if (selectedNumbers.size === 0) {
            alert('Seleccione al menos un número');
            return;
        }
        
        const newItem: CartItem = {
            draw_id: selectedDraw.id,
            draw_info: selectedDraw.is_extraordinary
                ? `🎁 ${selectedDraw.description || 'Rifa'} - ${formatDrawDate(selectedDraw.draw_date)} ${selectedDraw.draw_time}`
                : `${lotteryLabel(selectedDraw.lottery_type)} - ${formatDrawDate(selectedDraw.draw_date)} ${selectedDraw.draw_time}`,
            numbers: Array.from(selectedNumbers).sort(),
            amount: selectedAmount
        };
        
        setCart([...cart, newItem]);
        setSelectedNumbers(new Set());
        alert(`✅ Agregado: ${selectedNumbers.size} número(s) por ₡${selectedAmount} c/u`);
    };

    const removeFromCart = (index: number) => {
        const newCart = [...cart];
        newCart.splice(index, 1);
        setCart(newCart);
    };

    const calculateCartTotal = () => {
        return cart.reduce((sum, item) => sum + (item.numbers.length * item.amount), 0);
    };

    const handleConfirmBet = async () => {
        if (cart.length === 0) {
            alert('No hay jugadas en el carrito');
            return;
        }
        
        const total = calculateCartTotal();
        if (total > balance.balance + balance.bonus_balance) {
            alert('Saldo insuficiente');
            return;
        }
        
        setSubmitting(true);
        try {
            const token = sessionStorage.getItem('token');
            
            const groupedByDraw: { [key: string]: { draw_id: string; bets: { number: string; amount: number }[] } } = {};
            
            cart.forEach(item => {
                if (!groupedByDraw[item.draw_id]) {
                    groupedByDraw[item.draw_id] = {
                        draw_id: item.draw_id,
                        bets: []
                    };
                }
                item.numbers.forEach(number => {
                    groupedByDraw[item.draw_id].bets.push({ number, amount: item.amount });
                });
            });
            
            for (const drawId of Object.keys(groupedByDraw)) {
                const { bets } = groupedByDraw[drawId];
                const response = await api.post('/bets/place', {
                    draw_id: drawId,
                    bets
                }, token);
                
                if (response.error) {
                    alert(`Error: ${response.error}`);
                    return;
                }
            }
            
            alert(`✅ Apuesta realizada!\nTotal: ₡${total.toLocaleString()}`);
            setCart([]);
            setSelectedDraw(null);
            setShowNumberGrid(false);
            setSelectedNumbers(new Set());
            setSoldNumbers(new Set());
            fetchData();
        } catch (err) {
            alert('Error al realizar la apuesta');
        } finally {
            setSubmitting(false);
        }
    };

    const getDrawsForSelectedDate = () => {
        if (!selectedDate) return [];
        return draws.filter(d => 
            d.draw_date === selectedDate && 
            (selectedLottery === 'EXTRA' ? d.is_extraordinary === true : d.lottery_type === selectedLottery && !d.is_extraordinary)
        );
    };

    const drawsForDate = getDrawsForSelectedDate();

    if (loading) {
        return (
            <div className="flex justify-center items-center h-screen bg-[#0f172a]">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-500"></div>
            </div>
        );
    }

    return (
        <main className="min-h-screen bg-gradient-to-br from-gray-900 to-gray-800 p-4 pb-32">
            <div className="max-w-4xl mx-auto">
                <div className="flex justify-between items-center mb-6 p-4 bg-white/5 rounded-2xl">
                    <div>
                        <p className="text-gray-400 text-xs">Saldo disponible</p>
                        <p className="text-white text-2xl font-black">₡{balance.balance.toLocaleString()}</p>
                        {balance.bonus_balance > 0 && (
                            <p className="text-emerald-400 text-xs">Bono: ₡{balance.bonus_balance.toLocaleString()}</p>
                        )}
                    </div>
                    <div className="text-right">
                        <p className="text-gray-400 text-xs">Hora CR</p>
                        <p className="text-emerald-400 text-sm font-black">{currentTime}</p>
                    </div>
                </div>

                <div className={`grid gap-2 md:gap-3 mb-6 ${hasExtras ? 'grid-cols-2 md:grid-cols-5' : 'grid-cols-2 md:grid-cols-4'}`}>
                    <button
                        onClick={() => setSelectedLottery('TICA')}
                        className={`py-3 md:py-4 rounded-2xl font-black text-xs md:text-base uppercase transition-all ${
                            selectedLottery === 'TICA'
                                ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg'
                                : 'bg-white/5 text-gray-400 border border-white/10'
                        }`}
                    >
                        🎰 TICA
                    </button>
                    <button
                        onClick={() => setSelectedLottery('NICA')}
                        className={`py-3 md:py-4 rounded-2xl font-black text-xs md:text-base uppercase transition-all ${
                            selectedLottery === 'NICA'
                                ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg'
                                : 'bg-white/5 text-gray-400 border border-white/10'
                        }`}
                    >
                        🎲 NICA
                    </button>
                    <button
                        onClick={() => setSelectedLottery('PANAMA')}
                        className={`py-3 md:py-4 rounded-2xl font-black text-xs md:text-base uppercase transition-all ${
                            selectedLottery === 'PANAMA'
                                ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg'
                                : 'bg-white/5 text-gray-400 border border-white/10'
                        }`}
                    >
                        🌴 PANAMEÑA
                    </button>
                    <button
                        onClick={() => setSelectedLottery('DOMINICANA')}
                        className={`py-3 md:py-4 rounded-2xl font-black text-xs md:text-base uppercase transition-all ${
                            selectedLottery === 'DOMINICANA'
                                ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg'
                                : 'bg-white/5 text-gray-400 border border-white/10'
                        }`}
                    >
                        🇩🇴 DOMINICANA
                    </button>
                    {hasExtras && (
                        <button
                            onClick={() => setSelectedLottery('EXTRA')}
                            className={`py-3 md:py-4 rounded-2xl font-black text-xs md:text-base uppercase transition-all ${
                                selectedLottery === 'EXTRA'
                                    ? 'bg-gradient-to-r from-purple-600 to-purple-500 text-white shadow-lg'
                                    : 'bg-purple-500/10 text-purple-400 border border-purple-500/30'
                            }`}
                        >
                            🎁 RIFAS
                        </button>
                    )}
                </div>

                {availableDates.length > 0 && !showNumberGrid && (
                    <div className="mb-6">
                        <p className="text-gray-400 text-xs mb-2">Fechas disponibles</p>
                        <div className="flex gap-2 overflow-x-auto pb-2">
                            {availableDates.map(date => (
                                <button
                                    key={date}
                                    onClick={() => setSelectedDate(date)}
                                    className={`px-4 py-2 rounded-xl whitespace-nowrap transition-all ${
                                        selectedDate === date
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-white/5 text-gray-400 border border-white/10'
                                    }`}
                                >
                                    {formatDrawDate(date)}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {!showNumberGrid && selectedDate && (
                    <div className="space-y-3 mb-6">
                        <p className="text-gray-400 text-xs mb-2">
                            {selectedLottery === 'EXTRA' ? '🎁 Rifas activas' : `Sorteos del ${formatDrawDate(selectedDate)}`}
                        </p>
                        {drawsForDate.length === 0 ? (
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-8 text-center">
                                <p className="text-gray-400">No hay rifas disponibles</p>
                            </div>
                        ) : (
                            drawsForDate.map(draw => {
                                const isCancelled = draw.status === 'CANCELLED';
                                const prizeCount = draw.prize_count || 1;
                                return (
                                    <button
                                        key={draw.id}
                                        onClick={() => handleDrawClick(draw)}
                                        disabled={isCancelled}
                                        className={`w-full p-4 rounded-2xl text-left transition-all ${
                                            isCancelled
                                                ? 'bg-red-500/5 border border-red-500/30 cursor-not-allowed'
                                                : draw.is_extraordinary
                                                    ? 'bg-purple-500/5 border border-purple-500/30 hover:bg-purple-500/10'
                                                    : 'bg-white/5 border border-white/10 hover:bg-white/10'
                                        }`}
                                    >
                                        <div className="flex justify-between items-center">
                                            <div className="flex-1">
                                                <p className={`font-bold ${isCancelled ? 'text-red-400 line-through' : draw.is_extraordinary ? 'text-purple-400' : 'text-white'}`}>
                                                    {draw.is_extraordinary ? `🎁 ${draw.description || 'Rifa'}` : lotteryLabel(draw.lottery_type)}
                                                </p>
                                                <p className="text-gray-400 text-sm">{draw.draw_time}</p>
                                                {draw.is_extraordinary && draw.price_per_number && (
                                                    <p className="text-purple-400 text-xs font-black mt-1">₡{Number(draw.price_per_number).toLocaleString()} por número</p>
                                                )}
                                                {draw.is_extraordinary && (
                                                    <div className="text-xs text-gray-300 mt-2 space-y-0.5">
                                                        {draw.prize_description_1 && (
                                                            <p>🥇 {draw.prize_description_1}</p>
                                                        )}
                                                        {prizeCount >= 2 && draw.prize_description_2 && (
                                                            <p>🥈 {draw.prize_description_2}</p>
                                                        )}
                                                        {prizeCount >= 3 && draw.prize_description_3 && (
                                                            <p>🥉 {draw.prize_description_3}</p>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                            <span className={`text-xs px-2 py-1 rounded-full font-black ml-2 ${
                                                isCancelled
                                                    ? 'bg-red-500/20 text-red-400'
                                                    : draw.status === 'OPEN'
                                                        ? 'bg-green-500/20 text-green-400'
                                                        : 'bg-yellow-500/20 text-yellow-400'
                                            }`}>
                                                {isCancelled ? 'CANCELADO' : draw.status === 'OPEN' ? 'ABIERTO' : 'CERRADO'}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })
                        )}
                    </div>
                )}

                {showNumberGrid && selectedDraw && (
                    <>
                        <div className={`border rounded-2xl p-4 mb-6 ${selectedDraw.is_extraordinary ? 'bg-purple-500/10 border-purple-500/30' : 'bg-white/5 border-white/10'}`}>
                            <div className="flex justify-between items-center">
                                <div>
                                    <p className="text-gray-400 text-xs">
                                        {selectedDraw.is_extraordinary ? '🎁 Rifa' : 'Sorteo seleccionado'}
                                    </p>
                                    <p className={`font-bold ${selectedDraw.is_extraordinary ? 'text-purple-400' : 'text-white'}`}>
                                        {selectedDraw.is_extraordinary
                                            ? `${selectedDraw.description || 'Rifa'} - ${formatDrawDate(selectedDraw.draw_date)} ${selectedDraw.draw_time}`
                                            : `${lotteryLabel(selectedDraw.lottery_type)} - ${formatDrawDate(selectedDraw.draw_date)} ${selectedDraw.draw_time}`}
                                    </p>
                                </div>
                                <span className={`text-xs px-2 py-1 rounded-full font-black ${
                                    selectedDraw.status === 'CANCELLED'
                                        ? 'bg-red-500/20 text-red-400'
                                        : selectedDraw.status === 'OPEN'
                                            ? 'bg-green-500/20 text-green-400'
                                            : 'bg-yellow-500/20 text-yellow-400'
                                }`}>
                                    {selectedDraw.status === 'CANCELLED' ? 'CANCELADO' : selectedDraw.status === 'OPEN' ? 'ABIERTO' : 'CERRADO'}
                                </span>
                            </div>
                        </div>

                        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-6">
                            <div className="flex justify-between items-center mb-4">
                                <h2 className="text-white font-black uppercase text-sm">Selecciona números (00-99)</h2>
                                <button
                                    onClick={clearSelection}
                                    className="text-red-400 text-xs font-black uppercase"
                                >
                                    Limpiar todo
                                </button>
                            </div>
                            <div className="grid grid-cols-7 gap-1.5">
                                {Array.from({ length: 100 }, (_, i) => {
                                    const num = i.toString().padStart(2, '0');
                                    const isSelected = selectedNumbers.has(num);
                                    // 🆕 Verificar si está vendido (solo rifas)
                                    const isSold = selectedDraw.is_extraordinary === true && soldNumbers.has(num);
                                    return (
                                        <button
                                            key={num}
                                            onClick={() => handleNumberClick(num)}
                                            disabled={isSold}
                                            className={`flex items-center justify-center rounded-xl text-xl md:text-2xl font-black transition-all py-3 md:py-4 relative ${
                                                isSold
                                                    ? 'bg-gray-700/50 text-gray-600 cursor-not-allowed border border-gray-600/30'
                                                    : isSelected
                                                        ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                                                        : 'bg-black/40 text-gray-300 hover:bg-white/10 hover:text-white border border-white/5'
                                            }`}
                                        >
                                            {num}
                                            {isSold && (
                                                <span className="absolute top-0.5 right-0.5 text-[8px]">🔒</span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                            {selectedDraw.is_extraordinary && soldNumbers.size > 0 && (
                                <p className="text-gray-400 text-xs mt-3 text-center">
                                    🔒 Los números con candado ya fueron comprados
                                </p>
                            )}
                        </div>

                        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-6">
                            <p className="text-gray-400 text-xs mb-3">Monto por número</p>
                            {selectedDraw.is_extraordinary && selectedDraw.price_per_number ? (
                                <div className="bg-purple-500/10 border border-purple-500/30 rounded-xl p-4 text-center">
                                    <p className="text-purple-400 font-black text-2xl">₡{Number(selectedDraw.price_per_number).toLocaleString()}</p>
                                    <p className="text-gray-400 text-xs mt-1">Precio fijo para esta rifa</p>
                                </div>
                            ) : (
                                <div className="flex gap-3">
                                    {BET_AMOUNTS.map(amount => (
                                        <button
                                            key={amount}
                                            onClick={() => setSelectedAmount(amount)}
                                            className={`flex-1 py-3 rounded-xl font-black transition-all ${
                                                selectedAmount === amount
                                                    ? 'bg-emerald-600 text-white'
                                                    : 'bg-white/5 text-gray-400 border border-white/10'
                                            }`}
                                        >
                                            ₡{amount.toLocaleString()}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {selectedNumbers.size > 0 && (
                            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 mb-6">
                                <p className="text-gray-300 text-xs mb-2">Números seleccionados:</p>
                                <div className="flex flex-wrap gap-2">
                                    {Array.from(selectedNumbers).sort().map(num => (
                                        <span key={num} className="px-3 py-1 bg-emerald-500/30 text-emerald-400 rounded-full text-sm font-black">
                                            {num}
                                        </span>
                                    ))}
                                </div>
                                <p className="text-emerald-400 text-sm font-black mt-3">
                                    Total: ₡{(selectedNumbers.size * selectedAmount).toLocaleString()}
                                </p>
                            </div>
                        )}

                        <button
                            onClick={handleAddToCart}
                            disabled={selectedNumbers.size === 0}
                            className="w-full py-4 bg-gradient-to-r from-blue-600 to-blue-500 rounded-2xl text-white font-black text-lg uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed mb-6"
                        >
                            + AGREGAR JUGADA ({selectedNumbers.size} números)
                        </button>

                        <button
                            onClick={() => {
                                setShowNumberGrid(false);
                                setSelectedNumbers(new Set());
                                setSoldNumbers(new Set());
                            }}
                            className="w-full py-3 bg-white/5 border border-white/10 rounded-2xl text-gray-400 font-black text-sm uppercase tracking-wider mb-6"
                        >
                            ← CAMBIAR RIFA
                        </button>
                    </>
                )}

                {cart.length > 0 && (
                    <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-6">
                        <h2 className="text-white font-black uppercase text-sm mb-3">📋 Mis jugadas ({cart.length})</h2>
                        <div className="space-y-3 max-h-60 overflow-y-auto">
                            {cart.map((item, idx) => (
                                <div key={idx} className="bg-black/40 rounded-xl p-3">
                                    <div className="flex justify-between items-start">
                                        <div className="flex-1">
                                            <p className="text-white text-xs font-bold">{item.draw_info}</p>
                                            <p className="text-gray-400 text-[10px] mt-1">
                                                Números: {item.numbers.join(', ')}
                                            </p>
                                            <p className="text-emerald-400 text-xs font-black mt-1">
                                                ₡{item.amount} c/u - Total: ₡{(item.numbers.length * item.amount).toLocaleString()}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => removeFromCart(idx)}
                                            className="text-red-500 text-xs font-black uppercase px-2"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <div className="mt-3 pt-3 border-t border-white/10 flex justify-between items-center">
                            <span className="text-white font-bold">Total apuesta:</span>
                            <span className="text-emerald-400 font-black text-xl">₡{calculateCartTotal().toLocaleString()}</span>
                        </div>
                    </div>
                )}

                {cart.length > 0 && (
                    <button
                        onClick={handleConfirmBet}
                        disabled={submitting}
                        className="w-full py-6 bg-gradient-to-r from-emerald-600 to-emerald-500 rounded-2xl text-white font-black text-xl uppercase tracking-wider disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {submitting ? 'PROCESANDO...' : `CONFIRMAR APUESTA - ₡${calculateCartTotal().toLocaleString()}`}
                    </button>
                )}
            </div>
        </main>
    );
}