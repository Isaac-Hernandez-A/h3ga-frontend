<script setup lang="ts">
import SeccionModalidad from "~/components/modalidades/Seccion.vue";
import ModalidadesPerfil from "~/components/modalidades/ModalidadesPerfil.vue";
import SubirDocumento from "~/components/modalidades/SubirDocumento.vue";
import {
  nombresModalidad,
  abreviaturasModalidad,
} from "~/components/modalidades/datos";
import { pasosModalidad } from "~/utils/modalidades-estado-general";
import { useModalidadesApi } from "~/composables/useModalidadesApi";
import { useGestionSessionStore } from "~/stores/gestion-session";
import type { ModalidadId } from "~/types/modalidades";
import type {
  ActualizarModalidad,
  CatalogosModalidades,
  DetalleClienteBackend,
  DetalleModalidadBackend,
  SeguimientoBackend,
} from "~/types/modalidades-api";
import { ApiError } from "~/utils/api-error";
import {
  estadoVisual,
  etiquetaSeguimiento,
  fechaVisible,
  modalidadVista,
} from "~/utils/modalidades-api";

definePageMeta({ titulo: "Modalidades" });
const avisosStore = useAvisosStore();
const route = useRoute();
const api = useModalidadesApi();
const sesion = useGestionSessionStore();
const detalle = ref<DetalleClienteBackend | null>(null);
const catalogos = ref<CatalogosModalidades | null>(null);
const individuales = ref<Partial<Record<ModalidadId, DetalleModalidadBackend>>>(
  {},
);
const cargando = ref(false);
const cargandoDetalle = ref(false);
const error = ref("");
const errorDetalle = ref("");
const tab = ref<"resumen" | ModalidadId>("resumen");
const guardando = ref<Record<string, boolean>>({});
const toast = useToast();
const modalSubir = ref(false);
const modalidadSubida = ref<ModalidadId>("m10");

const clienteNombre = computed(() =>
  [
    detalle.value?.cliente.nombre,
    detalle.value?.cliente.apellido_paterno,
    detalle.value?.cliente.apellido_materno,
  ]
    .filter(Boolean)
    .join(" "),
);

function abrirSubirDocumento(modalidad: ModalidadId) {
  if (!modalidades.value.includes(modalidad)) return;

  modalidadSubida.value = modalidad;
  modalSubir.value = true;
}

async function documentoSubido() {
  modalSubir.value = false;
  await recargarDocumentos();
}

const seguimientos = computed(
  () => detalle.value?.seguimiento?.modalidades ?? [],
);
const modalidades = computed(() =>
  seguimientos.value.map((item) => modalidadVista[item.modalidad]),
);

const avisosModalidades = computed(() => {
  const clienteId = detalle.value?.cliente.id;

  if (!clienteId) return [];

  const etapasAsignadas = seguimientos.value.map(
    (item) => item.etapa_tramite_id,
  );

  return avisosStore.lista.filter(
    (aviso) =>
      aviso.cliente_id === clienteId &&
      aviso.tipo === "tramite" &&
      !aviso.atendido &&
      aviso.etapa_tramite_id !== null &&
      etapasAsignadas.includes(aviso.etapa_tramite_id),
  );
});

