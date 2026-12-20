"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ScraperService = void 0;
const axios_1 = __importDefault(require("axios"));
const cheerio = __importStar(require("cheerio"));
class ScraperService {
    static getSuggestedResults(drawTime, drawDate, lotteryType) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                if (!drawTime || !drawDate || !lotteryType) {
                    return {
                        number: null,
                        waiting: false,
                        message: 'Faltan datos del sorteo (hora, fecha o tipo)'
                    };
                }
                // Verificar tiempo de espera post-sorteo
                const drawDateTime = new Date(`${drawDate}T${drawTime}`);
                const now = new Date();
                const timeSinceDraw = now.getTime() - drawDateTime.getTime();
                if (timeSinceDraw < this.WAIT_AFTER_DRAW_MS) {
                    const waitSeconds = Math.ceil((this.WAIT_AFTER_DRAW_MS - timeSinceDraw) / 1000);
                    return {
                        number: null,
                        waiting: true,
                        waitSeconds,
                        message: `Resultados disponibles en ${waitSeconds} segundos`
                    };
                }
                console.log(`[SCRAPER] Buscando resultado para ${lotteryType} a las ${drawTime} del ${drawDate}...`);
                // Buscar específicamente por horario
                const sources = lotteryType === 'TICA' ? this.SOURCES.TICA : this.SOURCES.NICA;
                const result = yield this.scrapeByTime(sources, lotteryType, drawTime, drawDate);
                return {
                    number: result,
                    waiting: false,
                    message: result ? `✅ Número encontrado: ${result}` : `⚠️ No se encontró resultado para ${lotteryType} a las ${drawTime}`,
                    timestamp: new Date().toISOString()
                };
            }
            catch (error) {
                console.error('[SCRAPER] Error:', error);
                return {
                    number: null,
                    waiting: false,
                    message: 'Error en la búsqueda de resultados'
                };
            }
        });
    }
    static scrapeByTime(urls, type, drawTime, drawDate) {
        return __awaiter(this, void 0, void 0, function* () {
            var _a;
            // Extraer hora en formato 12h para búsqueda
            const [hour24, minute] = drawTime.split(':');
            let hour12 = parseInt(hour24);
            const ampm = hour12 >= 12 ? 'PM' : 'AM';
            if (hour12 > 12)
                hour12 -= 12;
            if (hour12 === 0)
                hour12 = 12;
            const timeStr12h = `${hour12}:${minute} ${ampm}`;
            const timeStr24h = `${hour24}:${minute}`;
            for (const url of urls) {
                try {
                    console.log(`[SCRAPER] Buscando en ${url} para horario ${timeStr12h} / ${timeStr24h}`);
                    const response = yield axios_1.default.get(url, {
                        timeout: 15000,
                        headers: {
                            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
                        }
                    });
                    const pageText = response.data;
                    const $ = cheerio.load(response.data);
                    // 🔥 PATRONES ESPECÍFICOS PARA NICA (incluyendo nuevaya.com.ni)
                    let timePatterns = [];
                    if (type === 'NICA') {
                        timePatterns = [
                            new RegExp(`Loto\\s*Diaria[\\s\\S]{0,100}${timeStr12h}[\\s\\S]{0,100}(\\d{2})`, 'i'),
                            new RegExp(`Loto\\s*Diaria[\\s\\S]{0,100}${timeStr24h}[\\s\\S]{0,100}(\\d{2})`, 'i'),
                            new RegExp(`(?:NICA|nica|loto|premia2)[\\s\\S]{0,100}${timeStr12h}[\\s\\S]{0,100}(\\d{2})`, 'i'),
                            new RegExp(`(?:NICA|nica|loto|premia2)[\\s\\S]{0,100}${timeStr24h}[\\s\\S]{0,100}(\\d{2})`, 'i'),
                            new RegExp(`${timeStr12h}[\\s\\S]{0,100}(?:ganador|resultado|premio)[\\s\\S]{0,50}(\\d{2})`, 'i'),
                            new RegExp(`${timeStr24h}[\\s\\S]{0,100}(?:ganador|resultado|premio)[\\s\\S]{0,50}(\\d{2})`, 'i')
                        ];
                    }
                    else {
                        timePatterns = [
                            new RegExp(`(?:${type}|sorteo|resultado)[\\s\\S]{0,100}${timeStr12h}[\\s\\S]{0,200}(\\d{2})`, 'i'),
                            new RegExp(`(?:${type}|sorteo|resultado)[\\s\\S]{0,100}${timeStr24h}[\\s\\S]{0,200}(\\d{2})`, 'i'),
                            new RegExp(`${timeStr12h}[\\s\\S]{0,100}(?:ganador|resultado|premio)[\\s\\S]{0,50}(\\d{2})`, 'i'),
                            new RegExp(`${timeStr24h}[\\s\\S]{0,100}(?:ganador|resultado|premio)[\\s\\S]{0,50}(\\d{2})`, 'i')
                        ];
                    }
                    for (const pattern of timePatterns) {
                        const match = pageText.match(pattern);
                        if (match && match[1] && /^\d{2}$/.test(match[1])) {
                            console.log(`[SCRAPER] ${type} ${drawTime} encontrado: ${match[1]} en ${url}`);
                            return match[1];
                        }
                    }
                    // 🔥 Buscar números destacados en la página (específico para nuevaya.com.ni)
                    if (url.includes('nuevaya.com.ni')) {
                        // Buscar números dentro de elementos .numero, .number, .lottery-number
                        const numberSelectors = ['.numero', '.number', '.lottery-number', '.premio', '.resultado', '.winning-number'];
                        for (const selector of numberSelectors) {
                            const elements = $(selector);
                            for (let i = 0; i < elements.length; i++) {
                                const text = $(elements[i]).text().trim();
                                if (text && /^\d{2}$/.test(text)) {
                                    console.log(`[SCRAPER] NICA ${drawTime} encontrado por selector ${selector}: ${text}`);
                                    return text;
                                }
                            }
                        }
                        // Buscar cualquier número de 2 dígitos en el contexto de la página
                        const numberMatches = pageText.match(/(\d{2})/g);
                        if (numberMatches && numberMatches.length > 0) {
                            // Tomar el primer número de 2 dígitos que parezca un resultado
                            for (const num of numberMatches) {
                                if (/^\d{2}$/.test(num) && parseInt(num) >= 0 && parseInt(num) <= 99) {
                                    console.log(`[SCRAPER] NICA ${drawTime} encontrado por expresión regular: ${num}`);
                                    return num;
                                }
                            }
                        }
                    }
                    // Buscar por estructura de tabla que contenga horario y número
                    const rows = $('tr, .row, .sorteo-item, .result-item, article, .post-content');
                    for (let i = 0; i < rows.length; i++) {
                        const rowText = $(rows[i]).text().toLowerCase();
                        if (rowText.includes(timeStr12h.toLowerCase()) || rowText.includes(timeStr24h)) {
                            const numbers = $(rows[i]).find('.numero, .number, .ganador, .premio, .resultado, span, strong, p').text().trim();
                            // Buscar cualquier número de 2 dígitos en la fila
                            const numberMatch = numbers.match(/(\d{2})/);
                            if (numberMatch && numberMatch[1]) {
                                console.log(`[SCRAPER] ${type} ${drawTime} encontrado en fila: ${numberMatch[1]}`);
                                return numberMatch[1];
                            }
                        }
                    }
                }
                catch (error) {
                    if (((_a = error.response) === null || _a === void 0 ? void 0 : _a.status) === 403) {
                        console.warn(`[SCRAPER] Acceso denegado (403) a ${url}`);
                    }
                    else {
                        console.error(`[SCRAPER] Error en ${url}:`, error.message);
                    }
                }
            }
            return null;
        });
    }
    static getResultFromUrl(url) {
        return __awaiter(this, void 0, void 0, function* () {
            try {
                const response = yield axios_1.default.get(url, { timeout: 10000 });
                const match = response.data.match(/(?:resultado|ganador|numero|número).{0,50}(\d{2})/i);
                return match && match[1] && /^\d{2}$/.test(match[1]) ? match[1] : null;
            }
            catch (error) {
                console.error('Error scraping URL:', error);
                return null;
            }
        });
    }
}
exports.ScraperService = ScraperService;
ScraperService.SOURCES = {
    TICA: [
        'https://www.loteriascostarica.com',
        'https://tiemposhoy.com/resultados/tica',
        'https://www.jps.go.cr/resultados/nuevos-tiempos-reventados'
    ],
    NICA: [
        'https://nuevaya.com.ni/loto-diaria-de-nicaragua/', // 🔥 NUEVA URL
        'https://loteriasdenicaragua.com',
        'https://tiemposhoy.com/resultados/nica',
        'https://www.loterianacional.com.ni/resultados'
    ]
};
ScraperService.WAIT_AFTER_DRAW_MS = 2 * 60 * 1000;
