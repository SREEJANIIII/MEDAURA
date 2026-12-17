import { useEffect, useMemo, useState } from 'react'
import { AuthContext } from './auth-context'
import { api } from '../services/api'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionError, setSessionError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/auth/me')
      .then(({ data }) => {
        if (active) setUser(data.data.user)
      })
      .catch((error) => {
        if (!active) return
        setUser(null)
        if (error.response?.status !== 401) {
          setSessionError('We could not restore your sign-in session. Check that the Medaura API is running, then refresh.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  useEffect(() => {
    function expireSession() {
      setUser(null)
      setSessionError('Your session has expired. Please sign in again to continue.')
    }
    window.addEventListener('medaura:session-expired', expireSession)
    return () => window.removeEventListener('medaura:session-expired', expireSession)
  }, [])

  const value = useMemo(() => ({
    user,
    loading,
    sessionError,
    async login(credentials) {
      const { data } = await api.post('/auth/login', credentials)
      setUser(data.data.user)
      setSessionError('')
      return data.data.user
    },
    async register(account) {
      const { data } = await api.post('/auth/register', account)
      setUser(data.data.user)
      setSessionError('')
      return data.data.user
    },
    async logout() {
      await api.post('/auth/logout')
      setUser(null)
    },
    async updateProfile(profile) {
      const { data } = await api.patch('/auth/me', profile)
      setUser(data.data.user)
      setSessionError('')
      return data.data.user
    },
  }), [user, loading, sessionError])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
