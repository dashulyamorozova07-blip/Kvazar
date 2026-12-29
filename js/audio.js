// КВАЗАР. Звук: сборка голосов, эффектов и каналов

// ---------- ЗАЛ И КОЛОКОЛЬЧИКИ ----------

if (window.Tone) Tone.setContext(new Tone.Context({ latencyHint: 'balanced' })) // запас по времени, чтобы звук не трещал на загруженном компьютере
const RATE = window.Tone ? Tone.getContext().sampleRate : 44100 // зал (Convolver) не принимает звук с другой частотой
let building = false
let samples = null

// зал: отзвук, у которого верх гаснет раньше низа.
// Случайность в нём всегда одна и та же, поэтому инструмент звучит одинаково при каждом запуске
function makeHall(seconds) {
  let seed = 863 // подобрано: ноты лада отзываются в зале ровно
  const noise = () => {
    seed = (seed * 16807) % 2147483647
    return (seed / 2147483647) * 2 - 1
  }
  const ctx = new OfflineAudioContext(2, 1, RATE)
  const len = Math.ceil(RATE * seconds)
  const b = ctx.createBuffer(2, len, RATE)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    let y = 0
    let y2 = 0
    for (let i = 0; i < len; i++) {
      const t = i / RATE
      const k = 0.08 + 0.42 * Math.exp(-t * 1.4)
      y += (noise() - y) * k
      y2 += (y - y2) * k
      d[i] =
        (y2 * Math.exp((-t * 6.9) / seconds) * Math.min(1, t / 0.03)) /
        Math.sqrt(k)
    }
  }
  return new Tone.ToneAudioBuffer(b)
}

// колокольчик записан в буфер, потому что умеет съезжать вниз, когда нота падает в дыру
async function makeBell(midi, parts = glassBellPartials) {
  const ctx = new OfflineAudioContext(
    1,
    Math.ceil(RATE * (parts[0][2] + 0.2)),
    RATE
  )
  for (const [ratio, level, decay] of parts) {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12) * ratio
    g.gain.setValueAtTime(0, 0)
    g.gain.linearRampToValueAtTime(level, 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, decay)
    o.connect(g).connect(ctx.destination)
    o.start()
  }
  return new Tone.ToneAudioBuffer(await ctx.startRendering())
}
const prepare = () =>
  (samples ||= (async () => {
    const bells = {}
    for (const m of [55, 61, 67, 73, 79])
      bells[Tone.Frequency(m, 'midi').toNote()] = await makeBell(m)
    return {
      bells,
      thin: await makeBell(72, thinBellPartials),
      hall: makeHall(masterHallSeconds)
    }
  })())

// синтезатор, который играет несколько нот сразу
function poly(settings, voices) {
  const synth = new Tone.PolySynth(Tone.Synth, settings)
  synth.maxPolyphony = voices
  return synth
}

let audio = null

// ---------- ОБЩИЙ ВЫХОД ----------

function createMaster(hall) {
  const master = new Tone.Volume(masterVolume)
  const shelf = new Tone.Filter(masterShelfSettings)
  // мягкий предел: тихое не трогает, а самое громкое скругляет
  const soft = new Tone.WaveShaper((x) => {
    const level = Math.abs(x)
    return level < 0.7
      ? x
      : Math.sign(x) * (0.7 + 0.25 * Math.tanh((level - 0.7) / 0.25))
  }, 4096)
  master.chain(
    shelf,
    new Tone.Compressor(masterLimiterSettings),
    new Tone.Gain(0.76),
    soft,
    Tone.getDestination()
  )

  const room = new Tone.Filter(masterHallLowCutSettings)
  room.chain(
    new Tone.Filter(masterHallHighCutSettings),
    new Tone.Convolver(hall),
    new Tone.Gain(1.5),
    master
  )

  return { master, shelf, room }
}

// канал голоса: громкость, панорама, выключатель, измеритель и посыл в зал
function createChannel(settings, { master, room }) {
  const channel = new Tone.Channel(settings)
  const meter = new Tone.Meter(masterMeterSettings)
  const reverb = new Tone.Gain(0).connect(room)
  channel.fan(master, meter, reverb)
  return { channel, meter, effects: { reverb } }
}

