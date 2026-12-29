// КВАЗАР. Космос: чёрная дыра и диск из пыли

// Пыль кружит вокруг дыры по законам орбит: ближе к центру быстрее.
// Свет от пыли позади дыры изгибается гравитацией, поэтому задняя часть диска видна дугой сверху и снизу.
const cv = $('dust')
const gl = cv.getContext('webgl', {
  alpha: true,
  premultipliedAlpha: true,
  antialias: false,
  preserveDrawingBuffer: true
})
const stage = document.querySelector('.Stage')
const TAU = Math.PI * 2
const small = innerWidth < 700
const N = small ? 8000 : 17000
const SKY = small ? 500 : 1300
const BALL = 0.285
const NEAR = 2.9
const RING = 1.5
const UP = 0.47
const q = new Float32Array(N)
const phi = new Float32Array(N)
const lift = new Float32Array(N)
const kind = new Uint8Array(N)
const life = new Float32Array(N)
const off = new Float32Array(N)
const buf = new Float32Array((N + SKY) * 4)
const dice = new Float32Array(N + SKY)
const space = {
  plate: 1,
  thud: 0,
  bam: 0,
  side: 1,
  eye: 2.9,
  melt: 0, // насколько дыра растаяла: 1 это точка
  point: 0, // сколько точка уже ждёт в тишине
  hole: 0.46,
  rout: 1.36,
  cam: 2.9,
  dust: 1,
  jolt: 0,
  tick: 0,
  blast: 0,
  hush: false,
  open: false,
  hit: new Float32Array(MAX),
  yaw: 0,
  vyaw: 0,
  pitch: 0.4,
  tilt: 0.4,
  sharp: 2,
  load: 16,
  still: 0,
  moved: 0,
  clock: 0,
  sway: 0,
  bloom: 0,
  gold: 0,
  calm: 0,
  calls: 0, // сколько раз наступала тишина
  ask: 0, // какая по счёту фраза звучит в тишине
  quiet: 0,
  grief: 0,
  sad: 0,
  since: 9,
  lit: 0,
  shrink: 0,
  from: 0,
  dur: 1,
  gone: 0,
  shocks: [],
  drag: null,
  tap: null, // где и когда нажали: так клик отличается от поворота
  waves: [],
  next: 0,
  idle: 0,
  turn: 0
}
const rnd = (a, b) => a + Math.random() * (b - a)
// у диска есть полосы, как у настоящего: где-то пыли больше, где-то щели
const BANDS = [0.04, 0.1, 0.19, 0.27, 0.4, 0.52, 0.6, 0.74, 0.9]
function place(i) {
  kind[i] = 0
  q[i] =
    Math.random() < 0.72
      ? clamp(
          BANDS[Math.floor(Math.pow(Math.random(), 1.35) * BANDS.length)] +
            (Math.random() + Math.random() - 1) * 0.055,
          0,
          1
        )
      : Math.pow(Math.random(), 1.4)
  phi[i] = rnd(0, TAU)
  lift[i] = (Math.random() + Math.random() - 1) * 0.035
  off[i] = 0
}
for (let i = 0; i < N; i++) {
  place(i)
  dice[i] = Math.random()
}
for (let i = 0; i < SKY; i++) {
  const y = rnd(-1, 1)
  const a = rnd(0, TAU)
  const s = Math.sqrt(1 - y * y)
  const r = 14
  const o = (N + i) * 4
  buf[o] = s * Math.cos(a) * r
  buf[o + 1] = y * r
  buf[o + 2] = s * Math.sin(a) * r
  buf[o + 3] = 3
  dice[N + i] = Math.random()
}

