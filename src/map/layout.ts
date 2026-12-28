export type Place = { x: number; y: number }
export type Link = Place & { d: string[]; side: 'left' | 'right' | 'bottom' | 'top'; tight?: boolean }
export type Position = Place & { key: string; met: string; from?: string; count?: number; narrow?: boolean }
export type Layout = { w: number; h: number; nodes: Position[]; edges: Record<string, Link> }
const mol = (
  key: string,
  x: number,
  y: number,
  from?: string,
  count = 1,
  narrow = false,
  met = key,
): Position => ({ key, met, x, y, from, count, narrow })
const link = (x: number, y: number, side: Link['side'], d: string | string[], tight = false): Link => ({
  x,
  y,
  side,
  d: Array.isArray(d) ? d : [d],
  tight,
})
const gly: Layout = {
  w: 760,
  h: 752,
  nodes: [
    mol('glc', 184, 40),
    mol('g6p', 184, 172, 'G01'),
    mol('f6p', 184, 304, 'G02'),
    mol('f16bp', 184, 436, 'G03'),
    mol('dhap', 84, 568, 'G04', 1, true),
    mol('gap', 284, 568, 'G04', 1, true),
    mol('pool', 184, 702, 'G05', 2, true, 'gap'),
    mol('bpg', 576, 702, 'G06', 2),
    mol('pg3', 576, 536, 'G07', 2),
    mol('pg2', 576, 370, 'G08', 2),
    mol('pep', 576, 206, 'G09', 2),
    mol('pyr', 576, 40, 'G10', 2),
  ],
  edges: {
    G01: link(184, 106, 'right', 'M184 69V142'),
    G02: link(184, 238, 'right', 'M184 201V274'),
    G03: link(184, 370, 'right', 'M184 333V406'),
    G04: link(184, 495, 'right', [
      'M184 465V487Q184 505 166 505H102Q84 505 84 523V539',
      'M184 465V487Q184 505 202 505H266Q284 505 284 523V539',
    ]),
    G05: link(84, 635, 'right', 'M84 597V648Q84 663 99 663H159Q184 663 184 676', true),
    G06: link(365, 702, 'bottom', 'M262 702H464', true),
    G07: link(576, 620, 'left', 'M576 673V566'),
    G08: link(576, 453, 'left', 'M576 507V400'),
    G09: link(576, 288, 'left', 'M576 341V236'),
    G10: link(576, 123, 'left', 'M576 177V70'),
  },
}
const bridge: Layout = {
  w: 800,
  h: 722,
  nodes: [
    mol('cyto-pyr', 400, 59, undefined, 2, false, 'pyr'),
    mol('pyr', 400, 246, undefined, 2),
    mol('accoa', 400, 539, 'P01', 2),
  ],
  edges: { P01: link(400, 393, 'right', 'M400 275V509') },
}
const tca: Layout = {
  w: 842,
  h: 802,
  nodes: [
    mol('accoa', 421, 41, 'T01', 2),
    mol('oaa', 241, 150, 'T08', 2),
    mol('cit', 601, 150, 'T01', 2),
    mol('icit', 704, 329, 'T02', 2),
    mol('akg', 704, 554, 'T03', 2),
    mol('succoa', 601, 746, 'T04', 2),
    mol('suc', 241, 746, 'T05', 2),
    mol('fum', 138, 554, 'T06', 2),
    mol('mal', 138, 329, 'T07', 2),
  ],
  edges: {
    T01: link(421, 150, 'bottom', ['M352 150H490', 'M421 70V129'], true),
    T02: link(682, 233, 'left', 'M641 179 Q704 222 704 299', true),
    T03: link(704, 441, 'left', 'M704 358V524'),
    T04: link(684, 653, 'left', 'M704 583 Q704 672 640 716', true),
    T05: link(421, 746, 'bottom', 'M490 746H352', true),
    T06: link(158, 653, 'right', 'M202 716 Q138 672 138 583', true),
    T07: link(138, 441, 'right', 'M138 524V358'),
    T08: link(160, 233, 'right', 'M138 299 Q138 222 201 179', true),
  },
}
export const layouts: Record<string, Layout> = { glycolysis: gly, bridge, tca }
