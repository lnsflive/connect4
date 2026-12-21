<script setup lang="ts">
import { ref } from 'vue'
const props = defineProps<{ code: string, link: string }>()
const note = ref('')
async function copy(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value)
    note.value = label + ' copied.'
  } catch {
    note.value = value
  }
}
</script>
<template>
  <section class="room-invite" aria-label="Invite a friend">
    <strong>{{ props.code }}</strong>
    <button type="button" @click="copy(code, 'Code')">Copy code</button>
    <button type="button" @click="copy(link, 'Link')">Copy link</button>
    <small role="status" aria-live="polite">{{ note }}</small>
  </section>
</template>
<style scoped>
.room-invite { display: flex; align-items: center; flex-wrap: wrap; gap: .5rem; }
strong { font: bold 1.25rem monospace; letter-spacing: .08em; }
button { color: inherit; background: transparent; font: inherit; font-size: .85em; border: 1px solid currentColor; border-radius: .65rem; min-height: 44px; padding: .4rem .6rem; cursor: pointer; }
small { overflow-wrap: anywhere; user-select: all; }
</style>
