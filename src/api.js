import { auth } from './firebase';

const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth.currentUser) {
    headers.Authorization = `Bearer ${await auth.currentUser.getIdToken()}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const responseText = await response.text();
  let result;
  if (responseText) {
    try {
      result = JSON.parse(responseText);
    } catch {
      if (response.ok) throw new Error('The API returned an invalid response.');
    }
  }
  if (!response.ok) {
    const message = result?.error || (response.status === 500
      ? 'API request failed (500). Check that the Node API is running and configured.'
      : `API request failed (${response.status}).`);
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  if (result === undefined) throw new Error('The API returned an empty response.');
  return result;
}
