import { expect, test } from "@playwright/test";
import type { EstatusSeguimiento, SeguimientoBackend } from "../../app/types/modalidades-api";

const clienteId = "11111111-1111-4111-8111-111111111111";
const cliente = {
  id: clienteId,
  nombre: "Ana",
  apellido_paterno: "López",
  apellido_materno: null,
  fecha_ingreso: "2026-10-20T00:00:00.000Z",
  nss: "12345678901",
  semanas_imss_reconocidas: 800,
  afore: { id: 7, nombre: "AFORE Prueba" },
  regimen_principal: { id: 3, nombre: "Ley 73" },
};
const nombres = [
  "Por iniciar",
  "En proceso cliente",
  "En proceso asesor",
  "En proceso Instituto",
  "Finalizado",
];
const estatus = [
  ...nombres.map((nombre, index) => ({
    id: index + 2,
    nombre,
    categoria: nombre === "Por iniciar" ? "pendiente" : nombre === "Finalizado" ? "completado" : "en_proceso",
    terminal: nombre === "Finalizado",
    alternativo: false,
  })),
  { id: 7, nombre: "Bloqueado", categoria: "excepcion", terminal: false, alternativo: true },
  { id: 8, nombre: "Cancelado", categoria: "excepcion", terminal: true, alternativo: true },
  { id: 9, nombre: "Detenido", categoria: "excepcion", terminal: false, alternativo: true },
];
function estatusLectura(id: number): EstatusSeguimiento {
  const item = estatus.find(estado => estado.id === id)!;
  return { id: item.id, nombre: item.nombre };
}
const documento = {
  id: "44444444-4444-4444-8444-444444444444",
  cliente_id: clienteId,
  tipo_documento_id: 9,
  nombre_archivo_original: "constancia.pdf",
  mime_type: "application/pdf",
  estatus: "por_confirmar",
  numero_referencia: null,
  fecha_carga: "2026-11-25T00:00:00.000Z",
  observaciones: null,
  subido_por: null,
  etapa_tramite_id: null,
  tipo_documento: { nombre: "Constancia" },
  etapa_tramite: null,
  modalidad: "modalidad_10",
  general: false,
};
const agenda = {
  zona_horaria: "America/Cancun",
  eventos: [],
  compromisos: [],
  citas_imss: [],
};

function sesionGestion(rol = "asesor") {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = `cabecera.${btoa(JSON.stringify({ exp })).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")}.firma`;
  sessionStorage.setItem(
    "h3ga.sesion",
    JSON.stringify({
      token,
      expiraEn: exp * 1000,
      usuario: { id: "usuario-e2e", nombre: "Asesor", rol },
    }),
  );
}

