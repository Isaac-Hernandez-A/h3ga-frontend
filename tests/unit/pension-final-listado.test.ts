import { describe, expect, it } from "vitest";
import {
  FILTRO_FASE_ETAPA_PASO,
  ORDEN_LISTADO_OPCIONES,
  mensajeErrorListado,
  ordenBackendDesdeUi,
} from "../../app/composables/usePensionFinal";
import { ApiError } from "../../app/utils/api-error";

describe("pension-final listado (mapeos puros)", () => {
  it("mapea filtros de fase a etapa_paso backend", () => {
    expect(FILTRO_FASE_ETAPA_PASO.imss).toBe(8);
    expect(FILTRO_FASE_ETAPA_PASO.afore).toBe(9);
    expect(FILTRO_FASE_ETAPA_PASO.sar92).toBe(10);
  });

  it("expone opciones de orden visibles y mapea a backend soportado", () => {
    expect(ORDEN_LISTADO_OPCIONES).toEqual(["Más recientes", "Más antiguos"]);
    expect(ordenBackendDesdeUi("Más recientes")).toBe("recientes");
    expect(ordenBackendDesdeUi("Más antiguos")).toBe("antiguos");
  });

  it("mapea errores API a mensajes claros sin fallback", () => {
    expect(mensajeErrorListado(new ApiError(401, "x"))).toContain("sesión");
    expect(mensajeErrorListado(new ApiError(403, "x"))).toContain("permiso");
    expect(mensajeErrorListado(new ApiError(429, "x"))).toContain("Demasiadas");
    expect(mensajeErrorListado(new ApiError(0, "x"))).toContain("conectar");
    expect(mensajeErrorListado(new ApiError(500, "fallo"))).toContain("fallo");
  });
});
