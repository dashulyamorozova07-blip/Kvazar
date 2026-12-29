// КВАЗАР. Настройки звука
// «Паспорта» голосов, эффектов и каналов.
// Нейминг: [голос][ТипУзла]Settings
//   voice  = Голос   (синт 1, мелодия)
//   void   = Бездна  (синт 2, аккорды и бас)
//   pulsar = Пульсар (удары и пульс)
//   burst  = взрыв и удары перед ним
//   cold, lone, murmur = голоса самой дыры в разных частях сета
//   master = общий выход

// ---------- ГОЛОС: синт 1 ----------

const voiceSynthSettings = {
  envelope: {
    attack: 0.16,
    attackCurve: 'sine',
    decay: 1.2,
    sustain: 0.7,
    release: 2.6
  }
}

// Обертоны каждой волны. Форма узнаётся по первым из них, а резкого верха нет ни у одной.
// volume выравнивает громкость, чтобы при переключении ничего не прыгало
const voiceWaveSettings = {
  sine: { partials: [1, 0.06], volume: -8 },
  triangle: { partials: [1, 0, 0.16, 0, 0.04], volume: -9 },
  square: { partials: [1, 0, 0.34, 0, 0.13, 0, 0.04], volume: -9 },
  sawtooth: { partials: [1, 0.42, 0.2, 0.1, 0.05], volume: -7 }
}

const voiceSoftFilterSettings = {
  type: 'lowpass',
  frequency: 1500,
  rolloff: -12,
  Q: 0.3
}
// этот фильтр открывается вместе с глубиной и с силами дыры после взрыва
const voiceFarFilterSettings = {
  type: 'lowpass',
  frequency: 7000,
  rolloff: -12,
  Q: 0.2
}
const voiceVibratoSettings = { frequency: 4.4, depth: 0.035 }
// мерцание: звук пульсирует восьмыми, вместе с темпом
const voiceTremoloSettings = { frequency: '8n', depth: 1, spread: 10, wet: 0 }
const voicePingPongDelaySettings = {
  delayTime: '4n.',
  feedback: 0.42,
  maxDelay: 4,
  wet: 0
}
const voiceChannelSettings = { channelCount: 2, pan: -0.08 }

// ---------- БЕЗДНА: синт 2 ----------

// Обертоны чуть богаче, чем у Голоса, чтобы низ было слышно и на ноутбуке
const voidWaveSettings = {
  sine: { partials: [1, 0.3, 0.1], volume: 0 },
  triangle: { partials: [1, 0.12, 0.3, 0.04, 0.1], volume: 0 },
  square: { partials: [1, 0, 0.5, 0, 0.26, 0, 0.12], volume: -1 },
  sawtooth: { partials: [1, 0.6, 0.38, 0.24, 0.15, 0.1, 0.06], volume: 1 }
}

// аккорды медленно набираются и так же медленно тают
const voidSynthSettings = {
  oscillator: { type: 'custom', partials: voidWaveSettings.triangle.partials },
  envelope: {
    attack: 1.1,
    attackCurve: 'sine',
    decay: 1.5,
    sustain: 0.75,
    release: 3.4
  },
  volume: -8
}

const voidBassSettings = {
  oscillator: { type: 'custom', partials: [1, 0.35, 0.12] },
  envelope: {
    attack: 1.2,
    attackCurve: 'sine',
    decay: 1,
    sustain: 0.7,
    release: 2.8
  },
  volume: -10
}

// перелив: те же аккорды по одной ноте
const voidHarpSettings = {
  oscillator: { type: 'custom', partials: voidWaveSettings.triangle.partials },
  envelope: { attack: 0.03, decay: 1.1, sustain: 0.25, release: 1.4 },
  volume: -5
}

const voidToneFilterSettings = {
  type: 'lowpass',
  frequency: 700,
  rolloff: -12,
  Q: 0.5
}
const voidDistortionSettings = { distortion: 0.95, wet: 0, oversample: '2x' }
const voidPingPongDelaySettings = {
  delayTime: '4n',
  feedback: 0.4,
  maxDelay: 4,
  wet: 0
}
const voidChannelSettings = { channelCount: 2, pan: 0.05 }

// ---------- ПУЛЬСАР: удары и пульс ----------

const pulsarHeartSettings = {
  pitchDecay: 0.045,
  octaves: 2.4,
  oscillator: { type: 'sine' },
  envelope: { attack: 0.005, decay: 0.55, sustain: 0, release: 0.3 },
  volume: -5
}

const pulsarTickSettings = {
  oscillator: { type: 'triangle' },
  envelope: { attack: 0.004, decay: 0.16, sustain: 0, release: 0.1 },
  volume: -15
}

// пульс из нот, которые держит дыра
const pulsarArpSettings = {
  oscillator: { type: 'custom', partials: [1, 0.5, 0.32, 0.22, 0.15, 0.1] },
  envelope: { attack: 0.006, decay: 0.2, sustain: 0.05, release: 0.22 },
  volume: -9
}

const pulsarArpFilterSettings = {
  type: 'lowpass',
  frequency: 300,
  rolloff: -24,
  Q: 1.2
}
const pulsarPingPongDelaySettings = {
  delayTime: '8n.',
  feedback: 0.4,
  maxDelay: 4,
  wet: 0
}
const pulsarChannelSettings = { channelCount: 2, pan: 0 }

