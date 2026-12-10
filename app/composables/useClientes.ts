import type { ActualizarCliente, CatalogoItem, CatalogosCliente, Cliente, CrearCliente } from '~/types/cliente'

// Clientes (el backend filtra el listado por rol) y los catálogos que necesita su formulario.
export function useClientes() {
  const api = useApi()

  return {
    listar: () => api.get<Cliente[]>('/ruta/clientes'),
    obtener: (id: string) => api.get<Cliente>(`/ruta/clientes/${id}`),
    crear: (datos: CrearCliente) => api.post<Cliente>('/ruta/clientes', datos),
    actualizar: (id: string, datos: ActualizarCliente) => api.patch<Cliente>(`/ruta/clientes/${id}`, datos),
    regimenes: () => api.get<CatalogoItem[]>('/catalogos/regimenes'),
    async catalogos(): Promise<CatalogosCliente> {
      const [regimenes, leyesProbables, afores] = await Promise.all([
        api.get<CatalogoItem[]>('/catalogos/regimenes'),
        api.get<CatalogoItem[]>('/catalogos/leyes-probables'),
        api.get<CatalogoItem[]>('/catalogos/afores'),
      ])
      return { regimenes, leyesProbables, afores }
    },
  }
}
