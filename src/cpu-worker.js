import { chooseCpuMove } from './cpu.js'

self.onmessage = ({ data }) => {
  self.postMessage(chooseCpuMove(data, 'hard'))
}