// волна по диску: бежит от дыры наружу. n задаёт число гребней, его выбирает высота ноты
const ripple = (n, power, speed = 1) => {
  space.waves.push({ r: space.hole, n, power, speed, turn: rnd(0, TAU) })
  if (space.waves.length > 7) space.waves.shift()
}
// отданная нота падает по спирали и тянется в нитку, отпущенная вылетает обратно
function stream(i, out) {
  const a = (store.melody[i].at / 64) * TAU - Math.PI / 2
  for (let k = 0; k < (small ? 220 : 480); k++) {
    const j = (space.next = (space.next + 7) % N)
    kind[j] = out ? 3 : 2
    life[j] = -Math.random() * 0.55
    phi[j] = a + rnd(-0.03, 0.03)
    lift[j] = rnd(-0.02, 0.02)
  }
}
// взрыв: пыль летит во все стороны сферой с лучами и сгустками
function blow(every, turn) {
  for (let i = 0; i < N; i++)
    if (every === 8 ? i % 8 : i % every === turn) {
      kind[i] = 1
      life[i] = -Math.random() * (every === 8 ? 0.05 : 0.03)
      phi[i] = rnd(0, TAU)
      lift[i] = rnd(-1, 1)
    }
}
function onEvent(ev) {
  if (ev.type === 'step') {
    tickEls.forEach((t, i) => t.classList.toggle('on', i === ev.step))
    gridEls.forEach((b) =>
      b.classList.toggle('now', +b.dataset.step === ev.step % 16)
    )
    store.shown = ev.step
  }
  if (ev.type === 'note') {
    ripple(2 + Math.round((ev.midi - 67) * 0.6), 0.5 + ev.vel * 0.7)
    if (ev.i >= 0) space.hit[ev.i] = 1
  }
  if (ev.type === 'void') {
    ripple(1, 0.8, 0.7)
    space.hit[ev.i] = 1
  }
  if (ev.type === 'hush') {
    space.hush = true
    space.shrink = 0
    space.from = space.hole
    space.dur = ev.dur
  }
  if (ev.type === 'bam') {
    // удар: пространство рывком подтягивается к дыре
    space.thud = ev.k
    space.side = -space.side
    if (!space.drag) space.vyaw += space.side * 0.22 * ev.k
  }
  if (ev.type === 'burst') {
    space.thud = space.bam = 0
    space.eye = 1.15
    space.hush = false
    space.open = true
    space.gone = 1
    space.shrink = 0
    space.hole = 0.001
    space.shocks = []
    space.plate = 0
    space.bloom = 0
    space.calm = 0
    space.grief = 0
    space.sad = 0
    space.since = 0
    space.cam = 1.15
    space.sway = 0
    space.blast = 0.6
    blow(8, 0)
    ripple(0, 2.4, 2)
    renderSay()
  }
  if (ev.type === 'torn') {
    space.grief = 1
    renderSay()
  }
  if (ev.type === 'tyn') {
    space.blast = Math.max(space.blast, 0.12)
    space.shocks.push({ r: 0.1, speed: 0.4, power: 0.28 })
  }
  if (ev.type === 'tear') {
    space.shocks.push({ r: 0.1, speed: 0.7, power: 0.35 })
  }
  if (ev.type === 'calm') {
    space.calm = 1
    space.ask = 0
    renderSay()
    // сначала чистая тишина, потом фразы одна за другой
    const turn = ++space.calls
    AFTER.forEach((_, k) =>
      setTimeout(
        () => {
          if (space.calm && !store.sung && turn === space.calls) {
            space.ask = k + 1
            renderSay()
          }
        },
        2200 + k * PHRASE_MS
      )
    )
  }
  if (ev.type === 'bloom') {
    space.calm = 0
    space.shocks.push({ r: 0.1, speed: 1.5, power: 0.4 })
    space.bloom = 1
    blow(8, 0)
    ripple(0, 2.4, 1.2)
    renderSay()
  }
  if (ev.type === 'wave') {
    ripple(0, 1.2, 0.8)
  }
  if (ev.type === 'heart') {
    space.jolt = Math.max(space.jolt, 1)
    ripple(0, 0.55, 1.6)
  }
  if (ev.type === 'tick') space.tick = 1
}

