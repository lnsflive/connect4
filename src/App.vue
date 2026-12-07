<script setup>
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { chooseCpuMove } from './cpu.js'
import { canDrop, COLUMNS, newMatch, ROWS } from './game.js'
import { cpuPlayer, difficultyLevels, difficultyNames, playMove, readSave, startSession, writeSave } from './session.js'

const names = { 1: 'Yellow', 2: 'Red' }
const chipClasses = { 1: 'yellow', 2: 'red' }
const storage = (() => {
  try { return window.localStorage } catch { return null }
})()
const saved = shallowRef(readSave(storage))
const session = shallowRef(null)
const savedLocally = ref(true)
const showOptions = ref(!saved.value)
const mode = ref(saved.value?.settings.mode ?? 'local')
const difficulty = ref(saved.value?.settings.difficulty ?? 'normal')
const first = ref(saved.value?.settings.first ?? 'human')
const board = ref(null)
const setupForm = ref(null)
const selected = ref(3)
const previewed = ref(null)
const emptyMatch = newMatch()

const columns = Array.from({ length: COLUMNS }, (_, index) => index)
const rows = Array.from({ length: ROWS }, (_, index) => ROWS - 1 - index)
const match = computed(() => session.value?.match ?? saved.value?.match ?? emptyMatch)
const player = computed(() => match.value.outcome.player)
const cpu = computed(() => session.value ? cpuPlayer(session.value.settings) : null)
const cpuTurn = computed(() => cpu.value !== null && match.value.outcome.kind === 'playing' && player.value === cpu.value)
const status = computed(() => {
  if (!session.value) return saved.value ? 'Saved board' : 'Ready to play'
  const outcome = match.value.outcome
  if (outcome.kind === 'draw') return 'Draw game'
  if (cpu.value !== null) {
    if (outcome.kind === 'win') return player.value === cpu.value ? 'CPU wins!' : 'You win!'
    return cpuTurn.value ? 'CPU is thinking…' : 'Your turn'
  }
  return names[player.value] + (outcome.kind === 'win' ? ' wins!' : '’s turn')
})
const moveCount = computed(() => session.value?.moves.length ?? saved.value?.moves.length ?? 0)
const moveLabel = computed(() => moveCount.value + (moveCount.value === 1 ? ' move' : ' moves'))
const activeSettings = computed(() => session.value?.settings ?? saved.value?.settings)

function modeLabel(settings) {
  return settings.mode === 'local' ? 'Two players' : 'Solo · ' + difficultyNames[settings.difficulty]
}

function canPlay(column) {
  return session.value !== null && !cpuTurn.value && canDrop(match.value, column)
}

const activeColumn = computed(() => canPlay(previewed.value) ? previewed.value : null)

function persist(next) {
  session.value = next
  saved.value = next.match.outcome.kind === 'playing' ? next : null
  savedLocally.value = writeSave(storage, next)
}

function openSession(next, isNew) {
  selected.value = 3
  previewed.value = null
  if (isNew) persist(next)
  else session.value = next
  nextTick(() => focusColumn(selected.value))
}

function start() {
  const settings = mode.value === 'solo'
    ? { mode: 'solo', difficulty: difficulty.value, first: first.value }
    : { mode: 'local' }
  openSession(startSession(settings), true)
}

function showSetup() {
  session.value = null
  previewed.value = null
  showOptions.value = true
  nextTick(() => setupForm.value?.querySelector('input:checked')?.focus())
}

