(function (global) {
  'use strict';

  function enhanceChapters() {
    var core = global.EMBookCore;
    var mathEngine = global.EMMathEngine;
    var chCode = document.documentElement.dataset.chapter;
    var chapterData = global.EM_CHAPTER_DATA && chCode ? global.EM_CHAPTER_DATA[chCode] : null;
    if (!core || !chapterData) return;

    var layout = document.querySelector('.page, .shell');
    var mast = document.querySelector('.mast');
    var header = document.querySelector('header');
    var isCanvas = Boolean(document.querySelector('canvas'));

    // 1. Masthead tools: Home link, rail toggle, JSON backup/restore
    var railToggle = document.createElement('button');
    railToggle.id = 'rail-toggle';
    railToggle.type = 'button';
    railToggle.className = 'mast-btn';
    railToggle.setAttribute('aria-expanded', 'true');

    var homeLink = document.createElement('a');
    homeLink.href = 'index.html';
    homeLink.className = 'mast-btn';
    homeLink.textContent = '학습 홈';

    var exportBtn = document.createElement('button');
    exportBtn.id = 'backup-export';
    exportBtn.type = 'button';
    exportBtn.className = 'mast-btn';
    exportBtn.textContent = 'JSON 백업';

    var importBtn = document.createElement('button');
    importBtn.id = 'backup-import';
    importBtn.type = 'button';
    importBtn.className = 'mast-btn';
    importBtn.textContent = 'JSON 복원';

    var importInput = document.createElement('input');
    importInput.id = 'backup-file';
    importInput.type = 'file';
    importInput.accept = '.json,application/json';
    importInput.hidden = true;

    var backupStatus = document.createElement('span');
    backupStatus.id = 'backup-status';
    backupStatus.className = 'backup-status';
    backupStatus.setAttribute('aria-live', 'polite');

    if (mast) {
      var stepNav = mast.querySelector('.chapter-step');
      var tools = document.createElement('div');
      tools.className = 'mast-tools';
      tools.append(homeLink, railToggle, exportBtn, importBtn, importInput, backupStatus);
      if (stepNav) {
        mast.insertBefore(tools, stepNav);
      } else {
        mast.appendChild(tools);
      }
    }

    // 2. file:// notice banner
    var fileBanner = document.createElement('section');
    fileBanner.id = 'file-banner';
    fileBanner.className = 'file-banner';
    fileBanner.hidden = !core.isFileProtocol();
    fileBanner.innerHTML =
      '<div class="file-banner-inner">' +
        '<p><strong>로컬 파일(file://) 직접 열람 중</strong> — 장 간 진도 자동 공유는 <code>start-local.cmd</code>(<code>http://localhost:4173</code>)에서 동작합니다. 여기서는 위 JSON 백업·복원으로 기록을 이어갈 수 있습니다.</p>' +
        '<div class="file-banner-actions"><button id="dismiss-banner" class="btn-inline" type="button">닫기</button></div>' +
      '</div>';
    if (header && header.parentNode) {
      header.parentNode.insertBefore(fileBanner, header.nextSibling);
      var dismissBtn = document.getElementById('dismiss-banner');
      if (dismissBtn) {
        dismissBtn.addEventListener('click', function () {
          fileBanner.hidden = true;
        });
      }
    }

    // 3. Rail collapse state
    function applyRail(collapsed) {
      if (!layout) return;
      layout.classList.toggle('is-rail-collapsed', Boolean(collapsed));
      railToggle.setAttribute('aria-expanded', String(!collapsed));
      railToggle.textContent = collapsed ? '목차 펼치기' : '목차 접기';
    }
    applyRail(core.loadState().ui.railCollapsed);
    railToggle.addEventListener('click', function () {
      var st = core.loadState();
      st.ui.railCollapsed = !st.ui.railCollapsed;
      core.saveState(st);
      applyRail(st.ui.railCollapsed);
    });

    // 4. Section status badge next to #sectionNo
    var sectionNoEl = document.getElementById('sectionNo');
    var statusBadge = document.createElement('span');
    statusBadge.id = 'section-status';
    statusBadge.className = 'section-status';
    statusBadge.setAttribute('aria-live', 'polite');
    if (sectionNoEl && sectionNoEl.parentNode) {
      sectionNoEl.after(statusBadge);
    }

    // 5. Confidence selector & coaching container inside prediction panel
    var feedbackEl = document.getElementById(isCanvas ? 'review-feedback' : 'feedback');
    var optionsEl = document.getElementById(isCanvas ? 'review-options' : 'options');
    var confidence = 'unsure';
    var selectedChoice = null;
    var recordedThisRun = false;

    var confBox = document.createElement('div');
    confBox.className = 'confidence-box';
    var confLabel = document.createElement('span');
    confLabel.className = 'confidence-label';
    confLabel.textContent = '내 예상의 확신도';
    var confGroup = document.createElement('div');
    confGroup.className = 'confidence-options';
    confGroup.id = 'confidence-options';

    [['sure', '확실함'], ['unsure', '애매함'], ['guess', '추측']].forEach(function (pair) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.confidence = pair[0];
      btn.textContent = pair[1];
      btn.setAttribute('aria-pressed', String(pair[0] === confidence));
      btn.addEventListener('click', function () {
        confidence = pair[0];
        syncConfidenceUI();
      });
      confGroup.appendChild(btn);
    });
    confBox.append(confLabel, confGroup);

    var coachingEl = document.createElement('p');
    coachingEl.id = 'review-coaching';
    coachingEl.className = 'review-coaching';
    coachingEl.setAttribute('aria-live', 'polite');

    if (feedbackEl && feedbackEl.parentNode) {
      feedbackEl.parentNode.insertBefore(confBox, feedbackEl);
      feedbackEl.after(coachingEl);
    }

    function syncConfidenceUI() {
      var isReady = !optionsEl || !optionsEl.firstElementChild || !optionsEl.firstElementChild.disabled;
      Array.from(confGroup.children).forEach(function (btn) {
        btn.disabled = !isReady;
        btn.setAttribute('aria-pressed', String(btn.dataset.confidence === confidence));
      });
    }

    // 6. Formula blur toggle + MathML rendering + Symbol Inspector
    var blurred = false;
    var isUpdatingFormula = false;
    var mathSection = isCanvas
      ? (document.getElementById('mathTitle') && document.getElementById('mathTitle').parentElement)
      : (document.getElementById('formula') && document.getElementById('formula').parentElement);
    var blurBtn = document.createElement('button');
    blurBtn.id = 'formula-blur-toggle';
    blurBtn.type = 'button';
    blurBtn.className = 'btn-inline';

    if (mathSection) {
      var h2 = mathSection.querySelector('h2');
      if (h2) {
        var headWrap = document.createElement('div');
        headWrap.className = 'math-head';
        h2.parentNode.insertBefore(headWrap, h2);
        headWrap.append(h2, blurBtn);
      }
    }

    function getFormulaTarget() {
      return isCanvas ? document.querySelector('#explain .math') : document.getElementById('formula');
    }

    function applyBlurState() {
      var target = getFormulaTarget();
      if (target) {
        target.classList.toggle('is-blurred', blurred);
      }
      blurBtn.setAttribute('aria-pressed', String(blurred));
      blurBtn.textContent = blurred ? '수식 다시 보기' : '수식 가리고 떠올리기';
    }

    function applyMathRender(force) {
      var target = getFormulaTarget();
      if (!target || !mathEngine) {
        applyBlurState();
        return;
      }
      if (isUpdatingFormula) return;
      var sec = currentSection();
      var raw = target.getAttribute('data-raw-formula');
      var currentText = (target.textContent || '').trim();
      var hasMathEl = Boolean(target.querySelector('math'));
      var sourceText = hasMathEl ? (raw || sec.formula) : (currentText || sec.formula);
      if (!force && hasMathEl && target.dataset.renderedFor === sourceText && target.dataset.renderedSec === sec.sectionId) {
        applyBlurState();
        return;
      }
      isUpdatingFormula = true;
      try {
        mathEngine.mountInteractiveFormula(target, sourceText, { sectionId: sec.sectionId });
        target.dataset.renderedFor = sourceText;
        target.dataset.renderedSec = sec.sectionId;
        applyBlurState();
      } finally {
        isUpdatingFormula = false;
      }
    }

    blurBtn.addEventListener('click', function () {
      blurred = !blurred;
      applyBlurState();
      var inspector = mathSection ? mathSection.querySelector('.symbol-inspector') : null;
      if (blurred && inspector) inspector.hidden = true;
    });

    // 7. 4-cell symmetry frame (<details>) + Concept Links bar before .quiz
    var quizEl = document.querySelector('.quiz');
    var frameBox = document.createElement('details');
    frameBox.id = 'symmetry-frame';
    frameBox.className = 'symmetry-frame';
    frameBox.hidden = true;
    frameBox.innerHTML = '<summary>4칸 물리 사고 프레임 (대칭 → 좌표계 → 성분 → 축약식)</summary><div class="frame-grid"></div>';

    var conceptBar = document.createElement('section');
    conceptBar.id = 'concept-links';
    conceptBar.className = 'concept-links';
    conceptBar.hidden = true;

    if (quizEl && quizEl.parentNode) {
      quizEl.parentNode.insertBefore(frameBox, quizEl);
      quizEl.parentNode.insertBefore(conceptBar, quizEl);
    }

    function currentSectionIndex() {
      var m = /^#s(\d+)(?:-law(\d+))?$/.exec(location.hash);
      var n = m ? Number(m[1]) : 1;
      if (!Number.isInteger(n) || n < 1 || n > chapterData.sections.length) n = 1;
      return n - 1;
    }

    function currentSection() {
      return chapterData.sections[currentSectionIndex()];
    }

    function renderFrame(section) {
      if (!section.frame) {
        frameBox.hidden = true;
        return;
      }
      frameBox.hidden = false;
      frameBox.open = false;
      var grid = frameBox.querySelector('.frame-grid');
      grid.replaceChildren();
      [
        ['1. 급원 대칭', section.frame.symmetry],
        ['2. 좌표계 선택', section.frame.coordinates],
        ['3. 살아남는 성분', section.frame.survivingComponents],
        ['4. 축약된 식', section.frame.reducedLaw]
      ].forEach(function (pair) {
        var cell = document.createElement('div');
        cell.className = 'frame-cell';
        var title = document.createElement('small');
        title.textContent = pair[0];
        var body = document.createElement('p');
        body.textContent = pair[1];
        cell.append(title, body);
        grid.appendChild(cell);
      });
    }

    function renderConceptLinks(section) {
      var map = global.EM_CONCEPT_MAP;
      if (!map || !Array.isArray(map.nodes) || !Array.isArray(map.edges)) {
        conceptBar.hidden = true;
        return;
      }
      var node = map.nodes.find(function (n) { return n.sectionId === section.sectionId; }) ||
                 map.nodes.find(function (n) { return n.chapter === section.chapter; });
      if (!node) {
        conceptBar.hidden = true;
        return;
      }
      var byNodeId = {};
      map.nodes.forEach(function (n) { byNodeId[n.id] = n; });

      var related = [];
      map.edges.forEach(function (e) {
        if (e.type === 'prerequisite') {
          if (e.to === node.id && byNodeId[e.from]) {
            related.push({ kind: '선수', node: byNodeId[e.from], note: e.label || '', duality: false });
          } else if (e.from === node.id && byNodeId[e.to]) {
            related.push({ kind: '후속', node: byNodeId[e.to], note: e.label || '', duality: false });
          }
        } else if (e.type === 'duality') {
          if (e.from === node.id && byNodeId[e.to]) {
            related.push({ kind: '대칭', node: byNodeId[e.to], note: e.pairLabel || '', duality: true });
          } else if (e.to === node.id && byNodeId[e.from]) {
            related.push({ kind: '대칭', node: byNodeId[e.from], note: e.pairLabel || '', duality: true });
          }
        }
      });

      conceptBar.hidden = false;
      conceptBar.replaceChildren();

      var head = document.createElement('div');
      head.className = 'concept-links-head';
      var title = document.createElement('strong');
      title.textContent = '맥스웰 개념 연결 · ' + node.label + ' (' + node.shortFormula + ')';
      var mapLink = document.createElement('a');
      mapLink.href = 'index.html#concept-map';
      mapLink.className = 'btn-inline';
      mapLink.textContent = '전체 개념 지도 보기 →';
      head.append(title, mapLink);

      var row = document.createElement('div');
      row.className = 'concept-links-row';
      related.forEach(function (rel) {
        var a = document.createElement('a');
        a.className = 'concept-chip' + (rel.duality ? ' is-duality' : '');
        a.href = rel.node.href;
        a.textContent = '[' + rel.kind + '] ' + rel.node.chapter + '.' + rel.node.sectionNumber + ' ' + rel.node.label + (rel.note ? ' · ' + rel.note : '');
        row.appendChild(a);
      });
      conceptBar.append(head, row);
    }

    function refreshNavDots() {
      var nav = document.getElementById('nav');
      if (!nav) return;
      var st = core.loadState();
      var now = Date.now();
      Array.from(nav.children).forEach(function (link, idx) {
        var sec = chapterData.sections[idx];
        if (!sec) return;
        var dot = link.querySelector('.nav-dot');
        if (!dot) {
          dot = document.createElement('span');
          dot.className = 'nav-dot';
          dot.setAttribute('aria-hidden', 'true');
          link.appendChild(dot);
        }
        var rec = st.sections[sec.sectionId];
        dot.classList.remove('is-done', 'is-due');
        if (rec && rec.attempts > 0) {
          var isDue = rec.nextReviewAt > 0 && now >= rec.nextReviewAt;
          dot.classList.add(isDue ? 'is-due' : 'is-done');
        }
      });
    }

    function refreshStatus() {
      var sec = currentSection();
      var st = core.loadState();
      var info = core.formatStatusBadge(st.sections[sec.sectionId]);
      statusBadge.textContent = info.text;
      statusBadge.className = 'section-status' + (info.cls ? ' ' + info.cls : '');
      refreshNavDots();
    }

    function syncSelectedChoiceFromDOM() {
      if (!optionsEl) return;
      var idx = Array.from(optionsEl.children).findIndex(function (btn) {
        return btn.getAttribute('aria-pressed') === 'true';
      });
      selectedChoice = idx >= 0 ? idx : null;
    }

    function highlightFromLabel(labelText) {
      if (!mathEngine) return;
      var target = getFormulaTarget();
      if (!target || target.classList.contains('is-blurred')) return;
      var syms = mathEngine.extractSymbolsFromLabel(labelText);
      mathEngine.highlightSymbols(target, syms);
    }

    function resetRunGuards() {
      recordedThisRun = false;
      selectedChoice = null;
      coachingEl.textContent = '';
      if (feedbackEl) feedbackEl.classList.remove('is-wrong');
      syncConfidenceUI();
      if (mathEngine && getFormulaTarget()) {
        mathEngine.highlightSymbols(getFormulaTarget(), []);
      }
    }

    function handleSectionChange() {
      var sec = currentSection();
      core.markSeen(sec.sectionId);
      resetRunGuards();
      renderFrame(sec);
      renderConceptLinks(sec);
      applyMathRender(true);
      refreshStatus();
    }

    if (optionsEl) {
      optionsEl.addEventListener('click', function (event) {
        var btn = event.target.closest('button');
        if (!btn) return;
        var list = Array.from(optionsEl.children);
        var idx = list.indexOf(btn);
        if (idx >= 0) selectedChoice = idx;
      }, true);
    }

    var modeSelect = document.getElementById('mode');
    if (modeSelect) {
      modeSelect.addEventListener('change', function () {
        resetRunGuards();
        var opt = modeSelect.options[modeSelect.selectedIndex];
        setTimeout(function () {
          applyMathRender(false);
          if (opt) highlightFromLabel(opt.textContent);
        }, 0);
      });
    }

    var resetBtn = document.getElementById(isCanvas ? 'review-reset' : 'restart');
    if (resetBtn) {
      resetBtn.addEventListener('click', resetRunGuards);
    }

    // Live variable -> formula symbol highlighting
    var controlsEl = document.getElementById('controls');
    if (controlsEl) {
      var onControlChange = function (event) {
        resetRunGuards();
        var input = event.target;
        var label = input && input.closest ? input.closest('label') : null;
        var text = label ? label.textContent : '';
        highlightFromLabel(text);
      };
      controlsEl.addEventListener('input', onControlChange, true);
      controlsEl.addEventListener('change', onControlChange, true);
    }

    var canvasScrub = document.getElementById('review-scrub');
    if (canvasScrub) {
      canvasScrub.addEventListener('input', function () {
        var pos = document.getElementById('review-position');
        highlightFromLabel(pos ? pos.textContent : '');
      });
    }

    var svgScrub = document.getElementById('scrub');
    if (svgScrub) {
      svgScrub.addEventListener('input', function () {
        var lbl = document.getElementById('scrubLabel');
        highlightFromLabel(lbl ? lbl.textContent : currentSection().title);
      });
    }

    if (feedbackEl) {
      var observer = new MutationObserver(function () {
        syncConfidenceUI();
        var text = (feedbackEl.textContent || '').trim();
        if (!text) {
          feedbackEl.classList.remove('is-wrong');
          coachingEl.textContent = '';
          return;
        }
        var isMatch = text.indexOf('예상과 일치합니다.') === 0;
        var isMismatch = text.indexOf('측정값이 예상과 다릅니다.') === 0 || text.indexOf('선택한 예상과 다릅니다.') === 0;
        if (!isMatch && !isMismatch) return;

        feedbackEl.classList.toggle('is-wrong', isMismatch);
        syncSelectedChoiceFromDOM();
        if (recordedThisRun || selectedChoice === null) return;
        recordedThisRun = true;

        var sec = currentSection();
        var review = sec.review;
        var tag = (!isMatch && Array.isArray(review.choiceTags)) ? review.choiceTags[selectedChoice] : null;
        if (!isMatch && tag && review.tagCoaching && review.tagCoaching[tag]) {
          coachingEl.textContent = '점검 포인트: ' + review.tagCoaching[tag];
        } else {
          coachingEl.textContent = '';
        }

        core.saveAttempt({
          sectionId: sec.sectionId,
          isCorrect: isMatch,
          confidence: confidence,
          misconceptionTag: tag
        });
        refreshStatus();
      });
      observer.observe(feedbackEl, { childList: true, characterData: true, subtree: true });
    }

    var explainContainer = document.getElementById('explain');
    if (explainContainer && isCanvas) {
      new MutationObserver(function () {
        if (!isUpdatingFormula) applyMathRender(false);
      }).observe(explainContainer, { childList: true });
    }
    var formulaEl = document.getElementById('formula');
    if (formulaEl && !isCanvas) {
      new MutationObserver(function () {
        if (!isUpdatingFormula) applyMathRender(false);
      }).observe(formulaEl, { childList: true, characterData: true });
    }

    core.wireBackupControls({
      exportBtn: exportBtn,
      importBtn: importBtn,
      importInput: importInput,
      statusEl: backupStatus,
      onImport: refreshStatus
    });

    window.addEventListener('hashchange', function () {
      setTimeout(handleSectionChange, 0);
    });

    handleSectionChange();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', enhanceChapters);
  } else {
    enhanceChapters();
  }
})(window);
