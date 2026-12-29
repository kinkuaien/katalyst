import { sugars } from '../../data/sugars'
import { carbohydrate } from './carbohydrate'
import { oxidation } from './oxidation'
import { lipid } from './lipid'
import { nitrogen } from './nitrogen'
import { nucleotide } from './nucleotide'
import { vitamins } from './vitamins'
import { integration } from './integration'
import { drawPlan, type Catalog } from './plan'

export const designs: Catalog = {
  ...carbohydrate,
  ...oxidation,
  ...lipid,
  ...nitrogen,
  ...nucleotide,
  ...vitamins,
  ...integration,
}
export function planFor({ key, name }: { key: string; name: string }) {
  const design = designs[name]
  if (!design) throw Error('未配置专用地图 ' + name)
  return drawPlan(name, sugars[key].steps, design)
}
