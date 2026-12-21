import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import ServiciosClientePerfil from '~/components/servicios-complementarios/ServiciosClientePerfil.vue'
import type { ClienteBackend } from '~/types/modalidades-api'

const mocks = vi.hoisted(() => ({ get: vi.fn(async () => ({})) }))
mockNuxtImport('useApi', () => () => ({ get: mocks.get }))

const cliente: ClienteBackend = {
  id: '11111111-1111-4111-8111-111111111111', nombre: 'Cliente', apellido_paterno: 'Demo', apellido_materno: null,
  fecha_ingreso: null, nss: null, semanas_imss_reconocidas: null, afore: null, regimen_principal: null,
}

describe('perfil del cliente en Servicios complementarios', () => {
  it('no pide GET /ruta/clientes/:id ni ninguna otra petición al montarse', async () => {
    const wrapper = await mountSuspended(ServiciosClientePerfil, { props: { cliente, seguimiento: [], asesor: 'Asesor Demo' } })
    await flushPromises()
    expect(mocks.get).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Cliente Demo')
  })
})
