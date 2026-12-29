// КВАЗАР. Партитура: что звучит на каждом шаге

// мелодия после взрыва: [шаг, нота, длина]
const LAMENT = [
  [0, 76, 6],
  [6, 74, 4],
  [10, 72, 6],
  [16, 71, 6],
  [22, 72, 3],
  [25, 69, 4],
  [29, 68, 9]
]
// натяжение: аккорды поднимаются по ступеням, а бас стоит на месте
const STAIRS = [
  [52, 57, 60],
  [53, 57, 62],
  [55, 59, 64],
  [57, 60, 65],
  [59, 62, 67],
  [60, 64, 69],
  [62, 65, 71],
  [64, 68, 71]
]
// после взрыва: тонкий колокольчик раз в такт, как слабое сердце. Ноль это пропущенный удар
const TYN = [76, 72, 74, 69, 72, 71, 69, 0]
// перед взрывом, в шестнадцатых: звук набирает высоту, на самом верху обрывается, и короткая тишина
const RUN = 18
const SILENCE = 5
const RUN_BPM = 60
// смена сцены не должна потеряться, даже если вкладка свёрнута или кадр задержался, поэтому она идёт мимо Tone.Draw
const SCENES = ['hush', 'burst', 'torn', 'calm', 'bloom']
const later = (time, ev) => {
  if (SCENES.includes(ev.type))
    setTimeout(() => onEvent(ev), Math.max(0, time - Tone.immediate()) * 1000)
  else Tone.getDraw().schedule(() => onEvent(ev), time)
}

// подъём: три аккорда, каждый выше прошлого. Последний просит разрешения и не получает его. [шаг, длина, ноты]
// Общие ноты тянутся насквозь, меняются только остальные, поэтому между аккордами нет провалов
const RISE = [
  [0, 18, [45]],
  [0, 14, [57, 60, 69]],
  [0, 8, [64]],
  [7, 7, [65, 72]],
  [13, 5, [56, 59, 64, 68, 71, 76]]
]
// большие удары понемногу сближаются: [шаг, сила]
const BLOWS = [
  [0, 0.6],
  [6, 0.7],
  [11, 0.8],
  [15, 0.9]
]

function runUp(n, time, sec) {
  const b = audio.burst
  const g = b.inhale.gain
  const f = b.throat.frequency
  if (n === 0) {
    // темп к этому мигу ещё не сменился, поэтому длину шага берём из RUN_BPM
    const peak = time + (RUN * 15) / RUN_BPM
    // всё, что звучало до этого, отпускаем: подъём остаётся один
    for (const voice of [
      audio.voice.synth,
      audio.void.synth,
      audio.void.low,
      audio.void.harp,
      audio.murmur,
      audio.pulsar.arp
    ])
      voice.releaseAll(time)
    g.cancelScheduledValues(time)
    // волна продолжается с того места, до которого дошла в «пределе»
    g.setValueAtTime(0.7, time)
    g.exponentialRampToValueAtTime(1.25, peak)
    lastSet.delete(g)
    lastSet.delete(f)
    f.cancelScheduledValues(time)
    f.setValueAtTime(1750, time)
    f.exponentialRampToValueAtTime(3000, peak)
    // на самом верху дыхание перехватывает: звук за миг уходит в глубину
    g.linearRampToValueAtTime(0, peak + 0.3)
    f.exponentialRampToValueAtTime(140, peak + 0.3)
    audio.pulsar.level.gain.rampTo(0, 1, time)
    lastSet.delete(audio.pulsar.level.gain)
  }
  if (n === RUN) {
    store.dark = true
    audio.master.volume.rampTo(-60, 0.3, time)
  }
  if (n >= RUN) return

  for (const [at, len, notes] of RISE)
    if (at === n)
      b.layers.triggerAttackRelease(notes.map(hz), len * sec, time, 0.8)
  for (const [at, k] of BLOWS)
    if (at === n) {
      bam(time, k, false)
      later(time, { type: 'bam', k })
    }
}

