<script setup lang="ts">
import type {
  ClienteBackend,
  SeguimientoBackend,
} from "~/types/modalidades-api";
import type { Cliente } from "~/types/cliente";
import { edadDesde, formatearFechaCorta } from "~/utils/fechas";
import {
  nombreCompletoModalidades,
  modalidadVista,
  etiquetaSeguimiento,
} from "~/utils/modalidades-api";
import { nombresModalidad } from "./datos";

const props = defineProps<{
  cliente: ClienteBackend;
  seguimiento: SeguimientoBackend[];
  asesor: string;
}>();

const iniciales = computed(
  () =>
    nombreCompletoModalidades(props.cliente)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((palabra) => palabra.charAt(0))
      .join("")
      .toUpperCase() || "?",
);

const pestana = ref<"datos" | "fechas">("datos");
const api = useApi();
const detalle = ref<Cliente | null>(null);

async function cargarDetalle() {
  if (!props.cliente?.id) {
    detalle.value = null;
    return;
  }
  try {
    detalle.value = await api.get<Cliente>(
      `/ruta/clientes/${encodeURIComponent(props.cliente.id)}`,
    );
  } catch {
    // Si el endpoint autorizado no responde, se conserva "No disponible" sin romper el diseño.
    detalle.value = null;
  }
}

watch(() => props.cliente?.id, cargarDetalle, { immediate: true });

const SIN_INFORMACION = "Sin información";
const noDisponible = (valor: string | number | null | undefined) => {
  if (valor === null || valor === undefined) return "No disponible";
  const texto = String(valor).trim();
  return texto ? texto : "No disponible";
};
const OBJETIVOS: Record<string, string> = {
  pensionarse_asap: "Pensionarse lo antes posible",
  mejorar_monto_pension: "Mejorar el monto de la pensión",
  negativa_pension: "Resolver la negativa de pensión",
};

const telefono = computed(() => noDisponible(detalle.value?.telefono));
const correo = computed(() => noDisponible(detalle.value?.correo_electronico));
const domicilio = computed(() => {
  const partes = [detalle.value?.domicilio, detalle.value?.estado]
    .map((v) => v?.trim())
    .filter(Boolean);
  return partes.length ? partes.join(", ") : "No disponible";
});
const fechaNacimiento = computed(() =>
  detalle.value?.fecha_nacimiento
    ? formatearFechaCorta(detalle.value.fecha_nacimiento)
    : "No disponible",
);
const edad = computed(() => {
  const valor = detalle.value?.fecha_nacimiento;
  if (!valor) return null;
  const n = edadDesde(valor);
  return Number.isFinite(n) ? n : null;
});
const whatsapp = computed(() => {
  const digitos = (detalle.value?.telefono ?? "").replace(/\D/g, "");
  return digitos || null;
});
const objetivo = computed(() => {
  const clave = detalle.value?.objetivo_cliente;
  return clave ? (OBJETIVOS[clave] ?? clave) : "No disponible";
});

const perfil = computed(() => ({
  afore: props.cliente.afore?.nombre ?? null,
  nss: props.cliente.nss,
  curp: detalle.value?.curp ?? null,
  rfc: detalle.value?.rfc ?? null,
  subdelegacion: detalle.value?.subdelegacion_imss_probable ?? null,
  ine: detalle.value?.ine ?? null,
  primerAltaImss: null,
  regimen: props.cliente.regimen_principal?.nombre ?? null,
  ultimaBajaLaboral: null,
  ultimoPatron: null,
  vencimientoConservacion: null,
  citaSubdelegacion: null,
  semanasRecuperar: detalle.value?.semanas_a_recuperar ?? null,
  semanasEfectivas: null,
  semanasReconocidas: props.cliente.semanas_imss_reconocidas,
}));

const campos = computed(() => [
  { nombre: "AFORE", valor: perfil.value.afore },
  { nombre: "NSS", valor: perfil.value.nss },
  { nombre: "CURP", valor: perfil.value.curp },
  { nombre: "RFC", valor: perfil.value.rfc },
  { nombre: "Subdelegación IMSS", valor: perfil.value.subdelegacion },
  { nombre: "Identificación oficial (INE)", valor: perfil.value.ine },
]);

// Se valida el día civil de los campos institucionales disponibles.
function fechaInstitucional(valor: string | null | undefined): string {
  if (!valor) return SIN_INFORMACION;
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  if (!partes) return SIN_INFORMACION;
  const anio = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() !== mes - 1 ||
    fecha.getUTCDate() !== dia
  )
    return SIN_INFORMACION;
  return formatearFechaCorta(valor);
}

function textoInstitucional(valor: string | null | undefined): string {
  const texto = valor?.trim();
  return texto ? texto : SIN_INFORMACION;
}

function semanasInstitucionales(valor: number | null | undefined): string {
  return valor == null ? SIN_INFORMACION : `${valor} semanas`;
}

