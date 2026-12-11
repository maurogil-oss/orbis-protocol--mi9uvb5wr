import { describe, it, expect, vi } from 'vitest'
import React from 'react'
import '@testing-library/jest-dom'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Layout from '@/components/Layout'

// Mock simples de autenticação
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: null,
    token: '',
    isAuthenticated: false,
    isLoading: false,
    role: 'cliente',
    isAdminOrPerito: false,
    login: vi.fn(),
    logout: vi.fn(),
    refreshAuth: vi.fn(),
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

vi.mock('@/lib/pocketbase/client', () => ({
  default: {
    collection: vi.fn(),
    authStore: {
      record: null,
      token: '',
      model: null,
      onChange: vi.fn(() => () => {}),
      clear: vi.fn(),
    },
    baseUrl: 'http://localhost:8090',
  },
}))

// Onda P0 do dono: a faixa/ticker de regulamentações do topo foi REMOVIDA de
// todas as páginas (home e demais). As referências regulatórias continuam
// existindo apenas em seções de conteúdo (Trilhas, Soluções, Radar, Verificador).
describe('Faixa regulatória rolante (marquee) no Layout global — removida na Onda P0', () => {
  it('não renderiza o marquee regulatório fora da home (ex: em /trilhas)', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/trilhas']}>
        <Layout />
      </MemoryRouter>,
    )

    expect(container.querySelector('.animate-marquee')).toBeNull()
    expect(screen.queryByText(/Mercado Regulado de Carbono/i)).toBeNull()
    expect(screen.queryByText(/IFRS S1\/S2: relato de sustentabilidade/i)).toBeNull()
  })

  it('não renderiza o marquee regulatório na Home', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <Layout />
      </MemoryRouter>,
    )

    expect(container.querySelector('.animate-marquee')).toBeNull()
    expect(screen.queryByText(/Programa MOVER Lei 14\.902\/2024/i)).toBeNull()
    expect(screen.queryByText(/Res\. BCB 4\.945\/2021/i)).toBeNull()
  })
})
