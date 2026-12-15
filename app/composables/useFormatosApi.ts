import type { ConsultaFormatos, DatosFormato, DependenciaFormato, FormatoApi, RespuestaFormatosApi } from '~/types/formato-institucional'
import { useGestionApi } from '~/composables/useGestionApi'

const RUTA = '/gestion/formatos'

export function useFormatosApi() {
  const api = useGestionApi()
  return {
    dependencias: () => api.get<DependenciaFormato[]>(`${RUTA}/dependencias`),
    listar: (query: ConsultaFormatos) => api.get<RespuestaFormatosApi>(RUTA, { query }),
    biblioteca: (query: ConsultaFormatos) => api.get<RespuestaFormatosApi>(`${RUTA}/biblioteca`, { query }),
    detalle: (id: number) => api.get<FormatoApi>(`${RUTA}/${id}`),
    crearEnlace: (datos: DatosFormato) => api.post<FormatoApi>(RUTA, {
      nombre: datos.nombre,
      descripcion: datos.descripcion,
      dependencia_id: datos.dependencia_id,
      tipo_formato: 'enlace',
      enlace_url: datos.enlace_url,
    }),
    cargarArchivo: (datos: DatosFormato) => {
      const cuerpo = new FormData()
      cuerpo.append('nombre', datos.nombre)
      if (datos.descripcion) cuerpo.append('descripcion', datos.descripcion)
      cuerpo.append('dependencia_id', String(datos.dependencia_id))
      cuerpo.append('tipo_formato', datos.tipo_formato)
      if (datos.archivo) cuerpo.append('archivo', datos.archivo)
      return api.post<FormatoApi>(`${RUTA}/archivo`, cuerpo)
    },
    actualizar: (id: number, datos: Pick<DatosFormato, 'nombre' | 'descripcion' | 'enlace_url'> & { dependencia_id?: number }) => api.patch<FormatoApi>(`${RUTA}/${id}`, datos),
    eliminar: (id: number) => api.delete<{ mensaje: string }>(`${RUTA}/${id}`),
    descargar: (id: number, nombre: string) => api.descargar(`${RUTA}/${id}/descargar`, nombre),
    obtenerArchivo: (id: number, nombre: string) => api.obtenerArchivo(`${RUTA}/${id}/descargar`, nombre),
  }
}
