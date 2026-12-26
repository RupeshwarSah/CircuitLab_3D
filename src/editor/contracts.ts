import type { BoardLayout } from '../model/board'
import type { CircuitDocument, Component, ComponentId, Wire, WireId } from '../model/circuit'

/** Each command describes a complete edit. Previews and history navigation are separate. */
export type EditorCommand =
  | { readonly kind: 'putComponent'; readonly component: Component }
  | { readonly kind: 'removeComponent'; readonly id: ComponentId }
  | { readonly kind: 'putWire'; readonly wire: Wire }
  | { readonly kind: 'removeWire'; readonly id: WireId }

export type EditResult =
  | { readonly status: 'accepted'; readonly document: CircuitDocument; readonly electrical: boolean }
  | { readonly status: 'rejected'; readonly reason: string }

export type ApplyEdit = (
  document: CircuitDocument,
  board: BoardLayout,
  command: EditorCommand,
) => EditResult
