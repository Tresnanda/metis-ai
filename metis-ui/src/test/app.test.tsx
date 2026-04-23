import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'

describe('App', () => {
  it('renders the application shell', () => {
    render(<App />)

    expect(screen.getAllByRole('banner')).toHaveLength(2)
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Overview', level: 1 })).toBeInTheDocument()
  })
})
