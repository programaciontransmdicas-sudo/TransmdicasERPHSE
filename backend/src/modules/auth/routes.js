import { Router } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

import { 
login,
listarUsuariosActivosLogin
} from './controller.js';

const router = Router();

const limitarBusquedaUsuariosLogin=
  rateLimit({
    windowMs: 5 * 60 * 1000,
    limit:120,
    standardHeaders:'draft-8',
    legacyHeaders:false,
    message:{
      error:
      'Demasiadas busquedas. Espera unos minutos'
    }
  });

const limitarIntentosLogin = rateLimit({
  windowMs: 15 * 60 * 1000,

  limit: 20,

  skipSuccessfulRequests: true,

  standardHeaders: 'draft-8',
  legacyHeaders: false,

  message: {
    error:
      'Demasiados intentos de inicio de sesión. Espera unos minutos y vuelve a intentarlo.'
  }
});
const limitarPorCuenta = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: req => {
    const usuario = typeof req.body?.username === 'string'
      ? req.body.username.trim().toLowerCase()
      : '';

    return usuario && usuario.length <= 128
      ? `cuenta:${usuario}`
      : `sin-cuenta:${ipKeyGenerator(req.ip)}`;
  },
  message: {
    error: 'Demasiados intentos de inicio de sesión. Inténtalo más tarde.'
  }
});
router.get(
  '/usuarios-activos',
  limitarBusquedaUsuariosLogin,
  listarUsuariosActivosLogin
);
router.post('/login', limitarIntentosLogin, limitarPorCuenta, login);

export default router;