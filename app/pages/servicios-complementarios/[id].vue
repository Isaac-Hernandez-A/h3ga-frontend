<script setup lang="ts">
import type { Cliente, CatalogosCliente } from "~/types/cliente";
import { useClientes } from "~/composables/useClientes";
import type {
  CatalogosServicio,
  DetalleSolicitudServicio,
} from "~/types/servicios-complementarios";

import type {
  EtapasCliente,
  EstatusTramite,
  EventoAgenda
} from "~/types/expediente";
import { useServiciosComplementariosApi } from "~/composables/useServiciosComplementariosApi";
import {
  colorEstadoServicio,
  fechaCivilServicio,
  fechaServicio,
  mensajeErrorServicio,
  nombreClienteServicio,
  normalizarEstadoServicio,
} from "~/utils/servicios-complementarios";
import { useGestionSessionStore } from "~/stores/gestion-session";
import { ApiError } from "~/utils/api-error";
import DocumentosPanel from "~/components/servicios-complementarios/DocumentosPanel.vue";
import AgendaPanel from "~/components/servicios-complementarios/AgendaPanel.vue";
import ClientePerfil from "~/components/ClientePerfil.vue";

definePageMeta({ titulo: "Servicios complementarios" });
const route = useRoute();
const api = useServiciosComplementariosApi();
const sesion = useGestionSessionStore();
const toast = useToast();
const solicitud = ref<DetalleSolicitudServicio | null>(null);
const catalogos = ref<CatalogosServicio>({ servicios: [], estados: [] });
const cargandoDetalle = ref(true);
const cargandoCatalogos = ref(true);
const procesando = ref(false);
const errorDetalle = ref("");
const errorCatalogos = ref("");
const errorOperacion = ref("");
let turnoDetalle = 0;
const tab = ref("seguimiento");
const estadoEdicion = ref<number | null>(null);
const accionEdicion = ref("");
const fechaEdicion = ref("");
const observaciones = ref("");
const cambioAbierto = ref(false);
const bajaAbierta = ref(false);
const nuevoServicio = ref<number | null>(null);

const clientesApi = useClientes();

const datosClientePerfil = ref<Cliente | null>(null);
const catalogosCliente = ref<CatalogosCliente | null>(null);
  const apiGeneral = useApi();

const etapasCliente = ref<EtapasCliente | null>(null);
const estatusCliente = ref<EstatusTramite[]>([]);
const eventosCliente = ref<EventoAgenda[] | null>(null);
const errorPerfil = ref("");

const asesor = computed(() =>
  [
    sesion.usuario?.nombre,
    sesion.usuario?.apellido_paterno,
    sesion.usuario?.apellido_materno,
  ]
    .filter(Boolean)
    .join(" "),
);
const cancelada = computed(
  () =>
    normalizarEstadoServicio(solicitud.value?.estatus_tramite.nombre ?? "") ===
    "cancelado",
);
const tabs = [
  {
    label: "Seguimiento",
    value: "seguimiento",
    icon: "i-lucide-clipboard-list",
  },
  { label: "Documentos", value: "documentos", icon: "i-lucide-file-text" },
  { label: "Agenda", value: "agenda", icon: "i-lucide-calendar-days" },
  { label: "Historial", value: "historial", icon: "i-lucide-history" },
];
const acciones = [
  [
    {
      label: "Cambiar servicio",
      icon: "i-lucide-refresh-cw",
      onSelect: () => {
        cambioAbierto.value = true;
      },
    },
  ],
  [
    {
      label: "Dar de baja solicitud",
      icon: "i-lucide-circle-x",
      color: "error" as const,
      onSelect: () => {
        bajaAbierta.value = true;
      },
    },
  ],
];

function errorDe(error: unknown) {
  if (error instanceof ApiError && error.status === 401)
    void sesion.cerrarSesion();
  return mensajeErrorServicio(error);
}
function nombreEstado(id: number) {
  return (
    catalogos.value.estados.find((e) => e.id === id)?.nombre ??
    (solicitud.value?.estatus_id === id
      ? solicitud.value.estatus_tramite.nombre
      : `Estado ${id}`)
  );
}
function sincronizarFormulario(s: DetalleSolicitudServicio) {
  estadoEdicion.value = s.estatus_id;
  accionEdicion.value = s.accion_a_realizar ?? "";
  fechaEdicion.value = fechaCivilServicio(s.fecha_compromiso);
  observaciones.value = s.observaciones ?? "";
}

