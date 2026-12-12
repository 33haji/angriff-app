// データの置き場所。Firebase 設定があれば Realtime Database、なければデモモード（同じブラウザ内のみ）。
(function () {
  const cfg = window.FIREBASE_CONFIG || {};
  const room = (new URLSearchParams(location.search).get('room') || 'angriff').replace(/[^\w-]/g, '');
  const base = 'rooms/' + room + '/';
  let api;
  if (cfg.databaseURL && window.firebase) {
    firebase.initializeApp(cfg);
    const db = firebase.database();
    let offset = 0;
    db.ref('.info/serverTimeOffset').on('value', s => { offset = s.val() || 0; });
    api = {
      mode: 'firebase',
      set: (p, v) => db.ref(base + p).set(v),
      update: (p, v) => db.ref(base + p).update(v),
      on: (p, cb) => db.ref(base + p).on('value', s => cb(s.val())),
      get: p => db.ref(base + p).get().then(s => s.val()),
      now: () => Date.now() + offset
    };
  } else {
    const KEY = 'angriff-quiz-demo-' + room;
    const ch = new BroadcastChannel(KEY);
    const subs = [];
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
    const at = (t, p) => { let o = t; for (const k of p.split('/').filter(Boolean)) { if (o == null) return null; o = o[k]; } return o === undefined ? null : o; };
    const put = (t, p, v) => {
      const ks = p.split('/').filter(Boolean); if (!ks.length) return v || {};
      let o = t; ks.slice(0, -1).forEach(k => { if (typeof o[k] !== 'object' || o[k] === null) o[k] = {}; o = o[k]; });
      if (v === null) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v; return t;
    };
    const fire = () => { const t = load(); subs.forEach(s => { const v = at(t, s.p), j = JSON.stringify(v); if (j !== s.last) { s.last = j; s.cb(v); } }); };
    const commit = t => { localStorage.setItem(KEY, JSON.stringify(t)); ch.postMessage(1); fire(); return Promise.resolve(); };
    ch.onmessage = fire;
    api = {
      mode: 'demo',
      set: (p, v) => commit(put(load(), p, v)),
      update: (p, v) => { let t = load(); for (const k in v) t = put(t, p + '/' + k, v[k]); return commit(t); },
      on: (p, cb) => { const s = { p, cb, last: undefined }; subs.push(s); setTimeout(fire, 0); },
      get: p => Promise.resolve(at(load(), p)),
      now: () => Date.now()
    };
  }
  api.room = room;
  window.Store = api;
})();
