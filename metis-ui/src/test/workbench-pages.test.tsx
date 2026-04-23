import { fireEvent, render, screen, within, waitFor } from '@testing-library/react'
import { RouterProvider } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAppRouter } from '../app/router'

function renderAt(path: string) {
  const router = createAppRouter([path])

  return render(<RouterProvider router={router} />)
}

describe('runs page', () => {
  it('filters by search and renders density controls', async () => {
    renderAt('/runs')

    expect(screen.getByRole('heading', { name: 'Execution history', level: 3 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Compact' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Comfortable' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Spacious' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Search runs'), { target: { value: 'sandbox' } })

    const table = within(screen.getByRole('table'))
    expect(table.getByRole('link', { name: 'Sandbox regression' })).toBeInTheDocument()
    expect(table.queryByRole('link', { name: 'Invoice cleanup' })).not.toBeInTheDocument()
  })
})

describe('conversations page', () => {
  it('filters conversations by status and search', async () => {
    renderAt('/conversations')

    fireEvent.change(screen.getByLabelText('Conversation status'), { target: { value: 'open' } })
    fireEvent.change(screen.getByLabelText('Search conversations'), { target: { value: 'billing' } })

    const table = within(screen.getByRole('table'))
    expect(table.getByRole('link', { name: 'Billing hold escalation' })).toBeInTheDocument()
    expect(table.queryByRole('link', { name: 'Pricing negotiation' })).not.toBeInTheDocument()
  })
})

describe('agents page', () => {
  it('sorts the catalog and allows filtering', async () => {
    renderAt('/agents')

    fireEvent.change(screen.getByLabelText('Agent sort'), { target: { value: 'name-asc' } })

    const table = within(screen.getByRole('table'))
    const firstLink = table.getAllByRole('link')[0]
    expect(firstLink).toHaveTextContent('Billing Triage')

    fireEvent.change(screen.getByLabelText('Agent status'), { target: { value: 'ready' } })

    expect(table.getByRole('link', { name: 'Support Router' })).toBeInTheDocument()
    expect(table.queryByRole('link', { name: 'Billing Triage' })).not.toBeInTheDocument()
  })
})

describe('agent editor page', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('blocks navigation while dirty and proceeds after confirmation', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm')

    confirmSpy.mockReturnValue(false)
    renderAt('/agents/agent-support')

    const nameInput = screen.getByLabelText('Name')
    fireEvent.change(nameInput, { target: { value: 'Support Router v2' } })
    fireEvent.click(screen.getByRole('link', { name: 'Overview' }))

    await waitFor(() => expect(confirmSpy).toHaveBeenCalled())
    expect(screen.getByRole('heading', { name: 'Support Router v2', level: 2 })).toBeInTheDocument()

    confirmSpy.mockReturnValue(true)
    fireEvent.click(screen.getByRole('link', { name: 'Overview' }))

    await waitFor(() => expect(screen.getByRole('heading', { name: 'Overview', level: 2 })).toBeInTheDocument())
  })
})
