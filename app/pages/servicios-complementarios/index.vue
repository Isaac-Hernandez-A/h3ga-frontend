<script setup lang="ts">
import type { CatalogosServicio, ClienteServicio, SolicitudServicio } from '~/types/servicios-complementarios'
import { useServiciosComplementariosApi } from '~/composables/useServiciosComplementariosApi'
import { colorEstadoServicio, fechaServicio, mensajeErrorServicio, nombreClienteServicio, normalizarEstadoServicio } from '~/utils/servicios-complementarios'
import { useGestionSessionStore } from '~/stores/gestion-session'
import { ApiError } from '~/utils/api-error'
import SolicitudModal from '~/components/servicios-complementarios/SolicitudModal.vue'
import PersonalizadoModal from '~/components/servicios-complementarios/PersonalizadoModal.vue'

definePageMeta({ titulo: 'Servicios complementarios' })
const api = useServiciosComplementariosApi()
const sesion = useGestionSessionStore()
const toast = useToast()
const catalogos = ref<CatalogosServicio>({ servicios: [], estados: [] })
const solicitudes = ref<SolicitudServicio[]>([])
const clientes = ref<ClienteServicio[]>([])
const total = ref(0)
const totalGeneral = ref<number | null>(null)
const porIniciar = ref<number | null>(null)
const enProceso = ref<number | null>(null)
const finalizadas = ref<number | null>(null)
const busqueda = ref('')
const servicioFiltro = ref<number | 'todos'>('todos')
const estadoFiltro = ref<number | 'todos'>('todos')
const pagina = ref(1)
const cargandoCatalogos = ref(true)
const cargandoLista = ref(false)
const cargandoClientes = ref(false)
const procesando = ref(false)
const errorCatalogos = ref('')
const errorLista = ref('')
const errorClientes = ref('')
const errorModal = ref('')
const nuevaAbierta = ref(false)
const personalizadoAbierto = ref(false)
const clienteInicial = ref('')
let solicitudLista = 0
let solicitudClientes = 0
let temporizador: ReturnType<typeof setTimeout> | undefined

const columnas = [
  { accessorKey: 'clientes', header: 'Cliente' }, { accessorKey: 'servicios', header: 'Servicio complementario' },
  { accessorKey: 'estatus_tramite', header: 'Estado de seguimiento' }, { accessorKey: 'avance_porcentaje', header: 'Avance' },
  { accessorKey: 'creado_el', header: 'Fecha de registro' }, { id: 'acciones', header: 'Acciones' },
]
const indicadores = computed(() => [
  { titulo: 'Total de solicitudes', valor: totalGeneral.value, icono: 'i-lucide-clipboard-list' },
  { titulo: 'Por iniciar', valor: porIniciar.value, icono: 'i-lucide-circle-play' },
  { titulo: 'En proceso', valor: enProceso.value, icono: 'i-lucide-loader-circle' },
  { titulo: 'Finalizadas', valor: finalizadas.value, icono: 'i-lucide-circle-check' },
])

function errorDe(error: unknown) {
  if (error instanceof ApiError && error.status === 401) void sesion.cerrarSesion()
  return mensajeErrorServicio(error)
}

async function cargarCatalogos() {
  cargandoCatalogos.value = true
  errorCatalogos.value = ''

  try {
    catalogos.value = await api.catalogos()

    console.log('Catálogos recibidos:', catalogos.value)
    console.log('Servicios recibidos:', catalogos.value.servicios)
    console.log('Estados recibidos:', catalogos.value.estados)

    await Promise.all([
      cargarListado(),
      cargarIndicadores()
    ])
  }
  catch (error) {
    console.error('Error al cargar catálogos:', error)
    errorCatalogos.value = errorDe(error)
  }
  finally {
    cargandoCatalogos.value = false
  }
}

