import { Router } from 'express';
import {
  actualizarUsuario,
  authenticateUser,
  destroySession,
  eliminarUsuario,
  getSecretQuestionByEmail,
  getUserByToken,
  listarUsuarios,
  obtenerUsuarioPorId,
  readUsers,
  registrarNuevoUser,
  resetPasswordBySecretAnswer,
  sanitizeUser,
  validateCredentialsPayload
} from '../authService.js';

const router = Router();

const SESSION_COOKIE_NAME = 'session_id';
const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: false,
  path: '/',
  maxAge: 1000 * 60 * 60 * 2
};

function extractSessionCookie(req) {
  const rawCookie = req.headers.cookie || '';
  const cookies = rawCookie.split(';');

  for (const item of cookies) {
    const [key, ...valueParts] = item.trim().split('=');
    if (key === SESSION_COOKIE_NAME) {
      return decodeURIComponent(valueParts.join('='));
    }
  }
  return null;
}

async function requireAuth(req, res, next) {
  try {
    const token = extractSessionCookie(req);
    const user = await getUserByToken(token);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Sesión inválida o expirada. Inicia sesión nuevamente.'
      });
    }
    req.user = user;
    req.token = token;
    return next();
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error al validar la sesión.'
    });
  }
}

// Salud del servidor
router.get('/health', async (_req, res) => {
  try {
    const users = await readUsers();
    return res.status(200).json({
      success: true,
      status: 'ok',
      usersCount: users.length
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error al acceder al archivo de persistencia.'
    });
  }
});

// Login con cookie HttpOnly
router.post('/login', async (req, res) => {
  try {
    const validationErrors = validateCredentialsPayload(req.body);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: validationErrors.join(' ')
      });
    }

    const { email, password } = req.body;
    const result = await authenticateUser(email, password);

    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    res.cookie(SESSION_COOKIE_NAME, result.token, SESSION_COOKIE_OPTIONS);

    return res.status(200).json({
      success: true,
      message: result.message,
      user: result.user
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error interno del servidor al procesar la sesión.'
    });
  }
});

// Verificar sesión activa mediante cookie
router.get('/me', requireAuth, (req, res) => {
  return res.status(200).json({
    success: true,
    user: sanitizeUser(req.user)
  });
});

// Cerrar sesión y borrar cookie
router.post('/logout', (req, res) => {
  const token = extractSessionCookie(req);
  destroySession(token);
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });

  return res.status(200).json({
    success: true,
    message: 'Sesión cerrada correctamente.'
  });
});

// Registro
router.post('/register', async (req, res) => {
  try {
    const result = await registrarNuevoUser(req.body || {});
    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    return res.status(201).json({
      success: true,
      message: result.message,
      user: result.user
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error interno en el servidor al registrar el usuario.'
    });
  }
});

// Recuperación paso 1: obtener pregunta secreta
router.post('/recovery/question', async (req, res) => {
  try {
    const { email } = req.body || {};
    const result = await getSecretQuestionByEmail(email);

    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    return res.status(200).json({
      success: true,
      secretQuestion: result.secretQuestion
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error interno al consultar la pregunta secreta.'
    });
  }
});

// Recuperación paso 2: validar respuesta y cambiar contraseña
router.post('/recovery/reset', async (req, res) => {
  try {
    const { email, secretAnswer, newPassword } = req.body || {};
    const result = await resetPasswordBySecretAnswer({
      email,
      secretAnswer,
      newPassword
    });

    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }

    return res.status(200).json({
      success: true,
      message: result.message
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error interno al restablecer la contraseña.'
    });
  }
});

// Listar usuarios (filtrado según el rol)
router.get('/users', requireAuth, async (req, res) => {
  try {
    const search = typeof req.query.q === 'string' ? req.query.q : '';
    const users = await listarUsuarios(search, req.user.role);
    return res.status(200).json({
      success: true,
      users
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error al consultar la lista de usuarios.'
    });
  }
});

// Detalle de un usuario
router.get('/users/:id', requireAuth, async (req, res) => {
  try {
    const esMismoUsuario = String(req.user.id) === String(req.params.id);
    if (req.user.role !== 'admin' && !esMismoUsuario) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permisos para ver el detalle de este usuario.'
      });
    }

    const result = await obtenerUsuarioPorId(req.params.id);
    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message
      });
    }
    return res.status(200).json({
      success: true,
      user: result.user
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error al consultar el usuario.'
    });
  }
});

// Actualizar usuario
router.put('/users/:id', requireAuth, async (req, res) => {
  try {
    const resultado = await actualizarUsuario(req.params.id, req.body || {}, req.user);
    return res.status(resultado.status).json({
      success: resultado.ok,
      message: resultado.message,
      user: resultado.user
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error interno al actualizar el usuario.'
    });
  }
});

// Eliminar usuario
router.delete('/users/:id', requireAuth, async (req, res) => {
  try {
    const resultado = await eliminarUsuario(req.params.id, req.user);
    return res.status(resultado.status).json({
      success: resultado.ok,
      message: resultado.message
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error interno al eliminar el usuario.'
    });
  }
});

export default router;
