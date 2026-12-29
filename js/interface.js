// КВАЗАР. Интерфейс: собирает панели и обновляет подписи

const panel = (v) => document.querySelector(`[data-voice=${v}]`)
$('parts').innerHTML = masterParts
  .map(
    (p, i) =>
      `<button data-part="${i}" style="left:${(p.at / DEEPEST) * 100}%">${p.name}</button>`
  )
  .join('')
$('grid').innerHTML = DRUMS.map(
  ([k, l]) =>
    `<span>${l}</span>` +
    row()
      .map(
        (_, i) =>
          `<button data-drum="${k}" data-step="${i}" ${i % 4 ? '' : 'data-beat'} aria-label="${l}, шаг ${i + 1}"></button>`
      )
      .join('')
).join('')
$('ticks').innerHTML = Array.from({ length: 64 }, (_, i) => {
  const a = (i / 64) * Math.PI * 2 - Math.PI / 2
  const r = i % 16 ? (i % 4 ? 48.7 : 47.9) : 46.6
  return `<line x1="${50 + 49.6 * Math.cos(a)}" y1="${50 + 49.6 * Math.sin(a)}" x2="${50 + r * Math.cos(a)}" y2="${50 + r * Math.sin(a)}"/>`
}).join('')
$('notes').innerHTML = store.melody
  .map((_, i) => `<button class="Note" data-note="${i}"></button>`)
  .join('')
const tickEls = [...$('ticks').children]
const noteEls = [...$('notes').children]
const gridEls = [...$('grid').querySelectorAll('button')]

let shownPart = -1
function renderPart() {
  shownPart = partIndex(store.depth)
  document
    .querySelectorAll('[data-part]')
    .forEach((b, i) => b.setAttribute('aria-current', i === shownPart))
  renderGrid()
  renderSay()
}
function renderGrid() {
  const g = store.grids[shownPart]
  gridEls.forEach((b) =>
    b.setAttribute('aria-pressed', g[b.dataset.drum][+b.dataset.step])
  )
}
// слова дыры после взрыва. Сначала тишина, потом каждая фраза появляется быстро и держится недолго,
// а последняя ждёт, пока исполнитель сыграет
const PHRASE_MS = 3600
const AFTER = [
  'Больше не держу',
  'Как тихо',
  'Ты ещё здесь?',
  'Сыграй первую ноту'
]
function renderSay() {
  requestAnimationFrame(() => {
    const t = shownPart === 3 ? $('say').textContent : ''
    if ($('line').textContent !== t) {
      $('line').textContent = t
      $('line')
        .getAnimations()
        .forEach((a) => a.cancel())
      if (t)
        $('line').animate(
          [
            { opacity: 0 },
            { opacity: 1, offset: 0.12 },
            { opacity: 1, offset: 0.86 },
            { opacity: t === AFTER.at(-1) ? 1 : 0 }
          ],
          { duration: PHRASE_MS, fill: 'forwards', easing: 'ease-in-out' }
        )
    }
  })
  const n = store.given.length
  const all = total()
  $('say').textContent =
    shownPart === 3
      ? !space.open
        ? ''
        : space.bloom
          ? 'Я снова пою'
          : space.calm
            ? store.sung
              ? 'Я слышу тебя'
              : AFTER[space.ask - 1] || ''
            : ''
      : store.tense
        ? 'Время почти стоит'
        : masterParts[shownPart].say
  $('count').textContent = all
    ? `на орбите: ${all - n}, внутри: ${n}`
    : 'кликай в пространство: выше клик, выше нота'
}
function renderNotes() {
  noteEls.forEach((b, i) => {
    const n = store.melody[i]
    const g = store.given.includes(i)
    b.hidden = !n
    if (!n) return
    b.classList.toggle('given', g)
    b.setAttribute('aria-pressed', g)
    b.setAttribute(
      'aria-label',
      `${NOTE_RU[(n.midi + HOME) % 12]}, ${g ? 'отпустить' : 'отдать чёрной дыре'}`
    )
  })
  $('give').disabled = store.given.length === total()
  $('back').disabled = !store.given.length
  renderSay()
}
function renderRide() {
  $('ride').textContent = store.ride ? 'остановить' : 'автопилот'
  $('ride').setAttribute('aria-pressed', store.ride)
}
function renderVoices() {
  for (const v of ['voice', 'void', 'pulsar']) {
    const p = panel(v)
    const b = p.querySelector('.ToggleButton')
    p.querySelectorAll('[data-wave]').forEach((x) =>
      x.setAttribute('aria-pressed', x.dataset.wave === store.wave[v])
    )
    p.classList.toggle('is-muted', !store.on[v])
    b.setAttribute('aria-pressed', store.on[v])
    b.textContent = store.on[v] ? 'вкл' : 'выкл'
  }
}