// вернуть звук после тишины
const wake = (time) => {
  if (!store.dark) return
  store.dark = false
  const v = audio.master.volume
  v.cancelScheduledValues(time)
  v.setValueAtTime(-24, time)
  v.linearRampToValueAtTime(masterVolume, time + 0.06)
}
// взрыв: низ падает, а поверх раскрывается один большой аккорд
function explode(time, sec) {
  const b = audio.burst
  b.inhale.gain.cancelScheduledValues(time)
  b.inhale.gain.setValueAtTime(0, time)
  b.fall.triggerAttackRelease(120, 3.4, time, 1)
  b.fall.frequency.setValueAtTime(130, time)
  b.fall.frequency.exponentialRampToValueAtTime(44, time + 1.3)
  b.tone.frequency.setValueAtTime(2600, time)
  b.tone.frequency.exponentialRampToValueAtTime(800, time + 6)
  b.wall.triggerAttackRelease(
    [33, 45, 52, 57, 60, 64, 71].map(hz),
    16 * sec,
    time,
    0.9
  )
}
// аккорд этого такта: первая нота бас, остальные сам аккорд. У предела аккорды поднимаются по ступеням
const chordAt = (part, bar, T) =>
  T
    ? [45, ...STAIRS[Math.min(7, Math.floor(T * 8))]]
    : part === 3
      ? CHORDS.burst[Math.max(0, store.burstBar - 6) % 4]
      : CHORDS.dark[bar]
