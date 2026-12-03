const API_BASE_URL = 'http://localhost:3001';

export async function loginRequest(credentials) {
  const response = await fetch(`${API_BASE_URL}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(credentials)
  });

  const data = await response.json();

  if (!response.ok) {
    const error = new Error(data.message || 'No se pudo iniciar sesión.');
    error.status = response.status;
    throw error;
  }

  return data;
}
