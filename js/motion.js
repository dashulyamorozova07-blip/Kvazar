// КВАЗАР. Движение: как меняется картинка от кадра к кадру

// куда ведёт ползунок глубины
function moveDepth(dt) {
  // глубина: клик по части ведёт к ней медленно, ползунок отзывается быстрее
  if (store.glide) {
    // время копится по кадрам: в свёрнутой вкладке путь ждёт, а не проскакивает
    store.glide.passed += dt * 1000
    const k = clamp(store.glide.passed / store.glide.ms)
    const e = store.glide.even ? k : k * k * (3 - 2 * k)
    store.depth = store.target = lerp(store.glide.from, store.glide.to, e)
    $('depth').value = store.depth
    if (k >= 1) {
      store.glide = null
      if (store.ride) nextRide()
    }
  } else
    store.depth =
      Math.abs(store.target - store.depth) < 0.001
        ? store.target
        : lerp(store.depth, store.target, 1 - Math.exp(-dt * 2.5))
}

// настроение сцены: ожидание, холод, лёгкость и цвет
function updateMood({ T, d, near }) {
  if (T > 0.05 !== store.tense) {
    store.tense = T > 0.05
    renderSay()
  }
  if (shownPart !== 3) space.open = false
  store.view = shownPart === 3 && !space.open ? 0.699 : d // до самого взрыва картинка ждёт в темноте
  if (shownPart !== 3) {
    space.bloom = 1
    space.calm = 0
  }
  space.quiet = lerp(
    space.quiet,
    space.calm * (store.sung ? 0.45 : 1),
    near(space.calm ? 1.1 : 2.2)
  ) // в тишине всё темнеет и почти останавливается
  space.gold = lerp(space.gold, space.bloom, near(1.6)) // взрыв багровый, лёгкость золотая
  applyColor()
}

// раз в десятую долю секунды звук узнаёт глубину, а точки у имён показывают громкость голосов
let slow = 0
function updateSound(now, dt) {
  slow += dt
  if (slow > 0.1) {
    slow = 0
    try {
      applyDepth()
    } catch (e) {
      console.warn(e)
    }
    for (const v of ['voice', 'void', 'pulsar'])
      panel(v)
        .querySelector('.Voice__name i')
        .style.setProperty(
          '--lvl',
          (
            0.6 +
            (audio && store.playing
              ? Math.min(1.5, audio[v].meter.getValue() * 5)
              : 0)
          ).toFixed(2)
        )
  }
  if (!store.playing && !lessMotion && now - space.idle > 3200) {
    space.idle = now
    ripple(2 + Math.floor(Math.random() * 6), 0.6)
  }
}

// удары, вдох перед взрывом и ударные волны
function updateBlast({ dt, passed, near }) {
  if (shownPart !== 3) {
    space.hush = false
    space.shrink = 0
    if (shownPart !== 2) space.thud = 0
  }
  if (shownPart < 3) space.gone = lerp(space.gone, 0, near(2))
  else if (space.open) space.gone = 1
  if (space.hush && store.playing)
    space.shrink = Math.min(1, space.shrink + passed / space.dur)
  // шаг партитуры внутри этой сцены: картинка и звук идут по одним часам
  const step = space.hush ? space.shrink * (RUN + SILENCE) : 0
  space.melt = clamp(step / RUN)
  space.point = clamp((step - RUN) / SILENCE)
  space.thud *= Math.exp(-dt * 4.5)
  space.bam = lessMotion ? 0 : lerp(space.bam, space.thud, near(20))
  for (const k of space.shocks) {
    k.r += dt * k.speed
    k.power *= Math.exp(-dt * 1.5)
  }
  space.shocks = space.shocks.filter((k) => k.power > 0.02 && k.r < 9)
  space.since += dt
  space.sad = lerp(space.sad, space.grief && space.open ? 1 : 0, near(0.9))
}