// кнопки «аккорды» и «перелив» отвечают сразу, а не с нового такта
function answerSwitch() {
  const part = partIndex(store.depth)
  if (!audio || !store.playing || !store.on.void) return
  if (part === 3 && !space.bloom) return // во время взрыва и тишины Бездна молчит
  const sec = Tone.Time('16n').toSeconds()
  const now = Tone.immediate() + 0.02
  const notes = chordAt(part, store.step >> 4, tension(store.depth)).slice(1)
  audio.void.synth.releaseAll(now)
  audio.void.harp.releaseAll(now)
  if (store.wavy)
    notes.forEach((midi, i) =>
      audio.void.harp.triggerAttackRelease(hz(midi), 0.5, now + i * 0.13, 0.7)
    )
  else
    audio.void.synth.triggerAttackRelease(
      notes.map(hz),
      Math.max(4, 14 - (store.step % 16)) * sec,
      now + 0.01,
      0.8 * store.strength
    )
}
// один шаг партитуры: звук и событие для рисунка
function playStep(time, step) {
  const sec = Tone.Time('16n').toSeconds()
  const part = partIndex(store.depth)
  const T = tension(store.depth)
  const bar = step >> 4
  const s = step % 16
  const beat = s % 4 === 0
  later(time, { type: 'step', step })
  // порог взрыва: вдох, тишина, взрыв
  if (store.was !== part && beat) {
    if (part === 3) {
      store.hush = RUN + SILENCE
      later(time, { type: 'hush', dur: (store.hush * 60) / RUN_BPM / 4 })
    } else if (part < 3 && s && !T && store.was !== undefined && store.on.void)
      audio.void.synth.triggerAttackRelease(
        CHORDS.dark[bar].slice(1).map(hz),
        (16 - s) * sec,
        time,
        0.8
      ) // новая часть отзывается сразу
    if (store.was === 3) wake(time)
    store.was = part
  }
  if (part !== 3 && (store.hush > 0 || store.boom)) {
    store.hush = 0
    store.boom = false
    audio.burst.layers.releaseAll(time)
    audio.murmur.releaseAll(time)
    audio.lone.releaseAll(time)
    audio.burst.inhale.gain.cancelScheduledValues(time)
    audio.burst.inhale.gain.setTargetAtTime(0, time, 0.1)
    wake(time)
  }
  if (store.hush > 0) {
    runUp(RUN + SILENCE - store.hush, time, sec)
    store.hush--
    store.boom = store.hush === 0
    return
  }
  if (store.boom) {
    store.boom = false
    store.burstBar = 0
    store.sung = 0
    store.strength = 0.3
    store.shift = (store.shift + 64 - step) % 64
    store.step = 1
    store.dark = false
    audio.master.volume.cancelScheduledValues(time)
    audio.master.volume.setValueAtTime(masterVolume, time)
    later(time, { type: 'burst' })
    explode(time, sec)
    return
  }
  // сцена взрыва: два такта удар гаснет до нуля, потом полная тишина. Она длится, пока исполнитель не сыграет первую ноту.
  // Тогда ему отвечает одинокий тон, и только от его игры приходит лёгкость. B считает такты лёгкости
  if (part === 3 && s === 0) {
    store.burstBar =
      store.burstBar === 2
        ? store.sung
          ? 3
          : 2
        : store.burstBar === 4
          ? 6
          : store.burstBar + 1
    if (store.burstBar === 1) {
      later(time, { type: 'torn' })
      store.dark = true
      audio.master.volume.setValueAtTime(masterVolume, time + 4 * sec)
      audio.master.volume.linearRampToValueAtTime(-90, time + 15 * sec)
    }
    if (store.burstBar === 2 && !space.calm) later(time, { type: 'calm' })
    if (store.burstBar === 6) {
      later(time, { type: 'bloom' })
      freed(time, sec)
    }
  }
  const B = Math.max(0, store.burstBar - 5)
  // после взрыва она хрупкая. store.strength это сколько сил вернулось: от 0.3 до 1, понемногу за каждую твою ноту и за каждый такт
  if (part < 3) store.strength = 1
  else if (s === 0 && store.burstBar > 2)
    store.strength = Math.min(1, store.strength + 0.06)
  if (part === 3 && !B) {
    if (store.burstBar < 2) store.still = 0
    else if (store.burstBar === 2) {
      // тын ... тын: удар и его слабый отзвук. С каждым разом тише, пока ты не сыграешь
      const n = store.still++
      const k = (n - 8) / 16
      const note = n >= 8 && TYN[Math.floor(k) % 8]
      const v = store.sung ? 0.3 : Math.max(0.35, 0.8 - k * 0.05)
      if (note && (n - 8) % 16 === 0) {
        audio.cold.bell.triggerAttackRelease(hz(note), 4, time, v)
        audio.cold.heart.triggerAttackRelease(hz(40), 0.3, time, v * 0.7)
        later(time, { type: 'tyn' })
      }
      if (note && (n - 8) % 16 === 2)
        audio.cold.heart.triggerAttackRelease(hz(37), 0.3, time, v * 0.4)
    } else {
      if (s === 0 && store.on.void)
        audio.void.synth.triggerAttackRelease(
          (store.burstBar === 3 ? [45, 52, 57] : [40, 47, 56]).map(hz),
          15 * sec,
          time,
          0.3 * store.strength
        )
      const now = LAMENT.find((n) => n[0] === s + (store.burstBar - 3) * 16)
      if (now) {
        audio.lone.triggerAttackRelease(
          hz(now[1]),
          now[2] * 0.8 * sec,
          time,
          0.45 * store.strength
        )
        audio.bells.triggerAttackRelease(
          hz(now[1] - 12),
          2,
          time,
          0.18 * store.strength
        )
        later(time, { type: 'tear' })
      }
    }
    return
  }
  const chord = chordAt(part, bar, T)
  const quiet = (part === 3 ? 0.7 : 1) * store.strength
  store.melody.forEach((n, i) => {
    if (!n || n.at !== step || performance.now() < n.wait) return
    const { midi, len } = n
    const vel = n.vel * (0.85 + Math.random() * 0.2)
    if (!store.given.includes(i)) {
      if (store.on.voice) {
        const v = vel * quiet * 0.65 * tender(midi)
        audio.voice.synth.triggerAttackRelease(
          hz(midi - 12),
          (len + 0.8) * sec,
          time,
          v
        )
        later(time, { type: 'note', i, midi, vel })
      }
    } else {
      // нота, которую держит дыра: до взрыва она глухо поёт внутри, после звенит колокольчиком
      if (part < 3) {
        if (store.on.void)
          audio.murmur.triggerAttackRelease(hz(midi - 24), len * sec, time, 0.5)
      } else
        audio.bells.triggerAttackRelease(
          hz(midi),
          2,
          time,
          0.4 * store.strength
        )
      later(time, { type: 'void', i, midi })
    }
  })
  if (store.on.void) {
    if (s === 0) {
      // Бездна дышит: аккорд набирается полтакта, а потом тает и даёт уху отдохнуть. Бас идёт за аккордом и только у предела застывает на одной ноте
      audio.void.low.triggerAttackRelease(
        (part === 2 ? [45] : [chord[0]]).map(hz),
        (T ? 15 : 11) * sec,
        time,
        (part === 2 ? 0.8 : 0.5) * quiet
      )
      if (!T && !store.wavy)
        audio.void.synth.triggerAttackRelease(
          chord.slice(1).map(hz),
          13 * sec,
          time,
          0.8 * quiet
        )
      later(time, { type: part === 3 ? 'wave' : 'hum' })
    }
    // перелив: те же аккорды по одной ноте, вверх и вниз
    if (store.wavy && s % 2 === 0)
      audio.void.harp.triggerAttackRelease(
        hz(chord[[1, 2, 3, 2, 3, 2, 1, 2][s / 2]] + (s === 8 ? 12 : 0)),
        3 * sec,
        time,
        (beat ? 0.8 : 0.6) * quiet
      )
    if (T && !store.wavy && s % 8 === 0)
      audio.void.synth.triggerAttackRelease(
        chord.slice(1).map(hz),
        7.5 * sec,
        time,
        0.65 + T * 0.35
      )
  }
  // большая волна: аккорд такта тянется целиком, а ближе к взрыву над ним открывается ещё октава
  if (T && s === 0)
    audio.burst.layers.triggerAttackRelease(
      [
        ...chord,
        ...(T > 0.3 ? [chord[2] + 12] : []),
        ...(T > 0.6 ? [chord[3] + 12] : [])
      ].map(hz),
      16 * sec,
      time,
      0.8
    )
  // взрыв близко: сначала удар раз в такт, потом дважды, под конец на каждую долю. Каждый громче прошлого
  const strike =
    T > 0.01 && (s === 0 || (T > 0.1 && s === 8) || (T > 0.42 && beat))
  if (strike) {
    bam(time, T)
    later(time, { type: 'bam', k: 0.35 + 0.65 * T })
    later(time, { type: 'heart' })
  }
  if (store.on.pulsar) {
    const g = store.grids[part]
    const P = pulseAt(store.depth)
    if (g.heart[s] && !strike && T < 0.1) {
      // у предела остаются одни большие удары, сердце и тики уступают им
      part === 3
        ? beatHeart(33, s ? 0.2 : 0.32, time, 0.05)
        : beatHeart(33, (beat ? 0.55 : 0.4) + P * 0.4, time, 0.1 + P * 0.3)
      if (beat) later(time, { type: 'heart' })
    }
    // ноты внутри дыры становятся пульсом: восьмые, потом шестнадцатые
    if (P && (s % 2 === 0 || P > 0.62)) {
      const own = heldNotes()
      const h = own.length ? own : chord.slice(1)
      const k = ++store.beats
      audio.pulsar.arp.triggerAttackRelease(
        hz(h[k % h.length]),
        sec * 0.9,
        time,
        0.4 + (beat ? 0.25 : 0) + P * 0.15
      )
    }
    if (g.tick[s] && T < 0.1) {
      audio.pulsar.tick.triggerAttackRelease(
        hz(chord[s % 8 ? 2 : 3]),
        0.1,
        time,
        s % 4 ? 0.5 : 0.85
      )
      later(time, { type: 'tick' })
    }
  }
}
// отданные ноты освобождаются и по одной взлетают снизу вверх
const freed = (time, sec) =>
  [...store.given]
    .sort((a, b) => store.melody[a].midi - store.melody[b].midi)
    .forEach((i, k) => {
      const at = time + (k + 1) * sec
      audio.bells.triggerAttackRelease(
        hz(store.melody[i].midi),
        2.2,
        at,
        0.5 * store.strength
      )
      Tone.getDraw().schedule(() => {
        space.hit[i] = 1
      }, at)
    })
