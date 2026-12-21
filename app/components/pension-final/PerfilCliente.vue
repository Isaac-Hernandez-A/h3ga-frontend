<script setup lang="ts">
import type { ClienteFinal } from "~/types/pension-final";
import { edadDesde } from '~/utils/fechas'
import { useGestionSessionStore } from "~/stores/gestion-session";

const props = defineProps<{ cliente: ClienteFinal }>();

const sesion = useGestionSessionStore();

const asesorNombre = computed(() =>
  [
    sesion.usuario?.nombre,
    sesion.usuario?.apellido_paterno,
    sesion.usuario?.apellido_materno,
  ]
    .filter(Boolean)
    .join(" "),
);

const etapasPensionFinal = computed(() =>
  props.cliente.etapasActuales
    .filter((etapa) => {
      const paso = Number(etapa.numero_paso);
      const estado = etapa.estado.trim().toLowerCase();

      return (
        [8, 9, 10, 11, 12, 13, 14].includes(paso) &&
        estado !== "no aplica"
      );
    })
    .toSorted((a, b) => a.numero_paso - b.numero_paso)
);

const iniciales = computed(() =>
  props.cliente.nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((palabra) => palabra.charAt(0))
    .join("")
    .toUpperCase(),
);

const edad = computed(() => {
  const valor = props.cliente.nacimientoIso?.trim()
  if (!valor) return null
  const n = edadDesde(valor)
  return Number.isFinite(n) ? n : null
})
const pestana = ref<"datos" | "fechas">("datos");
const toast = useToast();

const SIN_INFORMACION = "Sin información";
const NO_DISPONIBLE = "No disponible";

const perfil = computed(() => ({
  afore: props.cliente.afores,
  nss: props.cliente.nss,
  curp: props.cliente.curp,
  rfc: props.cliente.rfc,
  subdelegacion: props.cliente.subdelegacion,
  ine: props.cliente.identificacion,

  primerAltaImss: props.cliente.primerAltaImss || null,
  regimen: props.cliente.regimen || null,
  ultimaBajaLaboral: props.cliente.ultimaBajaLaboral || null,
  ultimoPatron: props.cliente.ultimoPatron || null,
  vencimientoConservacion: props.cliente.vencimientoConservacion || null,
  citaSubdelegacion: props.cliente.citaSubdelegacion || props.cliente.subdelegacion || null,
  semanasRecuperar: props.cliente.semanasRecuperar,
  semanasEfectivas: props.cliente.semanasEfectivas,
  semanasReconocidas: props.cliente.semanasReconocidas,
}));

const campos = computed(() => [
  { nombre: "AFORE", valor: perfil.value.afore },
  { nombre: "NSS", valor: perfil.value.nss },
  { nombre: "CURP", valor: perfil.value.curp },
  { nombre: "RFC", valor: perfil.value.rfc },
  { nombre: "Subdelegación IMSS", valor: perfil.value.subdelegacion },
  { nombre: "Identificación oficial (INE)", valor: perfil.value.ine },
]);

const hayDatosInstitucionales = computed(() => {
  const d = perfil.value;
  return !!(
    d.primerAltaImss ||
    d.regimen ||
    d.ultimaBajaLaboral ||
    d.ultimoPatron ||
    d.vencimientoConservacion ||
    d.citaSubdelegacion ||
    d.semanasRecuperar != null ||
    d.semanasEfectivas != null ||
    d.semanasReconocidas != null
  );
});

function textoInstitucional(valor: string | null | undefined): string {
  return valor?.trim() || SIN_INFORMACION;
}

function semanasInstitucionales(valor: number | null | undefined): string {
  return valor == null ? SIN_INFORMACION : `${valor} semanas`;
}

async function copiar(valor: string | null | undefined) {
  if (!valor) return;

  try {
    await navigator.clipboard.writeText(valor);

    toast.add({
      title: "Copiado",
      color: "success",
    });
  } catch {
    toast.add({
      title: "No se pudo copiar",
      color: "error",
    });
  }
}
</script>

<template>
  <aside
    id="expediente-final"
    data-perfil
    class="min-w-0 w-full rounded-xl bg-white p-5 shadow-sm grid grid-cols-1 gap-5 desktop:col-span-4"
  >
    <!-- Encabezado -->
    <h2
      class="flex items-center gap-2 font-display text-2xl font-semibold text-profundo-700"
    >
      <UIcon name="i-lucide-smile" class="size-7" />
      Datos del cliente
    </h2>

    <!-- Tarjeta principal del cliente -->
    <div
      class="mt-5 rounded-xl bg-gradient-to-b from-white to-acento-300 p-5 shadow-md"
    >
      <h3 class="text-center font-semibold text-profundo-900">
        {{ cliente.nombre }}
      </h3>

      <div
        class="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm text-profundo-700"
      >
        <div class="min-w-0 space-y-2">
          <!-- Etapas actuales -->
<div class="pb-2 text-neutral-600">
  <p>Etapas actuales</p>

  <p
    v-for="etapa in etapasPensionFinal"
    :key="etapa.numero_paso"
    class="mt-1 flex items-start gap-2 text-profundo-700"
  >
    <UIcon
      name="i-lucide-folder-check"
      class="mt-0.5 size-5 shrink-0 text-profundo-500"
    />

    <span class="min-w-0 wrap-break-words">
      {{ etapa.nombre }} · {{ etapa.estado }}
    </span>
  </p>

  <p
    v-if="!etapasPensionFinal.length"
    class="mt-1 text-sm"
  >
    Sin etapas actuales de Pensión Final
  </p>