async function cargarListado() {
  const actual = ++solicitudLista
  cargandoLista.value = true; errorLista.value = ''
  try {
    const resultado = await api.solicitudes({ page: pagina.value, limit: 5, q: busqueda.value.trim() || undefined, servicio_id: servicioFiltro.value === 'todos' ? undefined : servicioFiltro.value, estatus_id: estadoFiltro.value === 'todos' ? undefined : estadoFiltro.value })
    if (actual === solicitudLista) { solicitudes.value = resultado.data; total.value = resultado.pagination.total }
  }
  catch (error) { if (actual === solicitudLista) errorLista.value = errorDe(error) }
  finally { if (actual === solicitudLista) cargandoLista.value = false }
}
async function cargarIndicadores() {
  try {
    const estados = catalogos.value.estados
    const buscar = (nombre: string) => estados.find(e => normalizarEstadoServicio(e.nombre) === nombre)?.id
    const consulta = (id?: number) => id === undefined ? Promise.resolve(0) : api.solicitudes({ page: 1, limit: 1, estatus_id: id }).then(r => r.pagination.total)
    const [todos, inicio, cliente, asesor, instituto, fin] = await Promise.all([
      api.solicitudes({ page: 1, limit: 1 }).then(r => r.pagination.total),
      consulta(buscar('por iniciar')), consulta(buscar('en proceso cliente')),
      consulta(buscar('en proceso asesor')), consulta(buscar('en proceso instituto')),
      consulta(buscar('finalizado')),
    ])
    totalGeneral.value = todos; porIniciar.value = inicio; enProceso.value = cliente + asesor + instituto; finalizadas.value = fin
  }
  catch (error) { errorDe(error) }
}
async function cargarClientes(q = '') {
  const actual = ++solicitudClientes
  cargandoClientes.value = true; errorClientes.value = ''
  try {
    const resultado = await api.clientesDisponibles({ page: 1, limit: 100, q: q.trim() || undefined })
    if (actual === solicitudClientes) clientes.value = resultado.data
  }
  catch (error) { if (actual === solicitudClientes) errorClientes.value = errorDe(error) }
  finally { if (actual === solicitudClientes) cargandoClientes.value = false }
}
function programarClientes(q: string) {
  if (temporizador) clearTimeout(temporizador)
  temporizador = setTimeout(() => { void cargarClientes(q) }, 250)
}
function limpiar() { busqueda.value = ''; servicioFiltro.value = 'todos'; estadoFiltro.value = 'todos' }
async function registrar(clienteId: string, servicioId: number) {
  if (procesando.value) return
  procesando.value = true; errorModal.value = ''
  try {
    const creada = await api.crear({ cliente_id: clienteId, servicio_id: servicioId })
    nuevaAbierta.value = false
    toast.add({ title: 'Solicitud registrada', color: 'success' })
    await navigateTo(`/servicios-complementarios/${creada.id}`)
  }
  catch (error) { errorModal.value = errorDe(error) }
  finally { procesando.value = false }
}
async function registrarPersonalizado(nombre: string, descripcion: string, clienteId: string) {
  if (procesando.value) return
  procesando.value = true; errorModal.value = ''
  try {
    const creada = await api.crearPersonalizado({ cliente_id: clienteId, nombre, descripcion })
    personalizadoAbierto.value = false
    toast.add({ title: 'Servicio y solicitud registrados', color: 'success' })
    await navigateTo(`/servicios-complementarios/${creada.id}`)
  }
  catch (error) { errorModal.value = errorDe(error) }
  finally { procesando.value = false }
}

watch([busqueda, servicioFiltro, estadoFiltro], () => { pagina.value = 1; if (temporizador) clearTimeout(temporizador); temporizador = setTimeout(() => { void cargarListado() }, 250) })
watch(pagina, () => { void cargarListado() })
watch(nuevaAbierta, open => { if (open) { errorModal.value = ''; void cargarClientes() } })
onMounted(() => { void cargarCatalogos() })
onUnmounted(() => { if (temporizador) clearTimeout(temporizador) })
</script>

