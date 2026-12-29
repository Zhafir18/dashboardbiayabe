<script setup>
import { gelap as dark, gantiTema as toggle } from '../tema'
</script>

<template>
  <button type="button" class="theme" :aria-label="dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'"
    :title="dark ? 'Mode terang' : 'Mode gelap'" @click="toggle">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <template v-if="dark">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </template>
      <path v-else d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />
    </svg>
  </button>
</template>

<style scoped>
.theme { width: 48px; align-self: stretch; min-height: 48px; display: grid; place-content: center; border-radius: 14px;
  color: #fff; background: #ffffff1f; border: 1px solid #ffffff45; transition: background .2s }
.theme:hover { background: #ffffff38 }
svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round }
</style>