async function simularApi(page: import("@playwright/test").Page) {
  const seguimientos: (SeguimientoBackend & { estatus: EstatusSeguimiento })[] = [
    {
      modalidad: "modalidad_10",
      etapa_tramite_id: "e-10",
      estatus: estatusLectura(2),
      avance_porcentaje: 10,
      fecha_compromiso: null,
      fecha_completada: null,
      accion_a_realizar: null,
      fecha_cita_imss: "2026-12-20T00:00:00.000Z",
      ultimo_salario_diario_registrado: "350.25",
      motivo_cierre: null,
      creado_el: "2026-10-20T00:00:00Z",
      actualizado_el: "2026-11-25T00:00:00Z",
    },
    {
      modalidad: "modalidad_40_retroactiva",
      etapa_tramite_id: "e-40r",
      estatus: estatusLectura(4),
      avance_porcentaje: 40,
      fecha_compromiso: null,
      fecha_completada: null,
      accion_a_realizar: null,
      fecha_cita_imss: "2026-12-22T00:00:00.000Z",
      ultimo_salario_diario_registrado: "500.00",
      motivo_cierre: null,
      creado_el: "2026-10-20T00:00:00Z",
      actualizado_el: "2026-11-25T00:00:00Z",
    },
  ];
  const escrituras: Record<string, unknown>[] = [];
  const aplicacion = () => ({
    id: "33333333-3333-4333-8333-333333333333",
    cliente_id: clienteId,
    tipo_modalidad: "mixto",
    estado_general: seguimientos.every(
      (item) => item.estatus.nombre === "Cancelado",
    )
      ? "CANCELADO"
      : seguimientos.every((item) => item.estatus.nombre === "Por iniciar")
        ? "PENDIENTE"
        : seguimientos.every(
              (item) =>
                item.estatus.nombre === "Finalizado" ||
                item.estatus.nombre === "Cancelado",
            )
          ? "FINALIZADO"
          : "EN PROCESO",
    modalidades: seguimientos,
  });
  await page.route("**/api/**", route => route.fulfill({ status: 404, json: { message: "Ruta sin simular" } }));
  await page.route("**/api/avisos?**", route => route.fulfill({ json: [] }));
  await page.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "usuario-e2e",
        nombre: "Asesor",
        apellido_paterno: "Prueba",
        apellido_materno: null,
        correo_electronico: "prueba@example.com",
        rol_id: 1,
        activo: true,
        roles: { nombre: "asesor" },
      }),
    }),
  );
  await page.route("**/api/gestion/modalidades/**", (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    let body: unknown = null;
    let status = 200;
    if (url.pathname.endsWith("/catalogos")) body = { estatus };
    else if (url.pathname.endsWith("/clientes")) {
      const matching =
        !url.searchParams.get("q") ||
        cliente.nombre
          .toLowerCase()
          .includes(url.searchParams.get("q")!.toLowerCase());
      const estadoId = url.searchParams.get("estatus_id");
      const filtrado =
        matching &&
        (!estadoId ||
          seguimientos.some((item) => item.estatus.id === Number(estadoId)));
      body = {
        data: filtrado ? [{ ...cliente, seguimiento: aplicacion() }] : [],
        pagination: {
          page: 1,
          limit: 20,
          total: filtrado ? 1 : 0,
          totalPages: filtrado ? 1 : 0,
        },
      };
    } else if (url.pathname.endsWith("/clientes/" + clienteId))
      body = {
        cliente,
        seguimiento: aplicacion(),
        agenda,
        documentos: [documento],
      };
    else if (url.pathname.includes("/modalidades/")) {
      const item = seguimientos.find((item) =>
        url.pathname.endsWith(item.modalidad),
      );
      if (!item) status = 404;
      else if (method === "PATCH") {
        const cambios = route.request().postDataJSON() as Record<
          string,
          string | number | null
        >;
        escrituras.push(cambios);
        if (cambios.estatus_id !== undefined) {
          item.estatus = estatusLectura(Number(cambios.estatus_id));
          if (item.estatus.id === 2) item.avance_porcentaje = 10;
          if (item.estatus.id === 6) item.avance_porcentaje = 100;
        }
        if (cambios.avance_porcentaje !== undefined) item.avance_porcentaje = Number(cambios.avance_porcentaje);
        if (cambios.motivo_rechazo !== undefined)
          item.motivo_cierre = cambios.motivo_rechazo as string;
        if (cambios.fecha_cita_imss !== undefined)
          item.fecha_cita_imss =
            cambios.fecha_cita_imss === null
              ? null
              : `${cambios.fecha_cita_imss}T00:00:00.000Z`;
        if (cambios.ultimo_salario_diario_registrado !== undefined)
          item.ultimo_salario_diario_registrado =
            cambios.ultimo_salario_diario_registrado as string;
        body = item;
      } else
        body = {
          cliente,
          seguimiento: item,
          diagnostico_referencia: {
            trabaja_cuenta_propia: "Sí",
            actividad_economica: "Comercio",
            ingreso_mensual_aproximado: "12000",
            modalidad10_criterios: [],
            diagnostico_objetivos_m10: [],
          },
          etapa_referencia: null,
          limitaciones: {
            etapa_no_disponible: true,
            sincronizacion_etapa_modalidad: false,
            finales_alternativos_pendientes: false,
          },
        };
    } else status = 404;
    return route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  return { escrituras };
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(sesionGestion);
});

