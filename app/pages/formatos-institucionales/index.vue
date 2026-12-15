<script setup lang="ts">
import type { DatosFormato, FormatoInstitucional } from '~/types/formato-institucional'
import { etiquetaTipo, fechaFormato, urlInstitucionalSegura } from '~/utils/formatos-presentacion'
import { useCatalogoFormatos } from '~/composables/useCatalogoFormatos'
import { useFormatosApi } from '~/composables/useFormatosApi'
import { mensajeErrorFormatos } from '~/utils/formatos-error'

definePageMeta({ titulo: 'Formatos institucionales' })
const catalogo = useCatalogoFormatos(false)
const api = useFormatosApi()
const toast = useToast()
const modalFormulario = ref(false)
const modalDetalle = ref(false)
const modalEliminar = ref(false)
const seleccionado = ref<FormatoInstitucional | null>(null)
const menuAbierto = ref<number | null>(null)
const eliminando = ref(false)
const errorEliminacion = ref('')
const hayFiltros = computed(() => !!(catalogo.busqueda.value || catalogo.tipo.value || catalogo.dependenciaId.value || catalogo.desde.value || catalogo.hasta.value))

function nuevo() { seleccionado.value = null; modalFormulario.value = true }
function editar(formato: FormatoInstitucional) { seleccionado.value = formato; menuAbierto.value = null; modalFormulario.value = true }
function detalle(formato: FormatoInstitucional) { seleccionado.value = formato; modalDetalle.value = true }
function eliminar(formato: FormatoInstitucional) { seleccionado.value = formato; menuAbierto.value = null; errorEliminacion.value = ''; modalEliminar.value = true }

async function guardar(datos: DatosFormato, id?: number) {
  if (id !== undefined) await api.actualizar(id, {
    nombre: datos.nombre,
    descripcion: datos.descripcion,
    ...(datos.dependencia_id !== seleccionado.value?.dependenciaId ? { dependencia_id: datos.dependencia_id } : {}),
    ...(datos.tipo_formato === 'enlace' ? { enlace_url: datos.enlace_url } : {}),
  })
  else if (datos.tipo_formato === 'enlace') await api.crearEnlace(datos)
  else await api.cargarArchivo(datos)
  toast.add({ title: id === undefined ? 'Formato registrado' : 'Formato actualizado', color: 'success' })
  await catalogo.refrescar()
}

