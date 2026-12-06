const dialog = q('#composer'), entry = q('#entry'), inputs = entry.elements;
const planDialog = q('#plan-dialog'), planForm = q('#plan-form');
let editingItem = null, editMode = '', editingWeek = null;

function showPlanner(id, focusStart = false) {
  current = library.planners.find(planner => planner.id === id);
  library.active = id;
  data = current.entries;
  persist();
  renderOutline();
  if (focusStart) select(4, parseDate(current.first));
  else select(0);
}

function renderOutline() {
  const picker = q('#plan-picker');
  picker.replaceChildren(...library.planners.map(planner => new Option(planner.title, planner.id)));
  picker.value = current.id;
  q('#plan-title').textContent = current.title;
  q('#plan-notes').textContent = current.notes;
  q('#plan-notes').parentElement.hidden = !current.notes;
  q('#week-count').textContent = '(' + current.weeks.length + ')';
  const host = q('#weeks');
  host.replaceChildren();
  current.weeks.forEach((week, index) => {
    const block = document.createElement('details'), summary = document.createElement('summary');
    const dates = document.createElement('small'), notes = document.createElement('p');
    const actions = document.createElement('div');
    summary.textContent = (index + 1) + '주 · ' + week.title;
    const days = week.days || 7;
    dates.textContent = week.first + ' ~ ' + key(offset(parseDate(week.first), days - 1));
    notes.className = 'notes';
    notes.textContent = week.notes;
    actions.className = 'week-actions';
    actions.append(rowButton('주간 일정 보기', () => {
      select(4, parseDate(week.first), days);
      q('#list').closest('article').scrollIntoView({block:'start'});
    }, week.title), rowButton('주차 편집', () => openPlanForm('week', week), week.title),
    rowButton('주차 삭제', () => {
      if (!confirm('“' + week.title + '” 주차 계획을 삭제할까요? 달력에 등록한 할 일은 유지돼요.')) return;
      current.weeks = current.weeks.filter(other => other !== week);
      persist();
      renderOutline();
    }, week.title));
    block.append(summary, dates, notes, actions);
    host.append(block);
  });
}

function openPlanForm(mode, week = null) {
  editMode = mode;
  editingWeek = week;
  const fields = planForm.elements;
  const model = week || (mode === 'plan' ? current : null);
  planForm.reset();
  q('#week-days').hidden = mode !== 'week';
  fields.days.disabled = mode !== 'week';
  fields.days.value = week?.days || 7;
  q('#plan-dialog-title').textContent = mode === 'new' ? '빈 플래너 만들기' :
    mode === 'plan' ? '계획 편집' : week ? '주차 편집' : '주차 추가';
  fields.heading.value = model?.title || '';
  fields.notes.value = model?.notes || '';
  const lastWeek = current.weeks.at(-1);
  fields.first.value = model?.first || (mode === 'new' ? key(today) :
    lastWeek ? key(offset(parseDate(lastWeek.first), 7)) : current.first);
  q('#date-hint').textContent = mode === 'plan' ? '시작일을 옮기면 이 플래너의 주차·할 일·목표도 같은 일수만큼 이동해요.' :
    mode === 'week' ? '시작일부터 학습 일수만큼 일정을 모아 봐요. 개별 할 일의 날짜는 일정에서 수정해요.' : '';
  planDialog.showModal();
  fields.heading.focus();
}
planForm.onsubmit = event => {
  event.preventDefault();
  const fields = planForm.elements;
  const title = fields.heading.value.trim(), first = fields.first.value, notes = fields.notes.value.trim();
  if (!title) { fields.heading.setCustomValidity('제목을 입력해 주세요.'); fields.heading.reportValidity(); return; }
  if (editMode === 'new') {
    const id = crypto.randomUUID();
    library.planners.push({id, title, first, notes, weeks: [], entries: []});
    showPlanner(id, true);
  } else {
    if (editMode === 'plan') {
      movePlanner(first);
      Object.assign(current, {title, notes});
    } else {
      const week = {title, first, notes, days: fields.days.valueAsNumber};
      if (editingWeek) Object.assign(editingWeek, week);
      else current.weeks.push(week);
      current.weeks.sort((a, b) => a.first.localeCompare(b.first));
    }
    persist();
    renderOutline();
    render();
  }
  planDialog.close();
};
planForm.elements.heading.oninput = () => planForm.elements.heading.setCustomValidity('');
planDialog.onclose = () => planForm.elements.heading.setCustomValidity('');
q('#cancel-plan').onclick = () => planDialog.close();
q('#plan-picker').onchange = event => showPlanner(event.target.value, true);
q('#edit-plan').onclick = () => openPlanForm('plan');
q('#new-plan').onclick = () => openPlanForm('new');
q('#add-week').onclick = () => openPlanForm('week');

function removeItem(item) {
  if (!confirm('“' + item.name + '” 항목을 삭제할까요?')) return;
  data.splice(data.indexOf(item), 1);
  save();
}
function syncKind() {
  const kind = editingItem?.type || inputs.kind.value;
  const logging = kind === 'log';
  const label = logging ? '한 일' : kind === 'goal' ? '학습 목표' : '할 일';
  q('#entry-period').disabled = logging;
  q('#entry-period').hidden = logging;
  entry.querySelector('.segments').hidden = Boolean(editingItem);
  q('#activity-label').textContent = label;
  q('#composer-title').textContent = label + (editingItem ? ' 수정' : logging ? ' 기록' : ' 추가');
  inputs.activity.placeholder = logging ? '오늘 마친 공부' : '학습 내용';
  entry.querySelector('.primary').textContent = editingItem || logging ? '저장' : '추가';
}
function openEntry(item = null) {
  editingItem = item;
  entry.reset();
  inputs.activity.value = item?.name || '';
  inputs.objective.value = item?.detail || '';
  inputs.first.value = item?.a || key(start);
  inputs.last.value = (item?.type === 'goal' ? item.b : item?.until || item?.a) || key(end);
  inputs.last.min = inputs.first.value;
  syncKind();
  dialog.showModal();
  inputs.activity.focus();
}
inputs.first.oninput = () => {
  inputs.last.min = inputs.first.value;
  if (inputs.last.value < inputs.first.value) inputs.last.value = inputs.first.value;
};
for (const choice of inputs.kind) choice.onchange = syncKind;
q('#new-task').onclick = () => openEntry();
q('#cancel').onclick = () => dialog.close();
entry.onsubmit = event => {
  event.preventDefault();
  const name = inputs.activity.value.trim();
  if (!name || !entry.reportValidity()) return;
  const item = editingItem || {type: inputs.kind.value, done: false};
  item.name = name;
  item.detail = inputs.objective.value.trim();
  if (item.type !== 'log') {
    item.a = inputs.first.value;
    if (item.type === 'goal') item.b = inputs.last.value;
    else item.until = inputs.last.value;
  }
  if (!editingItem) data.push(item);
  save();
  dialog.close();
  if (item.type === 'log') q('#logs').scrollIntoView({block:'center'});
  else if (!overlaps(item, key(start), key(end))) select(-1, parseDate(item.a));
};
renderOutline();
select(0);