test("catálogos reales, filtro por ID y estado general del backend", async ({
  page,
}) => {
  await simularApi(page);
  await page.goto("/modalidades");
  await expect(page.getByRole("article")).toHaveCount(1);
  await expect(page.getByRole("article")).toContainText("EN PROCESO");
  await expect(page.getByLabel("Estatus")).toHaveValue("");
  await expect(page.getByLabel("Estatus").locator("option")).toHaveCount(9);
  await page.getByLabel("Estatus").selectOption("7");
  await expect(
    page.getByText("No se encontraron clientes con esos filtros."),
  ).toBeVisible();
  await page.getByLabel("Estatus").selectOption("2");
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("formulario independiente, cancelación y persistencia tras recargar", async ({
  page,
}) => {
  const api = await simularApi(page);

  await page.goto("/modalidades/" + clienteId);
  await page.getByRole("tab", { name: "Modalidad 10" }).click();

  await page.getByLabel("Fecha de cita IMSS").fill("2027-02-15");
  await page.getByLabel("Último salario diario registrado").fill("420.20");

  await page.getByRole("button", { name: "Cancelar" }).click();

  await expect(page.getByLabel("Fecha de cita IMSS")).toHaveValue("2026-12-20");

  await expect(
    page.getByLabel("Último salario diario registrado"),
  ).toHaveValue("350.25");

  expect(api.escrituras).toHaveLength(0);

  await page.getByLabel("Fecha de cita IMSS").fill("2027-02-15");
  await page.getByLabel("Último salario diario registrado").fill("420.20");

  await page.getByRole("button", {
    name: "Guardar cambios",
    exact: true,
  }).last().click();

  await expect(page.getByLabel("Fecha de cita IMSS")).toHaveValue("2027-02-15");

  await expect.poll(() => api.escrituras.length).toBe(1);

  expect(api.escrituras[0]).toEqual({
    fecha_cita_imss: "2027-02-15",
    ultimo_salario_diario_registrado: expect.any(String),
  });

  expect(
    Number(api.escrituras[0]?.ultimo_salario_diario_registrado),
  ).toBe(420.2);

  await page.reload();

  await page.getByRole("tab", { name: "Modalidad 10" }).click();

  await expect(
    page.getByLabel("Último salario diario registrado"),
  ).toHaveValue(/^420\.20?$/);

  await page.getByRole("tab", {
    name: "Modalidad 40 retroactiva",
  }).click();

  await expect(
    page.getByLabel("Último salario diario registrado"),
  ).toHaveValue(/^500(?:\.0{1,2})?$/);
});

test("stepper, estados alternativos y reactivación usan una solicitud por cambio", async ({
  page,
}) => {
  const api = await simularApi(page);

  await page.goto("/modalidades/" + clienteId);

  await page.getByRole("tab", {
    name: "Modalidad 10",
    exact: true,
  }).click();

  const guardar = page.getByRole("button", {
    name: "Guardar cambios",
    exact: true,
  }).first();

  const selectorEstatus = page.getByRole("combobox", {
    name: "Estatus",
    exact: true,
  });
  const avance = page.getByRole("spinbutton", { name: /Avance \(%\)/ });

  // 1. Finalizar.
  await page.getByRole("button", {
    name: "Finalizado",
    exact: true,
  }).click();

  await expect(selectorEstatus).toHaveValue("6");
  expect(api.escrituras).toHaveLength(0);

  await guardar.click();

  await expect.poll(() => api.escrituras.length).toBe(1);
  await expect(guardar).toBeDisabled();
  await expect(avance).toHaveValue("100");

  // 2. Bloquear con motivo.
  await page.getByRole("button", {
    name: "Bloqueado",
    exact: true,
  }).click();

  await expect(selectorEstatus).toHaveValue("7");

  await page.getByLabel("Motivo de bloqueo").fill(
    "Falta documento",
  );

  await guardar.click();

  await expect.poll(() => api.escrituras.length).toBe(2);
  await expect(guardar).toBeDisabled();
  await expect(avance).toHaveValue("100");

  // 3. Detener.
  await page.getByRole("button", {
    name: "Detenido",
    exact: true,
  }).click();

  await expect(selectorEstatus).toHaveValue("9");

  await guardar.click();

  await expect.poll(() => api.escrituras.length).toBe(3);
  await expect(guardar).toBeDisabled();
  await expect(avance).toHaveValue("100");

  // 4. Reactivar.
  await page.getByRole("button", {
    name: "En proceso cliente",
    exact: true,
  }).click();

  await expect(selectorEstatus).toHaveValue("3");
  await expect(guardar).toBeDisabled();
  await avance.fill("65");

  await guardar.click();

  await expect.poll(() => api.escrituras.length).toBe(4);
  await expect(guardar).toBeDisabled();

  expect(api.escrituras).toEqual([
    { estatus_id: 6 },
    {
      estatus_id: 7,
      motivo_rechazo: "Falta documento",
    },
    { estatus_id: 9 },
    { estatus_id: 3, avance_porcentaje: 65 },
  ]);

  // Comprobar persistencia.
  await page.reload();

  await page.getByRole("tab", {
    name: "Modalidad 10",
    exact: true,
  }).click();

  await expect(selectorEstatus).toHaveValue("3");
  await expect(avance).toHaveValue("65");
  expect(api.escrituras).toHaveLength(4);

  await avance.fill("75");
  await page.getByRole("button", { name: "Guardar cambios", exact: true }).last().click();
  await expect.poll(() => api.escrituras.length).toBe(5);
  expect(api.escrituras[4]).toEqual({ avance_porcentaje: 75 });
  await expect(page.getByText("Avance de la modalidad:", { exact: false })).toContainText("75%");
});

test("documentos solo de lectura y diseño a 1440 y 1920 píxeles", async ({
  page,
}, testInfo) => {
  await simularApi(page);
  for (const width of [1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/modalidades/" + clienteId);
    await page.getByRole("tab", { name: "Modalidad 10" }).click();
    await expect(
      page.getByRole("row", { name: /constancia.pdf/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Seleccionar o arrastrar un archivo/ }),
    ).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath(`modalidades-${width}.png`),
      fullPage: true,
    });
  }
});

test("lista vacía y errores no muestran clientes ficticios", async ({ page }) => {
  await simularApi(page);
  await page.route("**/api/gestion/modalidades/clientes?**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      }),
    }),
  );
  await page.goto("/modalidades");
  await expect(
    page.getByText("No se encontraron clientes con esos filtros."),
  ).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  await page.route("**/api/gestion/modalidades/clientes?**", (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: "{}" }),
  );
  await page.reload();
  await expect(page.getByRole("alert")).toContainText(
    "No se pudo consultar Modalidades.",
  );
  await expect(page.getByRole("article")).toHaveCount(0);
});

