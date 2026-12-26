import { expect, expectTypeOf, test } from 'vitest'
import type {
  BuildNetlist,
  CircuitDocument,
  CircuitResult,
  Measure,
  SaveFile,
  SolveCircuit,
} from '../src/contracts'

test('shared interfaces expose no runtime dependencies in Node', async () => {
  expect(typeof document).toBe('undefined')
  expect(Object.keys(await import('../src/contracts'))).toEqual([])
})

// These assertions are enforced by npm run typecheck, including during production builds.
test('the storage, topology, solution and measurement boundaries agree', () => {
  expectTypeOf<SaveFile['document']>().toEqualTypeOf<CircuitDocument>()
  expectTypeOf<Parameters<BuildNetlist>[0]>().toEqualTypeOf<CircuitDocument>()
  expectTypeOf<Parameters<SolveCircuit>[0]>().toEqualTypeOf<ReturnType<BuildNetlist>>()
  expectTypeOf<Parameters<Measure>[1]>().toEqualTypeOf<ReturnType<SolveCircuit>>()
  expectTypeOf<Extract<CircuitResult, { status: 'failed' }>['readings']>().toBeUndefined()
})