// ---------- ГОЛОС: синт 1 ----------

// генератор с выбранной волной -> мерцание -> эхо -> канал
function createVoice(output) {
  const voice = createChannel(voiceChannelSettings, output)
  voice.far = new Tone.Filter(voiceFarFilterSettings)

  voice.waves = {}
  for (const [waveName, { partials, volume }] of Object.entries(
    voiceWaveSettings
  )) {
    const synth = poly(
      {
        ...voiceSynthSettings,
        oscillator: { type: 'custom', partials },
        volume
      },
      24
    )
    synth.chain(new Tone.Filter(voiceSoftFilterSettings), voice.far)
    voice.waves[waveName] = synth
  }
  voice.synth = voice.waves[store.wave.voice]

  voice.effects.tremolo = new Tone.Tremolo(voiceTremoloSettings).start()
  voice.effects.delay = new Tone.PingPongDelay(voicePingPongDelaySettings)
  voice.far.chain(
    new Tone.Vibrato(voiceVibratoSettings),
    voice.effects.tremolo,
    voice.effects.delay,
    voice.channel
  )
  return voice
}

// ---------- БЕЗДНА: синт 2 ----------

// аккорды -> фильтр -> перегруз -> эхо -> канал. Через duck аккорды уступают место ударам и мелодии
function createVoid(output) {
  const abyss = createChannel(voidChannelSettings, output)
  abyss.synth = poly(voidSynthSettings, 28)
  abyss.low = poly(voidBassSettings, 10)
  abyss.harp = poly(voidHarpSettings, 16)

  abyss.pad = new Tone.Volume(0)
  abyss.tone = new Tone.Filter(voidToneFilterSettings)
  abyss.duck = new Tone.Gain(1)
  abyss.trim = new Tone.Volume(0)
  abyss.effects.distortion = new Tone.Distortion(voidDistortionSettings)
  abyss.effects.delay = new Tone.PingPongDelay(voidPingPongDelaySettings)

  abyss.harp.connect(abyss.pad)
  abyss.low.connect(abyss.duck)
  abyss.synth.chain(
    abyss.pad,
    abyss.tone,
    abyss.duck,
    abyss.effects.distortion,
    abyss.trim,
    abyss.effects.delay,
    abyss.channel
  )
  return abyss
}

// ---------- ПУЛЬСАР: удары и пульс ----------

// удар, тик и пульс -> эхо -> канал
function createPulsar(output) {
  const pulsar = createChannel(pulsarChannelSettings, output)
  pulsar.heart = new Tone.MembraneSynth(pulsarHeartSettings)
  pulsar.tick = poly(pulsarTickSettings, 8)
  pulsar.arp = poly(pulsarArpSettings, 20)
  pulsar.dark = new Tone.Filter(pulsarArpFilterSettings)
  pulsar.level = new Tone.Gain(0)

  const delay = (pulsar.effects.delay = new Tone.PingPongDelay(
    pulsarPingPongDelaySettings
  ))
  pulsar.heart.connect(delay)
  pulsar.tick.connect(delay)
  pulsar.arp.chain(pulsar.dark, pulsar.level, delay)
  delay.connect(pulsar.channel)
  return pulsar
}

// ---------- ВЗРЫВ ----------

// идёт мимо каналов: взрыв слышен, даже если голоса выключены
function createBurst({ master, room }) {
  const burst = new Tone.Gain(1).connect(master)
  burst.connect(new Tone.Gain(0.5).connect(room))

  burst.drum = new Tone.MembraneSynth(burstDrumSettings).connect(burst)
  burst.stab = poly(burstStabSettings, 18)
  burst.dark = new Tone.Filter(burstStabFilterSettings)
  burst.stab.chain(burst.dark, burst)

  burst.inhale = new Tone.Gain(0).connect(burst)
  burst.throat = new Tone.Filter(burstBreathFilterSettings).connect(
    burst.inhale
  )
  burst.layers = poly(burstBreathSettings, 32).connect(burst.throat)

  burst.fall = new Tone.Synth(burstFallSettings).connect(burst)
  burst.wall = poly(burstWallSettings, 16)
  burst.tone = new Tone.Filter(burstWallFilterSettings)
  burst.wall.chain(burst.tone, burst)
  return burst
}

