
const API_BASE_URL = 'http://localhost:3001/api';


async function request(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'include', // Obligatorio para recibir y enviar cookies
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const rawText = await response.text();
  let data = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    throw new Error(`Respuesta inválida del servidor (${response.status}).`);
  }

  if (!response.ok || data.success === false) {
    const error = new Error(data.message || `Error en la solicitud (${response.status}).`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export function loginRequest(credentials) {
  return request('/login', { method: 'POST', body: credentials });
}

export function registerRequest(userData) {
  return request('/register', { method: 'POST', body: userData });
}

export function getMeRequest() {
  return request('/me');
}

export function logoutRequest() {
  return request('/logout', { method: 'POST' });
}

export function getRecoveryQuestionRequest(email) {
  return request('/recovery/question', { method: 'POST', body: { email } });
}

export function resetPasswordRequest(payload) {
  return request('/recovery/reset', { method: 'POST', body: payload });
}

export function getUsersRequest(query = '') {
  const qs = query ? `?q=${encodeURIComponent(query)}` : '';
  return request(`/users${qs}`);
}

export function updateUserRequest(id, payload) {
  return request(`/users/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload
  });
}

export function deleteUserRequest(id) {
  return request(`/users/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });
}
