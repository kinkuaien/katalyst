export function CarbonScene({
  step,
  out,
  hue = '#61f2cb',
  path = { id: 'glycolysis' },
  lookup,
}: {
  step: { inputs: string[]; code?: string }
  out: string[]
  hue?: string
  path?: { id: string }
  lookup: (id: string) => { carbon: number; short: string }
}) {
  function points(ids: string[], x: number) {
    return ids.flatMap((id, j) =>
      Array.from({ length: lookup(id).carbon }, (_, i) => {
        const n = lookup(id).carbon
        const angle = (2 * Math.PI * i) / n - Math.PI / 2
        const r = n === 1 ? 0 : n === 2 ? 15 : n === 3 ? 22 : n * 6.5
        return {
          x: x + (n > 8 ? (i - (n - 1) / 2) * 11 : Math.cos(angle) * r),
          y: (ids.length === 1 ? 113 : 62 + j * 106) + (n > 8 ? (i % 2 ? 10 : -10) : Math.sin(angle) * r),
          id,
        }
      }),
    )
  }
  const left = points(step.inputs, 108),
    right = points(out, 492)
  return (
    <svg
      className="micro"
      viewBox="0 0 600 260"
      role="img"
      aria-label={[step.inputs, out]
        .map((ids) => ids.map((id) => lookup(id).short + ' ' + lookup(id).carbon + '碳').join(' 加 '))
        .join(' 生成 ')}
    >
      <defs>
        <radialGradient id="cell">
          <stop stopColor={hue} stopOpacity=".24" />
          <stop offset="1" stopColor={hue} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="bead" cx=".29" cy=".22" r=".82">
          <stop stopColor="white" />
          <stop offset=".36" stopColor={hue} />
          <stop offset="1" stopColor="#143c56" />
        </radialGradient>
      </defs>
      <ellipse cx="300" cy="115" rx="294" ry="178" fill="url(#cell)" />
      {Array.from({ length: 95 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 197) % 600}
          cy={(i * i * 13) % 259}
          r={(i % 5) * 0.5 + 0.4}
          fill={hue}
          opacity={0.06 + (i % 4) * 0.06}
        />
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          d={
            path.id === 'glycolysis'
              ? 'M-10 216 Q96 152 240 253 T630 206'
              : 'M-10 210 Q65 288 144 230 C245 125 220 321 311 218 S386 274 470 225 Q536 188 610 233'
          }
          transform={'translate(0 ' + (i * 4 + (step.code === 'T06' ? -75 : 0)) + ')'}
          stroke={hue}
          opacity=".13"
          fill="none"
        />
      ))}
      <g transform="translate(300 113)" stroke={hue} fill="none">
        {Array.from({ length: 9 }, (_, i) => (
          <ellipse key={i} rx="71" ry="38" transform={'rotate(' + i * 20 + ')'} opacity=".24" />
        ))}
        <circle r="82" strokeDasharray="2 9" opacity=".48" />
        <path d="M-26 0H26L14 -12M26 0L14 12" strokeWidth="4" strokeLinecap="round" />
      </g>
      {[left, right].map((set, j) => (
        <g key={j}>
          {(j ? out : step.inputs).map((id, k, ids) => (
            <g key={id}>
              <polyline
                points={set
                  .filter((p) => p.id === id)
                  .map((p) => p.x + ',' + p.y)
                  .join(' ')}
                stroke={hue}
                strokeWidth="5"
                opacity=".6"
                fill="none"
              />
              <text
                x={j ? 492 : 108}
                y={ids.length === 1 ? 202 : 114 + k * 106}
                textAnchor="middle"
                fill="white"
                fontSize="21"
              >
                {lookup(id).short} · {lookup(id).carbon}C
              </text>
            </g>
          ))}
          {set.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={lookup(p.id).carbon > 8 ? 7 : 13}
              fill={p.id === 'co2' ? '#ffc478' : 'url(#bead)'}
            />
          ))}
        </g>
      ))}
      {left.map((p, i) => (
        <circle
          key={i}
          className="transfer"
          style={
            {
              '--dx': right[i].x - p.x + 'px',
              '--dy': right[i].y - p.y + 'px',
              animationDelay: i * 0.1 + 's',
            } as React.CSSProperties
          }
          cx={p.x}
          cy={p.y}
          r="7"
          fill={hue}
        />
      ))}
    </svg>
  )
}