async function confirmarEliminacion() {
  if (!seleccionado.value || eliminando.value) return
  eliminando.value = true
  errorEliminacion.value = ''
  try {
    await api.eliminar(seleccionado.value.id)
    modalEliminar.value = false
    toast.add({ title: 'Formato eliminado', color: 'success' })
    await catalogo.refrescar()
  }
  catch (e) { errorEliminacion.value = mensajeErrorFormatos(e, 'No se pudo eliminar el formato.') }
  finally { eliminando.value = false }
}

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
    <div class="flex flex-wrap items-center justify-between gap-4">
      <div><h2 class="font-display text-2xl font-semibold text-profundo-500">Administración de formatos institucionales</h2><p class="mt-1 max-w-3xl text-sm text-neutral-600">Registra, actualiza y elimina los formatos y plantillas externos de instituciones y servicios. Los formatos que cargues aquí estarán disponibles para consulta y descarga en la Biblioteca de recursos digitales.</p></div>
      <UButton icon="i-lucide-plus" class="bg-acento-500 text-profundo-700 hover:bg-acento-400" @click="nuevo">Añadir formato</UButton>
    </div>

    <FormatosCatalogoFiltros v-model:busqueda="catalogo.busqueda.value" v-model:tipo="catalogo.tipo.value" v-model:orden="catalogo.orden.value" v-model:desde="catalogo.desde.value" v-model:hasta="catalogo.hasta.value" v-model:dependencia-id="catalogo.dependenciaId.value" :dependencias="catalogo.dependencias.value" :estado-dependencias="catalogo.estadoDependencias.value" :error-dependencias="catalogo.errorDependencias.value" :mostrados="catalogo.registros.value.length" :total="catalogo.total.value" @limpiar="catalogo.limpiar" @reintentar-dependencias="catalogo.cargarDependencias" />

    <div v-if="catalogo.estado.value === 'loading'" role="status" class="flex min-h-[540px] items-center justify-center bg-white text-neutral-600"><UIcon name="i-lucide-loader-circle" class="mr-2 size-5 animate-spin" /> Cargando formatos…</div>
    <div v-else-if="catalogo.estado.value === 'error'" role="alert" class="flex min-h-[540px] flex-col items-center justify-center gap-3 bg-white text-neutral-600"><UIcon name="i-lucide-circle-alert" class="size-10 text-red-600" /><p>{{ catalogo.error.value }}</p><UButton color="neutral" variant="outline" @click="catalogo.refrescar">Reintentar</UButton></div>
    <FormatosEstadoVacio v-else-if="catalogo.registros.value.length === 0" :filtrado="hayFiltros" @accion="nuevo" />
    <div v-else class="overflow-hidden rounded-lg bg-white shadow-sm">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[1000px] table-fixed text-left text-sm text-profundo-700">
          <thead class="text-center border-b border-neutral-200 bg-neutral-50 text-profundo-500"><tr><th class="w-[20%] px-4 py-4 font-medium">Nombre</th><th class="w-[13%] px-4 py-4 font-medium">Fecha de creación</th><th class="w-[10%] px-4 py-4 font-medium">Dependencia</th><th class="w-[23%] px-4 py-4 font-medium">Descripción</th><th class="w-[8%] px-4 py-4 font-medium">Formato</th><th class="w-[21%] px-4 py-4 font-medium">Ver / Descargar</th><th class="w-[8%] px-2 py-4 font-medium">Acciones</th></tr></thead>
          <tbody>
            <tr v-for="formato in catalogo.registros.value" :key="formato.id" class="border-b border-neutral-200 last:border-b-0 even:bg-neutral-50/60">
              <td class="px-4 py-3"><div class="flex items-center gap-3"><FormatosTipoIcono :tipo="formato.tipo" /><span class="font-medium">{{ formato.nombre }}</span></div></td>
              <td class="px-4 py-3 text-xs">Creado el {{ fechaFormato(formato.creado) }}</td>
              <td class="px-4 py-3">{{ formato.dependencia }}</td>
              <td class="px-4 py-3 text-xs">{{ formato.descripcion }}</td>
              <td class="px-4 py-3"><span class="rounded-full px-2.5 py-1 text-xs font-semibold" :class="formato.tipo === 'pdf' ? 'bg-[#ffdf57]' : formato.tipo === 'word' ? 'bg-[#c5eff2]' : 'bg-[#e4ebeb] underline'">{{ etiquetaTipo(formato.tipo) }}</span></td>
              <td class="px-4 py-3"><div class="flex flex-wrap gap-2"><button v-if="formato.tipo === 'pdf'" type="button" class="rounded border border-profundo-300 px-2 py-1.5 text-xs hover:bg-marca-50" @click="detalle(formato)"><UIcon name="i-lucide-eye" class="mr-1" /> Ver documento</button><button type="button" class="rounded border border-profundo-300 px-2 py-1.5 text-xs hover:bg-marca-50" @click="formato.tipo === 'enlace' ? abrirEnlace(formato) : descargar(formato)"><UIcon :name="formato.tipo === 'enlace' ? 'i-lucide-external-link' : 'i-lucide-download'" class="mr-1" /> {{ formato.tipo === 'enlace' ? 'Abrir enlace' : 'Descargar' }}</button></div></td>
              <td class="relative px-2 py-3"><button type="button" class="rounded p-2 hover:bg-neutral-100" :aria-label="`Acciones de ${formato.nombre}`" @click="menuAbierto = menuAbierto === formato.id ? null : formato.id"><UIcon name="i-lucide-ellipsis-vertical" /></button><div v-if="menuAbierto === formato.id" class="absolute right-9 top-2 z-10 min-w-32 rounded-lg border border-neutral-200 bg-white p-1 shadow-lg"><button type="button" class="block w-full rounded px-3 py-2 text-left text-sm hover:bg-neutral-100" @click="editar(formato)">Editar</button><button type="button" class="block w-full rounded px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50" @click="eliminar(formato)">Eliminar</button></div></td>
            </tr>
          </tbody>
        </table>
      </div>
      <nav v-if="catalogo.totalPaginas.value > 1" aria-label="Paginación de formatos" class="flex items-center justify-center gap-2 border-t border-neutral-200 p-3 text-sm"><button type="button" :disabled="catalogo.pagina.value === 1" class="rounded border px-3 py-1 disabled:opacity-40" @click="catalogo.cambiarPagina(catalogo.pagina.value - 1)">‹</button><button v-for="numero in catalogo.totalPaginas.value" :key="numero" type="button" class="rounded border px-3 py-1" :class="catalogo.pagina.value === numero ? 'bg-marca-500 text-white' : ''" @click="catalogo.cambiarPagina(numero)">{{ numero }}</button><button type="button" :disabled="catalogo.pagina.value === catalogo.totalPaginas.value" class="rounded border px-3 py-1 disabled:opacity-40" @click="catalogo.cambiarPagina(catalogo.pagina.value + 1)">›</button></nav>
    </div>

    <FormatosFormatoModal v-model:open="modalFormulario" :formato="seleccionado" :dependencias="catalogo.dependencias.value" :estado-dependencias="catalogo.estadoDependencias.value" :error-dependencias="catalogo.errorDependencias.value" :recargar-dependencias="catalogo.cargarDependencias" :guardar="guardar" />
    <FormatosDetalleModal v-model:open="modalDetalle" :formato="seleccionado" :descargar="descargar" />
    <UModal v-model:open="modalEliminar" title="¿Eliminar formato?" :description="`Se dará de baja «${seleccionado?.nombre ?? 'este formato'}» de la Biblioteca.`"><template #body><p v-if="errorEliminacion" role="alert" class="text-sm text-red-700">{{ errorEliminacion }}</p></template><template #footer><div class="flex w-full justify-end gap-3"><UButton color="neutral" variant="outline" :disabled="eliminando" @click="modalEliminar = false">Cancelar</UButton><UButton color="error" :loading="eliminando" :disabled="eliminando" @click="confirmarEliminacion">Confirmar eliminación</UButton></div></template></UModal>
  </section>
</template>
