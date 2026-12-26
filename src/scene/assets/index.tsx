import { memo, useEffect, useMemo, useState } from 'react'
import { useThree } from '@react-three/fiber'
import type { Group } from 'three'
import type { Component } from '../../model/circuit'
import { instantiate, type AssetProps } from './bindings'
import { batchModels, type BatchPart } from './batches'
import { subscribe } from './cache'
import { fallback } from './fallback'

export type { AssetKind, AssetProps } from './bindings'

// Key consumers by kind so the previous source is never used for a different model.
function useSource(kind: AssetProps['kind']) {
  const [source, setSource] = useState<Group | null>(null)
  useEffect(() => subscribe(kind, setSource), [kind])
  return source
}

function Display({ options }: { options: AssetProps }) {
  const source = useSource(options.kind)
  const invalidate = useThree(state => state.invalidate)
  const instance = useMemo(() => instantiate(source ?? fallback(options), options, !!source), [source, options])
  useEffect(() => {
    invalidate()
    return instance.dispose
  }, [instance, invalidate])
  return <primitive object={instance.model} dispose={null} />
}

export const Asset = memo(function Asset(props: AssetProps) {
  return <Display key={props.kind} options={props} />
})

interface BatchProps {
  parts: readonly Component[]
  selected: string | null
}

function PartBatch({ kind, parts, selected }: {
  kind: BatchPart['kind']
  parts: readonly BatchPart[]
  selected: string | null
}) {
  const source = useSource(kind)
  const invalidate = useThree(state => state.invalidate)
  const batch = useMemo(() => batchModels(source, parts, selected), [source, parts, selected])
  useEffect(() => {
    invalidate()
    return batch.dispose
  }, [batch, invalidate])
  return <primitive object={batch.group} dispose={null} />
}

/** LEDs retain individual emission and batteries retain independent cables. */
export const BatchedParts = memo(function BatchedParts({ parts, selected }: BatchProps) {
  return (['resistor', 'switch'] as const).map(kind => {
    const items = parts.filter((part): part is BatchPart => part.kind === kind)
    if (!items.length) return null
    return <PartBatch key={kind} kind={kind} parts={items} selected={selected} />
  })
})
