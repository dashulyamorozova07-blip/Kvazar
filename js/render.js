// КВАЗАР. Рисунок на видеокарте: пыль, тень дыры и сияние

let DUST
let SHADOW
let FADE
let GLOW
let quad
let dots
if (gl) {
  const make = (vs, fs, names) => {
    const p = gl.createProgram()
    for (const [t, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs]
    ]) {
      const s = gl.createShader(t)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.bindAttribLocation(p, 0, 'a')
    gl.bindAttribLocation(p, 1, 'dice')
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))
      console.error(gl.getProgramInfoLog(p))
    const u = { p }
    names.forEach((n) => {
      u[n] = gl.getUniformLocation(p, n)
    })
    return u
  }
  DUST = make(...SHADERS.dust, [
    'res',
    'mid',
    'rot',
    'box',
    'cam',
    'foc',
    'dpr',
    'tick',
    'hole',
    'pass',
    'dust',
    'clock',
    'still',
    'wave',
    'hot',
    'cool'
  ])
  FADE = make(...SHADERS.fade, ['c'])
  SHADOW = make(...SHADERS.shadow, ['res', 'mid', 'rad', 'glow', 'hot'])
  GLOW = make(...SHADERS.glow, ['res', 'mid', 'rad', 'power', 'core', 'hot'])
  dots = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, dots)
  gl.bufferData(gl.ARRAY_BUFFER, buf, gl.DYNAMIC_DRAW)
  quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 0, 0, 1, -1, 0, 0, -1, 1, 0, 0, 1, 1, 0, 0]),
    gl.STATIC_DRAW
  )
  const db = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, db)
  gl.bufferData(gl.ARRAY_BUFFER, dice, gl.STATIC_DRAW)
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 0, 0)
  gl.enableVertexAttribArray(0)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
}

// размер холста, центр дыры и цвета этого кадра
function measure(rect) {
  const dpr = Math.min(space.sharp, devicePixelRatio || 1)
  const w = Math.round(cv.clientWidth * dpr)
  const h = Math.round(cv.clientHeight * dpr)
  if (cv.width !== w || cv.height !== h) {
    cv.width = w
    cv.height = h
    gl.viewport(0, 0, w, h)
  }
  const size = rect.width
  const mx = (rect.left + size / 2) * dpr
  const my = (rect.top + size * UP) * dpr
  const foc = BALL * NEAR * size * dpr
  // в пустоте пыль сереет, а каждая сыгранная нота возвращает ей цвет.
  // Перед взрывом наоборот раскаляется: чем меньше дыра, тем она горячее и голубее
  // Цвет идёт как у раскалённого металла: красный, золотой, белый, голубой
  const heat = space.melt * space.melt * 2
  const tint = (stops, cold, gold, blue) =>
    mixAt(stops, store.view).map((v, j) => {
      const calm = lerp(v, cold[j], space.quiet)
      const warm = lerp(calm, gold[j], Math.min(1, heat))
      return lerp(warm, blue[j], clamp(heat - 1)) / 255
    })
  const hot = tint(HOT, [132, 170, 200], [255, 240, 218], [190, 216, 255])
  const cool = tint(COOL, [38, 66, 96], [236, 150, 72], [110, 150, 232])
  return { w, h, dpr, mx, my, foc, hot, cool }
}

