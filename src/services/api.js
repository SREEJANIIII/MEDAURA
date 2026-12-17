import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 10000,
  withCredentials: true,
  headers: {
    'X-Medaura-Request': '1',
  },
})

api.interceptors.response.use((response) => response, (error) => {
  const requestUrl = error.config?.url || ''
  if (error.response?.status === 401 && !/\/auth\/(login|register|me)$/.test(requestUrl)) {
    window.dispatchEvent(new CustomEvent('medaura:session-expired'))
  }
  return Promise.reject(error)
})
