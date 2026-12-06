const libraryKey = 'astra-planners-v2';
const parseDate = value => new Date(value + 'T12:00:00');

function initialLibrary() {
  const settings = JSON.parse(localStorage.getItem('astra-plan-v1') || '{}');
  const first = settings.first || key(monday(today));
  const oldEntries = JSON.parse(localStorage.getItem('astra-study-v1') || '[]');
  const weeks = chapters.map(([chapter, pages, objective], index) => {
    const [phase, reading, speaking, grammar] = phaseFor(index);
    return {
      title: chapter,
      first: key(offset(parseDate(first), 7 * index)),
      notes: [phase, '토익 · ' + reading, '오픽 · ' + speaking, '공통 문법 · ' + grammar,
        '전기자기학 · ' + (pages ? pages + '쪽 · ' : '') + objective].join('\n')
    };
  });
  const notes = [
    '영어는 평일 하루 60분, 첫 4주는 토익 3시간·오픽 2시간입니다. 토익 목표는 850점, 오픽 목표는 ' + (settings.target || 'IM2') + '입니다.',
    '전기자기학은 평일 60분씩 주 5시간, 총 60시간입니다. 7·8장의 중간 쪽수는 가까운 절 끝까지 조정해도 됩니다.',
    settings.met ? '오픽 요구 등급 확보 · 9주차부터 영어 시간의 90%를 토익에 사용합니다.' : '',
    '첫 주에는 Part 2·5 진단, 오픽 녹음 세 개, 현재·과거시제 복습을 진행하세요.',
    '문법 연결 연습 · 과거시제\n어휘 · postpone a meeting\n토익 · Yesterday, we ___ the meeting because the manager was unavailable. 시간 단서 Yesterday를 표시하고 postponed를 고르세요.\n오픽 · 최근 계획을 바꾼 경험을 말해 보세요. “We postponed the meeting because our manager was out. So I emailed everyone and suggested Friday.”\n복습 · 녹음에서 “Yesterday, I postpone…”을 찾아 과거형으로 다시 말하고, 다음 날에는 다른 경험으로 연습하세요.'
  ].filter(Boolean).join('\n\n');
  const entries = oldEntries.concat(templateSessions({first, met: settings.met, states: settings.states || {}}));
  return {active: 'original', planners: [{id: 'original', title: '12주 학습 플랜 · 영어와 전기자기학', first, notes, weeks, entries}]};
}

let snapshot = localStorage.getItem(libraryKey);
const library = snapshot ? JSON.parse(snapshot) : initialLibrary();
let current = library.planners.find(planner => planner.id === library.active);
let data = current.entries;

function persist() {
  AstraModel.identify(library.planners);
  const previous = snapshot && JSON.parse(snapshot);
  const stored = localStorage.getItem(libraryKey);
  if (stored && stored !== snapshot) {
    const incoming = JSON.parse(stored);
    library.planners = AstraModel.mergePlanners(AstraModel.identify(previous?.planners || []),
      library.planners, AstraModel.identify(incoming.planners));
    current = library.planners.find(p => p.id === library.active) || library.planners[0];
    data = current.entries;
    library.pristine = [];
  }
  library.pristine = (library.pristine || []).filter(id => {
    const old = previous?.planners.find(p => p.id === id);
    return !old || AstraModel.equal(old, library.planners.find(p => p.id === id));
  });
  const next = JSON.stringify(library);
  localStorage.setItem(libraryKey, next);
  snapshot = next;
  window.dispatchEvent(new Event('astra-changed'));
}
if (!snapshot && !localStorage.getItem('astra-plan-v1') && !localStorage.getItem('astra-study-v1')) library.pristine = ['original'];
if (!library.planners.some(planner => planner.id === toeicPlannerId)) {
  library.planners.push(createToeicPlanner());
  (library.pristine ||= []).push(toeicPlannerId);
}
AstraModel.identify(library.planners);
if (snapshot !== JSON.stringify(library)) persist();

function displaySyncedLibrary(raw) {
  if (!raw || raw === snapshot) return;
  const next = JSON.parse(raw);
  Object.assign(library, next);
  snapshot = raw;
  current = library.planners.find(p => p.id === library.active) || library.planners[0];
  data = current.entries;
  renderOutline();
  render();
}

function dayDistance(first, next) {
  return (Date.parse(next + 'T00:00:00Z') - Date.parse(first + 'T00:00:00Z')) / 86400000;
}
function movePlanner(first) {
  const days = dayDistance(current.first, first);
  if (days) {
    for (const week of current.weeks) week.first = key(offset(parseDate(week.first), days));
    for (const item of data) {
      for (const field of ['a', 'b', 'until']) {
        if (item[field]) item[field] = key(offset(parseDate(item[field]), days));
      }
    }
  }
  current.first = first;
}
