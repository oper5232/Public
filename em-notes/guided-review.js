// A guided run uses the same model and renderer as the freely adjustable experiment.
function createReviewPlayer(scenarios, model) {
  const get = id => document.getElementById(id);
  const stage = document.querySelector('.stage');
  const controls = get('controls');
  const readout = get('readout');
  const comparison = document.createElement('details');
  comparison.className = 'review-comparison';
  comparison.innerHTML = '<summary>처음과 끝의 측정값 비교</summary><dl><dt>시작값</dt><dd></dd><dt>도착값</dt><dd></dd></dl>';
  get('review-feedback').after(comparison);
  const [initialReading, finalReading] = comparison.querySelectorAll('dd');
  let spec, lesson, progress = 0, frame, selected = null, phase = 'ready', saved = null;
  const seen = new Set();

  function describe(control, value) {
    const options = control[6];
    return options ? options[value] : Number(value.toFixed(3)) + (control[5] ? ' ' + control[5] : '');
  }

  function parametersAt(fraction) {
    const next = spec.start.slice();
    const i = spec.index;
    const [, min, , step, , unit, options] = lesson.controls[i];
    const value = next[i] + fraction * (spec.end - next[i]);
    next[i] = options || unit === '개' ? min + step * Math.round((value - min) / step) : value;
    return next;
  }

  function renderFrame(fraction) {
    progress = fraction;
    const next = parametersAt(fraction);
    model.write(next);
    const parameter = lesson.controls[spec.index];
    const description = parameter[0] + ' · ' + describe(parameter, next[spec.index]);
    get('review-scrub').value = Math.round(fraction * 100);
    get('review-position').textContent = description;
    get('review-scrub').setAttribute('aria-valuetext', description);
  }

  function updateControls() {
    const ready = phase === 'ready';
    const done = phase === 'done';
    const action = {ready:'실험 시작', playing:'일시 정지', paused:'이어서 재생', done:'다시 재생'}[phase];
    get('review-phase').textContent = {ready:'1 · 먼저 예상하기', playing:'2 · 변화 관찰하기', paused:'2 · 멈춰서 읽기', done:'3 · 예상과 비교하기'}[phase];
    get('review-action').textContent = get('review-motion').textContent = action;
    get('review-playback').hidden = ready;
    get('review-reset').hidden = ready && selected === null;
    for (const [i,button] of Array.from(get('review-options').children).entries()) {
      button.disabled = !ready;
      button.setAttribute('aria-pressed', String(selected === i));
    }
    const verdict = selected === null ? '' : selected === spec.correct ? '예상과 일치합니다. ' : '측정값이 예상과 다릅니다. ';
    get('review-feedback').textContent = done ? verdict + spec.explanation : '';
    comparison.hidden = !done;
    if (done) finalReading.textContent = readout.textContent;
    else comparison.open = false;
    readout.setAttribute('aria-live', phase === 'playing' ? 'off' : 'polite');
  }

  function leave() {
    cancelAnimationFrame(frame);
    if (saved) model.write(saved);
    saved = null;
  }

  function reset() {
    leave();
    selected = null;
    phase = 'ready';
    progress = 0;
    updateControls();
  }

  function play() {
    if (phase === 'playing') {
      cancelAnimationFrame(frame);
      phase = 'paused';
      updateControls();
      return;
    }
    if (!saved) saved = model.read();
    if (phase !== 'paused') {
      renderFrame(0);
      initialReading.textContent = readout.textContent;
    }
    get('manual-settings').open = false;
    if (matchMedia('(max-width:740px)').matches) stage.scrollIntoView({block:'start'});
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) {
      renderFrame(1);
      phase = 'done';
      updateControls();
      return;
    }
    phase = 'playing';
    updateControls();
    renderFrame(progress);
    const origin = performance.now() - progress * 3600;
    function tick(now) {
      const elapsed = Math.max(0, Math.min(1, (now - origin) / 3600));
      renderFrame(elapsed);
      if (elapsed < 1) frame = requestAnimationFrame(tick);
      else { phase = 'done'; updateControls(); }
    }
    frame = requestAnimationFrame(tick);
  }

  function open(index, content) {
    lesson = content;
    spec = scenarios[index];
    get('review-question').textContent = spec.ask;
    const conditions = spec.start.map((value,i) => {
      const control = lesson.controls[i];
      return control[0] + ' ' + describe(control, value) + (i === spec.index ? ' → ' + describe(control, spec.end) : '');
    });
    get('review-cue').textContent = conditions.join(' · ');
    get('review-options').replaceChildren();
    spec.choices.forEach((name,i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.onclick = () => { selected = i; updateControls(); };
      get('review-options').append(button);
    });
    if (!seen.has(index)) {
      model.write(spec.start);
      seen.add(index);
    }
    get('manual-settings').open = false;
    reset();
  }

  function manualInput() {
    // Keep the currently visible values when the learner takes over.
    saved = null;
    reset();
  }
  controls.addEventListener('input', manualInput, true);
  controls.addEventListener('change', manualInput, true);
  get('manual-settings').addEventListener('toggle', event => {
    if (!event.target.open || !saved) return;
    // Return from continuous playback to the discrete increments of the manual inputs.
    const manualValues = Array.from(controls.querySelectorAll('input,select'), field => Number(field.value));
    manualInput();
    model.write(manualValues);
  });
  get('review-action').onclick = get('review-motion').onclick = play;
  get('review-reset').onclick = reset;
  get('review-scrub').oninput = event => {
    cancelAnimationFrame(frame);
    renderFrame(Number(event.target.value) / 100);
    phase = progress === 1 ? 'done' : 'paused';
    updateControls();
  };
  return {open, leave};
}
