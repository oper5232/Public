'use strict';

(() => {
  const key = 'astra-planners-v2';
  const credentialKey = 'astra-private-sync-account';
  const filename = 'astra-study-v1.json';
  const button = document.createElement('button');
  button.className = 'sync-open';
  document.querySelector('.workspace-tabs').append(button);
  const dialog = document.createElement('dialog');
  dialog.className = 'sync-dialog';
  dialog.setAttribute('aria-labelledby','sync-heading');
  dialog.innerHTML = `
    <h2 id="sync-heading">기기 연결</h2>
    <p>PC와 휴대폰에서 같은 비공개 저장소를 연결하면 학습 계획과 점검 파일을 함께 사용할 수 있어요.</p>
    <form>
      <label>비공개 저장소<input name="repo" required value="oper5232/AstraStudy-data" placeholder="사용자명/저장소명" autocapitalize="none" spellcheck="false"></label>
      <label>개인 액세스 토큰<input type="password" name="token" required autocomplete="off"></label>
      <label><input type="checkbox" name="remember"> 이 개인 기기에서 연결 유지</label>
      <small>연결을 유지하면 접근 토큰을 이 사이트의 브라우저 저장소에 보관해요. 공용 기기에서는 끄세요.</small>
      <details><summary>처음 연결하는 방법</summary>
        <ol><li><a href="https://github.com/new?name=AstraStudy-data&visibility=private" target="_blank" rel="noopener">GitHub 저장소 만들기</a>에서 Private를 선택하고 Add README를 켜요.</li>
        <li><a href="https://github.com/settings/personal-access-tokens/new?name=AstraStudy-sync&contents=write" target="_blank" rel="noopener">전용 토큰 만들기</a>에서 Only select repositories로 이 저장소만 선택하고 Contents를 Read and write로 설정해요.</li>
        <li>저장소 이름과 토큰을 입력해 연결해요. 기존 기록이 많은 기기를 먼저 연결하세요. 두 기기에서 이미 다르게 작성한 초기 계획은 사본으로 보관해요.</li></ol>
      </details>
      <button class="sync-primary">비공개 저장소 연결</button>
    </form>
    <p class="sync-status" role="status"></p>
    <div class="sync-actions"><button type="button" data-action="now">지금 동기화</button><button type="button" data-action="off">연결 해제</button><button type="button" data-action="close">닫기</button></div>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form'), message = dialog.querySelector('[role=status]');
  const action = name => dialog.querySelector('[data-action="'+name+'"]');
  let config = credentials(), running = false, timer, pending = false;
  function credentials() {
    const raw = sessionStorage.getItem(credentialKey) || localStorage.getItem(credentialKey);
    return raw ? JSON.parse(raw) : null;
  }
  function report(label, detail = label) {
    button.textContent = label;
    message.textContent = detail;
  }
  function controls() {
    form.hidden = !!config;
    action('now').hidden = action('off').hidden = !config;
  }
  function reportError(error) {
    report('연결 확인',error.message || '네트워크와 비공개 저장소 권한을 확인해 주세요.');
  }
  // Store the merge ancestor separately from both the published files and user credentials.
  const stateDB = new Promise((resolve,reject) => {
    const req = indexedDB.open('astra-sync-state',1);
    req.onupgradeneeded = () => req.result.createObjectStore('bases');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  async function baseFor(id, value) {
    const db = await stateDB;
    return new Promise((resolve,reject) => {
      const tx = db.transaction('bases', value ? 'readwrite' : 'readonly');
      const store = tx.objectStore('bases');
      const req = value ? store.put(value,id) : store.get(id);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  }
  async function api(account, path = '', options = {}) {
    const response = await fetch('https://api.github.com/repos/'+account.repo+path, {
      method:options.method || 'GET', redirect:'error', cache:'no-store', credentials:'omit',
      headers:{Accept:'application/vnd.github+json', Authorization:'Bearer '+account.token,
        ...(options.body ? {'Content-Type':'application/json'} : {})},
      body:options.body, signal:AbortSignal.timeout(30000)
    });
    if (!response.ok && !(options.missing && response.status === 404)) {
      const messages = {401:'토큰이 만료되었거나 유효하지 않아요.',403:'GitHub 접근 권한 또는 API 호출 한도를 확인해 주세요.',
        404:'저장소 이름과 토큰의 저장소 접근 권한을 확인해 주세요.',409:'다른 기기가 먼저 저장했어요.',
        422:'저장소의 쓰기 권한과 파일 상태를 확인해 주세요.'};
      const error = new Error(messages[response.status] || 'GitHub 응답 오류 ('+response.status+')');
      error.status = response.status;
      throw error;
    }
    return response.status === 404 ? null : response.json();
  }
  async function privateRepo(account) {
    const repo = await api(account);
    if (repo.private !== true || repo.visibility === 'public') throw new Error('학습 기록은 비공개 저장소에만 연결할 수 있어요.');
    if (repo.archived || repo.permissions?.push === false) throw new Error('이 저장소에 쓸 수 없어요.');
    return repo;
  }
  function encode(value) {
    const bytes = new TextEncoder().encode(JSON.stringify(value));
    let binary = '';
    for (let i=0; i<bytes.length; i+=16384) binary += String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(binary);
  }
  async function remoteState(account, base) {
    const file = await api(account,'/contents/'+filename,{missing:true});
    if (!file) {
      if (base) throw new Error('기존 동기화 파일을 찾을 수 없어요. 저장소의 파일을 확인해 주세요.');
      return {value:null,sha:null};
    }
    if (base?.sha === file.sha) return {value:base.value,sha:file.sha};
    const blob = file.encoding === 'base64' ? file : await api(account,'/git/blobs/'+file.sha);
    const bytes = Uint8Array.from(atob(blob.content),char => char.charCodeAt(0));
    const value = JSON.parse(new TextDecoder().decode(bytes));
    if (!AstraModel.valid(value)) throw new Error('동기화 파일의 형식을 확인해 주세요. 저장을 중단했어요.');
    return {value,sha:file.sha};
  }
  function localState() {
    const raw = localStorage.getItem(key);
    const library = raw ? JSON.parse(raw) : {planners:[],pristine:[]};
    AstraModel.identify(library.planners);
    return library;
  }
  function firstMerge(local, remote) {
    const planners = [...remote];
    for (const plan of local.planners) {
      const found = remote.find(p=>p.id===plan.id);
      if (!found) planners.push(plan);
      else if (!AstraModel.equal(plan,found) && !local.pristine?.includes(plan.id)) {
        planners.push({...plan,id:crypto.randomUUID(),title:plan.title+' (연결 전 이 기기)'});
      }
    }
    return planners;
  }
  function displayLibrary() {
    if (typeof displaySyncedLibrary !== 'function') return;
    if (document.querySelector('dialog[open]:not(.sync-dialog)')) return;
    displaySyncedLibrary(localStorage.getItem(key));
  }
  async function syncOnce(account) {
    const repo = await privateRepo(account);
    const base = await baseFor(repo.id);
    const remote = await remoteState(account,base);
    const local = localState();
    const reports = await readArchive();
    const planners = !remote.value ? local.planners : !local.planners.length ? remote.value.planners : base ?
      AstraModel.mergePlanners(base.value.planners,local.planners,remote.value.planners) : firstMerge(local,remote.value.planners);
    const value = {version:1,planners,reports:AstraModel.unionReports(remote.value?.reports || [], reports)};
    if (!AstraModel.valid(value)) throw new Error('로컬 학습 자료의 형식을 확인해 주세요.');
    let sha = remote.sha;
    if (!AstraModel.equal(value,remote.value)) {
      const update = {message:'학습 기록 동기화',content:encode(value)};
      if (sha) update.sha = sha;
      const result = await api(account,'/contents/'+filename,{method:'PUT',body:JSON.stringify(update)});
      sha = result.content.sha;
    }
    // Incorporate edits made while the network request was in flight.
    const latest = localState();
    const merged = AstraModel.equal(latest.planners,local.planners) ? planners :
      AstraModel.mergePlanners(local.planners,latest.planners,planners);
    if (!AstraModel.equal(latest.planners,merged) && merged.length) {
      latest.planners = merged;
      if (!merged.some(p=>p.id===latest.active)) latest.active = merged[0].id;
      latest.pristine = [];
      localStorage.setItem(key,JSON.stringify(latest));
      displayLibrary();
    }
    const added = await storeReports(value.reports,true);
    if (added && typeof refreshArchive === 'function') await refreshArchive(document.querySelector('#reports').value);
    await baseFor(repo.id,{sha,value});
    if (!AstraModel.equal(latest.planners,local.planners)) pending = true;
    report('기기 연결됨',account.repo+' · 마지막 동기화 '+new Date().toLocaleTimeString('ko-KR'));
  }
  function editing() {
    return !!document.querySelector('dialog[open]:not(.sync-dialog)');
  }
  async function run() {
    if (!config || editing()) return;
    if (running) {pending = true; return;}
    running = true;
    action('off').disabled = true;
    try {
      const account = config;
      await navigator.locks.request('astra-private-sync', async () => {
        if (!AstraModel.equal(credentials(),account) || editing()) return;
        for (let attempt=0; attempt<3; attempt++) {
          try { await syncOnce(account); break; }
          catch (e) { if (![409,422].includes(e.status) || attempt===2) throw e; }
        }
      });
    } catch (e) {reportError(e);}
    finally {running=false;action('off').disabled=false;if(pending){pending=false;schedule();}}
  }
  function schedule() { if(config){clearTimeout(timer);timer=setTimeout(run,650);} }
  form.onsubmit = async e => {
    e.preventDefault();
    const repo = form.elements.repo.value.trim();
    const token = form.elements.token.value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !/^github_pat_[a-zA-Z0-9_]+$/.test(token)) {
      report('연결 확인','사용자명/저장소명과 fine-grained 토큰을 확인해 주세요.');return;
    }
    form.querySelector('button').disabled=true;
    try {
      const account={repo,token};
      await privateRepo(account);
      const storage=form.elements.remember.checked ? localStorage : sessionStorage;
      storage.setItem(credentialKey,JSON.stringify(account));
      config=account; form.elements.token.value=''; controls();
      report('동기화 중','기존 학습 기록을 확인하고 있어요.');await run();
    } catch (e) {reportError(e);}
    finally {form.querySelector('button').disabled=false;}
  };
  action('off').onclick = () => {
    sessionStorage.removeItem(credentialKey);localStorage.removeItem(credentialKey);
    config=null;controls();report('기기 연결','이 기기의 자동 동기화를 해제했어요.');
  };
  action('now').onclick=run;
  action('close').onclick=()=>dialog.close();
  button.onclick=()=>{controls();dialog.showModal();};
  window.addEventListener('astra-changed',schedule);
  window.addEventListener('online',schedule);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){displayLibrary();schedule();}});
  document.addEventListener('close',()=>{displayLibrary();schedule();},true);
  window.addEventListener('storage',e=>{
    if(e.key===key) displayLibrary();
    if(e.key===credentialKey){config=credentials();controls();report(config?'기기 연결됨':'기기 연결');schedule();}
  });
  setInterval(()=>{if(!document.hidden)run();},45000);
  controls();report(config?'기기 연결됨':'기기 연결');schedule();
})();
