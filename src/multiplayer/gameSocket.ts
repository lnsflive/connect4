import { io } from 'socket.io-client'

// The game retains ownership of seat recovery. Never replay moves after a disconnect.
export function gameSocket(namespace: string, localUrl?: string) {
  const origin = location.origin
  const production =
    origin === 'https://jaimegonzalezjr.com' || origin === 'https://www.jaimegonzalezjr.com'
  if (!production && localUrl) return nativeGameSocket(localUrl)
  const host = production ? 'https://ws.jaimegonzalezjr.com' : origin
  const socket = io(host + namespace, {
    path: '/',
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    timeout: 12000,
  })
  const channel = {
    connected: false,
    onopen: () => {},
    onmessage: (_data: unknown) => {},
    onclose: (_code: number) => {},
    send(data: unknown) {
      if (socket.connected) socket.emit('game', data)
    },
    close() {
      socket.disconnect()
      finish()
    },
  }
  let code = 1006
  let closed = false
  function finish() {
    if (closed) return
    closed = true
    channel.connected = false
    channel.onclose(code)
  }
  socket.on('connect', () => {
    channel.connected = true
    channel.onopen()
  })
  socket.on('game', data => channel.onmessage(data))
  socket.on('closed', value => { code = value })
  socket.on('disconnect', finish)
  socket.on('connect_error', () => channel.close())
  return channel
}

// Nuxt development servers expose the original game handlers directly.
function nativeGameSocket(url: string) {
  const socket = new WebSocket(url)
  const channel = {
    connected: false,
    onopen: () => {},
    onmessage: (_data: unknown) => {},
    onclose: (_code: number) => {},
    send(data: unknown) {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data))
    },
    close: () => socket.close(),
  }
  socket.onopen = () => {
    channel.connected = true
    channel.onopen()
  }
  socket.onmessage = (event) => channel.onmessage(JSON.parse(event.data))
  socket.onclose = (event) => {
    channel.connected = false
    channel.onclose(event.code)
  }
  return channel
}