const alertasCitasImss = computed(() =>
  (detalle.value?.agenda.citas_imss ?? []).filter(
    (cita) =>
      cita.clasificacion_fecha === "hoy" ||
      cita.clasificacion_fecha === "vencido",
  ),
);
const seleccionado = computed(() =>
  tab.value === "resumen"
    ? null
    : (seguimientos.value.find(
        (item) => modalidadVista[item.modalidad] === tab.value,
      ) ?? null),
);
const documentos = computed(
  () =>
    detalle.value?.documentos.filter(
      (item) =>
        item.cliente_id === detalle.value?.cliente.id &&
        !item.general &&
        item.modalidad === seleccionado.value?.modalidad,
    ) ?? [],
);
const asesor = computed(() =>
  [
    sesion.usuario?.nombre,
    sesion.usuario?.apellido_paterno,
    sesion.usuario?.apellido_materno,
  ]
    .filter(Boolean)
    .join(" "),
);
let solicitudCliente = 0;
let solicitudModalidad = 0;
async function cargarCliente() {
  modalSubir.value = false;
  const actual = ++solicitudCliente;
  solicitudModalidad++;
  detalle.value = null;
  individuales.value = {};
  tab.value = "resumen";
  error.value = "";
  cargando.value = true;
  const id = String(route.params.id ?? "");
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    error.value = "Cliente no encontrado.";
    cargando.value = false;
    return;
  }
  try {
    const [resultado, nuevosCatalogos] = await Promise.all([
      api.cliente(id),
      api.catalogos().catch(() => null),
    ]);
    if (actual !== solicitudCliente) return;
    detalle.value = resultado;
    void avisosStore.cargar().catch(() => undefined);
    catalogos.value = nuevosCatalogos;
    if (
      route.query.tab === "archivos" &&
      resultado.seguimiento?.modalidades.length
    )
      tab.value =
        modalidadVista[resultado.seguimiento.modalidades[0]!.modalidad];
  } catch (e) {
    if (actual !== solicitudCliente) return;
    if (e instanceof ApiError && e.status === 401) sesion.cerrarSesion();
    error.value =
      e instanceof ApiError
        ? e.status === 401
          ? "Sesión expirada. Inicia sesión nuevamente."
          : e.status === 403
            ? "Acceso denegado a este cliente."
            : e.status === 404
              ? "Cliente no encontrado."
              : e.status === 0
                ? "No se pudo conectar con Gestión."
                : "No se pudo consultar este cliente."
        : "No se pudo consultar este cliente.";
  } finally {
    if (actual === solicitudCliente) cargando.value = false;
  }
}
async function recargarDocumentos() {
  const id = detalle.value?.cliente.id;
  if (!id) return;
  try {
    const actualizado = await api.cliente(id);
    if (detalle.value?.cliente.id !== id) return;
    detalle.value = {
      ...detalle.value,
      documentos: actualizado.documentos,
      seguimiento: actualizado.seguimiento,
      agenda: actualizado.agenda,
      cliente: actualizado.cliente,
    };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) sesion.cerrarSesion();
    toast.add({
      title: "No se pudo actualizar documentos",
      description: "Intenta nuevamente.",
      color: "error",
    });
  }
}
async function cargarModalidad(item: SeguimientoBackend) {
  const id = detalle.value?.cliente.id;
  const modalidad = modalidadVista[item.modalidad];
  if (!id || individuales.value[modalidad]) return;
  const actual = ++solicitudModalidad;
  cargandoDetalle.value = true;
  errorDetalle.value = "";
  try {
    const resultado = await api.modalidad(id, modalidad);
    if (
      actual === solicitudModalidad &&
      detalle.value?.cliente.id === id &&
      resultado.seguimiento.modalidad === item.modalidad
    )
      individuales.value = { ...individuales.value, [modalidad]: resultado };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) sesion.cerrarSesion();
    if (actual === solicitudModalidad)
      errorDetalle.value =
        e instanceof ApiError && e.status === 403
          ? "Acceso denegado al diagnóstico."
          : "No se pudo consultar el diagnóstico de esta modalidad.";
  } finally {
    if (actual === solicitudModalidad) cargandoDetalle.value = false;
  }
}
watch(() => route.params.id, cargarCliente, { immediate: true });
watch(seleccionado, (item) => {
  if (item) cargarModalidad(item);
});
function indiceFase(item: SeguimientoBackend) {
  return (
    pasosModalidad.indexOf(
      estadoVisual(item) as (typeof pasosModalidad)[number],
    ) + 1
  );
}
function irArchivos() {
  tab.value = modalidades.value[0] ?? "resumen";
  nextTick(() =>
    document
      .getElementById("documentos")
      ?.scrollIntoView({ behavior: "smooth" }),
  );
}
let actualizacion = 0;
async function actualizarModalidad(
  modalidad: ModalidadId,
  cambios: ActualizarModalidad,
) {
  const id = detalle.value?.cliente.id;
  const clave = `${id}:${modalidad}`;
  if (!id || guardando.value[clave] || !Object.keys(cambios).length) return;
  guardando.value = { ...guardando.value, [clave]: true };
  try {
    const confirmado = await api.actualizar(id, modalidad, cambios);
    if (detalle.value?.cliente.id !== id) return;
    if (detalle.value.seguimiento)
      detalle.value = {
        ...detalle.value,
        seguimiento: {
          ...detalle.value.seguimiento,
          modalidades: detalle.value.seguimiento.modalidades.map((item) =>
            item.modalidad === confirmado.modalidad ? confirmado : item,
          ),
        },
      };
    const version = ++actualizacion;
    const [clienteActualizado, modalidadActualizada] = await Promise.all([
      api.cliente(id),
      api.modalidad(id, modalidad),
    ]);
    if (detalle.value?.cliente.id !== id || version !== actualizacion) return;
    detalle.value = clienteActualizado;
    individuales.value = {
      ...individuales.value,
      [modalidad]: modalidadActualizada,
    };
    toast.add({ title: "Cambios guardados", color: "success" });
  } catch (e) {
    if (detalle.value?.cliente.id !== id) return;
    if (e instanceof ApiError && e.status === 401) sesion.cerrarSesion();
    const mensaje =
      e instanceof ApiError
        ? ((
            {
              400: "Revisa los datos capturados.",
              401: "Sesión expirada. Inicia sesión nuevamente.",
              403: "Acceso denegado.",
              404: "La modalidad ya no está disponible.",
              409: "El seguimiento cambió o contiene datos inconsistentes.",
              0: "No se pudo conectar con Gestión.",
            } as Record<number, string>
          )[e.status] ?? "No se pudieron guardar los cambios.")
        : "No se pudieron guardar los cambios.";
    toast.add({
      title: "No se guardaron los cambios",
      description: mensaje,
      color: "error",
    });
  } finally {
    guardando.value = { ...guardando.value, [clave]: false };
  }
}
watch(tab, (nuevaTab) => {
  if (nuevaTab === "resumen") {
    void avisosStore.cargar().catch(() => undefined);
  }
});
</script>

