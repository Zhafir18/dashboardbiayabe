<script setup>
import { computed, nextTick, ref } from 'vue'
const props = defineProps({ label: String, options: Array })
const model = defineModel()
const open = ref(false)
const root = ref(null)
const current = computed(() => props.options.find(o => o.value === model.value)?.label)

const items = () => [...root.value.querySelectorAll('[role=option]')]
async function show() {
  open.value = true
  await nextTick()
  ;(root.value.querySelector('[aria-selected=true]') || items()[0])?.focus()
}
function close() {
  open.value = false
  root.value.querySelector('.trigger').focus()
}
function pick(v) { model.value = v; close() }
function move(step) {
  const list = items()
  const i = list.indexOf(document.activeElement)
  list[(i + step + list.length) % list.length].focus()
}
const blur = e => { if (!root.value.contains(e.relatedTarget)) open.value = false }
</script>

<template>
  <div ref="root" class="fs" @focusout="blur" @keydown.esc="open && close()">
    <button type="button" class="trigger" :class="{ open }" aria-haspopup="listbox" :aria-expanded="open"
      @click="open ? close() : show()" @keydown.down.prevent="show">
      <small>{{ label }}</small>
      <span>{{ current }}</span>
      <svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1l5 5 5-5" /></svg>
    </button>
    <Transition name="pop">
      <ul v-if="open" role="listbox" :aria-label="label" @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)">
        <li v-for="o in options" :key="o.value">
          <button type="button" role="option" :aria-selected="o.value === model" @click="pick(o.value)">{{ o.label }}</button>
        </li>
      </ul>
    </Transition>
  </div>
</template>

<style scoped>
.fs { position: relative }
.trigger { display: grid; grid-template-columns: 1fr auto; column-gap: 14px; align-items: center; text-align: left;
  min-width: 120px; max-width: 280px; padding: 7px 14px; border-radius: 14px; color: #fff;
  background: #ffffff1f; border: 1px solid #ffffff45; backdrop-filter: blur(8px); transition: background .2s }
.trigger:hover, .trigger.open { background: #ffffff38 }
.trigger small { grid-column: 1; font-size: 11px; color: #dbe4ff }
.trigger span { grid-column: 1; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
.trigger svg { grid-column: 2; grid-row: 1 / 3; width: 12px; fill: none; stroke: #fff; stroke-width: 2; transition: transform .2s }
.trigger.open svg { transform: rotate(180deg) }
ul { position: absolute; top: calc(100% + 8px); right: 0; min-width: 100%; width: max-content; max-height: 320px; overflow: auto;
  list-style: none; padding: 6px; border-radius: 14px; background: var(--surface); color: var(--ink);
  box-shadow: 0 16px 40px -12px #14225c80; z-index: 10 }
li button { display: block; width: 100%; text-align: left; padding: 8px 12px; border-radius: 9px; white-space: nowrap }
li button:hover, li button:focus-visible { background: #2a55c41f; outline: none }
li button[aria-selected=true] { background: linear-gradient(120deg, #2a55c4, #0f8f9e); color: #fff; font-weight: 600 }
.pop-enter-active, .pop-leave-active { transition: opacity .15s, transform .15s }
.pop-enter-from, .pop-leave-to { opacity: 0; transform: translateY(-6px) }
@media (max-width: 860px) { ul { left: 0; right: auto; max-width: calc(100vw - 48px) } li button { white-space: normal } }
</style>
