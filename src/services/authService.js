import api, { clearAuthToken, setAuthToken } from './api';

export async function loginUser({ email, password }) {
  const formBody = new URLSearchParams();
  formBody.append('username', email.trim().toLowerCase());
  formBody.append('password', password);

  const response = await api.post('/auth/login', formBody, {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });

  if (response.data?.access_token) {
    setAuthToken(response.data.access_token);
  }

  return response.data;
}

export async function registerUser({ fullName, email, password }) {
  const response = await api.post('/auth/register', {
    full_name: fullName.trim(),
    email: email.trim().toLowerCase(),
    password,
  });
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await api.get('/auth/me');
  return response.data;
}

export function logoutUser() {
  clearAuthToken();
}