// ---------- ВЗРЫВ ----------

// удар перед взрывом: большой барабан и низкий аккорд вместе
const burstDrumSettings = {
  pitchDecay: 0.06,
  octaves: 2.6,
  oscillator: { type: 'sine' },
  envelope: { attack: 0.004, decay: 0.7, sustain: 0, release: 0.4 },
  volume: -9
}

const burstStabSettings = {
  oscillator: { type: 'custom', partials: [1, 0.55, 0.34, 0.2, 0.12, 0.07] },
  envelope: { attack: 0.015, decay: 0.55, sustain: 0, release: 0.3 },
  volume: -20.5
}

const burstStabFilterSettings = {
  type: 'lowpass',
  frequency: 300,
  rolloff: -12,
  Q: 0.5
}

// подъём перед взрывом: голоса вступают один за другим и вместе растут
const burstBreathSettings = {
  oscillator: { type: 'custom', partials: [1, 0.5, 0.3, 0.17, 0.09, 0.05] },
  envelope: {
    attack: 0.4,
    attackCurve: 'sine',
    decay: 1,
    sustain: 0.9,
    release: 0.9
  },
  volume: -20.5
}

const burstBreathFilterSettings = {
  type: 'lowpass',
  frequency: 500,
  rolloff: -12,
  Q: 0.3
}

// сам взрыв: низ падает, а поверх раскрывается аккорд
const burstFallSettings = {
  oscillator: { type: 'custom', partials: [1, 0.4, 0.15] },
  envelope: { attack: 0.004, decay: 4, sustain: 0, release: 1 },
  volume: -7
}

const burstWallSettings = {
  oscillator: { type: 'custom', partials: [1, 0.55, 0.34, 0.2, 0.12, 0.07] },
  envelope: { attack: 0.02, decay: 4, sustain: 0.45, release: 3 },
  volume: -16
}

const burstWallFilterSettings = {
  type: 'lowpass',
  frequency: 3500,
  rolloff: -12,
  Q: 0.4
}

// ---------- ГОЛОСА ДЫРЫ ----------

// слабое сердце в пустоте после взрыва
const coldHeartSettings = {
  pitchDecay: 0.03,
  octaves: 0.6,
  oscillator: { type: 'sine' },
  envelope: { attack: 0.02, decay: 0.5, sustain: 0, release: 0.3 },
  volume: -12
}

const coldHallFilterSettings = {
  type: 'lowpass',
  frequency: 2400,
  rolloff: -12,
  Q: 0.2
}

// одинокий чистый тон: им дыра отвечает исполнителю после тишины
const loneSynthSettings = {
  oscillator: { type: 'custom', partials: [1, 0.12, 0.05] },
  envelope: {
    attack: 0.3,
    attackCurve: 'sine',
    decay: 1.5,
    sustain: 0.7,
    release: 3.2
  },
  volume: -5
}

const loneVibratoSettings = { frequency: 4.2, depth: 0.04 }

// отданные ноты глухо поют внутри дыры
const murmurSynthSettings = {
  oscillator: { type: 'custom', partials: [1, 0.12, 0.1] },
  envelope: { attack: 0.28, decay: 0.8, sustain: 0.7, release: 2.2 },
  volume: -13
}

const murmurFilterSettings = { type: 'lowpass', frequency: 1500, rolloff: -12 }

// Колокольчики: [во сколько раз выше основного тона, громкость, сколько секунд звучит]
const glassBellPartials = [
  [1, 0.3, 2.6],
  [2, 0.06, 1.5],
  [3.01, 0.012, 0.8]
]
const thinBellPartials = [
  [1, 0.3, 4.6],
  [2, 0.05, 2.6],
  [3.01, 0.02, 1.3],
  [4.2, 0.006, 0.6]
]

// ---------- ОБЩИЙ ВЫХОД ----------

const masterVolume = 3
// лимитер: плавно прижимает самое громкое. Отпускает медленно, иначе низкие ноты начинают хрипеть
const masterLimiterSettings = {
  threshold: -6,
  ratio: 4,
  knee: 6,
  attack: 0.005,
  release: 0.25
}
const masterMeterSettings = { normalRange: true, smoothing: 0.8 }
const masterShelfSettings = { type: 'highshelf', frequency: 3500, gain: -5 }
// зал один на всех. Низ в него не идёт, иначе всё гудит, и самый верх тоже, иначе он шипит
const masterHallSeconds = 3.4
const masterHallLowCutSettings = {
  type: 'highpass',
  frequency: 170,
  rolloff: -12
}
const masterHallHighCutSettings = {
  type: 'lowpass',
  frequency: 1800,
  rolloff: -12,
  Q: 0.2
}

// ---------- ЧАСТИ СЕТА ----------

// at это место на ползунке глубины
const masterParts = [
  { id: 'call', name: 'орбита', at: 0, say: 'Вокруг меня кружат планеты' },
  {
    id: 'fall',
    name: 'притяжение',
    at: 0.25,
    say: 'Всё, что рядом, падает ко мне'
  },
  {
    id: 'horizon',
    name: 'предел',
    at: 0.5,
    say: 'От меня не уходит даже свет'
  },
  { id: 'burst', name: 'взрыв', at: 0.75, say: '' }
]