// куда за этот кадр сдвинулась каждая пылинка
function moveDust({ dt, d, T, rage }) {
  const rin =
    space.hole * (1.32 - space.melt * 0.27) +
    0.03 * (1 - space.melt) +
    0.1 * space.gone
  const span = Math.max(0.02, space.rout - rin)
  // чем ближе к дыре, тем быстрее крутится диск, а она становится всё меньше
  const rush = 1 + space.melt * space.melt * 5
  const spin = lessMotion
    ? 0.15
    : along([0.26, 0.45, 0.55, 0.8], d) + T * 1.5 + rage * 0.5
  const fall = (0.004 + along([0, 0.012, 0.025, 0], d) + T * 0.22) * rush
  const shiver = T * T * 0.035
  const fade = Math.exp(-dt * 1.5)
  const waves = space.waves
  for (let i = 0; i < N; i++) {
    const j = i * 4
    const K = kind[i]
    let x
    let y
    let z
    let tone
    if (K === 1) {
      // осколок взрыва: сначала рывок, потом почти невесомый полёт
      life[i] +=
        dt *
        (space.bloom ? 0.15 : space.since < 3 ? 0.11 : 0.06) *
        (1 - space.quiet * 0.95)
      if (life[i] > 1 || (rage < 0.05 && life[i] > 0.45)) {
        place(i)
        off[i] = 0.5
        continue
      }
      const t = Math.max(0, life[i])
      const a = phi[i] + t * 0.5
      const v = lift[i]
      const c = Math.sqrt(1 - v * v)
      const ray = 0.5 + 0.5 * Math.sin(a * 7 + v * 5) * Math.cos(v * 9 - a * 3)
      const speed = 0.35 + 0.65 * ray * ray + dice[i] * 0.55
      const r = 0.03 + (1 - Math.exp(-t * 9)) * 2.7 * speed + t * 0.9 * speed
      x = Math.cos(a) * c * r
      z = Math.sin(a) * c * r
      y = v * r
      tone = -1 + Math.min(1.9, t * 2.6 + (1 - ray) * 0.9)
    } else if (K > 1) {
      // нитка ноты: падает в дыру или вылетает из неё
      life[i] += dt * 0.55
      if (life[i] > 1) {
        place(i)
        continue
      }
      const t = Math.max(0, life[i])
      const e = K === 2 ? t * t : 1 - (1 - t) * (1 - t) * (1 - t)
      const r =
        K === 2
          ? lerp(RING, space.hole * 0.9, e)
          : lerp(space.hole * 0.9, RING, e)
      const a = phi[i] + (K === 2 ? e : 1 - e) * 5
      x = Math.cos(a) * r
      z = Math.sin(a) * r
      y = lift[i] * (1 - e * 0.7)
      tone = 0
    } else {
      q[i] -= fall * dt
      if (q[i] < 0) q[i] += 1
      let r = rin + q[i] * span * (1 - 0.34 * space.bam) + off[i]
      off[i] *= fade
      phi[i] +=
        spin *
        rush *
        (1 - space.quiet * 0.93) *
        Math.pow(Math.max(r, 0.3), -1.5) *
        dt
      const a = phi[i]
      y = lift[i] * (0.5 + r) + (shiver ? (Math.random() - 0.5) * shiver : 0)
      for (let k = 0; k < waves.length; k++) {
        const m = waves[k]
        const u = (r - m.r) / 0.1
        if (u < 2.4 && u > -2.4) {
          const e = Math.exp(-u * u) * m.power
          y += e * 0.11 * (m.n ? Math.cos(m.n * a + m.turn) : 1)
          r += e * 0.035
        }
      }
      x = Math.cos(a) * r
      z = Math.sin(a) * r
      tone = q[i] * 1.1
    }
    buf[j] = x
    buf[j + 1] = y
    buf[j + 2] = z
    buf[j + 3] = tone
  }
}

function useQuad(program) {
  gl.useProgram(program.p)
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
  gl.disableVertexAttribArray(1)
}

function fadeLastFrame(dt) {
  // прошлый кадр не стирается, а медленно гаснет: пыль тянется шёлковыми следами, как на длинной выдержке
  useQuad(FADE)
  const keep = lessMotion ? 0 : Math.exp(-dt * 6)
  gl.blendFunc(gl.ZERO, gl.SRC_ALPHA)
  gl.uniform4f(FADE.c, 0, 0, 0, keep)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT)
  gl.blendFunc(gl.ONE, gl.ONE)
  gl.uniform4f(FADE.c, 0.006, 0.006, 0.006, 0.006)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  gl.blendEquation(gl.FUNC_ADD)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
}