const sinDatosInstitucionales = computed(() => {
  const datos = perfil.value;
  return (
    !datos.regimen &&
    !datos.primerAltaImss &&
    !datos.ultimaBajaLaboral &&
    !datos.ultimoPatron &&
    !datos.vencimientoConservacion &&
    !datos.citaSubdelegacion &&
    datos.semanasRecuperar == null &&
    datos.semanasEfectivas == null &&
    datos.semanasReconocidas == null
  );
});

const toast = useToast();

async function copiar(valor: string | null | undefined) {
  if (!valor) return;

  try {
    await navigator.clipboard.writeText(valor);
    toast.add({ title: "Copiado", color: "success" });
  } catch {
    toast.add({ title: "No se pudo copiar", color: "error" });
  }
}
</script>

<template>
  <aside
    data-perfil
    class="min-w-0 w-full rounded-xl bg-white p-5 shadow-sm grid grid-cols-1 gap-5 desktop:col-span-4"
  >
    <h2
      class="flex items-center gap-2 font-display text-2xl font-semibold text-profundo-700"
    >
      <UIcon name="i-lucide-smile" class="size-7" />
      Datos del cliente
    </h2>

    <div
      class="mt-5 rounded-xl bg-gradient-to-b from-white to-acento-300 p-5 shadow-md"
    >
      <h3 class="text-center font-semibold text-profundo-900">
        {{ nombreCompletoModalidades(cliente) }}
      </h3>

      <div
        class="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm text-profundo-700"
      >
        <div class="min-w-0 space-y-2">
          <div class="pb-2 text-neutral-600">
            <p>Etapas actuales</p>
            <p
              v-for="item in seguimiento"
              :key="item.modalidad"
              class="mt-1 flex items-start gap-2 text-profundo-700"
            >
              <UIcon
                name="i-lucide-folder-check"
                class="mt-0.5 size-5 shrink-0 text-profundo-500"
              />
              <span class="min-w-0 wrap-break-words"
                >{{ nombresModalidad[modalidadVista[item.modalidad]] }} ·
                {{ etiquetaSeguimiento(item) }}</span
              >
            </p>
          </div>

          <p class="pb-2 text-neutral-600">Datos principales</p>

          <p class="flex items-start gap-2 break-all">
            <UIcon
              name="i-lucide-phone"
              class="mt-0.5 size-5 shrink-0 text-center text-profundo-500"
            />
            <span>Teléfono: {{ telefono }}</span>
          </p>

          <p class="flex items-start gap-2 break-all">
            <UIcon
              name="i-lucide-mail"
              class="mt-0.5 size-5 shrink-0 text-profundo-500"
            />
            <span>Correo: {{ correo }}</span>
          </p>

          <p class="flex items-start gap-2">
            <UIcon
              name="i-lucide-map-pin"
              class="mt-0.5 size-5 shrink-0 text-profundo-500"
            />
            <span class="wrap-break-words min-w-0"
              >Domicilio: {{ domicilio }}</span
            >
          </p>

          <p class="flex items-start gap-2">
            <UIcon
              name="i-lucide-calendar-days"
              class="mt-0.5 size-5 shrink-0 text-profundo-500"
            />
            <span>Fecha de nacimiento: {{ fechaNacimiento }}</span>
          </p>

          <!-- WhatsApp -->
          <a
            v-if="whatsapp"
            :href="`https://wa.me/${whatsapp}`"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex w-fit max-w-full items-center gap-2 text-sm text-profundo-700 transition-colors duration-200 hover:text-green-600 hover:underline hover:underline-offset-4"
            aria-label="Contactar por WhatsApp"
          >
            <UIcon name="i-simple-icons-whatsapp" class="size-5 shrink-0" />
            <span class="break-all"> WhatsApp: {{ whatsapp }} </span>
          </a>

          <div
            v-else
            class="inline-flex w-fit items-center gap-2 text-sm text-profundo-700"
          >
            <UIcon name="i-simple-icons-whatsapp" class="size-5 shrink-0" />
            <span>WhatsApp: No disponible</span>
          </div>
        </div>

        <!-- Avatar -->
        <div class="flex shrink-0 flex-col items-center gap-2">
          <span
            class="flex size-24 items-center justify-center rounded-full border-4 border-marca-200 bg-marca-100 text-3xl font-semibold text-marca-800 shadow-inner"
          >
            {{ iniciales }}
          </span>

          <p data-perfil-edad class="font-semibold text-profundo-700">
            {{ edad != null ? `${edad} años` : "Edad: No disponible" }}
          </p>
        </div>
      </div>

      <!-- Asesor -->
      <div
        class="mx-auto mt-4 w-fit max-w-full rounded-lg border-2 border-marca-600 bg-marca-600 px-4 py-2 text-sm font-semibold text-white"
      >
        <p class="flex items-center justify-center gap-2">
          <UIcon name="i-lucide-user-round" class="size-5 shrink-0" />
          <span>Asesor(a): {{ asesor || "No disponible" }}</span>
        </p>
      </div>
    </div>

    <div>
      <div class="mt-5 flex items-center gap-2">
        <UIcon name="i-lucide-star" class="w-4 text-neutral-600" />
        <p class="text-sm text-neutral-600">Objetivo del cliente</p>
      </div>
      <p class="mt-1 font-bold text-profundo-700">
        {{ objetivo }}
      </p>
    </div>

    <div
      class="mt-5 flex w-full flex-wrap border-b border-neutral-200"
      role="group"
      aria-label="Información del cliente"
    >
      <UButton
        color="neutral"
        variant="ghost"
        class="flex-1 justify-center"
        :class="pestana === 'datos' ? 'border-b-2 border-acento-500' : ''"
        @click="pestana = 'datos'"
      >
        Datos oficiales y previsionales
      </UButton>

      <UButton
        color="neutral"
        variant="ghost"
        class="flex-1 justify-center"
        :class="pestana === 'fechas' ? 'border-b-2 border-acento-500' : ''"
        @click="pestana = 'fechas'"
      >
        Fechas institucionales
      </UButton>
    </div>

    <div v-if="pestana === 'datos'" class="mt-4 grid gap-3 sm:grid-cols-2">
      <div
        v-for="campo in campos"
        :key="campo.nombre"
        class="rounded-xl p-4 shadow ring-1 ring-neutral-100"
      >
        <div class="flex justify-between gap-2">
          <p class="text-sm text-neutral-500">
            {{ campo.nombre }}
          </p>

          <UButton
            v-if="campo.valor"
            icon="i-lucide-copy"
            color="neutral"
            variant="ghost"
            :aria-label="`Copiar ${campo.nombre}`"
            @click="copiar(campo.valor)"
          />
        </div>

        <p class="mt-1 break-all text-profundo-700">
          {{ campo.valor || "No disponible" }}
        </p>
      </div>
    </div>

    <div v-else data-institucional class="mt-4 space-y-6">
      <p v-if="sinDatosInstitucionales" class="text-sm text-neutral-600">
        Sin información institucional.
      </p>

      <!-- Fechas institucionales -->
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <!-- Primer alta IMSS -->
        <div
          data-institucional-campo="primer-alta"
          class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3"
        >
          <p class="text-sm text-neutral-500">Primer Alta IMSS</p>
          <p class="mt-1 font-semibold text-profundo-700">
            Fecha: {{ fechaInstitucional(perfil.primerAltaImss) }}
          </p>
          <!-- Régimen -->
          <p class="mt-1 flex items-center gap-1.5 text-sm text-marca-600">
            <Icon name="heroicons:flag" class="h-4 w-4 shrink-0" />
            <span> Régimen: {{ textoInstitucional(perfil.regimen) }} </span>
          </p>
        </div>

        <!-- Última baja laboral -->
        <div
          data-institucional-campo="ultima-baja"
          class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3"
        >
          <p class="text-sm text-neutral-500">Última Baja Laboral</p>
          <p class="mt-1 font-semibold text-profundo-700">
            Fecha: {{ fechaInstitucional(perfil.ultimaBajaLaboral) }}
          </p>
          <!-- Último patrón -->
          <p class="mt-1 flex items-start gap-1.5 text-sm text-marca-600">
            <Icon name="heroicons:flag" class="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Último patrón: {{ textoInstitucional(perfil.ultimoPatron) }}
            </span>
          </p>
        </div>

        <!-- Vencimiento de conservación -->
        <div
          data-institucional-campo="conservacion"
          class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3"
        >
          <p class="text-sm text-neutral-500">Vencimiento de Conservación</p>
          <p class="mt-1 font-semibold text-profundo-700">
            Fecha: {{ fechaInstitucional(perfil.vencimientoConservacion) }}
          </p>
        </div>

        <!-- Cita IMSS -->
        <div
          data-institucional-campo="cita"
          class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3"
        >
          <p class="text-sm text-neutral-500">Cita IMSS Subdelegación</p>
          <p class="mt-1 font-semibold text-profundo-700">
            Subdelegación: {{ textoInstitucional(perfil.citaSubdelegacion) }}
          </p>
        </div>
      </div>

      <!-- Semanas -->
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div
          data-institucional-campo="semanas-recuperar"
          class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3"
        >
          <p class="text-sm text-neutral-500">Semanas a Recuperar</p>
          <p class="mt-1 font-semibold text-profundo-700">
            {{ semanasInstitucionales(perfil.semanasRecuperar) }}
          </p>
        </div>

        <div
          data-institucional-campo="semanas-efectivas"
          class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3"
        >
          <p class="text-sm text-neutral-500">Semanas Efectivas</p>
          <p class="mt-1 font-semibold text-profundo-700">
            {{ semanasInstitucionales(perfil.semanasEfectivas) }}
          </p>
        </div>

        <div
          data-institucional-campo="semanas-reconocidas"
          class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3"
        >
          <p class="text-sm text-neutral-500">Semanas Reconocidas</p>
          <p class="mt-1 font-semibold text-profundo-700">
            {{ semanasInstitucionales(perfil.semanasReconocidas) }}
          </p>
        </div>
      </div>
    </div>
  </aside>
</template>
