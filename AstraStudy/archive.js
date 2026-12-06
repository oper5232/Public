'use strict';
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


const archiveReady = openArchive();
async function readArchive() {
  const database = await archiveReady;
  return new Promise((resolve, reject) => {
    const request = database.transaction('reports').objectStore('reports').getAll();
    request.onsuccess = () => resolve(request.result.reverse());
    request.onerror = () => reject(request.error);
  });
}
async function storeReports(batch, merge = false) {
  const database = await archiveReady;
  return new Promise((resolve, reject) => {
    const tx = database.transaction('reports', 'readwrite');
    const store = tx.objectStore('reports');
    let added = 0;
    function append(existing) {
      const known = new Set(existing.map(r => JSON.stringify([r.name,r.body])));
      for (const {name,body} of batch) {
        const key = JSON.stringify([name,body]);
        if (merge && known.has(key)) continue;
        store.add({name,body});
        known.add(key);
        added++;
      }
    }
    if (merge) {
      const request = store.getAll();
      request.onsuccess = () => append(request.result);
    } else append([]);
    tx.oncomplete = () => {
      if (added) {
        try { localStorage.setItem('astra-reviews-updated',crypto.randomUUID()); } catch { /* IDB has already committed. */ }
      }
      resolve(added);
    };
    tx.onabort = () => reject(tx.error);
  });
}