// размер дыры, край диска, расстояние до камеры и наклон
function updateHole({ now, dt, d, T, near, waiting, rage, given: g }) {
  // дыра растёт от каждой отданной ноты, а после взрыва её больше нет
  const holeTo =
    space.gone > 0.5 ? 0 : 0.46 + 0.13 * g + 0.1 * T + (waiting ? 0.1 : 0)
  space.hole = Math.max(
    0.001,
    lerp(
      space.hole,
      holeTo * (1 + 0.035 * Math.sin(now / 1900)), // дыра медленно дышит
      near(space.blast > 0.5 ? 8 : 2.2)
    )
  )
  // по Хокингу: чем меньше дыра, тем быстрее она испаряется, радиус падает как корень третьей степени из оставшегося времени
  if (space.hush)
    space.hole = Math.max(0.001, space.from * Math.pow(1 - space.melt, 1 / 3))
  const routTo = waiting
    ? space.hole * 1.75
    : rage
      ? 1.42
      : lerp(1.38, space.hole * 1.5, T * T)
  space.rout = lerp(space.rout, routTo, near(space.blast > 0.5 ? 6 : 2.6))
  // диск затягивает следом за дырой, под конец всё быстрее
  if (space.hush)
    space.rout = lerp(
      space.rout,
      space.from * 1.75 * (1 - Math.pow(space.melt, 3)) + 0.05,
      near(9)
    )
  space.dust = lerp(space.dust, space.point ? 0 : 1, near(12))
  space.eye = lerp(
    space.eye,
    (space.hush
      ? 1.85 + space.melt * 0.35
      : waiting
        ? 1.85
        : along([3.5, 2.9, 2.5, 3.3], d)) -
      T * T * 1.25 -
      space.jolt * rage * 0.12,
    near(space.open ? 0.85 : waiting ? 3 : 1.6)
  )
  space.cam = space.eye * (1 - 0.12 * space.bam)
  space.tilt = lerp(
    space.tilt,
    clamp(
      space.pitch +
        along([0, -0.08, -0.17, -0.05], d) +
        space.melt * 0.4 + // смотрим чуть сверху, чтобы было видно воронку
        (lessMotion
          ? 0
          : rage * 0.34 * Math.sin((space.sway += dt) * 0.45 - 0.5)),
      0.08,
      1.4
    ),
    near(space.open ? 1.6 : 3)
  )
}

// всё, что вспыхнуло, плавно гаснет
function updateDecay({ dt, T, rage }) {
  space.jolt *= Math.exp(-dt * 6)
  space.tick *= Math.exp(-dt * 9)
  space.blast *= Math.exp(-dt * 1.1)
  space.turn += dt * (0.12 + T)
  space.clock += dt * (0.5 + T * 1.6 + rage)
  for (let i = 0; i < MAX; i++) space.hit[i] *= Math.exp(-dt * 4)
  for (const w of space.waves) {
    w.r += dt * 0.85 * w.speed
    w.power *= Math.exp(-dt * 0.75)
  }
  space.waves = space.waves.filter((w) => w.r < 2.4)
  if (!space.drag) {
    space.yaw += space.vyaw * dt
    space.vyaw *= Math.exp(-dt * 2.5)
  }
}

function updateQuality(dt) {
  // если компьютеру тяжело, картинка сама становится проще
  space.load = lerp(space.load, dt * 1000, 0.03)
  if (space.load > 26 && space.sharp > 0.8) {
    space.sharp -= 0.25
    space.load = 16
  }
}

function updatePanels({ now, T, near }) {
  // пока ты не трогаешь мышь, пульт растворяется и остаётся только дыра
  const still =
    store.playing &&
    now - space.moved > (T > 0.2 || shownPart === 3 ? 1200 : 4500)
  const scene =
    store.playing &&
    shownPart === 3 &&
    !(space.open && space.bloom && now - space.lit > 7000)
  if (space.bloom && space.open && !space.lit) space.lit = now
  if (!space.open || !space.bloom) space.lit = 0
  if (scene !== document.body.classList.contains('scene'))
    document.body.classList.toggle('scene', scene)
  if (still !== document.body.classList.contains('still')) {
    document.body.classList.toggle('still', still)
    if (still) $('aim').hidden = true
  }
  space.still = lerp(space.still, still || scene ? 1 : 0, near(1.6))
}

let lastT = performance.now()
function frame(now) {
  requestAnimationFrame(frame) // сначала просим следующий кадр: одна ошибка не остановит картинку
  const passed = (now - lastT) / 1000
  const dt = Math.min(0.05, passed)
  lastT = now
  moveDepth(Math.min(0.25, passed))
  if (partIndex(store.depth) !== shownPart) renderPart()
  const d = store.depth
  // общее для всех шагов кадра: passed честное время кадра, near(r) это плавность, waiting ждём взрыва, rage идёт взрыв
  const f = {
    now,
    dt,
    passed: Math.min(0.25, passed),
    d,
    T: tension(d),
    near: (r) => 1 - Math.exp(-dt * r)
  }
  updateMood(f)
  updateSound(now, dt)
  f.waiting = shownPart === 3 && !space.open
  f.rage = space.open ? 1 : 0
  f.given = share()
  updateBlast(f)
  updateHole(f)
  updateDecay(f)
  updateQuality(dt)
  updatePanels(f)
  const rect = $('plate').getBoundingClientRect()
  // у самого края остаётся только дыра. Планеты возвращаются, когда после взрыва всё стихло
  const alone = f.waiting || (space.open && !space.bloom && !space.calm)
  space.plate = lerp(space.plate, alone ? 0 : 1 - 0.8 * f.T, f.near(1.8))
  $('plate').style.opacity = space.plate.toFixed(3)
  drawRing()
  drawNotes(rect.width, f.near(6), f.rage)
  if (gl) drawSpace(f, rect)
}
