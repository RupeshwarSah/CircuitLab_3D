import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three'
import { addAnchors, bandsFor, type AssetProps } from './bindings'

/** Local, millimeter-scale substitutes for both loading and failure. */
export function fallback({ kind, resistanceOhms = 1000 }: AssetProps) {
  const model = new Group()
  model.name = kind + '-fallback'
  addAnchors(model, kind)
  const metal = '#a5adb6'
  const dark = '#272936'
  const red = '#dc211c'
  function part(shape: BoxGeometry | CylinderGeometry | SphereGeometry,
    color: string, x: number, y: number, z: number, name = '') {
    const material = new MeshStandardMaterial({ color, metalness: color === metal ? 0.66 : 0.05 })
    material.name = name
    const mesh = new Mesh(shape, material)
    mesh.position.set(x, y, z)
    model.add(mesh)
    return mesh
  }
  function legs(spacing: number, height: number) {
    for (const x of [0, spacing]) {
      part(new CylinderGeometry(0.23, 0.23, height + 0.65, 8), metal, x, (height - 0.65) / 2, 0)
    }
  }
  switch (kind) {
    case 'resistor': {
      legs(10.16, 1.83)
      const axial = (length: number, radius: number, x: number, tint: string) => {
        part(new CylinderGeometry(radius, radius, length, 16), tint, x, 1.83, 0).rotation.z = Math.PI / 2
      }
      axial(10.16, 0.23, 5.08, metal)
      axial(6.36, 1.17, 5.08, '#debc88')
      const bands = bandsFor(resistanceOhms)
      for (const [i, x] of [3, 4.15, 5.3, 7.2].entries()) axial(0.45, 1.18, x, bands[i]!)
      break
    }
    case 'led':
      legs(2.54, 2.5)
      part(new CylinderGeometry(1.46, 1.5, 2.5, 20), red, 1.27, 2.83, 0, 'led_lens')
      part(new SphereGeometry(1.46, 20, 10, 0, 2 * Math.PI, 0, Math.PI / 2), red, 1.27, 4.06, 0, 'led_lens')
      part(new CylinderGeometry(1.82, 1.82, 0.6, 20), red, 1.27, 1.58, 0)
      part(new BoxGeometry(0.4, 0.62, 2), dark, 2.86, 1.58, 0)
      break
    case 'switch':
      legs(5.08, 1.35)
      part(new BoxGeometry(6.2, 3, 3.9), dark, 2.54, 1.94, 0)
      model.getObjectByName('switch_lever')!.add(part(new CylinderGeometry(0.76, 0.5, 3.6), metal, 0, 1.2, 0))
      break
    case 'battery':
      part(new BoxGeometry(44, 17, 26), dark, -1.5, 8.5, 0)
      part(new BoxGeometry(9, 17.1, 26.1), '#e98c32', 15.9, 8.5, 0)
      for (const z of [-6.35, 6.35]) {
        part(new CylinderGeometry(2.6, 2.6, 3, 12), metal, 22, 8.5, z).rotation.z = Math.PI / 2
        part(new BoxGeometry(4.4, 0.14, 0.82), dark, 15.9, 17.08, z)
      }
      part(new BoxGeometry(0.82, 0.16, 4.4), dark, 15.9, 17.08, -6.35)
      break
    case 'probe':
      part(new CylinderGeometry(0.55, 0.15, 8, 12), metal, 0, 4, 0)
      part(new CylinderGeometry(1.8, 1.45, 24, 16), red, 0, 20, 0, 'probe_grip')
      break
    case 'multimeter':
      part(new BoxGeometry(48, 10, 78), '#e9a229', 0, 5, 0)
      part(new BoxGeometry(43, 1, 72), dark, 0, 10.25, 0)
      part(new BoxGeometry(36, 0.2, 14), '#acbca6', 0, 10.8, -20.5)
      part(new CylinderGeometry(10, 10, 3, 24), '#17191c', 0, 11.7, 5)
      model.getObjectByName('dial_pivot')!.add(part(new BoxGeometry(1.5, 0.2, 7), '#ffffff', 0, 2.1, -5))
      for (const x of [-9, 9]) part(new CylinderGeometry(3, 3, 2), x < 0 ? '#101215' : red, x, 11, 28)
      break
    case 'workbench': {
      const enamel = '#217c7c'
      part(new CylinderGeometry(10, 12.3, 3.8, 24), enamel, -17, 1.9, -4)
      part(new CylinderGeometry(1.2, 1.2, 24), metal, -17, 13.5, -10).rotation.x = -0.55
      part(new CylinderGeometry(1.2, 1.2, 22), metal, -17, 32, -8).rotation.x = 0.78
      part(new CylinderGeometry(4.4, 10.3, 12, 24), enamel, -17, 36, 6).rotation.x = -0.65
      for (const [x, z, winding] of [[5, 7.8, '#b76342'], [19.9, -7.4, metal]] as const) {
        part(new CylinderGeometry(7.6, 7.6, 10, 20), winding, x, 6, z)
        for (const y of [0.65, 11.35]) part(new CylinderGeometry(8.8, 8.8, 1.3, 20), dark, x, y, z)
      }
      break
    }
  }
  return model
}
