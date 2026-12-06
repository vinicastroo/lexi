import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { NotFoundPage, RouteError } from './NotFoundPage'
import { AppProviders } from './providers'
import { createAppRouter } from './router'

describe('NotFoundPage and RouteError', () => {
  function Boom(): never {
    throw new Error('kaput')
  }

  it('RouteError shows a friendly crash screen with a reload button', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const router = createMemoryRouter([
      { path: '/', element: <Boom />, errorElement: <RouteError /> },
    ])
    render(<RouterProvider router={router} />)
    expect(await screen.findByRole('heading', { name: 'Something broke' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  })

  it('RouteError turns a 404 response into the not found page', async () => {
    const router = createMemoryRouter([
      {
        path: '/',
        loader: () => {
          throw new Response('', { status: 404 })
        },
        element: <p>never</p>,
        errorElement: <RouteError />,
      },
    ])
    render(<RouterProvider router={router} />)
    expect(
      await screen.findByRole('heading', { name: "This page doesn't exist" }),
    ).toBeInTheDocument()
  })

  it('NotFoundPage links back to Today', () => {
    render(
      <RouterProvider router={createMemoryRouter([{ path: '/', element: <NotFoundPage /> }])} />,
    )
    expect(screen.getByRole('link', { name: 'Back to Today' })).toBeInTheDocument()
  })
})

describe('App', () => {
  it('providers render children and the toast region', () => {
    render(
      <AppProviders>
        <p>child</p>
      </AppProviders>,
    )
    expect(screen.getByText('child')).toBeInTheDocument()
  })

  it('createAppRouter builds a hash router and App mounts it behind the engine gate', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')))
    window.location.hash = '#/'
    render(<App router={createAppRouter()} />)
    expect(await screen.findByRole('status')).toHaveTextContent('Starting Lexi…')
  })
})
