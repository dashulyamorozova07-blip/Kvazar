// КВАЗАР. Запуск

function start() {
  renderPart()
  renderNotes()
  renderVoices()
  if (window.Tone) {
    $('play').disabled = false
    $('ride').disabled = false
    $('play').textContent = 'играть'
  } else $('play').textContent = 'нет сети'
  requestAnimationFrame(frame)
  if (window.Tone)
    setTimeout(
      () =>
        prepare().catch(() => {
          samples = null
        }),
      300
    ) // колокольчик и зал готовятся заранее
}
start()
