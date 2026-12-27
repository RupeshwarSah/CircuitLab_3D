import { registry, type Model } from '../../registry'
import { useId } from 'react'
import { WIRE_COLORS, type PartKind } from './library'

interface ThumbnailProps {
  model?: Model | undefined
  kind: PartKind
  color?: string | undefined
}

/** Instance-local paints keep the inspector and tray independent. */
export function Thumbnail({ kind, model, color = WIRE_COLORS.Red }: ThumbnailProps) {
  const id = useId()
  const metal = `url(#${id}-metal)`
  const gloss = `url(#${id}-gloss)`
  const side = `url(#${id}-side)`
  const jumper = 'M5 30C6 27 10 27 14 25C20 22 19 12 26 11S35 20 42 18L51 14'
  const axial =
    'M11 21Q11 14.6 15 14.6H18Q20 14.6 21 15.6H35Q36 14.6 38 14.6H41Q45 14.6 45 21T41 27.4H38Q36 27.4 35 26.4H21Q20 27.4 18 27.4H15Q11 27.4 11 21'
  return (
    <svg aria-hidden="true" viewBox="0 0 56 42" width="56" height="42" fill="none">
      <defs>
        <linearGradient id={id + '-metal'}>
          <stop stopColor="#738392" />
          <stop offset=".24" stopColor="#f1f8ff" />
          <stop offset=".46" stopColor="#b5c6cf" />
          <stop offset=".67" stopColor="#708090" />
          <stop offset="1" stopColor="#ccdbe2" />
        </linearGradient>
        <linearGradient id={id + '-gloss'} x2="0" y2="1">
          <stop stopColor="#030609" stopOpacity=".25" />
          <stop offset=".28" stopColor="white" stopOpacity=".58" />
          <stop offset=".43" stopColor="white" stopOpacity=".06" />
          <stop offset=".52" stopColor="black" stopOpacity="0" />
          <stop offset=".94" stopColor="#110501" stopOpacity=".59" />
          <stop offset="1" stopColor="#eef2fc" stopOpacity=".15" />
        </linearGradient>
        <linearGradient id={id + '-side'}>
          <stop stopColor="#0c0813" stopOpacity=".38" />
          <stop offset=".17" stopColor="white" stopOpacity=".38" />
          <stop offset=".52" stopColor="white" stopOpacity="0" />
          <stop offset=".91" stopColor="#07010e" stopOpacity=".5" />
          <stop offset="1" stopColor="#ffe6d8" stopOpacity=".16" />
        </linearGradient>
      </defs>
      {kind === 'device' && model && <Module model={model} gloss={gloss} metal={metal} side={side} />}
      {kind === 'resistor' && (
        <g transform="rotate(-27 28 21)">
          <rect x=".5" y="19.9" width="55" height="2.2" rx="1" fill="#bacad4" />
          <rect x=".5" y="19.9" width="55" height="2.2" rx="1" fill={gloss} />
          <path fill="#e5bf83" d={axial} />
          <path fill="#673319" d="M15 14.6H18V27.4H15z" />
          <path fill="#201915" d="M22 15.6H25V26.4H22z" />
          <path fill="#e62e21" d="M28 15.6H31V26.4H28z" />
          <path fill="#b58821" d="M38 14.6H40.7V27.4H38z" />
          <path fill={gloss} d={axial} />
        </g>
      )}
      {kind === 'led' && (
        <g transform="rotate(32 28 21)">
          <rect x="22.5" y="18" width="2.3" height="25" rx=".6" fill={metal} />
          <rect x="31.2" y="18" width="2.3" height="20" rx=".6" fill={metal} />
          <path fill="#d5111c" d="M18.5 23V11a9.5 9.5 0 0 1 19 0V23Z" />
          <path fill="#790011" d="M22.5 22V13H25L27 15V17H25V22ZM29 17L27 14V12H34V22H31V17Z" />
          <path fill={side} d="M18.5 23V11a9.5 9.5 0 0 1 19 0V23Z" />
          <path d="M21.4 12Q21.4 5 26 4" stroke="#ffdfdd" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M33 5Q36 8 35.5 17" stroke="#ff948a" strokeLinecap="round" />
          <rect x="17" y="20.5" width="22" height="4" rx="1.5" fill="#fb3633" />
          <rect x="17" y="20.5" width="22" height="4" rx="1.5" fill={gloss} />
        </g>
      )}
      {kind === 'battery' && (
        <g transform="rotate(15 28 21)">
          <rect x="16.5" y="6" width="23" height="32" rx="2.2" fill="#17181d" stroke="#52575e" />
          <path fill="#f48427" d="M16.5 7H39.5V20H16.5Z" />
          <rect x="16.5" y="6" width="23" height="32" rx="2.2" fill={side} />
          <rect
            x="16.5"
            y="4"
            width="23"
            height="5"
            rx="2.5"
            fill="#413e40"
            stroke="#a9afae"
            strokeWidth=".65"
          />
          <rect x="20.5" y="2.5" width="5" height="4.3" rx=".8" fill={metal} />
          <rect x="30" y="2.6" width="7" height="4.3" rx="1" fill={metal} />
          <ellipse cx="23" cy="2.5" rx="2.5" ry="1.15" fill="#dadfe4" />
          <ellipse cx="33.5" cy="2.6" rx="3.4" ry="1.35" fill="#656c73" stroke="#cad0d6" />
          <path stroke="#262028" strokeWidth="1.4" d="M20 14H25M22.5 11.5V16.5M31 14H36" />
          <path
            stroke="#f5efda"
            strokeLinejoin="round"
            strokeWidth="1.5"
            d="M27 24H22V27H25Q27 27 27 29T25 31H22M29 23.5L31.5 31L34 23.5"
          />
        </g>
      )}
      {kind === 'switch' && (
        <g>
          <path stroke="#c5c9cd" strokeWidth="2.5" d="M17 28V39M38 24V34" />
          <path fill="#121316" stroke="#495058" d="M11 19L34 14L45 20V30L22 35L11 29Z" />
          <path fill="#30343a" d="M11 19L22 25V35L11 29Z" />
          <path fill="#98a3ad" stroke="#c0cdd6" strokeWidth=".65" d="M11 19L34 14L45 20L22 25Z" />
          <path stroke="#89919a" d="M11 21L22 27L45 22" />
          <path fill={metal} d="M21 16H35V20Q28 24 21 20Z" />
          <ellipse cx="28" cy="16" rx="7" ry="3" fill="#d0d5d9" />
          <ellipse cx="28" cy="16" rx="4.7" ry="2" fill="#323941" />
          <g transform="rotate(28 28 16)">
            <rect x="25.5" y="1" width="5" height="16" rx="2.4" fill={metal} />
            <rect
              x="24.7"
              y=".5"
              width="6.6"
              height="9"
              rx="2.2"
              fill="#30353c"
              stroke="#9099a0"
              strokeWidth=".5"
            />
            <rect x="24.7" y=".5" width="6.6" height="9" rx="2.2" fill={side} />
          </g>
        </g>
      )}
      {kind === 'wire' && (
        <g strokeLinecap="round">
          <path d="M5 29V36M51 14V21" stroke="#bac4cc" strokeWidth="2" />
          <path d={jumper} stroke="#050506" strokeWidth="6" />
          <path d={jumper} stroke={color} strokeWidth="5" />
          <path d={jumper} stroke="black" opacity=".23" strokeWidth="1.6" transform="translate(.5 1.4)" />
          <path d={jumper} stroke="white" opacity=".44" strokeWidth="1" transform="translate(-.5 -1.25)" />
        </g>
      )}
    </svg>
  )
}

