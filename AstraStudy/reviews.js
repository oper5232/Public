'use strict';

const picker = document.querySelector('#reports');
const files = document.querySelector('#files');
const upload = document.querySelector('#import');
const statusLine = document.querySelector('#status');
const reader = document.querySelector('#reader');
const selectionKey = 'astra-review-selection';
let database;
let reports = [];

function openArchive() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('astra-study-reviews', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('reports', {keyPath: 'id', autoIncrement: true});
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function readArchive() {
  return new Promise((resolve, reject) => {
    const request = database.transaction('reports').objectStore('reports').getAll();
    request.onsuccess = () => resolve(request.result.reverse());
    request.onerror = () => reject(request.error);
  });
}

function storeReports(batch) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('reports', 'readwrite');
    const store = transaction.objectStore('reports');
    for (const report of batch) store.add(report);
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error);
  });
}

// Copy only reading elements from an inert template. Imported markup cannot
// attach handlers, embed resources, or create active controls in the planner.
const readingTags = new Set('P H1 H2 H3 H4 H5 H6 STRONG EM DEL CODE PRE BLOCKQUOTE UL OL LI HR BR TABLE THEAD TBODY TR TH TD'.split(' '));
function readingNode(node) {
  if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.data);
  if (node.nodeType !== Node.ELEMENT_NODE) return document.createDocumentFragment();
  if (node.tagName === 'INPUT' && node.type === 'checkbox') {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = node.hasAttribute('checked');
    box.disabled = true;
    return box;
  }
  if (node.tagName === 'IMG') return document.createTextNode(node.getAttribute('alt') || '');
  let result = document.createDocumentFragment();
  if (readingTags.has(node.tagName)) result = document.createElement(node.localName);
  if (node.tagName === 'OL' && node.hasAttribute('start')) result.start = node.start;
  if (node.tagName === 'A') {
    const href = node.getAttribute('href') || '';
    if (/^https?:\/\//i.test(href)) {
      result = document.createElement('a');
      result.href = href;
      result.target = '_blank';
      result.rel = 'noopener noreferrer';
    }
  }
  for (const child of node.childNodes) result.append(readingNode(child));
  if (node.tagName === 'TABLE') {
    const wrap = document.createElement('div');
    wrap.className = 'table-scroll';
    wrap.append(result);
    return wrap;
  }
  return result;
}

const markdown = new marked.Marked({gfm:true, renderer:{
  html(token) {
    return token.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  }
}});
function showReport() {
  const report = reports.find(item => String(item.id) === picker.value);
  if (!report) return;
  try {
    const template = document.createElement('template');
    template.innerHTML = markdown.parse(report.body);
    const content = document.createDocumentFragment();
    for (const node of template.content.childNodes) content.append(readingNode(node));
    reader.replaceChildren(content);
    if (!reader.textContent.trim() && !reader.children.length) reader.textContent = '빈 문서예요.';
  } catch {
    const source = document.createElement('pre');
    source.textContent = report.body;
    reader.replaceChildren(source);
    statusLine.textContent = '이 문서는 원문으로 표시해요.';
  }
  try { localStorage.setItem(selectionKey, picker.value); } catch { /* Archive is independent. */ }
}

async function refreshArchive(preferred) {
  reports = await readArchive();
  if (!reports.length) return;
  picker.replaceChildren(...reports.map(report => new Option(report.name + ' · #' + report.id, report.id)));
  picker.disabled = false;
  if (reports.some(report => String(report.id) === preferred)) picker.value = preferred;
  showReport();
}
picker.onchange = () => { statusLine.textContent = ''; showReport(); };
upload.onclick = () => files.click();
files.onchange = async () => {
  const selected = Array.from(files.files);
  files.value = '';
  if (!selected.length) return;
  const supported = selected.filter(file => /\.(md|markdown)$/i.test(file.name));
  const skipped = selected.length - supported.length;
  if (!supported.length) { statusLine.textContent = '.md 또는 .markdown 파일을 선택해 주세요.'; return; }
  upload.disabled = true;
  statusLine.textContent = '파일을 읽고 있어요…';
  try {
    const batch = await Promise.all(supported.map(async file => ({name:file.name, body:await file.text()})));
    await storeReports(batch);
    await refreshArchive();
    statusLine.textContent = batch.length + '개 저장했어요.' + (skipped ? ' 다른 형식 ' + skipped + '개는 건너뛰었어요.' : '');
  } catch {
    statusLine.textContent = '파일을 열거나 저장하지 못했어요. 파일 접근 권한과 브라우저 저장 공간을 확인해 주세요.';
  } finally { upload.disabled = false; }
};

(async () => {
  try {
    database = await openArchive();
    let selected;
    try { selected = localStorage.getItem(selectionKey); } catch { /* Show latest. */ }
    await refreshArchive(selected);
    upload.disabled = false;
  } catch {
    statusLine.textContent = '이 브라우저의 점검 보관함을 열 수 없어요. 사이트 데이터 저장을 허용한 뒤 다시 열어 주세요.';
  }
})();
