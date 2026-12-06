'use strict';

// An identity survives title/date changes. Older devices assign matching
// identities to matching template rows when they first open this version.
const AstraModel = (() => {
  const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  function identify(planners) {
    for (const planner of planners) {
      for (const rows of [planner.weeks, planner.entries]) {
        const used = new Set(rows.map(row => row.syncId).filter(Boolean));
        for (const row of rows) {
          if (row.syncId) continue;
          const key = row.id || JSON.stringify([row.type || 'week', row.name ?? row.title, row.a ?? row.first]);
          let id = key, n = 1;
          while (used.has(id)) id = key + ':' + (++n);
          row.syncId = id;
          used.add(id);
        }
      }
    }
    return planners;
  }

  function fields(base, local, remote) {
    const result = {...remote};
    for (const field of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      if (equal(local[field], remote[field]) || equal(local[field], base?.[field])) continue;
      if (!equal(remote[field], base?.[field])) return null;
      if (field in local) result[field] = local[field];
      else delete result[field];
    }
    return result;
  }

  function combine(base, local, remote, key, both) {
    const index = rows => new Map(rows.map(row => [row[key], row]));
    const old = index(base), here = index(local), there = index(remote);
    const result = [];
    for (const id of new Set([...there.keys(), ...here.keys()])) {
      const l = here.get(id), r = there.get(id), b = old.get(id);
      let rows;
      if (equal(l,r) || equal(l,b)) rows = r ? [r] : [];
      else if (equal(r,b)) rows = l ? [l] : [];
      else if (!l || !r) rows = [l || r]; // A concurrent edit survives a deletion.
      else rows = both(b, l, r);
      result.push(...rows);
    }
    return result;
  }

  function mergePlanners(base, local, remote) {
    function mergeRow(b, l, r) {
      const record = fields(b,l,r);
      if (record) return [record];
      const label = 'name' in l ? 'name' : 'title';
      return [r, {...l, syncId:crypto.randomUUID(), [label]:l[label] + ' (동시 수정본)'}];
    }
    return combine(base, local, remote, 'id', (b,l,r) => {
      const meta = p => { const {weeks,entries,...rest} = p; return rest; };
      const merged = fields(b && meta(b), meta(l), meta(r));
      if (!merged) return [r, {...l, id:crypto.randomUUID(), title:l.title + ' (기기 사본)'}];
      for (const key of ['weeks','entries']) merged[key] = combine(b?.[key] || [],l[key],r[key],'syncId',mergeRow);
      return [merged];
    });
  }

  function unionReports(...groups) {
    const reports = new Map();
    for (const group of groups) for (const {name,body} of group) {
      reports.set(JSON.stringify([name,body]), {name,body});
    }
    return [...reports.values()];
  }
  function valid(snapshot) {
    const text = x => typeof x === 'string';
    const date = x => text(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
    const rows = (list, id, check) => Array.isArray(list) && list.every(x => x && text(x[id]) && x[id] && check(x)) &&
      new Set(list.map(x => x[id])).size === list.length;
    return snapshot?.version === 1 && rows(snapshot.planners,'id',p => text(p.title) && text(p.notes) && date(p.first) &&
      rows(p.weeks,'syncId',w => text(w.title) && text(w.notes) && date(w.first)) &&
      rows(p.entries,'syncId',e => text(e.name) && ['task','log','goal'].includes(e.type) && (e.type === 'log' || date(e.a)))) &&
      Array.isArray(snapshot.reports) && snapshot.reports.every(r => r && text(r.name) && text(r.body));
  }
  return {identify, mergePlanners, unionReports, equal, valid};
})();