<template>
  <section
    v-if="cargando"
    role="status"
    class="rounded-xl bg-white p-8 text-center"
  >
    Cargando cliente…
  </section>
  <section
    v-else-if="error || !detalle"
    class="rounded-xl bg-white p-8 text-center"
  >
    <h2 class="text-xl font-semibold">
      {{ error || "Cliente no encontrado." }}
    </h2>
    <UButton
      v-if="error && error !== 'Acceso denegado a este cliente.'"
      variant="link"
      color="neutral"
      @click="cargarCliente"
      >Reintentar</UButton
    ><UButton to="/modalidades" variant="link" color="neutral"
      >Volver a Modalidades</UButton
    >
  </section>
  <section
    v-else
    class="-m-6 min-h-full bg-[#e6ecec] p-6 text-profundo-500 lg:-m-8 lg:p-8"
  >
    <div class="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <UButton
          to="/modalidades"
          icon="i-lucide-arrow-left"
          variant="link"
          color="neutral"
          >Regresar</UButton
        >
        <h2 class="mt-3 font-display text-2xl font-semibold">
          Detalles de la modalidad
        </h2>
      </div>
      <UButton
        icon="i-lucide-folder-open"
        variant="outline"
        color="neutral"
        :disabled="!modalidades.length"
        :to="`/clientes/${$route.params.id}/archivos`"
        >Ver archivos</UButton
      >
    </div>
    <div class="grid grid-cols-1 items-start gap-6 desktop:grid-cols-10">
      <ModalidadesPerfil
        :cliente="detalle.cliente"
        :seguimiento="seguimientos"
        :asesor="asesor"
      />
      <div
        class="min-w-0 w-full rounded-xl bg-white p-3 sm:p-4 desktop:col-span-6"
      >
        <header class="border-b px-1 pt-1 border-neutral-300">
          <p class="text-xs uppercase text-marca-700">Seguimiento de trámite</p>
          <h3 class="mt-1 font-semibold">Resumen de las modalidades</h3>
          <div
            class="mt-3 flex gap-2 overflow-x-auto"
            role="tablist"
            aria-label="Secciones del trámite"
          >
            <UButton
              role="tab"
              :aria-selected="tab === 'resumen'"
              variant="link"
              color="neutral"
              class="shrink-0 border-b-2 rounded-none"
              :class="
                tab === 'resumen'
                  ? 'border-acento-500 font-semibold text-profundo-500'
                  : 'border-transparent text-profundo-300'
              "
              @click="tab = 'resumen'"
              >Resumen</UButton
            ><UButton
              v-for="modalidad in modalidades"
              :key="modalidad"
              role="tab"
              :aria-selected="tab === modalidad"
              variant="link"
              color="neutral"
              class="shrink-0 border-b-2 rounded-none"
              :class="
                tab === modalidad
                  ? 'border-acento-500 font-semibold text-profundo-500'
                  : 'border-transparent text-profundo-300'
              "
              @click="tab = modalidad"
              >{{ nombresModalidad[modalidad] }}</UButton
            >
          </div>
        </header>
        <div v-if="tab === 'resumen'" class="space-y-4 pt-4">
          <div class="rounded-xl border p-4 border-neutral-300">
            <p class="text-xs font-semibold uppercase text-neutral-500">
              Tipo de estrategia
            </p>
            <p class="font-semibold">
              {{
                modalidades.length === 2
                  ? `Mixto (${modalidades.map((m) => abreviaturasModalidad[m]).join(" + ")})`
                  : modalidades.length
                    ? nombresModalidad[modalidades[0]!]
                    : "No disponible"
              }}
            </p>
            <p class="mt-2 text-sm">
              Estado general:
              {{ detalle.seguimiento?.estado_general ?? "No disponible" }}
            </p>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <article
              v-for="item in seguimientos"
              :key="item.modalidad"
              class="rounded-xl border p-4 border-neutral-300"
            >
              <div class="flex justify-between text-xs">
                <span class="rounded bg-marca-200 px-2 py-1 font-semibold">{{
                  abreviaturasModalidad[modalidadVista[item.modalidad]]
                }}</span
                ><span>{{ etiquetaSeguimiento(item) }}</span>
              </div>
              <h4 class="mt-5 text-lg font-semibold">
                {{ nombresModalidad[modalidadVista[item.modalidad]] }}
              </h4>
              <div class="mt-4 border-t pt-3">
                <p class="text-xs uppercase text-neutral-500">Estatus actual</p>
                <p class="mt-2 text-sm font-semibold">
                  {{ indiceFase(item) > 0 ? `${indiceFase(item)} de 5 · ` : ""
                  }}{{ item.estatus?.nombre ?? "No disponible" }}
                </p>
                <div class="mt-2 flex gap-1">
                  <span
                    v-for="n in 6"
                    :key="n"
                    class="h-1 w-5 rounded"
                    :class="
                      n <= indiceFase(item) ? 'bg-acento-500' : 'bg-neutral-300'
                    "
                  />
                </div>
              </div>
              <UButton
                class="mt-4"
                icon="i-lucide-arrow-right"
                variant="outline"
                color="neutral"
                @click="tab = modalidadVista[item.modalidad]"
                >Ir a la modalidad</UButton
              >
            </article>
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <article
              v-for="item in seguimientos"
              :key="item.modalidad"
              class="rounded-xl border p-4 border-neutral-300"
            >
              <p
                class="flex items-center gap-2 text-xs uppercase text-neutral-500"
              >
                <UIcon name="i-lucide-calendar-days" class="size-4" />Cita IMSS
                <span class="normal-case">{{
                  nombresModalidad[modalidadVista[item.modalidad]]
                }}</span>
              </p>
              <p class="mt-2 text-xl font-semibold">
                {{
                  item.fecha_cita_imss
                    ? fechaVisible(item.fecha_cita_imss)
                    : "Sin cita registrada"
                }}
              </p>
              <p class="mt-1 text-xs text-neutral-500">
                {{ item.estatus?.nombre ?? "Estatus no disponible" }}
              </p>
            </article>
          </div>
          <div>
            <h4 class="mb-3 text-sm">Alertas</h4>

            <!-- Alertas de compromisos de modalidades -->
            <div
              v-for="aviso in avisosModalidades"
              :key="aviso.id"
              class="mb-3 flex items-start gap-3 rounded-lg border-l-4 border-amber-500 bg-amber-50 p-4 text-sm"
            >
              <UIcon
                name="i-lucide-triangle-alert"
                class="mt-1 size-5 shrink-0 text-amber-600"
              />

              <div class="min-w-0 flex-1">
                <p class="font-semibold text-profundo-500">
                  {{ aviso.titulo }}
                </p>

                <p v-if="aviso.descripcion" class="mt-1 text-neutral-700">
                  {{ aviso.descripcion }}
                </p>

                <p class="mt-2 text-xs text-neutral-600">
                  Fecha compromiso:
                  {{ fechaVisible(aviso.fecha_compromiso) }}
                </p>

                <p
                  v-if="aviso.avance_porcentaje != null"
                  class="mt-1 text-xs text-neutral-600"
                >
                  Avance: {{ aviso.avance_porcentaje }}%
                </p>

                <p class="mt-1 text-xs font-medium text-amber-700">
                  Pendiente de atender
                </p>
              </div>
            </div>

            <!-- Alertas de citas IMSS -->
            <div
              v-for="cita in alertasCitasImss"
              :key="`${cita.modalidad}-${cita.fecha}`"
              class="mb-3 flex items-center gap-2 rounded-lg border-l-4 border-amber-500 bg-amber-50 p-4 text-sm"
            >
              <UIcon name="i-lucide-triangle-alert" class="size-4 shrink-0" />

              Cita IMSS
              {{ cita.clasificacion_fecha === "hoy" ? "hoy" : "vencida" }}
              · {{ nombresModalidad[modalidadVista[cita.modalidad]] }}
            </div>

            <!-- Sin alertas -->
            <p
              v-if="!avisosModalidades.length && !alertasCitasImss.length"
              class="text-sm text-neutral-500"
            >
              Sin alertas pendientes.
            </p>
          </div>
        </div>
        <SeccionModalidad
          v-else-if="seleccionado && tab !== 'resumen'"
          :key="`${detalle.cliente.id}-${tab}`"
          :cliente-id="detalle.cliente.id"
          :modalidad="tab"
          :modalidades-disponibles="modalidades"
          :seguimiento="seleccionado"
          :documentos="documentos"
          :detalle="individuales[tab] ?? null"
          :catalogos="catalogos"
          :guardando="!!guardando[`${detalle.cliente.id}:${tab}`]"
          :cargando-detalle="cargandoDetalle"
          :error-detalle="errorDetalle"
          class="pt-4"
          @actualizar="actualizarModalidad(tab, $event)"
          @documentos-actualizados="recargarDocumentos"
          @subir-documento="abrirSubirDocumento"
        />
      </div>
    </div>
    <SubirDocumento
      v-if="modalSubir"
      :key="`${detalle.cliente.id}-${modalidadSubida}`"
      :cliente-id="detalle.cliente.id"
      :cliente-nombre="clienteNombre"
      :modalidad="modalidadSubida"
      :modalidades="modalidades"
      @cerrar="modalSubir = false"
      @subido="documentoSubido"
    />
  </section>
</template>
