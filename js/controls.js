// КВАЗАР. Управление: мышь, клавиатура и кнопки

for (const t of ['pointermove', 'pointerdown', 'focusin'])
  addEventListener(t, () => {
    space.moved = performance.now()
  })
// пространство можно вращать: тяни мышкой или пальцем
stage.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return
  space.drag = [e.clientX, e.clientY, performance.now()]
  space.tap = [e.clientX, e.clientY, performance.now()]
  stage.setPointerCapture(e.pointerId)
})
stage.addEventListener('pointermove', (e) => {
  if (!space.drag) return
  const dx = e.clientX - space.drag[0]
  const dy = e.clientY - space.drag[1]
  const t = performance.now()
  space.yaw += dx * 0.006
  space.pitch = clamp(space.pitch + dy * 0.005, 0.08, 1.3)
  space.vyaw = clamp(
    (dx * 0.006) / Math.max(0.008, (t - space.drag[2]) / 1000),
    -4,
    4
  )
  space.drag = [e.clientX, e.clientY, t]
})
// тонкая линия показывает, какая нота прозвучит от клика
const level = (y) => {
  const b = stage.getBoundingClientRect()
  return Math.floor(clamp(1 - (y - b.top) / b.height, 0, 0.999) * SCALE.length)
}
stage.addEventListener('pointermove', (e) => {
  const k = level(e.clientY)
  const hide =
    e.pointerType !== 'mouse' || e.buttons || e.target.closest('button')
  $('aim').hidden = !!hide
  $('aim').style.top = (1 - (k + 0.5) / SCALE.length) * 100 + '%'
  $('aim').textContent = NOTE_RU[(SCALE[k] + HOME) % 12]
})
stage.addEventListener('pointerleave', () => {
  $('aim').hidden = true
})
stage.addEventListener('pointercancel', () => {
  space.drag = null
})
stage.addEventListener('pointerup', (e) => {
  if (!space.drag) return
  space.drag = null
  // короткий клик в пространство играет ноту: чем выше, тем выше звук
  if (
    Math.hypot(e.clientX - space.tap[0], e.clientY - space.tap[1]) >
      (space.calm ? 40 : 6) ||
    performance.now() - space.tap[2] > (space.calm ? 4000 : 400)
  )
    return
  playOnce(SCALE[level(e.clientY)])
})

