import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const USERS_PATH = path.join(DATA_DIR, 'users.json');
const KEY_LENGTH = 64;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Almacén de sesiones activas en memoria: token -> userId
const activeSessions = new Map();

// Cola de escritura para evitar corrupción en escrituras concurrentes
let writeQueue = Promise.resolve();

export function normalizeSecretAnswer(answer) {
  return String(answer ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function sanitizeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: Boolean(user.active),
    secretQuestion: user.secretQuestion || '',
    createdAt: user.createdAt || null,
    updatedAt: user.updatedAt || null
  };
}

export function sanitizePublicUser(user) {
  return {
    name: user.name,
    email: user.email,
    role: user.role
  };
}

async function ensureUsersFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(USERS_PATH);
  } catch {
    await fs.writeFile(USERS_PATH, '[]\n', 'utf-8');
  }
}

export async function readUsers() {
  try {
    await ensureUsersFile();
    const raw = await fs.readFile(USERS_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Error al leer users.json:', error.message);
    throw error;
  }
}

export async function saveUsersAtomic(users) {
  const writeOperation = async () => {
    await ensureUsersFile();
    const tempPath = `${USERS_PATH}.${crypto.randomUUID()}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(users, null, 2), 'utf-8');
    await fs.rename(tempPath, USERS_PATH);
  };

  writeQueue = writeQueue.then(writeOperation, writeOperation);
  return writeQueue;
}

export function hashSecret(value, salt = crypto.randomBytes(16).toString('hex')) {
  const derivedKey = crypto.scryptSync(value, salt, KEY_LENGTH).toString('hex');
  return `${salt}:${derivedKey}`;
}

export function verifySecret(value, storedHash) {
  if (typeof value !== 'string' || typeof storedHash !== 'string' || !storedHash.includes(':')) {
    return false;
  }

  const [salt, originalHex] = storedHash.split(':');
  if (!salt || !originalHex) return false;

  const originalBuffer = Buffer.from(originalHex, 'hex');
  const derivedBuffer = crypto.scryptSync(value, salt, KEY_LENGTH);

  if (originalBuffer.length !== derivedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(originalBuffer, derivedBuffer);
}

// --- Manejo de sesiones en backend ---
export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, String(userId));
  return token;
}

export async function getUserByToken(token) {
  if (!token) return null;
  const userId = activeSessions.get(token);
  if (!userId) return null;

  const users = await readUsers();
  const user = users.find((u) => String(u.id) === userId);
  if (!user || !user.active) {
    activeSessions.delete(token);
    return null;
  }
  return user;
}

export function destroySession(token) {
  if (token) {
    activeSessions.delete(token);
  }
}

// --- Validaciones ---
export function validateCredentialsPayload(payload) {
  const errors = [];
  if (!payload || typeof payload !== 'object') {
    return ['El cuerpo de la solicitud no es válido.'];
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const password = typeof payload.password === 'string' ? payload.password : '';

  if (!email || !EMAIL_REGEX.test(email)) {
    errors.push('Ingresa un correo electrónico válido.');
  }

  if (!password || password.length < 8) {
    errors.push('La contraseña debe tener al menos 8 caracteres.');
  }

  return errors;
}

// --- Login ---
export async function authenticateUser(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  const users = await readUsers();
  const user = users.find((entry) => entry.email.toLowerCase() === normalizedEmail);

  // Mensaje genérico para no revelar si falló el correo o la contraseña
  if (!user || !verifySecret(password, user.passwordHash)) {
    return { ok: false, status: 401, message: 'Credenciales inválidas.' };
  }

  if (!user.active) {
    return { ok: false, status: 403, message: 'La cuenta se encuentra inactiva.' };
  }

  const token = createSession(user.id);

  return {
    ok: true,
    status: 200,
    message: `Bienvenido, ${user.name}.`,
    token,
    user: sanitizeUser(user)
  };
}

// --- Registro con pregunta/respuesta secreta hasheada ---
export async function registrarNuevoUser(userData) {
  const name = typeof userData.name === 'string' ? userData.name.trim() : '';
  const email = typeof userData.email === 'string' ? userData.email.trim().toLowerCase() : '';
  const password = typeof userData.password === 'string' ? userData.password : '';
  const secretQuestion = typeof userData.secretQuestion === 'string' ? userData.secretQuestion.trim() : '';
  const secretAnswer = normalizeSecretAnswer(userData.secretAnswer);

  if (!name || !email || !password || !secretQuestion || !secretAnswer) {
    return {
      ok: false,
      status: 400,
      message: 'Todos los campos (incluyendo pregunta y respuesta secreta) son obligatorios.'
    };
  }

  if (!EMAIL_REGEX.test(email)) {
    return { ok: false, status: 400, message: 'Ingresa un correo electrónico válido.' };
  }

  if (password.length < 8) {
    return { ok: false, status: 400, message: 'La contraseña debe tener al menos 8 caracteres.' };
  }

  const users = await readUsers();
  const usuarioExistente = users.some((entry) => entry.email.toLowerCase() === email);
  if (usuarioExistente) {
    return { ok: false, status: 409, message: 'El correo electrónico ya se encuentra registrado.' };
  }

  const nuevoUser = {
    id: crypto.randomUUID(),
    name,
    email,
    passwordHash: hashSecret(password),
    secretQuestion,
    secretAnswerHash: hashSecret(secretAnswer),
    role: 'user',
    active: true,
    createdAt: new Date().toISOString()
  };

  users.push(nuevoUser);
  await saveUsersAtomic(users);

  return {
    ok: true,
    status: 201,
    message: 'Usuario registrado exitosamente.',
    user: sanitizeUser(nuevoUser)
  };
}

//--- Consultar usuarios según el rol ---
export async function listarUsuarios(search = '', requesterRole = 'user') {
  const users = await readUsers();
  const term = search.trim().toLowerCase();
  const isAdmin = requesterRole === 'admin';

  const filtered = term
    ? users.filter((u) => {
        const matchesPublic =
          u.name.toLowerCase().includes(term) ||
          u.email.toLowerCase().includes(term) ||
          String(u.role).toLowerCase().includes(term);

        return isAdmin
          ? matchesPublic || String(u.id).toLowerCase().includes(term)
          : matchesPublic;
      })
    : users;

  return filtered.map(isAdmin ? sanitizeUser : sanitizePublicUser);
}

export async function obtenerUsuarioPorId(id) {
  const users = await readUsers();
  const user = users.find((u) => String(u.id) === String(id));
  if (!user) {
    return { ok: false, status: 404, message: 'El usuario no existe.' };
  }
  return { ok: true, status: 200, user: sanitizeUser(user) };
}

// --- Actualiza usuario ---
export async function actualizarUsuario(idUsuarioEditar, datosNuevos, usuarioAutenticado) {
  const users = await readUsers();
  const index = users.findIndex((u) => String(u.id) === String(idUsuarioEditar));

  if (index === -1) {
    return { ok: false, status: 404, message: 'El usuario no existe.' };
  }

  const mismoUsuario = String(usuarioAutenticado.id) === String(idUsuarioEditar);
  const esAdmin = usuarioAutenticado.role === 'admin';

  if (!mismoUsuario && !esAdmin) {
    return { ok: false, status: 403, message: 'No tienes permisos para editar este usuario.' };
  }

  const usuarioActual = users[index];
  const nuevoEmail = datosNuevos.email
    ? datosNuevos.email.trim().toLowerCase()
    : usuarioActual.email;

  if (!EMAIL_REGEX.test(nuevoEmail)) {
    return { ok: false, status: 400, message: 'El correo electrónico no es válido.' };
  }

  const emailDuplicado = users.some(
    (u, i) => i !== index && u.email.toLowerCase() === nuevoEmail
  );
  if (emailDuplicado) {
    return { ok: false, status: 409, message: 'Ese correo ya está en uso por otro usuario.' };
  }

  let updatedPasswordHash = usuarioActual.passwordHash;
  if (typeof datosNuevos.password === 'string' && datosNuevos.password.trim() !== '') {
    if (datosNuevos.password.length < 8) {
      return { ok: false, status: 400, message: 'La nueva contraseña debe tener al menos 8 caracteres.' };
    }
    updatedPasswordHash = hashSecret(datosNuevos.password);
  }

  let updatedSecretQuestion = usuarioActual.secretQuestion || '';
  if (typeof datosNuevos.secretQuestion === 'string' && datosNuevos.secretQuestion.trim() !== '') {
    updatedSecretQuestion = datosNuevos.secretQuestion.trim();
  }

  let updatedSecretAnswerHash = usuarioActual.secretAnswerHash || '';
  if (typeof datosNuevos.secretAnswer === 'string' && datosNuevos.secretAnswer.trim() !== '') {
    updatedSecretAnswerHash = hashSecret(normalizeSecretAnswer(datosNuevos.secretAnswer));
  }

  const usuarioModificado = {
    ...usuarioActual,
    name: datosNuevos.name ? datosNuevos.name.trim() : usuarioActual.name,
    email: nuevoEmail,
    passwordHash: updatedPasswordHash,
    secretQuestion: updatedSecretQuestion,
    secretAnswerHash: updatedSecretAnswerHash,
    updatedAt: new Date().toISOString()
  };

  users[index] = usuarioModificado;
  await saveUsersAtomic(users);

  return {
    ok: true,
    status: 200,
    message: 'Información actualizada correctamente.',
    user: sanitizeUser(usuarioModificado)
  };
}

// --- Eliminar usuario ---
export async function eliminarUsuario(idUsuarioEliminar, usuarioAutenticado) {
  const users = await readUsers();
  const usuarioExistente = users.find((u) => String(u.id) === String(idUsuarioEliminar));

  if (!usuarioExistente) {
    return { ok: false, status: 404, message: 'El usuario a eliminar no existe.' };
  }

  const mismoUsuario = String(usuarioAutenticado.id) === String(idUsuarioEliminar);
  const esAdmin = usuarioAutenticado.role === 'admin';

  if (usuarioAutenticado.role !== 'admin') {
    return { ok: false, status: 403, message: 'No tienes permisos para eliminar este usuario.' };
  }

  const filtrados = users.filter((u) => String(u.id) !== String(idUsuarioEliminar));
  await saveUsersAtomic(filtrados);

  // Cerrar sesiones activas del usuario eliminado
  for (const [token, uid] of activeSessions.entries()) {
    if (uid === String(idUsuarioEliminar)) {
      activeSessions.delete(token);
    }
  }

  return {
    ok: true,
    status: 200,
    message: 'Usuario eliminado correctamente.'
  };
}

// ---  Obtener únicamente la pregunta secreta ---
export async function getSecretQuestionByEmail(email) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    return { ok: false, status: 400, message: 'Ingresa un correo electrónico válido.' };
  }

  const users = await readUsers();
  const user = users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (!user) {
    return { ok: false, status: 404, message: 'No se encontró una cuenta con ese correo.' };
  }

  if (!user.secretQuestion || !user.secretAnswerHash) {
    return {
      ok: false,
      status: 400,
      message: 'Esta cuenta no tiene una pregunta secreta configurada.'
    };
  }

  return {
    ok: true,
    status: 200,
    secretQuestion: user.secretQuestion
  };
}

// ---  Validar respuesta secreta y restablecer contraseña ---
export async function resetPasswordBySecretAnswer({ email, secretAnswer, newPassword }) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const normalizedAnswer = normalizeSecretAnswer(secretAnswer);
  const password = typeof newPassword === 'string' ? newPassword : '';

  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    return { ok: false, status: 400, message: 'Ingresa un correo electrónico válido.' };
  }

  if (!normalizedAnswer) {
    return { ok: false, status: 400, message: 'Debes escribir la respuesta a tu pregunta secreta.' };
  }

  if (password.length < 8) {
    return { ok: false, status: 400, message: 'La nueva contraseña debe tener al menos 8 caracteres.' };
  }

  const users = await readUsers();
  const index = users.findIndex((u) => u.email.toLowerCase() === normalizedEmail);

  if (index === -1) {
    return { ok: false, status: 404, message: 'No se encontró una cuenta con ese correo.' };
  }

  const user = users[index];
  if (!user.secretAnswerHash) {
    return {
      ok: false,
      status: 400,
      message: 'Esta cuenta no tiene una respuesta secreta registrada.'
    };
  }

  const isAnswerValid = verifySecret(normalizedAnswer, user.secretAnswerHash);
  if (!isAnswerValid) {
    return {
      ok: false,
      status: 401,
      message: 'La respuesta secreta es incorrecta. No se realizó ningún cambio.'
    };
  }

  users[index] = {
    ...user,
    passwordHash: hashSecret(password),
    updatedAt: new Date().toISOString()
  };

  await saveUsersAtomic(users);

  return {
    ok: true,
    status: 200,
    message: 'Contraseña restablecida correctamente. Ya puedes iniciar sesión.'
  };
}