// цвета вдоль глубины: от черноты космоса до взрыва
const mixAt = (list, d) => {
  for (let i = 1; i < list.length; i++)
    if (d <= list[i][0]) {
      const k = (d - list[i - 1][0]) / (list[i][0] - list[i - 1][0])
      return list[i - 1][1].map((v, j) => lerp(v, list[i][1][j], k))
    }
  return list[list.length - 1][1]
}
const BG = [
  [0, [7, 10, 15]],
  [0.25, [15, 9, 8]],
  [0.5, [26, 5, 5]],
  [0.699, [3, 1, 2]],
  [0.7, [172, 78, 24]],
  [0.77, [172, 78, 24]]
]
const HOT = [
  [0, [214, 230, 250]],
  [0.25, [255, 232, 186]],
  [0.5, [255, 196, 146]],
  [0.699, [255, 226, 200]],
  [0.7, [255, 252, 240]],
  [0.77, [255, 250, 232]]
]
const COOL = [
  [0, [96, 122, 158]],
  [0.25, [222, 122, 48]],
  [0.5, [206, 38, 22]],
  [0.699, [150, 16, 14]],
  [0.7, [255, 156, 64]],
  [0.77, [255, 150, 60]]
]
const css = (c) => `rgb(${c.map(Math.round).join(' ')})`
let paint = ''
function applyColor() {
  const c = mixAt(BG, store.view).map((v, j) =>
    lerp(
      lerp(
        lerp(v, [40, 10, 20][j], space.open ? 1 - space.gold : 0),
        [26, 10, 30][j],
        space.sad
      ),
      [5, 14, 25][j],
      space.quiet
    )
  )
  const key = css(c)
  if (key === paint) return
  paint = key
  document.documentElement.style.setProperty('--bg', key)
}

// кольцо нот голоса: орбита снаружи диска. Дальние ноты линза тоже приподнимает
function ringAt(step, rad) {
  const a = (step / 64) * TAU
  const x = rad * Math.sin(a)
  const z0 = -rad * Math.cos(a)
  const cp = Math.cos(space.tilt)
  const sp = Math.sin(space.tilt)
  const y = -z0 * sp
  const far = -z0 * cp
  const z = NEAR + far
  let X = x / z
  let Y = y / z
  if (far > 0) {
    const px = X * NEAR
    const py = Y * NEAR
    const b = Math.hypot(px, py) || 1e-4
    const e = (((2 * space.hole) / 2.6) * far * NEAR) / z
    const k = (b + Math.sqrt(b * b + 4 * e)) / 2 / b
    X = (px * k) / NEAR
    Y = (py * k) / NEAR
  }
  return [0.5 + X * BALL * NEAR, UP - Y * BALL * NEAR, z]
}
let ringKey = ''
function drawRing() {
  const key = space.tilt.toFixed(3) + space.hole.toFixed(2)
  if (key === ringKey) return
  ringKey = key
  tickEls.forEach((t, i) => {
    const a = ringAt(i, 1.62)
    const b = ringAt(i, i % 16 ? (i % 4 ? 1.59 : 1.57) : 1.53)
    t.setAttribute('x1', a[0] * 100)
    t.setAttribute('y1', a[1] * 100)
    t.setAttribute('x2', b[0] * 100)
    t.setAttribute('y2', b[1] * 100)
  })
}
const pos = store.melody.map(() => null)
function drawNotes(size, k, rage) {
  const g = store.given.length
  const R = (Math.max(space.hole, 0.36 * space.gone) / space.cam) * BALL * NEAR
  store.melody.forEach((n, i) => {
    if (!n) {
      pos[i] = null
      return
    }
    const r = store.given.indexOf(i)
    let t
    if (r < 0) t = ringAt(n.at, RING + ((n.midi - 73) / 12) * 0.1)
    else {
      // отданные ноты горят внутри тени, во взрыве их выносит наружу
      const a = r * 2.4 + space.turn
      const d =
        Math.sqrt((r + 0.5) / g) *
        R *
        (space.hush ? 0.15 : 0.74) *
        (1 + rage * 3.2)
      t = [0.5 + d * Math.cos(a), UP + d * Math.sin(a), 0]
    }
    const p = (pos[i] = pos[i] ? pos[i].map((v, j) => lerp(v, t[j], k)) : t)
    const el = noteEls[i]
    el.style.transform = `translate(${(p[0] * size).toFixed(1)}px,${(p[1] * size).toFixed(1)}px)`
    // отданные ноты после взрыва не летают сами по себе, они возвращаются вместе с песней
    el.style.visibility =
      r >= 0 && shownPart === 3 && !space.bloom ? 'hidden' : ''
    el.style.zIndex = r < 0 ? 50 - Math.round(p[2] * 10) : 60
    el.style.setProperty('--hit', space.hit[i].toFixed(2))
    el.style.setProperty(
      '--z',
      r < 0 ? clamp(2.7 / p[2], 0.7, 1.4).toFixed(2) : 0.72
    )
  })
}
