(function (global) {
  'use strict';

  function createUnifiedReviewPlayer(section, adapter) {
    var get = function (id) { return document.getElementById(id); };
    var review = section.review;
    var stage = document.querySelector('.stage');
    var controlsEl = get('controls');
    var readoutEl = get('readout');
    var comparison = get('review-comparison');
    var initialReading = get('compare-start');
    var finalReading = get('compare-end');
    var modeSelect = get('mode');
    var scrubInput = get('review-scrub');
    var scrubLabel = get('review-position');

    var progress = 0;
    var frameId = 0;
    var phase = 'ready';
    var selectedChoice = null;
    var selectedConfidence = 'unsure';
    var modeIndex = 0;
    var savedCanvasValues = null;
    var recordedThisRun = false;

    function resolveModeValue(val) {
      return Array.isArray(val) ? val[modeIndex] : val;
    }

    function summarizeMetrics(metrics) {
      return metrics.map(function (pair) {
        return pair[0] + ' = ' + pair[1];
      }).join(' · ');
    }

    function describeCanvasParam(ctrl, value) {
      return Number(Number(value).toFixed(3)) + (ctrl[5] ? ' ' + ctrl[5] : '');
    }

    function canvasValuesAt(fraction) {
      var sc = review.scenario;
      var next = sc.start.slice();
      var idx = sc.index;
      var ctrl = section.controls[idx];
      var val = next[idx] + fraction * (sc.end - next[idx]);
      next[idx] = ctrl[5] === '개' ? ctrl[1] + ctrl[3] * Math.round((val - ctrl[1]) / ctrl[3]) : val;
      return next;
    }

    function renderFrame(fraction) {
      progress = fraction;
      var labelText = '';
      if (adapter.type === 'canvas') {
        var next = canvasValuesAt(fraction);
        adapter.write(next);
        var ctrl = section.controls[review.scenario.index];
        labelText = ctrl[0] + ' · ' + describeCanvasParam(ctrl, next[review.scenario.index]);
      } else {
        var result = adapter.render(fraction, modeIndex);
        labelText = (review.scrubLabel || '진행') + ' · ' + result.parameterText;
      }
      if (scrubInput) {
        scrubInput.value = String(Math.round(fraction * 100));
        scrubInput.setAttribute('aria-valuetext', labelText);
      }
      if (scrubLabel) {
        scrubLabel.textContent = labelText;
      }
    }

    function currentReadingSnapshot() {
      if (adapter.type === 'canvas' && readoutEl) {
        return readoutEl.textContent;
      }
      if (adapter.type === 'svg' && typeof adapter.lastMetricsText === 'function') {
        return adapter.lastMetricsText();
      }
      return '';
    }

    function finishRun() {
      phase = 'done';
      if (finalReading) {
        finalReading.textContent = currentReadingSnapshot();
      }
      if (!recordedThisRun && selectedChoice !== null && global.EMBookCore) {
        recordedThisRun = true;
        var expected = resolveModeValue(review.correct);
        var isCorrect = selectedChoice === expected;
        var tag = (!isCorrect && Array.isArray(review.choiceTags)) ? review.choiceTags[selectedChoice] : null;
        global.EMBookCore.saveAttempt({
          sectionId: section.sectionId,
          isCorrect: isCorrect,
          confidence: selectedConfidence,
          misconceptionTag: tag
        });
        if (typeof adapter.onRecorded === 'function') {
          adapter.onRecorded();
        }
      }
      updateUI();
    }

    function updateUI() {
      var ready = phase === 'ready';
      var done = phase === 'done';
      var actionLabel = {
        ready: '실험 시작',
        playing: '일시 정지',
        paused: '이어서 재생',
        done: '다시 재생'
      }[phase];

      get('review-phase').textContent = {
        ready: '1 · 먼저 예상하기',
        playing: '2 · 변화 관찰하기',
        paused: '2 · 멈춰서 읽기',
        done: '3 · 예상과 비교하기'
      }[phase];

      get('review-action').textContent = actionLabel;
      if (get('review-motion')) get('review-motion').textContent = actionLabel;
      get('review-playback').hidden = ready;
      get('review-reset').hidden = ready && selectedChoice === null;

      Array.from(get('review-options').children).forEach(function (btn, i) {
        btn.disabled = !ready;
        btn.setAttribute('aria-pressed', String(selectedChoice === i));
      });

      Array.from(get('confidence-options').children).forEach(function (btn) {
        btn.disabled = !ready;
        btn.setAttribute('aria-pressed', String(btn.dataset.confidence === selectedConfidence));
      });

      var feedbackEl = get('review-feedback');
      var coachingEl = get('review-coaching');
      var expected = resolveModeValue(review.correct);
      var isCorrect = selectedChoice !== null && selectedChoice === expected;

      if (done) {
        var verdict = selectedChoice === null
          ? ''
          : (isCorrect ? '예상과 일치합니다. ' : '측정값이 예상과 다릅니다. ');
        feedbackEl.textContent = verdict + resolveModeValue(review.explanation);
        feedbackEl.classList.toggle('is-wrong', selectedChoice !== null && !isCorrect);

        var tag = (!isCorrect && selectedChoice !== null && Array.isArray(review.choiceTags))
          ? review.choiceTags[selectedChoice]
          : null;
        var coaching = (tag && review.tagCoaching && review.tagCoaching[tag])
          ? '점검 포인트: ' + review.tagCoaching[tag]
          : '';
        coachingEl.textContent = coaching;
      } else {
        feedbackEl.textContent = ready && selectedChoice !== null
          ? '예상을 선택했습니다. 확신도를 확인한 뒤 실험을 시작하세요.'
          : '';
        feedbackEl.classList.remove('is-wrong');
        coachingEl.textContent = '';
      }

      if (comparison) {
        comparison.hidden = !done;
        if (!done) comparison.open = false;
      }
      if (readoutEl) {
        readoutEl.setAttribute('aria-live', phase === 'playing' ? 'off' : 'polite');
      }
    }

    function resetRun() {
      cancelAnimationFrame(frameId);
      progress = 0;
      phase = 'ready';
      selectedChoice = null;
      recordedThisRun = false;
      if (adapter.type === 'canvas' && savedCanvasValues) {
        adapter.write(savedCanvasValues);
        savedCanvasValues = null;
      } else if (adapter.type === 'svg') {
        renderFrame(0);
      }
      updateUI();
    }

    function play() {
      if (phase === 'playing') {
        cancelAnimationFrame(frameId);
        phase = 'paused';
        updateUI();
        return;
      }
      if (adapter.type === 'canvas' && !savedCanvasValues) {
        savedCanvasValues = adapter.read();
      }
      if (phase === 'done') {
        progress = 0;
      }
      if (phase !== 'paused') {
        renderFrame(0);
        if (initialReading) initialReading.textContent = currentReadingSnapshot();
      }
      var manual = get('manual-settings');
      if (manual) manual.open = false;
      if (stage && matchMedia('(max-width:740px)').matches) {
        stage.scrollIntoView({ block: 'start' });
      }
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        renderFrame(1);
        finishRun();
        return;
      }
      phase = 'playing';
      updateUI();
      var duration = 3600;
      var origin = performance.now() - progress * duration;
      function tick(now) {
        var elapsed = Math.max(0, Math.min(1, (now - origin) / duration));
        renderFrame(elapsed);
        if (elapsed < 1) {
          frameId = requestAnimationFrame(tick);
        } else {
          finishRun();
        }
      }
      frameId = requestAnimationFrame(tick);
    }

    // Build static review controls
    get('review-question').textContent = review.ask;
    get('review-cue').textContent = review.cue;

    var optionsEl = get('review-options');
    optionsEl.replaceChildren();
    review.choices.forEach(function (label, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.addEventListener('click', function () {
        selectedChoice = i;
        updateUI();
      });
      optionsEl.appendChild(btn);
    });

    var confEl = get('confidence-options');
    confEl.replaceChildren();
    [['sure', '확실함'], ['unsure', '애매함'], ['guess', '추측']].forEach(function (pair) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.confidence = pair[0];
      btn.textContent = pair[1];
      btn.addEventListener('click', function () {
        selectedConfidence = pair[0];
        updateUI();
      });
      confEl.appendChild(btn);
    });

    if (modeSelect) {
      modeSelect.replaceChildren();
      var hasModes = Array.isArray(review.modes) && review.modes.length > 0;
      modeSelect.hidden = !hasModes;
      if (hasModes) {
        review.modes.forEach(function (label, idx) {
          modeSelect.add(new Option(label, String(idx)));
        });
        modeSelect.addEventListener('change', function () {
          modeIndex = Number(modeSelect.value);
          resetRun();
        });
      }
    }

    if (adapter.type === 'canvas' && controlsEl) {
      var onManualTakeover = function () {
        savedCanvasValues = null;
        cancelAnimationFrame(frameId);
        progress = 0;
        phase = 'ready';
        recordedThisRun = false;
        updateUI();
      };
      controlsEl.addEventListener('input', onManualTakeover, true);
      controlsEl.addEventListener('change', onManualTakeover, true);
    }

    get('review-action').addEventListener('click', play);
    if (get('review-motion')) get('review-motion').addEventListener('click', play);
    get('review-reset').addEventListener('click', resetRun);
    if (scrubInput) {
      scrubInput.addEventListener('input', function (event) {
        cancelAnimationFrame(frameId);
        var nextFrac = Number(event.target.value) / 100;
        renderFrame(nextFrac);
        if (nextFrac >= 1) {
          finishRun();
        } else {
          phase = 'paused';
          updateUI();
        }
      });
    }

    // Initial render
    if (adapter.type === 'canvas') {
      adapter.write(review.scenario.start);
    } else {
      renderFrame(0);
    }
    updateUI();

    return {
      getModeIndex: function () { return modeIndex; },
      reset: resetRun,
      summarizeMetrics: summarizeMetrics
    };
  }

  global.createUnifiedReviewPlayer = createUnifiedReviewPlayer;
})(window);
