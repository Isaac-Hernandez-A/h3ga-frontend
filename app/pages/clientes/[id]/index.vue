<script setup lang="ts">
import { puede } from '~/utils/permisos'
import { menuPara } from '~/utils/menu'
import { puedeVerGestionDocumental } from '~/utils/permisos-gestion'
import { useGestionSessionStore } from '~/stores/gestion-session'

definePageMeta({ titulo: 'Expediente del cliente' })

const id = String(useRoute().params.id)
const expediente = useExpediente(id)
const sesion = useSessionStore()
// El Asesor ya no ve "Auxiliares autorizados" aquí: autoriza desde Gestión Auxiliar (/gestion-auxiliar). El Supervisor
// la sigue viendo, solo en lectura (autorizar es acción exclusiva del Asesor). El componente y el composable siguen intactos.
const verAuxiliares = computed(() => (sesion.usuario ? sesion.usuario.rol !== 'asesor' && puede(sesion.usuario.rol, 'auxiliares.ver') : false))
const gestion = useGestionSessionStore()
// El enlace a los envíos documentales solo aparece si el rol tiene Gestión Documental y la entrada existe en el menú actual.
const verEnviosDocumentales = computed(() =>
  !!sesion.usuario
  && puedeVerGestionDocumental(gestion.rol)
  && menuPara(sesion.usuario.rol).some(entrada => entrada.ruta === '/gestion-documental'),
)
const verF0 = computed(() => (sesion.usuario ? puede(sesion.usuario.rol, 'f0.ver') : false))
const { cliente, etapas, estatus, catalogos, usuarios, eventos, avisos, documentos, cargando, estado, asesorNombre, cargar, recargarEtapas } = expediente
</script>

<template>
  <section class="space-y-5">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <NuxtLink
        to="/clientes"
        data-accion="regresar"
        class="inline-flex items-center gap-2 font-medium text-profundo-700 hover:underline"
      >
        <UIcon
          name="i-lucide-undo-2"
          class="size-5"
        />
        Regresar
      </NuxtLink>
      <div
        v-if="cliente"
        class="flex flex-wrap items-center gap-3"
      >
        <UButton
          v-if="verF0"
          :to="`/clientes/${id}/f0`"
          data-accion="ver-f0"
          icon="i-lucide-clipboard-pen-line"
          size="lg"
          class="bg-profundo-500 font-medium text-white shadow-md hover:bg-profundo-600"
        >
          Diagnóstico inicial (F0)
        </UButton>
        <UButton
          :to="`/clientes/${id}/archivos`"
          data-accion="ver-archivos"
          color="neutral"
          variant="outline"
          icon="i-lucide-folder"
          size="lg"
          class="bg-white font-medium shadow-md"
        >
          Ver archivos
        </UButton>
        <UButton
          v-if="verEnviosDocumentales"
          :to="`/gestion-documental/${id}`"
          data-accion="ver-envios-documentales"
          color="neutral"
          variant="outline"
          icon="i-lucide-folder-open"
          size="lg"
          class="bg-white font-medium shadow-md"
        >
          Ver envíos documentales
        </UButton>
      </div>
    </div>

    <p
      v-if="cliente"
      data-aclaracion-documentos
      class="rounded-lg bg-white px-4 py-3 text-sm text-neutral-600 shadow-sm"
    >
      Aquí ves el expediente y los documentos del cliente, con su folio y estatus. Los envíos de documentos por tarea del asesor se consultan en Gestión Documental.
    </p>

    <p
      v-if="cargando"
      class="py-16 text-center text-neutral-500"
      role="status"
    >
      Cargando el expediente…
    </p>

    <div
      v-else-if="estado === 'no-encontrado'"
      class="rounded-2xl bg-white p-10 text-center shadow-sm"
    >
      <h2 class="font-display text-2xl font-semibold text-profundo-900">
        Cliente no encontrado
      </h2>
      <p class="mt-2 text-neutral-600">
        El cliente no existe o no tienes acceso a su expediente.
      </p>
    </div>

    <div
      v-else-if="estado === 'fallo'"
      class="rounded-2xl bg-white p-10 text-center shadow-sm"
      role="alert"
    >
      <p class="text-red-700">
        No se pudo cargar el expediente.
      </p>
      <UButton
        class="mt-3"
        color="neutral"
        variant="outline"
        data-accion="reintentar"
        @click="cargar"
      >
        Reintentar
      </UButton>
    </div>

    <div
      v-else-if="cliente"
      class="grid items-start gap-5 xl:grid-cols-[minmax(360px,440px)_1fr]"
    >
      <div class="space-y-5">
        <ClientePerfil
          :cliente="cliente"
          :etapas="etapas?.etapas ?? []"
          :estatus="estatus"
          :catalogos="catalogos"
          :asesor-nombre="asesorNombre"
          :eventos="eventos"
        />
        <AuxiliaresAutorizados
          v-if="verAuxiliares"
          :cliente-id="id"
        />
      </div>
      <SeguimientoTramite
        :cliente-id="id"
        :etapas="etapas"
        :estatus="estatus"
        :eventos="eventos"
        :avisos="avisos"
        :documentos="documentos"
        :usuarios="usuarios"
        @actualizar="recargarEtapas"
      />
    </div>
  </section>
</template>