// ---------- ГОЛОСА ДЫРЫ ----------

// звон в пустоте идёт мимо общей громкости: он слышен, когда всё остальное молчит
function createCold({ shelf }, { thin, hall }) {
  const cold = new Tone.Gain(1).connect(shelf)
  cold.chain(
    new Tone.Gain(0.6),
    new Tone.Filter(coldHallFilterSettings),
    new Tone.Convolver(hall),
    shelf
  )
  cold.bell = new Tone.Sampler({
    urls: { C5: thin },
    release: 4,
    volume: -1
  }).connect(cold)
  cold.heart = new Tone.MembraneSynth(coldHeartSettings).connect(shelf)
  return cold
}

function createHoleVoices({ master, room }, { bells }) {
  const fall = new Tone.Volume(-3).connect(master)
  fall.connect(new Tone.Gain(0.5).connect(room))

  const lone = poly(loneSynthSettings, 16)
  lone.chain(new Tone.Vibrato(loneVibratoSettings), fall)
  const murmur = poly(murmurSynthSettings, 16)
  murmur.chain(new Tone.Filter(murmurFilterSettings), fall)

  return {
    fall,
    lone,
    murmur,
    bells: new Tone.Sampler({ urls: bells, release: 1.2, volume: -3 }).connect(
      fall
    ),
    bellSet: bells
  }
}

// ---------- СБОРКА ----------

async function createInstrument() {
  const prepared = await prepare()
  const output = createMaster(prepared.hall)

  audio = {
    master: output.master,
    voice: createVoice(output),
    void: createVoid(output),
    pulsar: createPulsar(output),
    burst: createBurst(output),
    cold: createCold(output, prepared),
    ...createHoleVoices(output, prepared)
  }

  document.querySelectorAll('[data-voice] input').forEach(applyFader)
  for (const voiceName in store.on)
    audio[voiceName].channel.mute = !store.on[voiceName]
  applyWave('voice')
  applyWave('void')
  applyDepth(true)

  new Tone.Loop((time) => {
    const step = store.step
    store.step = (step + 1) % 64
    try {
      playStep(time, step)
    } catch (error) {
      console.warn(error)
    }
  }, '16n').start(0)
}

// ---------- УПРАВЛЕНИЕ ЗВУКОМ ----------

