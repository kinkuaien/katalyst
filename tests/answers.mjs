// Frozen classroom fixtures. These values deliberately do not import the app's reaction database.
export const glucose = [
  ['HK', 'G6P', '→', -1, 0],
  ['GPI', 'F6P', '⇌', 0, 0],
  ['PFK1', 'F1,6BP', '→', -1, 0],
  ['醛缩酶', 'DHAP + GAP', '⇌', 0, 0],
  ['TPI', 'GAP', '⇌', 0, 0],
  ['GAPDH', '1,3-BPG', '⇌', 0, 2],
  ['PGK', '3-PG', '⇌', 2, 0],
  ['PGAM', '2-PG', '⇌', 0, 0],
  ['ENO', 'PEP', '⇌', 0, 0],
  ['PK', null, '→', 2, 0],
]
export const glucoseSum = { cost: 2, yield: 4, atp: 2, nadh: 2, pyr: 2 }
export function gly(n) {
  const [enzyme, products, direction, atp, nadh] = glucose[n - 1]
  return { enzyme, products, direction, atp, nadh }
}
export const gid = (n) => 'G' + String(n).padStart(2, '0')

// Fixed independently from the exercise implementation and SVG layout.
export const bridgeAnswer = { enzyme: 'PDHc', products: 'Acetyl-CoA', direction: '→', nadh: 1, co2: 1 }
export const bridgeSum = { accoa: 1, nadh: 1, co2: 1 }
export const tcaSum = { nadh: 3, fadh: 1, gtp: 1, co2: 2, oaa: 0 }
export const tid = (n) => 'T' + String(n).padStart(2, '0')
export const cycle = [
  ['CS', 'Citrate', '→', 0, 0, 0, 0],
  ['ACO', 'Isocitrate', '⇌', 0, 0, 0, 0],
  ['IDH3', 'α-KG', '→', 1, 0, 0, 1],
  ['α-KGDH', 'Succinyl-CoA', '→', 1, 0, 0, 1],
  ['SCS', 'Succinate', '⇌', 0, 0, 1, 0],
  ['SDH', 'Fumarate', '⇌', 0, 1, 0, 0],
  ['FH', 'Malate', '⇌', 0, 0, 0, 0],
  ['MDH', 'OAA', '⇌', 1, 0, 0, 0],
]
export function tca(n, runs = 1) {
  const [enzyme, products, direction, nadh, fadh, gtp, co2] = cycle[n - 1]
  return {
    enzyme,
    ...(n === 1 ? { entry: 'Acetyl-CoA' } : {}),
    products,
    direction,
    nadh: nadh * runs,
    fadh: fadh * runs,
    gtp: gtp * runs,
    co2: co2 * runs,
  }
}
