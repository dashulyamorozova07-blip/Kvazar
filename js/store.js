// КВАЗАР. Общее состояние
// Звук и рисунок берут всё отсюда.

const $ = (id) => document.getElementById(id)
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a, b, k) => a + (b - a) * k
const lessMotion = matchMedia('(prefers-reduced-motion:reduce)').matches

const store = {
  target: 0,
  depth: 0,
  glide: null, // куда глубина едет сама: from, to, passed, ms
  ride: false, // включён ли автопилот
  playing: false,
  step: 0,
  strength: 1, // сколько сил у дыры: после взрыва меньше, потом возвращаются
  given: [], // ноты, которые держит дыра
  grids: defaultGrids(),
  on: { voice: true, void: true, pulsar: true },
  burstBar: 0, // какой такт идёт после взрыва
  sung: 0, // сколько нот сыграно в тишине
  shift: 0, // насколько петля сдвинута после взрыва
  melody: Array(MAX).fill(null),
  wave: { voice: 'sine', void: 'triangle' },
  wavy: false, // Бездна играет перелив вместо аккордов
  shown: 0, // шаг, который сейчас виден на экране
  view: 0, // глубина, по которой считаются цвета
  tense: false, // предел уже начал натягиваться
  was: undefined, // в какой части был прошлый шаг
  hush: 0, // сколько шагов осталось до взрыва
  boom: false, // взрыв на следующем шаге
  dark: false, // общий звук выключен тишиной
  still: 0, // сколько шагов длится тишина
  beats: 0 // счётчик пульса, выбирает следующую ноту
}

const total = () => store.melody.filter(Boolean).length
const share = () => store.given.length / Math.max(6, total()) // какая часть мелодии уже отдана

// ---------- Глубина ----------

const AT = masterParts.map((part) => part.at)
const DEEPEST = AT[AT.length - 1] // взрыв: дальше ползунок не идёт
// значение, которое плавно меняется вдоль глубины
const along = (vals, d) => {
  for (let i = 1; i < AT.length; i++)
    if (d <= AT[i])
      return lerp(vals[i - 1], vals[i], (d - AT[i - 1]) / (AT[i] - AT[i - 1]))
  return vals[vals.length - 1]
}
// натяжение: от предела до взрыва растёт от 0 до 1
const tension = (d) => (d < 0.7 ? Math.pow(clamp((d - 0.44) / 0.26), 1.2) : 0)
const partIndex = (d) => (d < 0.125 ? 0 : d < 0.375 ? 1 : d < 0.7 ? 2 : 3)
