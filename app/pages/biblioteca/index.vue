<script setup lang="ts">
import type { FormatoInstitucional, TipoFormato } from '~/types/formato-institucional'
import { fechaFormato, urlInstitucionalSegura } from '~/utils/formatos-presentacion'
import { useCatalogoFormatos } from '~/composables/useCatalogoFormatos'
import { useFormatosApi } from '~/composables/useFormatosApi'
import { mensajeErrorFormatos } from '~/utils/formatos-error'

definePageMeta({ titulo: 'Biblioteca' })
const catalogo = useCatalogoFormatos(true)
const api = useFormatosApi()
const toast = useToast()
const modalDetalle = ref(false)
const seleccionado = ref<FormatoInstitucional | null>(null)
const categorias: { tipo: TipoFormato | '', etiqueta: string, icono: string }[] = [
  { tipo: '', etiqueta: 'Todos', icono: '' },
  { tipo: 'word', etiqueta: 'Word', icono: 'i-lucide-file-text' },
  { tipo: 'pdf', etiqueta: 'PDF', icono: 'i-lucide-file-type-2' },
  { tipo: 'enlace', etiqueta: 'Enlace', icono: 'i-lucide-link' },
]
function contar(tipo: TipoFormato | '') { return catalogo.conteos.value[tipo || 'todos'] }
function detalle(formato: FormatoInstitucional) { seleccionado.value = formato; modalDetalle.value = true }
const hayFiltros = computed(() => !!(catalogo.busqueda.value || catalogo.tipo.value || catalogo.dependenciaId.value || catalogo.desde.value || catalogo.hasta.value || catalogo.soloNuevos.value))
async function descargar(formato: FormatoInstitucional) {
  try { await api.descargar(formato.id, formato.archivoNombre ?? `formato-${formato.id}`) }
  catch (e) { toast.add({ title: 'No se pudo descargar el formato', description: mensajeErrorFormatos(e, 'Inténtalo de nuevo.'), color: 'error' }) }
}
function abrirEnlace(formato: FormatoInstitucional) {
  const url = urlInstitucionalSegura(formato.url)
  if (!url) { toast.add({ title: 'Enlace institucional no válido', color: 'error' }); return }
  window.open(url, '_blank', 'noopener,noreferrer')
}
</script>