function Module({
  model,
  gloss,
  metal,
  side,
}: {
  model: Model
  gloss: string
  metal: string
  side: string
}) {
  const pins = registry[model].pins.length
  const leads = (
    <path
      stroke="#cbd5db"
      strokeWidth="2.4"
      d={pins === 2 ? 'M21 24V40M35 24V40' : 'M18 24V38M28 24V38M38 24V38'}
    />
  )
  switch (model) {
    case 'capacitor':
      return (
        <g transform="rotate(22 28 21)">
          {leads}
          <rect x="15" y="4" width="26" height="26" rx="4" fill="#2464b4" />
          <path d="M32 5H38V29H32Z" fill="#bed3de" />
          <path d="M33 12H37M33 18H37M33 24H37" stroke="#233448" strokeWidth="1.5" />
          <rect x="15" y="4" width="26" height="26" rx="4" fill={side} />
          <ellipse cx="28" cy="5" rx="12" ry="3.5" fill={metal} />
        </g>
      )
    case 'inductor':
      return (
        <g transform="rotate(-20 28 21)">
          {leads}
          <rect x="11" y="6" width="34" height="26" rx="4" fill="#11141e" stroke="#595967" />
          {[10, 13, 16, 19, 22, 25].map((y) => (
            <rect key={y} x="13" y={y} width="30" height="2.4" rx="1" fill="#e08b37" />
          ))}
          <rect x="11" y="6" width="34" height="26" rx="4" fill={side} />
          <ellipse cx="28" cy="6" rx="16" ry="4" fill="#53535a" />
        </g>
      )
    case 'potentiometer':
      return (
        <g transform="rotate(-12 28 21)">
          {leads}
          <rect x="10" y="5" width="36" height="26" rx="4" fill="#277ac5" />
          <rect x="10" y="5" width="36" height="26" rx="4" fill={gloss} />
          <circle cx="28" cy="16" r="10" fill="#fbefce" stroke="#dbac56" strokeWidth="2" />
          <path d="M23 11L33 21" stroke="#253445" strokeWidth="3" />
        </g>
      )
    case 'diode':
    case 'zener':
      return (
        <g transform="rotate(-27 28 21)">
          <path stroke="#bacad4" strokeWidth="2.5" d="M1 21H55" />
          <rect
            x="12"
            y="13"
            rx="2"
            width="32"
            height="16"
            fill={model === 'diode' ? '#14171d' : '#e06531'}
          />
          <rect x="35" y="13" width="5" height="16" fill={model === 'diode' ? '#f6f1db' : '#252938'} />
          <rect x="12" y="13" rx="2" width="32" height="16" fill={gloss} stroke="#536171" />
        </g>
      )
    case 'generator':
    case 'ac':
      return (
        <g transform="rotate(-9 28 21)">
          {leads}
          <rect x="5" y="6" width="46" height="27" rx="3" fill="#1f9076" />
          <rect x="8" y="10" width="23" height="18" rx="2" fill="#141a23" />
          <path d="M10 19Q15 6 20 19T29 19" stroke="#3ffad9" strokeWidth="2" />
          <circle cx="41" cy="19" r="7" stroke="#edba5b" strokeWidth="2" fill="#26282e" />
          <path d="M41 19L45 15" stroke="#f6f1db" strokeWidth="2" />
        </g>
      )
    default:
      return (
        <g>
          {leads}
          <rect x="11" y="6" width="34" height="24" rx="3" fill="#16191f" stroke="#828caa" />
          <text x="28" y="22" fill="#fbefce" textAnchor="middle" fontFamily="monospace" fontSize="12">
            {registry[model].prefix}
          </text>
        </g>
      )
  }
}
