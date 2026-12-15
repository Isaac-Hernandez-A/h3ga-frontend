import type { FormatoApi, FormatoInstitucional, TipoFormato } from '~/types/formato-institucional'

export function etiquetaTipo(tipo: TipoFormato): string {
  return tipo === 'pdf' ? 'PDF' : tipo === 'word' ? 'Word' : 'Enlace'
}

export function iconoTipo(tipo: TipoFormato): string {
  return tipo === 'pdf' ? 'i-lucide-file-type-2' : tipo === 'word' ? 'i-lucide-file-text' : 'i-lucide-link'
}

export function fechaFormato(fecha: string): string {
  const [anio, mes, dia] = fecha.slice(0, 10).split('-')
  return anio && mes && dia ? `${dia}/${mes}/${anio}` : fecha
}

export function presentarFormato(dato: FormatoApi): FormatoInstitucional {
  const extension = dato.archivo_path?.match(/\.(pdf|doc|docx)$/i)?.[1]?.toLowerCase()
  return {
    id: dato.id,
    nombre: dato.nombre,
    descripcion: dato.descripcion ?? '',
    dependencia: dato.dependencias_formato.nombre,
    dependenciaId: dato.dependencias_formato.id,
    tipo: dato.tipo_formato,
    creado: dato.creado_en,
    nuevo: dato.es_nuevo ?? false,
    archivoNombre: extension ? `formato-${dato.id}.${extension}` : undefined,
    url: dato.enlace_url ?? undefined,
  }
}

export function urlInstitucionalSegura(valor: string | null | undefined): string | null {
  if (!valor) return null
  try {
    const url = new URL(valor)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  }
  catch { return null }
}