async function cargarDetalle() {
  const actual = ++turnoDetalle;
  const id = String(route.params.id ?? "");

  solicitud.value = null;
  datosClientePerfil.value = null;
  catalogosCliente.value = null;
  etapasCliente.value = null;
  estatusCliente.value = [];
  eventosCliente.value = null;

  cargandoDetalle.value = true;
  errorDetalle.value = "";
  errorPerfil.value = "";
  tab.value = "seguimiento";

  try {
    const resultado = await api.detalle(id);

    if (actual !== turnoDetalle) return;

    solicitud.value = resultado;
    sincronizarFormulario(resultado);

    try {
      const clienteId = resultado.clientes.id;
      const cliente = await clientesApi.obtener(clienteId);

      if (actual !== turnoDetalle) return;

      datosClientePerfil.value = cliente;

      const [catalogos, etapas, estatus, eventos] =
        await Promise.allSettled([
          clientesApi.catalogos(),
          apiGeneral.get<EtapasCliente>(
            `/clientes/${clienteId}/etapas`
          ),
          apiGeneral.get<EstatusTramite[]>(
            "/catalogos/estatus"
          ),
          apiGeneral.get<EventoAgenda[]>("/agenda")
        ]);

      if (actual !== turnoDetalle) return;

      if (catalogos.status === "fulfilled") {
        catalogosCliente.value = catalogos.value;
      }

      if (etapas.status === "fulfilled") {
        etapasCliente.value = etapas.value;
        console.log("Etapas del cliente:", etapasCliente.value);
      }

      if (estatus.status === "fulfilled") {
        estatusCliente.value = estatus.value;
      }

      if (eventos.status === "fulfilled") {
        eventosCliente.value = eventos.value;
      }

      if (
        [catalogos, etapas, estatus, eventos].some(
          resultado => resultado.status === "rejected"
        )
      ) {
        errorPerfil.value =
          "No se pudo cargar toda la información del perfil.";
      }

    } catch (error) {
      if (actual === turnoDetalle) {
        errorPerfil.value = errorDe(error);
      }
    }

  } catch (error) {
    if (actual === turnoDetalle) {
      errorDetalle.value = errorDe(error);
    }
  } finally {
    if (actual === turnoDetalle) {
      cargandoDetalle.value = false;
    }
  }
}

async function actualizarDetalle() {
  const actual = ++turnoDetalle;
  const id = String(route.params.id ?? "");
  const resultado = await api.detalle(id);
  if (actual === turnoDetalle) {
    solicitud.value = resultado;
    sincronizarFormulario(resultado);
  }
}
async function cargarCatalogos() {
  cargandoCatalogos.value = true;
  errorCatalogos.value = "";
  try {
    catalogos.value = await api.catalogos();
  } catch (error) {
    errorCatalogos.value = errorDe(error);
  } finally {
    cargandoCatalogos.value = false;
  }
}
async function guardar() {
  if (!solicitud.value || procesando.value || estadoEdicion.value === null)
    return;
  procesando.value = true;
  errorOperacion.value = "";
  try {
    await api.seguimiento(solicitud.value.id, {
      estatus_id: estadoEdicion.value,
      accion_a_realizar: accionEdicion.value || null,
      fecha_compromiso: fechaEdicion.value || null,
      observaciones: observaciones.value || null,
    });
    await actualizarDetalle();
    toast.add({ title: "Seguimiento guardado", color: "success" });
  } catch (error) {
    errorOperacion.value = errorDe(error);
  } finally {
    procesando.value = false;
  }
}
async function confirmarCambio() {
  if (!solicitud.value || procesando.value) return;
  if (
    nuevoServicio.value === null ||
    nuevoServicio.value === solicitud.value.servicio_id
  ) {
    errorOperacion.value = "Selecciona un servicio diferente.";
    return;
  }
  procesando.value = true;
  errorOperacion.value = "";
  try {
    await api.cambiarServicio(solicitud.value.id, nuevoServicio.value);
    await actualizarDetalle();
    cambioAbierto.value = false;
    nuevoServicio.value = null;
    toast.add({ title: "Servicio cambiado", color: "success" });
  } catch (error) {
    errorOperacion.value = errorDe(error);
  } finally {
    procesando.value = false;
  }
}
async function confirmarBaja() {
  if (!solicitud.value || procesando.value) return;
  procesando.value = true;
  errorOperacion.value = "";
  try {
    await api.baja(solicitud.value.id);
    await actualizarDetalle();
    bajaAbierta.value = false;
    toast.add({ title: "Solicitud dada de baja", color: "success" });
  } catch (error) {
    errorOperacion.value = errorDe(error);
  } finally {
    procesando.value = false;
  }
}

watch(
  () => route.params.id,
  () => {
    void cargarDetalle();
  },
  { immediate: true },
);
onMounted(() => {
  void cargarCatalogos();
});
</script>

