import assert from 'node:assert/strict'

// Binding names are consumed by the runtime. Mesh names unrelated to interaction
// are deliberately free to change when the Blender generators batch geometry.
export const sourceVersion = '1.0.0'
export const models = {
  resistor: { nodes: ['pin_a', 'pin_b'], pitch: 10.16, materials: ['bands'] },
  led: { nodes: ['pin_anode', 'pin_cathode', 'led_lens'], pitch: 2.54, materials: ['led_lens', 'led_glow'] },
  switch: { nodes: ['pin_a', 'pin_b', 'switch_lever'], pitch: 5.08 },
  battery: { nodes: ['pin_positive', 'pin_negative'] },
  multimeter: { nodes: ['dial_pivot', 'display', 'jack_red', 'jack_black'] },
  probe: { nodes: ['probe_tip', 'probe_tail'], materials: ['probe_grip'] },
  workbench: { nodes: [] },
}

export function verifyBudget(assets) {
  let uniqueBytes = 0
  let meterBytes = 0
  let meterTriangles = 0
  let meterCalls = 0
  for (const { key, bytes, triangles, drawCalls } of Object.values(assets)) {
    uniqueBytes += bytes
    if (key === 'multimeter' || key === 'probe') {
      // A pair of physical probes uses one cached GLB.
      const copies = key === 'probe' ? 2 : 1
      meterBytes += bytes
      meterTriangles += triangles * copies
      meterCalls += drawCalls * copies
    } else {
      const [maxSize, maxTriangles, maxCalls] = key === 'workbench'
        ? [3072, 60000, 25] : [150, 3000, 4]
      assert(bytes <= maxSize * 1024, `${key} exceeds ${maxSize} KiB`)
      assert(triangles <= maxTriangles, `${key} exceeds ${maxTriangles} triangles`)
      assert(drawCalls <= maxCalls, `${key} exceeds ${maxCalls} draw calls`)
    }
  }
  assert(meterBytes <= 750 * 1024, 'Meter assets exceed 750 KiB')
  assert(meterTriangles <= 15000, 'Meter plus both probes exceed 15000 triangles')
  assert(meterCalls <= 12, 'Meter plus both probes exceed 12 draw calls')
  assert(uniqueBytes <= 8 * 1024 ** 2, 'Models exceed 8 MiB')
}