test("asesor no ve un cliente denegado y auxiliar no accede", async ({
  page,
  browser,
  baseURL,
}) => {
  await simularApi(page);
  await page.route("**/api/gestion/modalidades/clientes/" + clienteId, (route) =>
    route.fulfill({ status: 403, contentType: "application/json", body: "{}" }),
  );
  await page.goto("/modalidades/" + clienteId);
  await expect(page.getByText("Acceso denegado a este cliente.")).toBeVisible();
  const contexto = await browser.newContext({ baseURL });
  await contexto.addInitScript(sesionGestion, "auxiliar");
  await contexto.route("**/api/**", (route) =>
    route.fulfill({ status: 404, json: { message: "Ruta sin simular" } }),
  );
  await contexto.route("**/api/avisos?**", (route) => route.fulfill({ json: [] }));
  await contexto.route("**/api/auth/me", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "usuario-e2e",
        nombre: "Auxiliar",
        apellido_paterno: "Prueba",
        apellido_materno: null,
        correo_electronico: "prueba@example.com",
        rol_id: 2,
        activo: true,
        roles: { nombre: "auxiliar administrativo" },
      }),
    }),
  );
  const auxiliar = await contexto.newPage();
  await auxiliar.goto("/modalidades");
  await expect(auxiliar).toHaveURL(new URL("/", baseURL).toString());
  await contexto.close();
});

test("sesión expirada y cliente inexistente muestran estados distintos", async ({
  page,
}) => {
  await simularApi(page);
  await page.route("**/api/gestion/modalidades/clientes?**", (route) =>
    route.fulfill({ status: 401, contentType: "application/json", body: "{}" }),
  );
  await page.goto("/modalidades");
  // Con la autenticación unificada, un 401 cierra la sesión y envía al inicio de sesión.
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("article")).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem("h3ga.sesion"))).toBeNull();
  await page.route("**/api/gestion/modalidades/clientes/" + clienteId, (route) =>
    route.fulfill({ status: 404, contentType: "application/json", body: "{}" }),
  );
  await page.addInitScript(sesionGestion);
  await page.goto("/modalidades/" + clienteId);
  await expect(page.getByText("Cliente no encontrado.")).toBeVisible();
});
