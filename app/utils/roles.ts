// roles.id del backend (apps/api/src/common/auth/roles-sistema.ts): el único lugar que los relaciona con el rol del token.
export const ROL_ID = { asesor: 1, auxiliar: 2, supervisor: 3 } as const

// El catálogo llama "Supervisor Operativo (Admin)" al rol del supervisor; en pantalla va sin la aclaración.
export function nombreRolVisible(nombre: string): string {
  return nombre.replace(/\s*\(admin\)\s*$/i, '')
}

// Resumen de usuarios de un rol en lenguaje claro: "3 activos de 3 usuarios", o con bajas "1 activo, 1 inactivo".
export function resumenUsuariosRol(activos: number, total: number): string {
  if (total === 0) return 'Sin usuarios'
  const inactivos = total - activos
  if (inactivos === 0) return `${activos} ${activos === 1 ? 'activo' : 'activos'} de ${total} ${total === 1 ? 'usuario' : 'usuarios'}`
  return `${activos} ${activos === 1 ? 'activo' : 'activos'}, ${inactivos} ${inactivos === 1 ? 'inactivo' : 'inactivos'}`
}