<template>
  <section class="space-y-6 text-profundo-500">
    <div class="flex flex-wrap items-start justify-between gap-4"><div><h2 class="font-display text-2xl font-semibold">Servicios complementarios</h2><p class="mt-1 text-sm text-neutral-600">Consulta y da seguimiento a las solicitudes de tus clientes.</p></div><UButton icon="i-lucide-plus" class="bg-acento-500 text-profundo-700 hover:bg-acento-400" :disabled="cargandoCatalogos || !!errorCatalogos" @click="nuevaAbierta = true">Nueva solicitud</UButton></div>
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><UCard v-for="item in indicadores" :key="item.titulo"><div class="flex items-center gap-3"><UIcon :name="item.icono" class="size-6 text-marca-700" /><div><p class="text-sm text-neutral-600">{{ item.titulo }}</p><p class="font-display text-2xl font-semibold">{{ item.valor ?? '—' }}</p></div></div></UCard></div>
    <UAlert v-if="errorCatalogos" color="error" title="No se pudieron cargar los catálogos" :description="errorCatalogos"><template #actions><UButton color="error" variant="outline" @click="cargarCatalogos">Reintentar</UButton></template></UAlert>
    <UCard><div class="grid gap-4 md:grid-cols-3"><UFormField label="Buscar cliente"><UInput v-model="busqueda" icon="i-lucide-search" placeholder="Nombre del cliente" class="w-full" /></UFormField><UFormField label="Servicio"><USelect v-model="servicioFiltro" :items="[{ label: 'Todos los servicios', value: 'todos' }, ...catalogos.servicios.map(s => ({ label: s.nombre, value: s.id }))]" class="w-full" /></UFormField><UFormField label="Estado"><USelect v-model="estadoFiltro" :items="[{ label: 'Todos los estados', value: 'todos' }, ...catalogos.estados.map(e => ({ label: e.nombre, value: e.id }))]" class="w-full" /></UFormField></div><div class="mt-3 flex items-center justify-between text-sm text-neutral-600"><span>{{ total }} solicitudes encontradas</span><UButton variant="link" color="neutral" @click="limpiar">Limpiar filtros</UButton></div></UCard>
    <UCard>
      <div v-if="cargandoCatalogos || cargandoLista" role="status" class="space-y-3"><USkeleton v-for="i in 4" :key="i" class="h-12 w-full" /></div>
      <UAlert v-else-if="errorLista" color="error" title="No se pudieron mostrar las solicitudes" :description="errorLista"><template #actions><UButton color="error" variant="outline" @click="cargarListado">Reintentar</UButton></template></UAlert>
      <template v-else><div v-if="solicitudes.length" class="overflow-x-auto"><UTable :data="solicitudes" :columns="columnas" class="min-w-[850px]">
        <template #clientes-cell="{ row }">{{ nombreClienteServicio(row.original.clientes) }}</template>
        <template #servicios-cell="{ row }">{{ row.original.servicios.nombre }}</template>
        <template #estatus_tramite-cell="{ row }"><UBadge :color="colorEstadoServicio(row.original.estatus_tramite.nombre)" variant="subtle">{{ row.original.estatus_tramite.nombre }}</UBadge></template>
        <template #avance_porcentaje-cell="{ row }"><div class="min-w-24"><div class="mb-1 text-xs">{{ row.original.avance_porcentaje }}%</div><UProgress :model-value="row.original.avance_porcentaje" :max="100" /></div></template>
        <template #creado_el-cell="{ row }">{{ fechaServicio(row.original.creado_el) }}</template>
        <template #acciones-cell="{ row }"><UButton :to="`/servicios-complementarios/${row.original.id}`" icon="i-lucide-arrow-right" variant="outline" color="neutral">Ver detalle</UButton></template>
      </UTable></div><div v-else class="py-12 text-center"><UIcon name="i-lucide-clipboard-list" class="mx-auto size-10 text-neutral-400" /><p class="mt-2 text-neutral-600">No hay solicitudes para mostrar.</p><UButton v-if="!busqueda && servicioFiltro === 'todos' && estadoFiltro === 'todos'" class="mt-3" @click="nuevaAbierta = true">Nueva solicitud</UButton></div>
      <div v-if="total > 5" class="flex justify-center border-t border-neutral-200 pt-4"><UPagination v-model:page="pagina" :total="total" :items-per-page="5" /></div></template>
    </UCard>
    <SolicitudModal v-model:open="nuevaAbierta" :clientes="clientes" :servicios="catalogos.servicios" :procesando="procesando" :cargando-clientes="cargandoClientes" :error-externo="errorModal || errorClientes" @buscar="programarClientes" @registrar="registrar" @personalizado="id => { clienteInicial = id; errorModal = ''; personalizadoAbierto = true }" />
    <PersonalizadoModal v-model:open="personalizadoAbierto" :clientes="clientes" :cliente-inicial="clienteInicial" :procesando="procesando" :error-externo="errorModal || errorClientes" @registrar="registrarPersonalizado" />
  </section>
</template>