watch(session, (active, _previous, onCleanup) => {
  if (!active || !cpuTurn.value) return
  let worker
  const reply = (column) => {
    if (column !== null && session.value === active) persist(playMove(active, column))
  }
  const choose = () => reply(chooseCpuMove(active.match, active.settings.difficulty))
  const timer = setTimeout(() => {
    if (active.settings.difficulty !== 'hard') {
      choose()
      return
    }
    try {
      worker = new Worker(new URL('./cpu-worker.js', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => reply(data)
      worker.onerror = choose
      worker.postMessage(active.match)
    } catch {
      choose()
    }
  }, 250)
  onCleanup(() => {
    clearTimeout(timer)
    worker?.terminate()
  })
})

const winningOutlines = computed(() => {
  const { outcome } = match.value
  if (outcome.kind !== 'win') return []
  const project = ([col, row]) => [(col + 0.5) / COLUMNS, (ROWS - row - 0.5) / COLUMNS]
  const diameter = 0.129
  return outcome.lines.map(line => {
    const [x1, y1] = project(line[0])
    const [x2, y2] = project(line.at(-1))
    return {
      left: `${(x1 + x2) * 50}%`,
      top: `${(y1 + y2) * 50}cqw`,
      width: `${(Math.hypot(x2 - x1, y2 - y1) + diameter) * 100}cqw`,
      height: `${diameter * 100}cqw`,
      '--angle': `${Math.atan2(y2 - y1, x2 - x1)}rad`,
    }
  })
})

function choose(column) {
  selected.value = column
  previewed.value = column
}

function focusColumn(column) {
  choose(column)
  board.value?.querySelector(`[data-column="${column}"]`)?.focus({ preventScroll: true })
}

function placeChip(column) {
  if (!canPlay(column)) return
  choose(column)
  persist(playMove(session.value, column))
}

const movement = {
  ArrowLeft: -1, a: -1, ArrowUp: -1, w: -1,
  ArrowRight: 1, d: 1, ArrowDown: 1, s: 1,
}

function onKey(event) {
  if (!session.value || event.altKey || event.ctrlKey || event.metaKey) return
  const key = event.key.toLowerCase()
  const offset = movement[event.key] ?? movement[key]
  const column = event.target instanceof HTMLElement && event.target.dataset.column !== undefined
    ? Number(event.target.dataset.column)
    : selected.value
  if (offset) {
    event.preventDefault()
    focusColumn((column + offset + COLUMNS) % COLUMNS)
  } else if (key === ' ' || key === 'enter') {
    event.preventDefault()
    if (!event.repeat) placeChip(column)
  }
}

function columnLabel(col) {
  const cells = match.value.columns[col]
  const contents = cells.length ? cells.map(chip => names[chip]).join(', ') + ' from bottom' : 'empty'
  return `Column ${col + 1}, ${cells.length === ROWS ? 'full, ' : ''}${contents}`
}

function leavePointer() {
  previewed.value = board.value.contains(document.activeElement) ? selected.value : null
}

function leaveBoard(event) {
  if (event.relatedTarget instanceof Node && board.value.contains(event.relatedTarget)) return
  previewed.value = null
}
</script>

<template>
  <main class="shell">
    <header class="masthead">
      <div class="brand"><span class="brand-icon" aria-hidden="true"><i /><i /><i /><i /></span> Connect Four</div>
      <span class="masthead-note">Solo or two players</span>
    </header>

    <div class="layout" :class="{ configuring: !session }">
      <section class="sidebar" aria-labelledby="heading">
        <h1 id="heading">Connect <br>Four<span>.</span></h1>
        <p class="objective">Take turns dropping chips. Line up four to win.</p>

        <template v-if="!session">
          <section v-if="saved" class="resume-card" aria-labelledby="resume-heading">
            <div>
              <h2 id="resume-heading">Saved match</h2>
              <p>{{ modeLabel(saved.settings) }} · {{ moveLabel }}</p>
            </div>
            <button class="action primary" type="button" @click="openSession(saved, false)">Resume</button>
          </section>

          <form v-if="showOptions" ref="setupForm" class="setup" aria-label="New match" @submit.prevent="start">
            <fieldset>
              <legend>Game mode</legend>
              <div class="choices">
                <label><input v-model="mode" type="radio" name="mode" value="local"><span>Two players</span></label>
                <label><input v-model="mode" type="radio" name="mode" value="solo"><span>Solo vs CPU</span></label>
              </div>
            </fieldset>

            <template v-if="mode === 'solo'">
              <fieldset>
                <legend>Difficulty</legend>
                <div class="choices">
                  <label v-for="level in difficultyLevels" :key="level">
                    <input v-model="difficulty" type="radio" name="difficulty" :value="level">
                    <span>{{ difficultyNames[level] }}</span>
                  </label>
                </div>
              </fieldset>

              <fieldset>
                <legend>Who goes first?</legend>
                <div class="choices">
                  <label><input v-model="first" type="radio" name="first" value="human"><span>You</span></label>
                  <label><input v-model="first" type="radio" name="first" value="cpu"><span>CPU</span></label>
                </div>
              </fieldset>
            </template>
            <p v-if="saved" class="setup-note">Starting a new match replaces your saved match.</p>
            <button class="action" :class="{ primary: !saved }" type="submit">Start game</button>
          </form>
          <button v-else class="action setup-new" type="button" @click="showSetup">New game</button>
        </template>

        <template v-else>
          <div class="players">
            <div v-for="chip in [1, 2]" :key="chip" class="player" :class="{ current: player === chip }">
              <span class="swatch" :class="chipClasses[chip]" aria-hidden="true" />
              <div>
                <small>{{ cpu === null ? 'Player ' + chip : cpu === chip ? 'CPU' : 'You' }}</small>
                <strong>{{ names[chip] }}</strong>
              </div>
              <span v-if="match.outcome.kind === 'playing' && player === chip" class="turn">Turn</span>
            </div>
          </div>

          <button class="reset" type="button" @click="showSetup"><span aria-hidden="true">↺</span> New game</button>
          <div class="instructions" id="controls">
            <p><kbd>Arrows</kbd> <kbd>WASD</kbd> Select column</p>
            <p><kbd>Space</kbd> <kbd>Enter</kbd> Drop chip</p>
            <p>Click or tap a column to drop.</p>
          </div>
        </template>
        <p v-if="!savedLocally" class="setup-note" role="status">Browser storage is unavailable. This match can only resume while this tab stays open.</p>
      </section>

      <section class="game" aria-label="Match">
        <div class="toolbar">
          <p class="status" role="status"><span class="status-dot" :class="session ? chipClasses[player] : undefined" aria-hidden="true" />{{ status }}</p>
          <span v-if="activeSettings" class="match-mode">{{ modeLabel(activeSettings) }}</span>
        </div>

        <div ref="board" class="board" role="group" aria-label="Drop a chip"
          :aria-describedby="session ? 'controls' : undefined" @keydown="onKey" @focusout="leaveBoard"
          @pointerleave="leavePointer">
          <div class="column-controls">
            <button v-for="col in columns" :key="col" type="button" :data-column="col"
              :tabindex="session && selected === col ? 0 : -1" :aria-label="columnLabel(col)"
              :aria-disabled="!canPlay(col)" :disabled="!session" :class="{ aimed: activeColumn === col }"
              @focus="choose(col)" @pointerenter="choose(col)" @click="placeChip(col)">
              <span>{{ col + 1 }}</span><span class="column-caret" aria-hidden="true" />
            </button>
          </div>

          <div class="stage" aria-hidden="true">
            <div class="flat-board">
              <div v-for="col in columns" :key="col" class="flat-column"
                :class="{ aimed: activeColumn === col, playable: canPlay(col) }" @pointerenter="choose(col)" @click="placeChip(col)">
                <div v-for="row in rows" :key="row" class="flat-cell">
                  <span v-if="match.columns[col][row]" class="flat-chip" :class="chipClasses[match.columns[col][row]]" />
                  <span v-else-if="activeColumn === col && match.columns[col].length === row"
                    class="flat-chip ghost" :class="chipClasses[player]" />
                </div>
              </div>
              <div v-if="winningOutlines.length" class="winning-overlay">
                <span v-for="(outline, index) in winningOutlines" :key="index" class="winning-outline" :style="outline" />
              </div>
            </div>
          </div>
        </div>

        <footer class="game-footer">
          <span>{{ session && saved && savedLocally ? 'Saved on this browser' : '' }}</span>
          <span>{{ moveLabel }}</span>
        </footer>
      </section>
    </div>
  </main>
</template>
