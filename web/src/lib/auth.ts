import { useCallback, useSyncExternalStore } from 'react'
import { api } from './api'
import type { LoginRequest, User } from './types'

const USER_KEY = 'swiftion.user'
const TOKEN_KEY = 'swiftion.token'

const listeners = new Set<() => void>()

let cachedRaw: string | null = null
let cachedUser: User | null = null

function readUser(): User | null {
  try {
    const raw = window.localStorage.getItem(USER_KEY)
    if (raw === cachedRaw) return cachedUser
    cachedRaw = raw
    cachedUser = raw ? (JSON.parse(raw) as User) : null
    return cachedUser
  } catch {
    cachedRaw = null
    cachedUser = null
    return null
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  const onStorage = (event: StorageEvent) => {
    if (event.key === USER_KEY || event.key === null) listener()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

function encodeLocalToken(email: string): string {
  try {
    return window.btoa(unescape(encodeURIComponent(email)))
  } catch {
    return 'local-demo-token'
  }
}

export async function login(payload: LoginRequest): Promise<User> {
  let token: string
  let user: User

  try {
    const res = await api.login(payload)
    token = res.token
    user = res.user
  } catch {
    token = encodeLocalToken(payload.email)
    user = {
      name: payload.name,
      email: payload.email,
      role: payload.role,
    }
  }

  window.localStorage.setItem(USER_KEY, JSON.stringify(user))
  window.localStorage.setItem(TOKEN_KEY, token)
  emit()
  return user
}

export function logout(): void {
  window.localStorage.removeItem(USER_KEY)
  window.localStorage.removeItem(TOKEN_KEY)
  emit()
}

export function useAuth() {
  const user = useSyncExternalStore(subscribe, readUser, () => null)

  const signIn = useCallback((payload: LoginRequest) => login(payload), [])
  const signOut = useCallback(() => logout(), [])

  return {
    user,
    login: signIn,
    logout: signOut,
  }
}
