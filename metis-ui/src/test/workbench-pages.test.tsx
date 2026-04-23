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

describe('tools pages', () => {
  it('renders the tools list', () => {
    renderAt('/tools')

    expect(screen.getByRole('heading', { name: 'Canvas-backed workflows', level: 3 })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Inbox Router' })).toBeInTheDocument()
  })

  it('opens the node inspector from the canvas', () => {
    renderAt('/tools/tool-inbox')

    expect(screen.getByRole('heading', { name: 'Inbox Router', level: 3 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Capture input/i }))
    expect(screen.getByRole('heading', { name: 'Capture input', level: 3 })).toBeInTheDocument()
  })
})

describe('knowledge base pages', () => {
  it('renders the index semantic search surface', () => {
    renderAt('/knowledge-bases')

    expect(screen.getByRole('heading', { name: 'Indexed knowledge bases', level: 3 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Ask the indexed corpus', level: 3 })).toBeInTheDocument()
  })

  it('renders the detail semantic search surface', () => {
    renderAt('/knowledge-bases/kb-support')

    expect(screen.getByRole('heading', { name: 'Support KB', level: 2 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Find related content', level: 3 })).toBeInTheDocument()
  })
})

describe('settings pages', () => {
  it('renders the settings baseline content', () => {
    renderAt('/settings')
    expect(screen.getByRole('heading', { name: 'Presentation and routing', level: 3 })).toBeInTheDocument()
  })

  it('renders the organizations baseline content', () => {
    renderAt('/organizations')
    expect(screen.getByRole('heading', { name: 'Organization records', level: 3 })).toBeInTheDocument()
  })

  it('renders the projects baseline content', () => {
    renderAt('/projects')
    expect(screen.getByRole('heading', { name: 'Project records', level: 3 })).toBeInTheDocument()
  })
})
