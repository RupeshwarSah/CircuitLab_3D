// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { App } from './App'

afterEach(cleanup)

test('the React shell mounts with one accessible project heading', () => {
  render(<App />)
  expect(screen.getByRole('heading', { level: 1, name: 'CircuitLab 3D' })).toBeVisible()
})
