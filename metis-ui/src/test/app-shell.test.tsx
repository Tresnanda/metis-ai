import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppProviders } from '../app/providers'
import { createAppRouter } from '../app/router'
import { RouterProvider } from 'react-router-dom'

describe('app shell', () => {
  it('renders the shell and primary navigation links', () => {
    render(
      <AppProviders>
        <RouterProvider router={createAppRouter(['/overview'])} />
      </AppProviders>,
    )

    expect(screen.getAllByRole('banner')).toHaveLength(2)
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Bottom' })).toBeInTheDocument()

    for (const label of [
      'Overview',
      'Agents',
      'Tools',
      'Knowledge Bases',
      'Runs',
      'Conversations',
      'Settings',
      'Organizations',
      'Projects',
    ]) {
      expect(screen.getByRole('link', { name: label })).toBeInTheDocument()
    }

    expect(screen.getByRole('heading', { name: 'Overview', level: 1 })).toBeInTheDocument()
    expect(screen.getByText(/system-wide health/i)).toBeInTheDocument()
    expect(screen.getByText(/healthy services/i)).toBeInTheDocument()
  })
})
