import { CanvasTexture, SRGBColorSpace } from 'three'
import { board, holeById } from '../../board'

/** One local print pass for all silk-screen details. Coordinates are in mm
 * with the same origin and axes as the board layout. */
export function screenPrint() {
  const { widthMm: w, heightMm: h } = board
  const sheet = document.createElement('canvas')
  sheet.width = 4096
  sheet.height = Math.round(sheet.width * h / w)
  const pen = sheet.getContext('2d')!
  pen.scale(sheet.width / w, sheet.height / h)
  pen.fillStyle = '#f3efe3'
  pen.fillRect(0, 0, w, h)
  pen.textBaseline = 'middle'
  pen.textAlign = 'center'
  pen.lineCap = 'round'

  function line(x1: number, y1: number, x2: number, y2: number, width: number) {
    pen.lineWidth = width
    pen.beginPath()
    pen.moveTo(x1, y1)
    pen.lineTo(x2, y2)
    pen.stroke()
  }
  for (const edge of ['top', 'bottom']) {
    for (const polarity of ['plus', 'minus']) {
      const prefix = edge + '.' + polarity
      const positive = polarity === 'plus'
      const rowY = holeById.get(prefix + '.1')!.yMm
      const stripeY = rowY + (positive ? -1.61 : 1.61)
      pen.strokeStyle = positive ? '#c20912' : '#093bba'
      for (const x of [3.35, w - 3.35]) {
        line(x - 0.89, rowY, x + 0.89, rowY, 0.49)
        if (positive) line(x, rowY - 0.89, x, rowY + 0.89, 0.49)
      }
      for (const segment of ['left', 'right']) {
        const xs = board.holes.filter(hole => hole.groupId === prefix + '.' + segment)
          .map(hole => hole.xMm)
        line(Math.min(...xs) - 1.23, stripeY, Math.max(...xs) + 1.23, stripeY, 0.62)
      }
    }
  }

  pen.fillStyle = pen.strokeStyle = '#141a20'
  pen.lineWidth = 0.07
  pen.font = 'bold 2.19px Arial, sans-serif'
  function label(text: string, x: number, y: number) {
    pen.strokeText(text, x, y)
    pen.fillText(text, x, y)
  }
  for (const letter of 'ABCDEFGHIJ') {
    const y = holeById.get(letter + '1')!.yMm + 0.09
    label(letter, 1.94, y)
    label(letter, w - 1.94, y)
  }
  pen.font = 'bold 2.42px Arial, sans-serif'
  for (let col = 1; col <= 63; col++) {
    if (col !== 1 && col % 5 !== 0 && col !== 63) continue
    const x = holeById.get('A' + col)!.xMm
    label(String(col), x, 11.1)
    label(String(col), x, h - 10.86)
  }
  const texture = new CanvasTexture(sheet)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}