<template>
  <section class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-4"><p class="max-w-3xl text-sm text-neutral-600">Consulta y descarga los formatos y plantillas externos de instituciones y servicios cargados por Supervisión operativa. Usa los filtros para encontrar rápidamente el documento que necesitas.</p><UButton icon="i-lucide-refresh-cw" class="bg-profundo-500 text-white" @click="catalogo.refrescar">Refrescar</UButton></div>

    <FormatosCatalogoFiltros v-model:busqueda="catalogo.busqueda.value" v-model:tipo="catalogo.tipo.value" v-model:orden="catalogo.orden.value" v-model:desde="catalogo.desde.value" v-model:hasta="catalogo.hasta.value" v-model:solo-nuevos="catalogo.soloNuevos.value" v-model:dependencia-id="catalogo.dependenciaId.value" :dependencias="catalogo.dependencias.value" :estado-dependencias="catalogo.estadoDependencias.value" :error-dependencias="catalogo.errorDependencias.value" :mostrados="catalogo.registros.value.length" :total="catalogo.total.value" biblioteca @limpiar="catalogo.limpiar" @reintentar-dependencias="catalogo.cargarDependencias" />

    <div v-if="catalogo.estado.value === 'loading'" role="status" class="flex min-h-[540px] items-center justify-center bg-white text-neutral-600"><UIcon name="i-lucide-loader-circle" class="mr-2 size-5 animate-spin" /> Cargando biblioteca…</div>
    <div v-else-if="catalogo.estado.value === 'error'" role="alert" class="flex min-h-[540px] flex-col items-center justify-center gap-3 bg-white text-neutral-600"><UIcon name="i-lucide-circle-alert" class="size-10 text-red-600" /><p>{{ catalogo.error.value }}</p><UButton color="neutral" variant="outline" @click="catalogo.refrescar">Reintentar</UButton></div>
    <FormatosEstadoVacio v-else-if="catalogo.registros.value.length === 0" biblioteca :filtrado="hayFiltros" @accion="catalogo.refrescar" />
    <template v-else>
      <div class="flex flex-wrap gap-2"><button v-for="categoria in categorias" :key="categoria.etiqueta" type="button" class="inline-flex items-center gap-2 rounded-full border border-profundo-200 px-4 py-2 text-sm text-profundo-500" :class="catalogo.tipo.value === categoria.tipo ? 'bg-profundo-500 text-white' : 'bg-white'" @click="catalogo.tipo.value = categoria.tipo"><UIcon v-if="categoria.icono" :name="categoria.icono" /><span>{{ categoria.etiqueta }}</span><span class="rounded-full bg-neutral-100 px-2 py-0.5 text-xs text-profundo-500">{{ contar(categoria.tipo) }}</span></button></div>
      <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <article v-for="formato in catalogo.registros.value" :key="formato.id" class="flex min-h-[225px] flex-col rounded-3xl bg-white p-4 text-profundo-900">
          <div class="flex items-start justify-between gap-2"><FormatosTipoIcono :tipo="formato.tipo" /><span v-if="formato.nuevo" class="rounded-full bg-[#c5eff2] px-3 py-1 text-xs font-semibold text-profundo-500">NUEVO</span></div>
          <h2 class="mt-3 line-clamp-2 text-base font-semibold">{{ formato.nombre }}</h2>
          <p class="mt-2 line-clamp-3 text-sm text-neutral-600">{{ formato.descripcion }}</p>
          <p class="mt-1 text-xs text-neutral-500">{{ formato.dependencia }}</p>
          <div class="mt-auto flex items-end justify-between gap-2 pt-4"><div><span class="block text-[10px] font-bold tracking-wide text-neutral-500">CREADO</span><strong class="text-sm">{{ fechaFormato(formato.creado) }}</strong></div><div class="flex gap-2"><button v-if="formato.tipo === 'pdf'" type="button" :aria-label="`Ver ${formato.nombre}`" class="flex size-9 items-center justify-center rounded-full border border-profundo-200 hover:bg-marca-50" @click="detalle(formato)"><UIcon name="i-lucide-eye" /></button><button type="button" :aria-label="`${formato.tipo === 'enlace' ? 'Abrir enlace' : 'Descargar'} ${formato.nombre}`" class="flex size-9 items-center justify-center rounded-full border border-profundo-200 hover:bg-marca-50" @click="formato.tipo === 'enlace' ? abrirEnlace(formato) : descargar(formato)"><UIcon :name="formato.tipo === 'enlace' ? 'i-lucide-external-link' : 'i-lucide-download'" /></button></div></div>
        </article>
      </div>
      <p v-if="catalogo.errorMas.value" role="alert" class="text-center text-sm text-red-700">{{ catalogo.errorMas.value }}</p>
      <nav v-if="catalogo.pagina.value < catalogo.totalPaginas.value" aria-label="Paginación de biblioteca" class="flex justify-center"><button type="button" class="rounded-lg border border-profundo-200 bg-white px-6 py-2 text-sm font-semibold text-profundo-500" :disabled="catalogo.cargandoMas.value" @click="catalogo.cambiarPagina(catalogo.pagina.value + 1)">{{ catalogo.cargandoMas.value ? 'Cargando…' : 'Cargar más' }} <span class="ml-1 font-normal text-neutral-600">({{ catalogo.total.value - catalogo.registros.value.length }} restantes)</span></button></nav>
    </template>
    <FormatosDetalleModal v-model:open="modalDetalle" :formato="seleccionado" :descargar="descargar" />
  </section>
</template>
