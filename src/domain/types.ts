// The same lower bound is used when fitting long integration maps and
// validating their saved free-canvas viewports.
export const minimumCanvasZoom = 0.009
export type Pair = [string, number]
export type Term = { id: string; zh: string; en: string; short: string; aliases: string[] }
export type Metabolite = Term & { carbon: number }
export type Link = { protein: string; accession: string; rhea: string; reverse: boolean }
export type Regulation = { id: string; sign: 'up' | 'down'; label: string; note: string; source: string }
export type Reaction = {
  id: string
  enzyme: string
  compartment: string
  reactants: Pair[]
  products: Pair[]
  reversible: boolean
  factors: string[]
  roles?: { factor: string; part: string; task: string }[]
  via?: { met: string; first: string; second: string }
  equivalent?: { from: string; as: string }
  action: string
  significance: string
  think: string
  clue: string
  recall: string
  lecture: number
  pages: string
  references: Link[]
  book?: string
  regulations: Regulation[]
  checked: boolean
}
export type Step = {
  id: string
  code: string
  reaction: string
  runs: number
  inputs: string[]
  outputs: string[]
}
export type Pathway = {
  id: string
  zh: string
  en: string
  short: string
  location: string
  start: string
  end: string
  anchor?: string
  steps: Step[]
  counts: string[]
  totals: string[]
  overview: string
}
export type Prompt = {
  id: string
  path: string
  code: string
  kind: 'carbon' | 'regulation' | 'cofactor' | 'location' | 'direction' | 'concept'
  question: string
  options: string[]
  correct: string
  reason: string
  source: string
}
export type Knowledge = {
  version: string
  metabolites: Metabolite[]
  enzymes: Term[]
  reactions: Reaction[]
  pathways: Pathway[]
  questions: Prompt[]
}
export type Scope = 'glucose' | 'unit'
export type Language = 'bi' | 'zh' | 'en'
export type Layer = 'carbon' | 'energy' | 'redox' | 'regulation'
export type Stage = 'single' | 'gap' | 'full'
export type Mode = Stage | 'review' | 'drill'
export type Field = 'enzyme' | 'products' | 'direction' | 'choice' | string
export type Draft = Record<Field, string>
export type Category = '酶' | '名称' | '方向' | '计量' | '调控' | '碳追踪' | '区室' | '辅酶' | '反应'
export type CardState = {
  draft: Draft
  tried?: Draft
  wrong: Field[]
  success: boolean
  hint: number
  usedBank: boolean
  attempts: number
  history: Draft[]
  seen?: boolean
  spent?: boolean
}
export type Session = {
  id: string
  path: string
  mode: Mode
  scope: Scope
  keys: string[]
  current: string
  singleTarget?: 'products' | 'enzyme'
  cards: Record<string, CardState>
  started: number
  endAt?: number
  handed?: number
  finished?: number
  independent?: boolean
  exposed: boolean
  paused?: boolean
  variant?: string
  reviewed?: string[]
  origin?: string
}
export type StudyEvent = {
  id: string
  session: string
  knowledge: string
  concept: string
  path: string
  question: string
  field: string
  category: Category
  time: number
  raw: string
  normalized: string
  correct: boolean
  first: boolean
  hint: number
  bank: boolean
  exposed: boolean
  corrected: boolean
  due: number
  scope: Scope
  independent: boolean
  serial: number
  alt: boolean
}
export type Round = {
  id: string
  path: string
  mode: Mode
  time: number
  scope: Scope
  independent: boolean
  first: number
  total: number
  assisted: number
}
export type View = { x: number; y: number; zoom: number; w: number; h: number }
export type StepDraft = {
  answers: string[]
  checked: boolean
  // Keep feedback on untouched fields while a correction is being edited.
  checkedFields?: number[]
  hint: number
  assisted: boolean
  // Omitted for legacy drafts and unordered text answers.
  placedProducts?: boolean
}
export type SugarRound = StepDraft & {
  drafts?: Record<number, StepDraft>
  ledger: string[]
  submitted: boolean
  index: number
  order: number[]
  missed: number[]
}
export type MapDrill = 'pair' | 'enzyme' | 'products' | 'gap'
export type StudyMode = 'explore' | 'tour' | 'practice' | 'canvas' | 'exam' | 'review' | 'outline'
export type NetworkPosition = {
  key: string
  mode: 'explore' | 'practice'
  step: number
  drill?: MapDrill
  view?: View
  detail?: boolean
  drills?: Record<string, { step: number; kind: MapDrill }>
  open: boolean
}
export type Memory = {
  network?: NetworkPosition
  study?: { key: string; mode: StudyMode; step: number; drill?: MapDrill }
  paper?: import('./courseStudy').Paper
  recall?: Record<string, import('./courseStudy').Recall>
  results?: { name: string; score: number; total: number; at: number; exam: boolean }[]
  coursePositions?: Record<string, { x: number; y: number }[]>
  courseViews?: Record<string, { x: number; y: number; zoom: number }>
  mapViews?: Record<string, View & { step?: number; drawing?: number }>
  mapDrills?: Record<string, SugarRound>
  sugarRounds?: Record<string, SugarRound>
  format: 1
  knowledge: string
  version: string
  tab: 'atlas' | 'review'
  path: string
  lang: Language
  layers: Layer[]
  scope: Scope
  scopes?: Record<string, Scope>
  selected: Record<string, string>
  views: Record<string, View>
  reduced: boolean
  session?: Session
  parked: Record<string, Session>
  events: StudyEvent[]
  rounds: Round[]
  exam: string
  examPlan: boolean
  focus?: string
  updated: number
  skipIntro?: boolean
}
