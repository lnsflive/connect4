import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { gameSocket } from './gameSocket'
import { inviteUrl, readInvite, socketUrl } from './invite'

type Snapshot<T> = {
  type: 'state'
  code: string
  ready: boolean
  seat: number
  revision: number
  online: boolean[]
  state: T
}

const reasons: Record<string, string> = {
  'room-unavailable': 'This room has expired or does not exist.',
  'room-full': 'This room is full.',
  'seat-in-use': 'This seat is open in another tab.',
  'seat-expired': 'Your seat has expired.',
  offline: 'Connection lost. Refresh to try reconnecting.',
  disconnected: 'A player did not reconnect in time.',
  left: 'A player left the match.',
  idle: 'The room expired after inactivity.',
  waiting: 'Waiting for the other player.',
  stale: 'The match has moved on. Try again.',
  illegal: 'That move is unavailable.',
}

// Use in a client page. Tokens stay in this tab and never enter a shared URL.
export function useRoom<T>(base: string, path: string, endpoint: string | null = 'table') {
  const snapshot = shallowRef<Snapshot<T>>()
  const code = ref('')
  const error = ref('')
  const busy = ref(false)
  const connected = ref(false)
  const link = computed(() => code.value ? inviteUrl(location.origin, base, code.value) : '')
  let socket: ReturnType<typeof gameSocket> | undefined
  let token: string | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let timeout: ReturnType<typeof setTimeout> | undefined
  let failures = 0
  let retryUntil = 0
  let interruptedMove = false
  const key = () => 'game-seat:' + base + ':' + code.value

  function close() {
    clearTimeout(retry)
    clearTimeout(timeout)
    const previous = socket
    socket = undefined
    previous?.close()
    busy.value = connected.value = false
  }

  function finish(reason = '') {
    close()
    if (token && reason !== 'seat-in-use' && reason !== 'offline') {
      try { sessionStorage.removeItem(key()) } catch { /* memory only */ }
    }
    interruptedMove = false
    token = undefined
    snapshot.value = undefined
    code.value = ''
    error.value = reason ? reasons[reason] || 'Connection lost. Try again.' : ''
    if (reason === 'offline') return
    const url = new URL(location.href)
    url.searchParams.delete('room')
    history.replaceState(history.state, '', url)
  }

  function connect() {
    close()
    busy.value = true
    error.value = ''
    const localUrl = endpoint ? socketUrl(location.origin, base, endpoint, path) : undefined
    const ws = socket = gameSocket(path, localUrl)
    timeout = setTimeout(() => ws.close(), 12000)
    ws.onopen = () => {
      if (socket === ws) ws.send(code.value
        ? { type: 'join', code: code.value, token }
        : { type: 'create' })
    }
    ws.onmessage = data => {
      const msg = data as Snapshot<T> | { type: 'joined', code: string, token: string } | { type: 'error' | 'ended', reason: string }
      if (socket !== ws) return
      if (msg.type === 'joined') {
        code.value = msg.code
        token = msg.token
        try { sessionStorage.setItem(key(), msg.token) } catch { /* memory only */ }
        history.replaceState(history.state, '', link.value)
      } else if (msg.type === 'state') {
        clearTimeout(timeout)
        failures = 0
        retryUntil = 0
        snapshot.value = msg
        connected.value = true
        busy.value = false
        error.value = interruptedMove && msg.ready ? 'Your move didn’t count during reconnection. Try again.' : ''
        if (msg.ready) interruptedMove = false
      } else if (msg.type === 'error' && msg.reason === 'seat-in-use' && token && failures < 3) {
        // A refresh can reach the server before the previous socket closes.
        ws.close()
      } else if (msg.type === 'ended' || (msg.type === 'error' && !connected.value)) {
        finish(msg.reason)
      } else if (msg.type === 'error') {
        busy.value = false
        interruptedMove = msg.reason === 'waiting'
        error.value = reasons[msg.reason] || 'Move rejected.'
      }
    }
    ws.onclose = () => {
      if (socket !== ws) return
      close()
      // Match the server's 60-second seat grace even when attempts fail instantly.
      const now = Date.now()
      if (!retryUntil) retryUntil = now + 60_000
      if (token && now < retryUntil) {
        busy.value = true
        retry = setTimeout(connect, Math.min(3000, 500 * ++failures, retryUntil - now))
      } else finish(token ? 'offline' : 'unavailable')
    }
  }

  function start(text?: string) {
    if (socket || busy.value || snapshot.value) return
    const room = text === undefined ? '' : readInvite(text)
    if (room === undefined) {
      error.value = 'Enter a six-character code or invite link.'
      return
    }
    code.value = room
    failures = 0
    retryUntil = 0
    if (room) {
      try { token = sessionStorage.getItem(key()) ?? undefined } catch { /* memory only */ }
    }
    connect()
  }
  function act(action: unknown) {
    if (!connected.value || busy.value || !snapshot.value?.ready || !socket?.connected) return
    error.value = ''
    busy.value = true
    socket.send({ type: 'act', revision: snapshot.value.revision, action })
  }
  function leave() {
    if (socket?.connected) socket.send({ type: 'leave' })
    finish()
  }
  onMounted(() => {
    const room = new URL(location.href).searchParams.get('room')
    if (room) start(room)
  })
  onUnmounted(close)
  return { start, leave, act, snapshot, connected, busy, error, code, link }
}
