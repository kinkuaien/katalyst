export function InnerMembrane({ name, index }: { name: string; index: number }) {
  const oxidative = name === '氧化磷酸化'
  const second = name === '琥珀酸呼吸链'
  const active = oxidative ? (index === 0 ? [0, 2, 3] : [4]) : [index === 0 ? Number(second) : index + 1]
  return (
    <svg
      className="micro"
      viewBox="0 0 520 245"
      role="img"
      aria-label="线粒体内膜。电子流向氧，质子从基质移向膜间隙并经 ATP 合酶返回。"
    >
      <text x="12" y="23" fill="#aac0d2">
        膜间隙
      </text>
      <text x="12" y="230" fill="#aac0d2">
        基质
      </text>
      {Array.from({ length: 33 }, (_, i) => (
        <g key={i} fill="#426376" stroke="#426376">
          <path strokeWidth="5" d={'M' + (i * 16 + 4) + ' 105v43'} />
          <circle cx={i * 16 + 4} cy={102} r={6} />
          <circle cx={i * 16 + 4} cy={150} r={6} />
        </g>
      ))}
      {['I', 'II', 'III', 'IV', 'ATP'].map((label, j) => {
        const enabled = active.includes(j)
        return (
          <g key={j} transform={'translate(' + (45 + j * 106) + ' 124)'} opacity={enabled ? 1 : 0.76}>
            <rect
              x="-32"
              y="-45"
              width="64"
              height="90"
              rx="21"
              stroke="#6aebce"
              fill={enabled ? '#176664' : '#203645'}
            />
            <text y="7" fontSize="21" fill="white" textAnchor="middle">
              {label}
            </text>
            {j !== 1 && (
              <>
                <text textAnchor="middle" y="-66" fill="#ffd292" fontSize="18">
                  {j === 4 ? 'H⁺ ↓' : '↑ H⁺'}
                </text>
                {enabled && (
                  <circle
                    className={j === 4 ? 'proton return-ion' : 'proton'}
                    r="5"
                    cx="23"
                    fill="#ffc778"
                  />
                )}
              </>
            )}
          </g>
        )
      })}
      <text x="63" y="201" fontSize="16" fill="#75e7db">
        {second ? '琥珀酸 → II → Q → III → c → IV → O₂' : 'NADH → I → Q → III → c → IV → O₂'}
      </text>
      <text x="420" y="201" fill="#ffd292">
        合成 ATP
      </text>
    </svg>
  )
}