</div>

          <!-- Datos principales -->
          <p class="pb-2 text-neutral-600">Datos principales</p>

          <!-- Teléfono -->
          <p class="flex items-start gap-2 break-all">
            <UIcon
              name="i-lucide-phone"
              class="mt-0.5 size-5 shrink-0 text-center text-profundo-500"
            />

            <span> Teléfono: {{ cliente.telefono || NO_DISPONIBLE }} </span>
          </p>

          <!-- Correo -->
          <p class="flex items-start gap-2 break-all">
            <UIcon
              name="i-lucide-mail"
              class="mt-0.5 size-5 shrink-0 text-profundo-500"
            />

            <span> Correo: {{ cliente.correo || NO_DISPONIBLE }} </span>
          </p>

          <!-- Domicilio -->
          <p class="flex items-start gap-2">
            <UIcon
              name="i-lucide-map-pin"
              class="mt-0.5 size-5 shrink-0 text-profundo-500"
            />

            <span class="wrap-break-words min-w-0">
              Domicilio: {{ cliente.direccion || NO_DISPONIBLE }}
            </span>
          </p>

          <!-- Fecha de nacimiento -->
          <p class="flex items-start gap-2">
            <UIcon
              name="i-lucide-calendar-days"
              class="mt-0.5 size-5 shrink-0 text-profundo-500"
            />

            <span>
              Fecha de nacimiento:
              {{ cliente.nacimiento || NO_DISPONIBLE }}
            </span>
          </p>

          <!-- WhatsApp -->
          <a
            v-if="cliente.whatsapp"
            :href="`https://wa.me/${cliente.whatsapp}`"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex w-fit items-center gap-2 text-sm text-profundo-700 underline underline-offset-2"
          >
            <UIcon name="i-simple-icons-whatsapp" class="size-5 shrink-0" />
            <span class="break-all">WhatsApp: {{ cliente.whatsapp }}</span>
          </a>
          <div
            v-else
            class="inline-flex w-fit items-center gap-2 text-sm text-profundo-700"
          >
            <UIcon name="i-simple-icons-whatsapp" class="size-5 shrink-0" />
            <span>WhatsApp: {{ NO_DISPONIBLE }}</span>
          </div>
        </div>

        <!-- Avatar -->
        <div class="flex shrink-0 flex-col items-center gap-2">
          <span
            class="flex size-24 items-center justify-center rounded-full border-4 border-marca-200 bg-marca-100 text-3xl font-semibold text-marca-800 shadow-inner"
            >{{ iniciales }}</span
          >
          <p data-perfil-edad class="font-semibold text-profundo-700">
            {{ edad != null ? `${edad} años` : `Edad: ${NO_DISPONIBLE}` }}
          </p>
        </div>
      </div>

      <!-- Asesor -->
<div
  class="mx-auto mt-4 w-fit max-w-full rounded-lg border-2 border-marca-600 bg-marca-600 px-4 py-2 text-sm font-semibold text-white"
>
  <p class="flex items-center justify-center gap-2">
    <UIcon name="i-lucide-user-round" class="size-5 shrink-0" />

    <span>Asesor(a): {{ asesorNombre || NO_DISPONIBLE }}</span>
  </p>
</div>
    </div>

    <!-- Objetivo del cliente -->
    <div>
      <div class="mt-5 flex items-center gap-2">
        <UIcon name="i-lucide-star" class="w-4 text-neutral-600" />

        <p class="text-sm text-neutral-600">Objetivo del cliente</p>
      </div>

      <p class="mt-1 font-bold text-profundo-700">
        {{ cliente.objetivo || NO_DISPONIBLE }}
      </p>
    </div>

    <!-- Pestañas -->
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

    <!-- Datos oficiales y previsionales -->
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
          {{ campo.valor || NO_DISPONIBLE }}
        </p>
      </div>
    </div>

    <!-- Fechas institucionales -->
    <div v-else data-institucional class="mt-4 space-y-6">
      <p v-if="!hayDatosInstitucionales" class="text-sm text-neutral-600">Sin información institucional.</p>

      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <!-- Primer alta IMSS -->
        <div
          data-institucional-campo="primer-alta"
          class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3"
        >
          <p class="text-sm text-neutral-500">Primer Alta IMSS</p>

          <p class="mt-1 font-semibold text-profundo-700">
            Fecha: {{ textoInstitucional(perfil.primerAltaImss) }}
          </p>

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
            Fecha: {{ textoInstitucional(perfil.ultimaBajaLaboral) }}
          </p>

          <p class="mt-1 flex items-start gap-1.5 text-sm text-marca-600">
            <Icon name="heroicons:flag" class="mt-0.5 h-4 w-4 shrink-0" />

            <span>
              Último patrón:
              {{ textoInstitucional(perfil.ultimoPatron) }}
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
            Fecha:
            {{ textoInstitucional(perfil.vencimientoConservacion) }}
          </p>
        </div>

        <!-- Cita IMSS -->
        <div
          data-institucional-campo="cita"
          class="rounded-lg border border-marca-300 bg-cyan-50/60 p-3"
        >
          <p class="text-sm text-neutral-500">Cita IMSS Subdelegación</p>

          <p class="mt-1 font-semibold text-profundo-700">
            Subdelegación:
            {{ textoInstitucional(perfil.citaSubdelegacion) }}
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
