"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bet_controller_1 = require("../controllers/bet.controller");
const auth_middleware_1 = require("../middlewares/auth.middleware");
const rateLimit_middleware_1 = require("../middlewares/rateLimit.middleware");
const router = (0, express_1.Router)();
// Get player's personal betting history
router.get('/', auth_middleware_1.authenticateJWT, bet_controller_1.getUserBets);
// Place a bet ticket (multiple numbers at once)
router.post('/place', auth_middleware_1.authenticateJWT, rateLimit_middleware_1.betLimiter, bet_controller_1.placeBet);
// Get real-time heat-map exposure for a specific draw
router.get('/exposure/:draw_id', auth_middleware_1.authenticateJWT, bet_controller_1.getNumberExposure);
// Cancel a bet (Refunds money)
router.post('/cancel/:betId', auth_middleware_1.authenticateJWT, bet_controller_1.cancelBet);
// 🆕 Admin: obtener números vendidos de una rifa (con nombre del jugador)
router.get('/draw/:drawId/sold-numbers', auth_middleware_1.authenticateJWT, bet_controller_1.getDrawSoldNumbers);
exports.default = router;
