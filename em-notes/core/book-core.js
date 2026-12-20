(function (global) {
  'use strict';

  var VERSION = 'ax-em:v1';
  var STORAGE_KEY = 'ax-em:v1:state';
  var INTERVALS = [1, 3, 7, 14];
  var DAY_MS = 86400000;
  var ALLOWED_TAGS = [
    'sign_right_hand',
    'field_medium_confusion',
    'boundary_normal_tangential',
    'static_limit_terms'
  ];
  var TAG_LABELS = {
    sign_right_hand: '부호·오른손 법칙',
    field_medium_confusion: 'D·E / B·H 및 고정량 혼동',
    boundary_normal_tangential: '경계조건 수직·접선 혼동',
    static_limit_terms: '정전기·정자기 극한 소거'
  };
  var ALLOWED_CONFIDENCE = ['sure', 'unsure', 'guess'];

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function defaultState() {
    return {
      version: VERSION,
      updatedAt: new Date(0).toISOString(),
      ui: {
        railCollapsed: false
      },
      sections: {},
      interleaving: {
        attempts: {},
        totalAttempts: 0,
        correctCount: 0
      }
    };
  }

  function isPlainObject(v) {
    return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  }

  function isFileProtocol() {
    return typeof location !== 'undefined' && location.protocol === 'file:';
  }

  function sanitizeSectionRecord(rec) {
    if (!isPlainObject(rec)) return null;
    var counts = {};
    if (isPlainObject(rec.misconceptionCounts)) {
      ALLOWED_TAGS.forEach(function (tag) {
        var n = Number(rec.misconceptionCounts[tag]);
        if (Number.isFinite(n) && n > 0) counts[tag] = Math.floor(n);
      });
    }
    var interval = (rec.intervalDays === undefined || rec.intervalDays === null) ? 0 : Number(rec.intervalDays);
    if (INTERVALS.indexOf(interval) === -1 && interval !== 0) interval = 0;
    return {
      seenCount: Math.max(0, Math.floor(Number(rec.seenCount) || 0)),
      attempts: Math.max(0, Math.floor(Number(rec.attempts) || 0)),
      correctCount: Math.max(0, Math.floor(Number(rec.correctCount) || 0)),
      lastConfidence: ALLOWED_CONFIDENCE.indexOf(rec.lastConfidence) !== -1 ? rec.lastConfidence : null,
      overconfidentWrongCount: Math.max(0, Math.floor(Number(rec.overconfidentWrongCount) || 0)),
      intervalDays: interval,
      nextReviewAt: Number.isFinite(Number(rec.nextReviewAt)) ? Number(rec.nextReviewAt) : 0,
      misconceptionCounts: counts,
      lastAttemptAt: Number.isFinite(Number(rec.lastAttemptAt)) ? Number(rec.lastAttemptAt) : 0
    };
  }

  function normalizeState(raw) {
    if (!isPlainObject(raw) || raw.version !== VERSION) {
      throw new Error('지원하지 않는 백업 형식입니다. (' + VERSION + ' 필요)');
    }
    var clean = defaultState();
    clean.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString();
    if (isPlainObject(raw.ui)) {
      clean.ui.railCollapsed = Boolean(raw.ui.railCollapsed);
    }
    if (isPlainObject(raw.sections)) {
      Object.keys(raw.sections).forEach(function (id) {
        if (!/^ch0[1-9]-s\d{2}$/.test(id)) return;
        var rec = sanitizeSectionRecord(raw.sections[id]);
        if (rec) clean.sections[id] = rec;
      });
    }
    if (isPlainObject(raw.interleaving)) {
      clean.interleaving.totalAttempts = Math.max(0, Math.floor(Number(raw.interleaving.totalAttempts) || 0));
      clean.interleaving.correctCount = Math.max(0, Math.floor(Number(raw.interleaving.correctCount) || 0));
      if (isPlainObject(raw.interleaving.attempts)) {
        Object.keys(raw.interleaving.attempts).forEach(function (itemId) {
          if (!/^il-\d{2}$/.test(itemId)) return;
          var entry = raw.interleaving.attempts[itemId];
          if (!isPlainObject(entry)) return;
          clean.interleaving.attempts[itemId] = {
            attempts: Math.max(0, Math.floor(Number(entry.attempts) || 0)),
            correctCount: Math.max(0, Math.floor(Number(entry.correctCount) || 0)),
            lastCorrect: Boolean(entry.lastCorrect),
            lastAt: Number.isFinite(Number(entry.lastAt)) ? Number(entry.lastAt) : 0
          };
        });
      }
    }
    return clean;
  }

  function loadState() {
    try {
      if (typeof localStorage === 'undefined') return defaultState();
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return normalizeState(JSON.parse(raw));
    } catch (_err) {
      return defaultState();
    }
  }

  function saveState(state) {
    try {
      if (typeof localStorage === 'undefined') return false;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function nextInterval(currentDays, isCorrect) {
    if (!isCorrect) return INTERVALS[0];
    var idx = INTERVALS.indexOf(currentDays);
    if (idx === -1) return INTERVALS[0];
    return INTERVALS[Math.min(idx + 1, INTERVALS.length - 1)];
  }

  function recordAttempt(state, payload) {
    if (!payload || !/^ch0[1-9]-s\d{2}$/.test(payload.sectionId)) {
      throw new Error('유효하지 않은 sectionId입니다.');
    }
    var next = clone(state || defaultState());
    var nowMs = Number.isFinite(payload.nowMs) ? payload.nowMs : Date.now();
    var existing = next.sections[payload.sectionId] || sanitizeSectionRecord({});
    var isCorrect = Boolean(payload.isCorrect);
    var confidence = ALLOWED_CONFIDENCE.indexOf(payload.confidence) !== -1 ? payload.confidence : 'unsure';
    var overconfidentWrong = confidence === 'sure' && !isCorrect;

    existing.seenCount = Math.max(1, existing.seenCount);
    existing.attempts += 1;
    if (isCorrect) existing.correctCount += 1;
    existing.lastConfidence = confidence;
    if (overconfidentWrong) existing.overconfidentWrongCount += 1;

    existing.intervalDays = overconfidentWrong ? INTERVALS[0] : nextInterval(existing.intervalDays, isCorrect);
    existing.nextReviewAt = nowMs + existing.intervalDays * DAY_MS;
    existing.lastAttemptAt = nowMs;

    if (!isCorrect && payload.misconceptionTag && ALLOWED_TAGS.indexOf(payload.misconceptionTag) !== -1) {
      var prevCount = existing.misconceptionCounts[payload.misconceptionTag] || 0;
      existing.misconceptionCounts[payload.misconceptionTag] = prevCount + 1;
    }

    next.sections[payload.sectionId] = existing;
    next.updatedAt = new Date(nowMs).toISOString();
    return next;
  }

  function recordInterleavingAttempt(state, payload) {
    if (!payload || !/^il-\d{2}$/.test(payload.itemId)) {
      throw new Error('유효하지 않은 interleaving itemId입니다.');
    }
    var nowMs = Number.isFinite(payload.nowMs) ? payload.nowMs : Date.now();
    var base = clone(state || defaultState());
    if (!base.interleaving) base.interleaving = defaultState().interleaving;
    var prev = base.interleaving.attempts[payload.itemId] || { attempts: 0, correctCount: 0, lastCorrect: false, lastAt: 0 };
    var isCorrect = Boolean(payload.isCorrect);
    prev.attempts += 1;
    if (isCorrect) prev.correctCount += 1;
    prev.lastCorrect = isCorrect;
    prev.lastAt = nowMs;
    base.interleaving.attempts[payload.itemId] = prev;
    base.interleaving.totalAttempts += 1;
    if (isCorrect) base.interleaving.correctCount += 1;

    if (payload.sectionId && /^ch0[1-9]-s\d{2}$/.test(payload.sectionId)) {
      return recordAttempt(base, {
        sectionId: payload.sectionId,
        isCorrect: isCorrect,
        confidence: payload.confidence || 'unsure',
        misconceptionTag: isCorrect ? null : payload.tag,
        nowMs: nowMs
      });
    }
    base.updatedAt = new Date(nowMs).toISOString();
    return base;
  }

  function saveInterleavingAttempt(payload) {
    var updated = recordInterleavingAttempt(loadState(), payload);
    saveState(updated);
    return updated;
  }

  function markSeen(sectionId, nowMs) {
    if (!/^ch0[1-9]-s\d{2}$/.test(sectionId)) return loadState();
    var state = loadState();
    var rec = state.sections[sectionId] || sanitizeSectionRecord({});
    rec.seenCount += 1;
    state.sections[sectionId] = rec;
    state.updatedAt = new Date(Number.isFinite(nowMs) ? nowMs : Date.now()).toISOString();
    saveState(state);
    return state;
  }

  function saveAttempt(payload) {
    var current = loadState();
    var updated = recordAttempt(current, payload);
    saveState(updated);
    return updated;
  }

  function serializeState(state) {
    return JSON.stringify(normalizeState(state || loadState()), null, 2);
  }

  function parseBackup(text) {
    if (typeof text !== 'string' || !text.trim()) {
      throw new Error('빈 JSON 파일입니다.');
    }
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (_err) {
      throw new Error('JSON 문법이 올바르지 않습니다.');
    }
    return normalizeState(parsed);
  }

  function downloadBackup(state) {
    var payload = serializeState(state || loadState());
    var blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = 'ax-em-backup-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function formatStatusBadge(rec, nowMs) {
    if (!rec || rec.attempts === 0) {
      return { text: '미학습 · 첫 예측 대기', cls: '' };
    }
    var now = Number.isFinite(nowMs) ? nowMs : Date.now();
    var due = rec.nextReviewAt > 0 && now >= rec.nextReviewAt;
    var days = rec.intervalDays || 1;
    if (due) {
      return { text: '복습 도래 · ' + rec.attempts + '회 시도', cls: 'is-due' };
    }
    var label = days >= 7 ? '정착 중' : '복습 간격 ' + days + '일';
    return { text: label + ' · 정답 ' + rec.correctCount + '/' + rec.attempts, cls: days >= 7 ? 'is-mastered' : '' };
  }

  function getDashboardSummary(state, indexItems, nowMs) {
    var safeState = state || defaultState();
    var items = Array.isArray(indexItems) ? indexItems : [];
    var now = Number.isFinite(nowMs) ? nowMs : Date.now();
    var sectionsMap = safeState.sections || {};

    var studiedCount = 0;
    var overconfidentTotal = 0;
    var dueQueue = [];
    var tagTotals = {};
    var chapterStats = {};

    items.forEach(function (item) {
      if (!chapterStats[item.chapter]) {
        chapterStats[item.chapter] = { chapter: item.chapter, total: 0, studied: 0, due: 0, correct: 0, attempts: 0 };
      }
      var chStat = chapterStats[item.chapter];
      chStat.total += 1;

      var rec = sectionsMap[item.sectionId];
      if (!rec || rec.attempts === 0) return;

      studiedCount += 1;
      chStat.studied += 1;
      chStat.correct += rec.correctCount;
      chStat.attempts += rec.attempts;
      overconfidentTotal += rec.overconfidentWrongCount;

      var isDue = rec.nextReviewAt > 0 && now >= rec.nextReviewAt;
      if (isDue) chStat.due += 1;

      var hasMisconception = Object.keys(rec.misconceptionCounts || {}).length > 0;
      if (isDue || rec.overconfidentWrongCount > 0 || hasMisconception) {
        var priority = (isDue ? 100 : 0) + rec.overconfidentWrongCount * 20 + (rec.attempts - rec.correctCount) * 5;
        dueQueue.push({
          sectionId: item.sectionId,
          chapter: item.chapter,
          sectionNumber: item.sectionNumber,
          title: item.title,
          href: item.href,
          isDue: isDue,
          overconfidentWrongCount: rec.overconfidentWrongCount,
          intervalDays: rec.intervalDays,
          nextReviewAt: rec.nextReviewAt,
          priority: priority
        });
      }

      ALLOWED_TAGS.forEach(function (tag) {
        var c = (rec.misconceptionCounts && rec.misconceptionCounts[tag]) || 0;
        if (c > 0) tagTotals[tag] = (tagTotals[tag] || 0) + c;
      });
    });

    dueQueue.sort(function (a, b) {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.nextReviewAt - b.nextReviewAt;
    });

    var topTags = Object.keys(tagTotals)
      .map(function (tag) {
        return { tag: tag, label: TAG_LABELS[tag] || tag, count: tagTotals[tag] };
      })
      .sort(function (a, b) { return b.count - a.count; });

    var inter = safeState.interleaving || { totalAttempts: 0, correctCount: 0 };

    return {
      totalSections: items.length,
      studiedCount: studiedCount,
      dueCount: dueQueue.filter(function (q) { return q.isDue; }).length,
      overconfidentWrongTotal: overconfidentTotal,
      interleavingAttempts: inter.totalAttempts || 0,
      interleavingCorrect: inter.correctCount || 0,
      dueQueue: dueQueue,
      topTags: topTags,
      chapterStats: chapterStats
    };
  }

  function wireBackupControls(opts) {
    if (!opts) return;
    function setStatus(msg, isError) {
      if (!opts.statusEl) return;
      opts.statusEl.textContent = msg;
      opts.statusEl.classList.toggle('is-error', Boolean(isError));
    }

    if (opts.exportBtn) {
      opts.exportBtn.addEventListener('click', function () {
        downloadBackup();
        setStatus('JSON 백업을 내려받았습니다.', false);
      });
    }
    if (opts.importBtn && opts.importInput) {
      opts.importBtn.addEventListener('click', function () {
        opts.importInput.value = '';
        opts.importInput.click();
      });
      opts.importInput.addEventListener('change', function () {
        var file = opts.importInput.files && opts.importInput.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var restored = parseBackup(String(reader.result || ''));
            saveState(restored);
            setStatus('기록 ' + Object.keys(restored.sections).length + '개 절을 복원했습니다.', false);
            if (typeof opts.onImport === 'function') opts.onImport(restored);
          } catch (err) {
            setStatus(err.message || '백업 복원에 실패했습니다.', true);
          }
        };
        reader.readAsText(file, 'utf-8');
      });
    }
  }

  function initShell(config) {
    var section = config.section;
    var layout = document.getElementById('book-layout');
    var railToggle = document.getElementById('rail-toggle');
    var fileBanner = document.getElementById('file-banner');
    var dismissBanner = document.getElementById('dismiss-banner');
    var statusBadge = document.getElementById('section-status');
    var blurBtn = document.getElementById('formula-blur-toggle');
    var formulaBox = document.getElementById('formula-box');
    var frameBox = document.getElementById('symmetry-frame');

    var state = markSeen(section.sectionId);

    function applyRailState(collapsed) {
      if (!layout || !railToggle) return;
      layout.classList.toggle('is-rail-collapsed', Boolean(collapsed));
      railToggle.setAttribute('aria-expanded', String(!collapsed));
      railToggle.textContent = collapsed ? '목차 펼치기' : '목차 접기';
    }

    applyRailState(state.ui.railCollapsed);
    if (railToggle) {
      railToggle.addEventListener('click', function () {
        var latest = loadState();
        latest.ui.railCollapsed = !latest.ui.railCollapsed;
        saveState(latest);
        applyRailState(latest.ui.railCollapsed);
      });
    }

    if (fileBanner) {
      fileBanner.hidden = !isFileProtocol();
      if (dismissBanner) {
        dismissBanner.addEventListener('click', function () {
          fileBanner.hidden = true;
        });
      }
    }

    function refreshStatus() {
      if (!statusBadge) return;
      var current = loadState();
      var info = formatStatusBadge(current.sections[section.sectionId]);
      statusBadge.textContent = info.text;
      statusBadge.className = 'section-status' + (info.cls ? ' ' + info.cls : '');
    }
    refreshStatus();

    if (blurBtn && formulaBox) {
      var blurred = false;
      function syncBlur() {
        formulaBox.classList.toggle('is-blurred', blurred);
        blurBtn.setAttribute('aria-pressed', String(blurred));
        blurBtn.textContent = blurred ? '수식 다시 보기' : '수식 가리고 떠올리기';
      }
      syncBlur();
      blurBtn.addEventListener('click', function () {
        blurred = !blurred;
        syncBlur();
      });
    }

    if (frameBox) {
      if (section.frame) {
        frameBox.hidden = false;
        frameBox.open = false;
        var cells = [
          ['1. 급원 대칭', section.frame.symmetry],
          ['2. 좌표계 선택', section.frame.coordinates],
          ['3. 살아남는 성분', section.frame.survivingComponents],
          ['4. 축약된 식', section.frame.reducedLaw]
        ];
        var grid = frameBox.querySelector('.frame-grid');
        if (grid) {
          grid.replaceChildren();
          cells.forEach(function (pair) {
            var card = document.createElement('div');
            card.className = 'frame-cell';
            var title = document.createElement('small');
            title.textContent = pair[0];
            var text = document.createElement('p');
            text.textContent = pair[1];
            card.append(title, text);
            grid.append(card);
          });
        }
      } else {
        frameBox.hidden = true;
      }
    }

    wireBackupControls({
      exportBtn: document.getElementById('backup-export'),
      importBtn: document.getElementById('backup-import'),
      importInput: document.getElementById('backup-file'),
      statusEl: document.getElementById('backup-status'),
      onImport: function () {
        refreshStatus();
        if (typeof config.onStateChange === 'function') config.onStateChange(loadState());
      }
    });

    return {
      refreshStatus: refreshStatus
    };
  }

  var api = {
    VERSION: VERSION,
    STORAGE_KEY: STORAGE_KEY,
    INTERVALS: INTERVALS,
    ALLOWED_TAGS: ALLOWED_TAGS,
    TAG_LABELS: TAG_LABELS,
    ALLOWED_CONFIDENCE: ALLOWED_CONFIDENCE,
    isFileProtocol: isFileProtocol,
    defaultState: defaultState,
    loadState: loadState,
    saveState: saveState,
    recordAttempt: recordAttempt,
    recordInterleavingAttempt: recordInterleavingAttempt,
    saveAttempt: saveAttempt,
    saveInterleavingAttempt: saveInterleavingAttempt,
    markSeen: markSeen,
    formatStatusBadge: formatStatusBadge,
    getDashboardSummary: getDashboardSummary,
    serializeState: serializeState,
    parseBackup: parseBackup,
    downloadBackup: downloadBackup,
    wireBackupControls: wireBackupControls,
    initShell: initShell
  };

  if (global) {
    global.EMBookCore = api;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