<template>
  <section class="space-y-6 text-profundo-500">
    <div>
      <UButton
        to="/servicios-complementarios"
        icon="i-lucide-arrow-left"
        color="neutral"
        variant="link"
        >Regresar al listado</UButton
      >
    </div>
    <div v-if="cargandoDetalle" role="status" class="space-y-4">
      <USkeleton class="h-48 w-full" /><USkeleton class="h-56 w-full" />
    </div>
    <UAlert
      v-else-if="errorDetalle || !solicitud"
      color="error"
      title="No se pudo mostrar la solicitud"
      :description="errorDetalle || 'Solicitud no encontrada.'"
      ><template #actions
        ><UButton color="error" variant="outline" @click="cargarDetalle"
          >Reintentar</UButton
        ></template
      ></UAlert
    >
    <template v-else>
      <div class="grid grid-cols-1 items-start gap-6 desktop:grid-cols-12">
        <div class="min-w-0 desktop:col-span-4">
          <ClientePerfil
            v-if="datosClientePerfil"
            :cliente="datosClientePerfil"
            :etapas="etapasCliente?.etapas ?? []"
            :estatus="estatusCliente"
            :catalogos="catalogosCliente"
            :asesor-nombre="asesor"
            :eventos="eventosCliente"
          />

          <UAlert
            v-if="errorPerfil"
            color="error"
            title="No se pudo cargar el perfil completo"
            :description="errorPerfil"
          />
        </div>
        <div class="min-w-0 space-y-6 desktop:col-span-8">
          <UCard
            ><div class="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p
                  class="text-xs font-medium uppercase tracking-wide text-marca-700"
                >
                  Solicitud de servicio complementario
                </p>
                <p class="mt-1 text-neutral-600">
                  {{ solicitud.servicios.nombre }}
                </p>
              </div>
              <UDropdownMenu :items="acciones"
                ><UButton
                  icon="i-lucide-ellipsis-vertical"
                  color="neutral"
                  variant="outline"
                  aria-label="Acciones de la solicitud"
                  >Acciones</UButton
                ></UDropdownMenu
              >
            </div>
            <USeparator class="my-5" />
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <p class="text-sm text-neutral-600">Estado actual</p>
                <UBadge
                  class="mt-1"
                  :color="colorEstadoServicio(solicitud.estatus_tramite.nombre)"
                  variant="subtle"
                  >{{ solicitud.estatus_tramite.nombre }}</UBadge
                >
              </div>
              <div>
                <p class="text-sm text-neutral-600">Fecha de registro</p>
                <p class="mt-1 font-medium">
                  {{ fechaServicio(solicitud.creado_el) }}
                </p>
              </div>
            </div>
            <div class="mt-5">
              <div class="mb-2 flex justify-between text-sm">
                <span>Avance del seguimiento</span
                ><strong>{{ solicitud.avance_porcentaje }}%</strong>
              </div>
              <UProgress
                :model-value="solicitud.avance_porcentaje"
                :max="100"
              />
            </div>
          </UCard>
          <UTabs v-model="tab" :items="tabs" class="w-full" />
          <UAlert
            v-if="errorCatalogos"
            color="error"
            title="No se pudieron cargar los estados"
            :description="errorCatalogos"
            ><template #actions
              ><UButton color="error" variant="outline" @click="cargarCatalogos"
                >Reintentar</UButton
              ></template
            ></UAlert
          >
          <UCard v-if="tab === 'seguimiento'"
            ><h3 class="font-display text-lg font-semibold">Seguimiento</h3>
            <p class="mb-5 text-sm text-neutral-600">
              Actualiza el estado y registra observaciones del trámite.
            </p>
            <UForm
              :state="{
                estadoEdicion,
                accionEdicion,
                fechaEdicion,
                observaciones,
              }"
              class="space-y-5"
              @submit="guardar"
              ><div class="grid gap-4 md:grid-cols-2">
                <UFormField label="Estado de seguimiento"
                  ><USelect
                    v-model="estadoEdicion"
                    :items="
                      catalogos.estados.map((e) => ({
                        label: e.nombre,
                        value: e.id,
                      }))
                    "
                    :disabled="cancelada || cargandoCatalogos || procesando"
                    class="w-full" /></UFormField
                ><UFormField label="Servicio complementario"
                  ><UInput
                    :model-value="solicitud.servicios.nombre"
                    disabled
                    class="w-full" /></UFormField
                ><UFormField label="Acción a realizar"
                  ><UInput
                    v-model="accionEdicion"
                    :disabled="cancelada || procesando"
                    class="w-full" /></UFormField
                ><UFormField label="Fecha compromiso"
                  ><UInput
                    v-model="fechaEdicion"
                    type="date"
                    :disabled="cancelada || procesando"
                    class="w-full"
                /></UFormField>
              </div>
              <UFormField label="Observaciones"
                ><UTextarea
                  v-model="observaciones"
                  :rows="4"
                  :disabled="cancelada || procesando"
                  class="w-full"
              /></UFormField>
              <div class="flex flex-wrap items-center gap-3">
                <UButton
                  type="submit"
                  icon="i-lucide-save"
                  :loading="procesando"
                  :disabled="
                    cancelada ||
                    procesando ||
                    cargandoCatalogos ||
                    !!errorCatalogos
                  "
                  >Guardar cambios</UButton
                >
              </div>
              <p
                v-if="errorOperacion"
                role="alert"
                class="text-sm text-red-700"
              >
                {{ errorOperacion }}
              </p></UForm
            ></UCard
          >
          <DocumentosPanel
            v-else-if="tab === 'documentos'"
            :key="solicitud.id"
            :solicitud="solicitud"
            :cliente-nombre="nombreClienteServicio(solicitud.clientes)"
          />
          <AgendaPanel
            v-else-if="tab === 'agenda'"
            :key="solicitud.id"
            :solicitud="solicitud"
          />
          <UCard v-else-if="tab === 'historial'"
            ><h3 class="font-display text-lg font-semibold">
              Historial de seguimiento
            </h3>
            <div v-if="solicitud.historial.length" class="mt-5 space-y-4">
              <div
                v-for="cambio in solicitud.historial"
                :key="cambio.id"
                class="flex gap-3 border-l-2 border-marca-500 pl-4"
              >
                <UIcon
                  name="i-lucide-history"
                  class="mt-1 size-5 text-marca-700"
                />
                <div>
                  <UBadge
                    :color="
                      colorEstadoServicio(nombreEstado(cambio.estatus_nuevo_id))
                    "
                    variant="subtle"
                    >{{ nombreEstado(cambio.estatus_nuevo_id) }}</UBadge
                  >
                  <p class="mt-1 text-sm text-neutral-600">
                    {{ fechaServicio(cambio.fecha_cambio) }}
                  </p>
                  <p v-if="cambio.observaciones" class="text-sm">
                    {{ cambio.observaciones }}
                  </p>
                </div>
              </div>
            </div>
            <p v-else class="py-10 text-center text-neutral-600">
              Aún no hay cambios registrados.
            </p></UCard
          >
        </div>
      </div>
      <UModal
        v-model:open="cambioAbierto"
        title="Cambiar servicio"
        description="El seguimiento se reiniciará en Por iniciar (10%). Los documentos permanecerán vinculados."
        ><template #body
          ><UForm
            :state="{ nuevoServicio }"
            class="space-y-4"
            @submit="confirmarCambio"
            ><UFormField label="Cliente relacionado"
              ><UInput
                :model-value="nombreClienteServicio(solicitud.clientes)"
                icon="i-lucide-user"
                disabled
                class="w-full" /></UFormField
            ><UFormField label="Servicio actual"
              ><UInput
                :model-value="solicitud.servicios.nombre"
                disabled
                class="w-full" /></UFormField
            ><UFormField label="Nuevo servicio" required
              ><USelect
                v-model="nuevoServicio"
                :items="
                  catalogos.servicios
                    .filter((s) => s.id !== solicitud?.servicio_id)
                    .map((s) => ({ label: s.nombre, value: s.id }))
                "
                placeholder="Selecciona un servicio"
                class="w-full" /></UFormField
            ><UAlert
              color="warning"
              title="El seguimiento volverá a Por iniciar"
              description="Los documentos relacionados se conservarán."
            />
            <p v-if="errorOperacion" role="alert" class="text-sm text-red-700">
              {{ errorOperacion }}
            </p>
            <div class="flex justify-end gap-3">
              <UButton
                color="neutral"
                variant="outline"
                :disabled="procesando"
                @click="cambioAbierto = false"
                >Cancelar</UButton
              ><UButton
                type="submit"
                :loading="procesando"
                :disabled="procesando || cargandoCatalogos"
                >Confirmar cambio</UButton
              >
            </div></UForm
          ></template
        ></UModal
      >
      <UModal
        v-model:open="bajaAbierta"
        title="Dar de baja solicitud"
        description="La solicitud seguirá visible en el listado con estado Cancelado."
        ><template #body
          ><p>
            ¿Dar de baja la solicitud de
            <strong>{{ nombreClienteServicio(solicitud.clientes) }}</strong>
            para <strong>{{ solicitud.servicios.nombre }}</strong
            >?
          </p>
          <p
            v-if="errorOperacion"
            role="alert"
            class="mt-3 text-sm text-red-700"
          >
            {{ errorOperacion }}
          </p></template
        ><template #footer
          ><div class="flex w-full justify-end gap-3">
            <UButton
              color="neutral"
              variant="outline"
              :disabled="procesando"
              @click="bajaAbierta = false"
              >Cancelar</UButton
            ><UButton
              color="error"
              :loading="procesando"
              :disabled="procesando"
              @click="confirmarBaja"
              >Confirmar baja</UButton
            >
          </div></template
        ></UModal
      >
    </template>
  </section>
</template>
