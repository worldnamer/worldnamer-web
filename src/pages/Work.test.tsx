import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '@/App'
import { setSessionFlag } from '@/auth/sessionFlag'
import { clearAccessToken } from '@/auth/tokenStore'
import { queryClient } from '@/lib/queryClient'
import { refreshHandler } from '@/mocks/handlers'
import { server } from '@/mocks/server'

beforeEach(() => {
  queryClient.clear()
  clearAccessToken()
  localStorage.clear()
})

function renderApp(route: string) {
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('the Work page', () => {
  it('shows the focus timer on the Work page for a logged-in user', async () => {
    setSessionFlag()
    server.use(refreshHandler)
    renderApp('/work')

    const page = await screen.findByRole('region', { name: 'Work page' })
    expect(within(page).getByRole('region', { name: 'Focus timer' })).toBeInTheDocument()
  })

  it('shows Not Found when logged out', () => {
    renderApp('/work')

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
