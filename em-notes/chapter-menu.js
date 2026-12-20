// Shared by the offline chapters and home dashboard. Paths are relative to this book's directory.
(() => {
  const chapters = [
    ['벡터해석', 'chapter-01.html', 9],
    ['쿨롱의 법칙과 전장의 세기', 'chapter-02.html', 6],
    ['전속밀도, 가우스의 법칙 및 발산', 'chapter-03.html', 5],
    ['에너지와 전위', 'chapter-04.html', 8],
    ['도체 및 유전체', 'chapter-05.html', 8],
    ['정전용량', 'chapter-06.html', 8],
    ['정상자계', 'chapter-07.html', 7],
    ['자기력과 자성체, 그리고 인덕턴스', 'chapter-08.html', 10],
    ['시간에 따라 변하는 전자계와 맥스웰 방정식', 'chapter-09.html', 5]
  ];
  const trigger = document.getElementById('book-toggle');
  if (!trigger) return;

  const drawer = document.createElement('dialog');
  drawer.id = 'book-chapters';
  drawer.setAttribute('aria-labelledby', 'book-menu-title');
  drawer.innerHTML = '<div class="book-menu-head"><h2 id="book-menu-title">전체 목차</h2><button type="button" autofocus>닫기</button></div><nav aria-label="장 선택"></nav>';
  const nav = drawer.querySelector('nav');
  const currentFile = decodeURIComponent(location.pathname.split('/').pop() || '');

  const homeLink = document.createElement('a');
  homeLink.href = 'index.html';
  homeLink.className = 'book-home-link';
  const homeTag = document.createElement('span');
  homeTag.textContent = '홈';
  homeLink.append(homeTag, document.createTextNode('대시보드 · 검색 · 공식집 · 교차학습'));
  if (currentFile === 'index.html' || currentFile === '') homeLink.setAttribute('aria-current', 'page');
  nav.append(homeLink);

  function readChapterDone(chapterNumber) {
    if (!window.EMBookCore) return 0;
    const state = window.EMBookCore.loadState();
    const prefix = 'ch' + String(chapterNumber).padStart(2, '0') + '-s';
    return Object.keys(state.sections || {}).filter(id => id.startsWith(prefix) && state.sections[id].attempts > 0).length;
  }

  chapters.forEach(([title, file, total], index) => {
    const link = document.createElement('a');
    link.href = file;
    const number = document.createElement('span');
    number.textContent = (index + 1) + '장';
    const label = document.createElement('strong');
    label.className = 'book-menu-name';
    label.textContent = title;
    const badge = document.createElement('small');
    badge.className = 'book-menu-progress';
    badge.dataset.chapter = String(index + 1);
    badge.dataset.total = String(total);
    badge.textContent = readChapterDone(index + 1) + '/' + total;
    link.append(number, label, badge);
    if (file === currentFile) link.setAttribute('aria-current', 'page');
    nav.append(link);
  });

  function refreshProgressBadges() {
    nav.querySelectorAll('.book-menu-progress').forEach(badge => {
      const ch = Number(badge.dataset.chapter);
      const total = badge.dataset.total;
      badge.textContent = readChapterDone(ch) + '/' + total;
    });
  }

  document.body.append(drawer);
  trigger.hidden = false;
  trigger.addEventListener('click', () => {
    refreshProgressBadges();
    drawer.showModal();
    trigger.setAttribute('aria-expanded', 'true');
  });
  drawer.querySelector('button').addEventListener('click', () => drawer.close());
  drawer.addEventListener('click', event => {
    if (event.target !== drawer) return;
    const box = drawer.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) drawer.close();
  });
  nav.addEventListener('click', event => {
    if (event.target.closest('a')) drawer.close();
  });
  drawer.addEventListener('close', () => {
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus({ preventScroll: true });
  });
})();
