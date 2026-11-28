import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '@/App'
import { setSessionFlag } from '@/auth/sessionFlag'
import { clearAccessToken } from '@/auth/tokenStore'
import { queryClient } from '@/lib/queryClient'
import { dailyLogsHandlers } from '@/mocks/dailyLogsHandlers'
import { doneLogHandlers } from '@/mocks/doneLogHandlers'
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
    server.use(...dailyLogsHandlers(), ...doneLogHandlers())
    renderApp('/work')

    const page = await screen.findByRole('region', { name: 'Work page' })
    expect(within(page).getByRole('region', { name: 'Focus timer' })).toBeInTheDocument()
  })

  it('shows the Daily Log card on the Work page', async () => {
    setSessionFlag()
    server.use(refreshHandler, ...dailyLogsHandlers(), ...doneLogHandlers())
    renderApp('/work')

    const page = await screen.findByRole('region', { name: 'Work page' })
    expect(within(page).getByRole('region', { name: 'Daily Log' })).toBeInTheDocument()
  })

  it('shows the Done Log card after the Daily Log in the same column', async () => {
    setSessionFlag()
    server.use(refreshHandler, ...dailyLogsHandlers(), ...doneLogHandlers())
    renderApp('/work')

    const page = await screen.findByRole('region', { name: 'Work page' })
    const daily = within(page).getByRole('region', { name: 'Daily Log' })
    const done = within(page).getByRole('region', { name: 'Done Log' })
    expect(daily.compareDocumentPosition(done) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(done.parentElement).toBe(daily.parentElement)
  })

  it('shows Not Found when logged out', () => {
    renderApp('/work')

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