// pass: 0 пыль позади дыры, 1 кольцо света вокруг тени, 2 пыль впереди
function drawDots(pass, view) {
  const { w, h, dpr, mx, my, foc, hot, cool } = view
  gl.useProgram(DUST.p)
  gl.bindBuffer(gl.ARRAY_BUFFER, dots)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
  gl.enableVertexAttribArray(1)
  if (!pass) {
    const b = stage.getBoundingClientRect()
    gl.uniform2f(DUST.res, w, h)
    gl.uniform2f(DUST.mid, mx, my)
    gl.uniform4f(
      DUST.box,
      b.left * dpr,
      b.top * dpr,
      b.right * dpr,
      b.bottom * dpr
    )
    gl.uniform4f(
      DUST.rot,
      Math.cos(space.yaw),
      Math.sin(space.yaw),
      Math.cos(space.tilt),
      Math.sin(space.tilt)
    )
    gl.uniform1f(DUST.cam, space.cam)
    gl.uniform1f(DUST.foc, foc)
    gl.uniform1f(DUST.dpr, dpr)
    gl.uniform1f(DUST.tick, space.tick)
    gl.uniform1f(DUST.hole, space.hole * (1 + 0.1 * space.bam))
    gl.uniform1f(DUST.dust, space.dust)
    gl.uniform1f(DUST.clock, space.clock)
    gl.uniform1f(DUST.still, space.still)
    gl.uniform1f(
      DUST.wave,
      Object.keys(voiceWaveSettings).indexOf(store.wave.voice)
    )
    gl.uniform3fv(DUST.hot, hot)
    gl.uniform3fv(DUST.cool, cool)
  }
  gl.uniform1f(DUST.pass, pass)
  gl.drawArrays(gl.POINTS, 0, N + SKY)
}

function drawShadow({ T, rage, waiting }, view) {
  const { w, h, mx, my, foc, hot } = view
  useQuad(SHADOW)
  gl.uniform2f(SHADOW.res, w, h)
  gl.uniform2f(SHADOW.mid, mx, my)
  gl.uniform1f(
    SHADOW.rad,
    ((space.hole * (1 + 0.1 * space.bam)) / space.cam) * foc
  )
  gl.uniform1f(
    SHADOW.glow,
    waiting
      ? 0.45
      : 0.3 + T * 0.3 + space.jolt * 0.12 + rage * 0.35 + space.blast * 0.5
  )
  gl.uniform3fv(SHADOW.hot, hot)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
}

function drawLamp(rad, power, core, view) {
  const { w, h, mx, my, foc, hot } = view
  useQuad(GLOW)
  gl.uniform2f(GLOW.res, w, h)
  gl.uniform2f(GLOW.mid, mx, my)
  gl.uniform1f(GLOW.rad, (rad / space.cam) * foc)
  gl.uniform1f(GLOW.power, power)
  gl.uniform1f(GLOW.core, core)
  gl.uniform3fv(GLOW.hot, space.point ? [0.62, 0.82, 1] : hot)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
}

function drawSpace(f, rect) {
  const { now } = f
  const view = measure(rect)
  moveDust(f)
  fadeLastFrame(f.dt)
  gl.bindBuffer(gl.ARRAY_BUFFER, dots)
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf)
  drawDots(0, view)
  if (space.hole > 0.03) drawDots(1, view)
  if (space.hole > 0.01) drawShadow(f, view) // тень закрывает всё, что позади, и её же пересекает передний край диска
  drawDots(2, view)
  // точка перед взрывом, сияющее ядро после него и ударные волны
  const lamp = (rad, power, core) => drawLamp(rad, power, core, view)
  if (space.point) lamp(0.16 - space.point * 0.08, 0.9, 1)
  if (space.gone > 0.02)
    lamp(
      0.34 + space.blast * 1.1 + space.jolt * 0.1 + 0.03 * Math.sin(now / 900),
      space.gone * (0.5 + space.blast * 0.5) * (1 - space.quiet * 0.85),
      1
    )
  for (const k of space.shocks) lamp(k.r, k.power, 0)
}
