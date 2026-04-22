import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'

describe('App', () => {
  it('renders the locked token foundation copy', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', {
        name: /locked visual foundation for the redesigned frontend/i,
      }),
    ).toBeInTheDocument()
  })
})