// форма волны меняет сам генератор, поэтому слышна сразу
function applyWave(v, say) {
  if (!audio) return
  const w = store.wave[v]
  const synth = audio[v].synth
  synth.releaseAll()
  if (v === 'voice') audio.voice.synth = audio.voice.waves[w]
  else {
    const { partials, volume } = voidWaveSettings[w]
    for (const [instrument, level] of [
      [synth, -8],
      [audio.void.harp, -5]
    ]) {
      instrument.set({ oscillator: { type: 'custom', partials } })
      instrument.volume.value = level + volume
    }
  }
  if (!say || !store.playing) return
  if (v === 'voice')
    audio.voice.synth.triggerAttackRelease(
      hz(57),
      1.6,
      Tone.immediate() + 0.03,
      0.8
    )
  else
    synth.triggerAttackRelease(
      [45, 52, 60, 64].map(hz),
      2.4,
      Tone.immediate() + 0.03,
      0.8
    )
  ripple(v === 'voice' ? 6 : 3, 1.3)
}
// плавно вести параметр звука. Если он почти не изменился, лишнюю команду не шлём: иначе они копятся и всё зависает
const lastSet = new WeakMap()
function glide(param, value, t) {
  const old = lastSet.get(param)
  if (
    old !== undefined &&
    Math.abs(old - value) <= Math.max(0.004, Math.abs(value) * 0.008)
  )
    return
  lastSet.set(param, value)
  param.rampTo(value, t)
}
const tempo = (value) => {
  const bpm = Tone.getTransport().bpm
  value = Math.round(value)
  if (lastSet.get(bpm) !== value) {
    lastSet.set(bpm, value)
    bpm.value = value
  }
}
// ползунок делает ровно то, что на нём написано: ноль это без эффекта, конец это много
function applyFader(fader) {
  if (!audio) return
  const voiceName = fader.closest('[data-voice]').dataset.voice
  const { channel, effects, trim } = audio[voiceName]
  const value = Number(fader.value)

  switch (fader.dataset.effect || fader.dataset.channel) {
    case 'volume':
      return glide(channel.volume, value <= -40 ? -90 : value, 0.08)
    case 'tremolo':
      return glide(effects.tremolo.wet, value, 0.1)
    case 'delay':
      return glide(effects.delay.wet, value * 0.65, 0.1)
    case 'distortion':
      glide(effects.distortion.wet, value * 0.9, 0.1)
      return glide(trim.volume, value * -11, 0.1)
    case 'reverb':
      return glide(
        effects.reverb.gain,
        voiceName === 'voice'
          ? 0.8 * Math.pow(value, 1.3)
          : 0.95 * Math.pow(value, 1.84),
        0.1
      )
  }
}
// чем выше нота, тем нежнее её поют: верх слышен острее
const tender = (midi) => 1 - clamp((midi - 67) / 12) * 0.55
// аккорды уступают место удару. Плавно: мгновенный скачок громкости слышен как щелчок
function makeRoom(depth, time, back) {
  const g = audio.void.duck.gain
  g.cancelAndHoldAtTime(time)
  g.linearRampToValueAtTime(1 - depth, time + 0.025)
  g.linearRampToValueAtTime(1, time + back)
}
// удар сердца: аккорды на миг расступаются перед ним
function beatHeart(midi, vel, time, room) {
  audio.pulsar.heart.triggerAttackRelease(hz(midi), 0.3, time, vel)
  makeRoom(room, time, 0.3)
}
// большой удар перед взрывом. k от 0 до 1: насколько он близко
// chord: добавить к барабану низкий аккорд
function bam(time, k, chord = true) {
  const b = audio.burst
  const v = 0.22 + 0.78 * k
  b.drum.triggerAttackRelease(hz(33), 0.3, time, v)
  b.dark.frequency.rampTo(260 + 1100 * k * k, 0.02, time)
  if (chord) b.stab.triggerAttackRelease([45, 52].map(hz), 0.3, time, v)
  makeRoom(0.65 * k, time, 0.42)
}
// сколько пульса в этой точке пути: в орбите нет, у взрыва весь
const pulseAt = (d) => (d < 0.7 ? Math.pow(clamp((d - 0.16) / 0.5), 1.3) : 0)
const heldNotes = () =>
  store.given
    .map((i) => store.melody[i]?.midi)
    .filter(Boolean)
    .map((m) => m - 12)
// глубина ведёт темп, яркость и плотность
function applyDepth(now) {
  if (!audio) return
  const d = store.depth
  const T = tension(d)
  const part = partIndex(d)
  const t = now ? 0.01 : 0.15
  glide(
    audio.voice.far.frequency,
    along([7000, 5000, 3200, 6000], d) * (0.1 + 0.9 * store.strength),
    t
  )
  glide(audio.void.pad.volume, along([-2, -2, -4, -1], d), t)
  glide(
    audio.void.tone.frequency,
    along([1100, 1300, 1500, 1500], d) * (1 + T * 1.3),
    t
  )
  if (!store.hush) {
    const P = pulseAt(d)
    glide(audio.pulsar.level.gain, P ? 0.25 + P * 0.25 : 0, t)
    glide(audio.pulsar.dark.frequency, 340 * Math.pow(6.5, P), t)
  }
  // большая волна: чем ближе взрыв, тем она громче и светлее. Дальше её подхватывает runUp
  if (part < 3 && !store.hush) {
    glide(audio.burst.inhale.gain, T ? 0.08 + 0.62 * T : 0, t)
    glide(audio.burst.throat.frequency, 380 * Math.pow(4.6, T), t)
  }
  tempo(
    store.hush > 0
      ? RUN_BPM
      : part < 3
        ? 52 + 88 * Math.pow(Math.min(d, 0.7), 1.25)
        : store.burstBar > 1
          ? 60
          : 84
  )
}