function give(i) {
  // ноты может уже не быть, если мелодию только что стёрли
  if (store.melody[i] && !store.given.includes(i)) {
    store.given.push(i)
    stream(i)
    fallSound(store.melody[i].midi)
    renderNotes()
  }
}
// падая к дыре, нота растягивается и съезжает вниз: так же краснеет настоящий свет
const fallSound = (midi) => {
  if (audio && store.playing) bell(midi, 0.5)
}
const bell = (midi, slide) => ring(audio.bellSet, midi, 2.7, slide, 0.03)
let ringing = 0 // сколько колокольчиков звучит прямо сейчас
// сыграть один сэмпл напрямую, мимо глубины. slide задаёт, до какой доли высоты он съедет
function ring(set, midi, sec, slide, fadeIn = 0.08) {
  const [key, buffer] = Object.entries(set).sort(
    (a, b) =>
      Math.abs(Tone.Frequency(a[0]).toMidi() - midi) -
      Math.abs(Tone.Frequency(b[0]).toMidi() - midi)
  )[0]
  const now = Tone.immediate()
  const rate = hz(midi) / Tone.Frequency(key).toFrequency()
  const src = new Tone.ToneBufferSource({
    url: buffer,
    playbackRate: rate,
    fadeIn,
    fadeOut: sec * 0.7,
    onended: () => {
      ringing--
      setTimeout(() => src.dispose(), 100)
    }
  }).connect(audio.fall)
  src.playbackRate.setValueAtTime(rate, now)
  if (slide)
    src.playbackRate.exponentialRampToValueAtTime(rate * slide, now + sec - 0.2)
  // чем больше колокольчиков сразу, тем тише каждый: вместе они не перегружают динамик
  src.start(now, 0, sec, (0.5 * tender(midi)) / Math.sqrt(1 + ringing))
  ringing++
}
// отпустить: нота возвращается голосу и сразу звучит
function release(i) {
  const n = store.melody[i]
  if (!n) return
  takeBack(i)
  stream(i, true)
  if (audio && store.playing) bell(n.midi)
  if (audio && store.playing && store.on.voice) {
    audio.voice.synth.triggerAttackRelease(
      hz(n.midi - 12),
      0.8,
      Tone.immediate(),
      0.4 * tender(n.midi)
    )
    onEvent({ type: 'note', i, midi: n.midi, vel: 0.9 })
  }
}
function takeBack(i, quiet) {
  store.given = store.given.filter((x) => x !== i)
  if (!quiet) renderNotes()
}
// отдаём ту ноту, что звучит сейчас; если её уже отдали, следующую
function giveCurrent() {
  const own = store.melody
    .map((_, i) => i)
    .filter((i) => store.melody[i] && !store.given.includes(i))
    .sort((a, b) => store.melody[a].at - store.melody[b].at)
  if (own.length)
    give(own.filter((i) => store.melody[i].at <= store.shown).pop() ?? own[0])
}
// ближайший свободный шаг петли
function freeStep(at) {
  const taken = new Set(store.melody.map((n) => n?.at))
  for (const d of [0, 1, -1, 2, -2, 3, -3, 4, -4])
    if (!taken.has((at + d + 64) % 64)) return (at + d + 64) % 64
  return at
}
// какая планета ближе всего к этому шагу петли
function nearestNote(at) {
  const gap = (i) => {
    const d = Math.abs(store.melody[i].at - at)
    return Math.min(d, 64 - d)
  }
  return store.melody
    .map((_, i) => i)
    .filter((i) => !store.given.includes(i))
    .reduce((best, i) => (best < 0 || gap(i) < gap(best) ? i : best), -1)
}
// живая игра: нота звучит сразу и остаётся в петле на своём шаге
const held = {}
// keep: оставить ноту на орбите новой планетой
async function noteOn(id, midi, keep = true) {
  if (held[id]) return
  if (!store.playing) {
    await toggle()
    if (!store.playing) return
  }
  if (held[id]) return
  if (space.calm) wake(Tone.immediate())
  const now = Tone.immediate() + (space.calm ? 0.03 : 0)
  const pitch = hz(midi - 12)
  const synth = audio.voice.synth
  held[id] = { midi, hz: pitch, synth, t: now, i: -1 }
  if (store.on.voice) {
    // несколько нот сразу звучат тише поодиночке, чтобы вместе не хрипели
    const together = Math.sqrt(Object.keys(held).length)
    synth.triggerAttack(
      pitch,
      now,
      (0.9 * tender(midi) * store.strength) / together
    )
    makeRoom(0.5, now, 2) // аккорды отступают и дают ноте прозвучать
  }
  // планету можно добавить в любой части. Только в сам миг взрыва орбиты ещё нет
  if (keep && (shownPart < 3 || space.calm || space.bloom)) {
    const tr = Tone.getTransport()
    const played =
      Math.round(
        Math.max(0, tr.getTicksAtTime(now)) / (tr.PPQ / 4) + store.shift
      ) % 64
    let i = store.melody.indexOf(null)
    let at = played
    // место занято: новая планета встаёт рядом. Орбита полна: вместо ближайшей
    if (i >= 0) at = freeStep(played)
    else {
      i = nearestNote(played)
      if (i >= 0) at = store.melody[i].at
    }
    if (i >= 0) {
      takeBack(i, true)
      store.melody[i] = {
        at,
        midi,
        len: 3,
        vel: 0.75,
        wait: performance.now() + 700
      }
      pos[i] = null
      held[id].i = i
      held[id].note = store.melody[i]
      renderNotes()
    }
  }
  onEvent({ type: 'note', i: held[id].i, midi, vel: 0.8 })
  if (space.calm) {
    // дыра пуста, и каждая твоя нота возвращает ей немного света
    if (!store.sung++) {
      // первая нота: через секунду дыра отвечает, ждать конца такта не нужно
      store.strength = Math.max(store.strength, 0.4)
      if (store.burstBar === 2) {
        store.shift = (store.shift + 60 - store.step + 64) % 64
        store.step = 60
      }
    }
    store.strength = Math.max(
      store.strength,
      Math.min(0.7, store.strength + 0.06)
    )
    space.blast = Math.max(space.blast, 0.28)
    space.shocks.push({ r: 0.1, speed: 0.9, power: 0.5 })
    renderSay()
    audio.lone.triggerAttackRelease(
      hz(midi),
      2.4,
      Tone.immediate() + 0.5,
      0.4 * store.strength
    )
    audio.bells.triggerAttackRelease(
      hz(midi),
      2,
      Tone.immediate() + 0.03,
      0.3 * store.strength
    )
  }
}
// короткая нота от клика
async function playOnce(midi, keep) {
  const id = 'once' + performance.now()
  await noteOn(id, midi, keep)
  setTimeout(() => noteOff(id), 1100)
}
function noteOff(id) {
  const h = held[id]
  if (!h) return
  delete held[id]
  const now = Tone.immediate()
  const end = Math.max(now, h.t + 0.18)
  h.synth.triggerRelease(h.hz, end)
  if (h.note)
    h.note.len = clamp(
      Math.round((end - h.t) / Tone.Time('16n').toSeconds()),
      1,
      12
    )
}
// новая мелодия: соседние ноты рядом, первая и последняя устойчивые, поэтому получается напев
function newTune() {
  let k = 1 + Math.floor(Math.random() * 3)
  store.given = []
  store.melody = Array(MAX).fill(null)
  const at = Array.from(
    { length: 16 },
    (_, i) => i * 4 + (i % 4 === 3 && Math.random() < 0.5 ? 2 : 0)
  ).filter((_, i) => i % 4 === 0 || Math.random() < 0.68)
  at.forEach((a, i) => {
    k = clamp(
      k + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)],
      0,
      SCALE.length - 1
    )
    if (i === 0 || i === at.length - 1)
      k = [1, 3, 5][Math.floor(Math.random() * 3)]
    store.melody[i] = {
      at: a,
      midi: SCALE[k],
      len: Math.min(8, (at[i + 1] ?? 64) - a),
      vel: a % 16 ? 0.65 : 0.8,
      wait: 0
    }
  })
  pos.fill(null)
  renderNotes()
}
function loadTheme() {
  store.given = []
  store.melody = Array.from({ length: MAX }, () => null)
  THEME.forEach(([at, midi, len, vel], i) => {
    store.melody[i] = { at, midi, len, vel, wait: 0 }
  })
  pos.fill(null)
  renderNotes()
}
// к взрыву дорога долгая и ровная, чтобы напряжение успело вырасти
function goPart(i) {
  stopRide()
  store.glide = {
    from: store.depth,
    to: masterParts[i].at,
    passed: 0,
    ms: !store.playing
      ? 1800
      : i === 3
        ? 6000 + 25000 * clamp((0.75 - store.depth) / 0.25)
        : 7000,
    even: i === 3
  }
}
// автопилот: ползунок сам медленно идёт к взрыву. Играть ноты и будить дыру всё равно нужно самому
const RIDE_MS = 75000 // весь путь от орбиты до взрыва
async function startRide() {
  if (!store.playing) await toggle()
  if (!store.playing) return
  store.ride = true
  renderRide()
  // если взрыв уже был, сначала возвращаемся на орбиту
  if (partIndex(store.depth) === 3)
    store.glide = { from: store.depth, to: 0, passed: 0, ms: 5000 }
  else nextRide()
}
function nextRide() {
  if (store.depth >= DEEPEST) return stopRide()
  store.glide = {
    from: store.depth,
    to: DEEPEST,
    passed: 0,
    ms: RIDE_MS * (1 - store.depth / DEEPEST),
    even: true
  }
}
function stopRide() {
  store.ride = false
  store.glide = null
  store.target = store.depth
  renderRide()
}
async function toggle() {
  if ($('play').disabled) return
  try {
    await Tone.start()
    if (building) return
    if (!audio) {
      building = true
      $('play').textContent = 'секунду'
      await createInstrument()
      building = false
    }
  } catch (e) {
    console.error(e)
    samples = null
    building = false
    $('play').textContent = 'ещё раз'
    return
  }
  store.playing = !store.playing
  const tr = Tone.getTransport()
  if (store.playing) {
    tr.start('+0.05')
  } else {
    stopRide() // на паузе глубина тоже стоит
    tr.pause()
    for (const n of [
      ...Object.values(audio.voice.waves),
      audio.void.synth,
      audio.void.low,
      audio.void.harp,
      audio.pulsar.arp,
      audio.lone,
      audio.murmur,
      audio.burst.wall,
      audio.burst.layers,
      audio.cold.bell,
      audio.bells
    ])
      n.releaseAll()
    audio.burst.inhale.gain.cancelScheduledValues(0)
    audio.burst.inhale.gain.rampTo(0, 0.1)
  }
  $('play').textContent = store.playing ? 'пауза' : 'играть'
  $('play').setAttribute('aria-pressed', store.playing)
}
$('play').onclick = toggle
$('ride').onclick = () => (store.ride ? stopRide() : startRide())
$('depth').oninput = (e) => {
  stopRide()
  store.target = +e.target.value
}
$('give').onclick = giveCurrent
// на пустой орбите появляется главная мелодия сета, дальше кнопка сочиняет новые
$('tune').onclick = () => (total() ? newTune() : loadTheme())
const setWavy = (on) => {
  store.wavy = on
  $('wavy').setAttribute('aria-pressed', on)
  $('long').setAttribute('aria-pressed', !on)
  answerSwitch()
}
$('wavy').onclick = () => setWavy(true)
$('long').onclick = () => setWavy(false)
$('wipe').onclick = () => {
  store.given = []
  store.melody.fill(null)
  pos.fill(null)
  renderNotes()
}
$('back').onclick = () => {
  if (store.given.length) release(store.given[store.given.length - 1])
}
document.addEventListener('input', (e) => {
  if (e.target.closest('[data-voice]')) applyFader(e.target)
})
document.addEventListener('click', (e) => {
  const b = e.target.closest('button')
  if (!b) return
  if (e.detail) b.blur() // после мыши пробел снова управляет паузой, а не последней кнопкой
  const d = b.dataset
  const v = b.closest('[data-voice]')?.dataset.voice
  if (d.part) goPart(+d.part)
  else if (d.note && shownPart === 3 && !space.bloom) {
    // во время взрыва планет не видно, а в тишине любая из них будит дыру
    const note = store.melody[+d.note]
    if (space.calm && note) playOnce(note.midi, false)
  } else if (d.note)
    store.given.includes(+d.note) ? release(+d.note) : give(+d.note)
  else if (d.drum) {
    const r = store.grids[shownPart][d.drum]
    r[+d.step] = !r[+d.step]
    renderGrid()
  } else if (d.wave) {
    store.wave[v] = d.wave
    renderVoices()
    applyWave(v, true)
  } else if (b.classList.contains('ToggleButton')) {
    store.on[v] = !store.on[v]
    if (audio) audio[v].channel.mute = !store.on[v]
    renderVoices()
  }
})
// после мыши ползунок отпускает фокус, чтобы стрелки снова управляли нотами
document.addEventListener('pointerup', () => {
  if (document.activeElement?.type === 'range') document.activeElement.blur()
})
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const el = document.activeElement
  if (e.code === 'Space') {
    if (el?.matches('button:focus-visible') && !e.repeat) return
    e.preventDefault()
    if (!e.repeat) toggle()
    return
  }
  if (el?.type === 'range' || e.repeat) return
  if (/^(Digit|Numpad)[1-4]$/.test(e.code)) goPart(+e.code.slice(-1) - 1)
  // в тишине после взрыва стрелка тоже будит дыру, а не меняет ноты беззвучно
  if (/^Arrow(Up|Down)$/.test(e.code) && shownPart === 3 && !space.bloom) {
    e.preventDefault()
    if (space.calm)
      playOnce(SCALE[e.code === 'ArrowUp' ? SCALE.length - 1 : 1], false)
    return
  }
  if (e.code === 'ArrowDown') {
    e.preventDefault()
    giveCurrent()
  }
  if (e.code === 'ArrowUp') {
    e.preventDefault()
    $('back').click()
  }
})
