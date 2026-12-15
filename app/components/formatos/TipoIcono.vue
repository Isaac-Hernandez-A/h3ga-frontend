<script setup lang="ts">
import type { TipoFormato } from '~/types/formato-institucional'
import { iconoTipo } from '~/utils/formatos-presentacion'

defineProps<{ tipo: TipoFormato }>()
</script>

<template>
  <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-profundo-500" :class="tipo === 'pdf' ? 'bg-[#ffdf57]' : tipo === 'word' ? 'bg-[#c5eff2]' : 'bg-[#dfe8e8]'">
    <UIcon :name="iconoTipo(tipo)" class="size-5" />
  </span>
</template>
