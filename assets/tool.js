(function(){
  const L = CFG.labels || {};
  const m = boot();
  m.innerHTML = `
  <div class="card">
    <h2>${esc(L.t1||'')}</h2>
    <div class="field"><label>${esc(L.items||'')}</label>
      <input type="text" id="txt" placeholder="${esc(L.ph||'')}" autocomplete="off" spellcheck="false"></div>
    <button class="btn grad" id="gen">${esc(L.gen||'')}</button>
  </div>
  <div class="card">
    <h2>${esc(L.t2||'')}</h2>
    <div class="qrbox"><canvas id="qr" width="320" height="320"></canvas></div>
    <div class="note" id="cap" style="word-break:break-all;margin-top:9px"></div>
    <div class="row" style="margin-top:10px">
      <button class="btn ghost" id="cp">${esc(T('copy'))}</button>
      <button class="btn grad" id="dl">${esc(T('download'))}</button>
    </div>
  </div>
  <div class="card">
    <h2>${esc(L.t3||'')} <span class="badge" id="cnt">0</span></h2>
    <div class="note" style="margin:-6px 0 8px">${esc(L.note||'')}</div>
    <div id="list" class="filelist"></div>
    <button class="btn ghost" id="clr" style="margin-top:10px">${esc(L.clearAll||'')}</button>
  </div>`;
  const KEY = 'qrhist.v1', MAX = 50;
  let hist = load(), cur = '';
  function load(){
    try{ const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(function(x){ return x && typeof x.t === 'string'; }) : []; }
    catch(e){ return []; }
  }
  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(hist)); }catch(e){} }
  function fmt(ts){
    try{
      const d = new Date(ts);
      return d.toLocaleDateString(CFG.locale || 'en-US', {day:'2-digit', month:'short'}) + ' ' + d.toLocaleTimeString(CFG.locale || 'en-US', {hour:'2-digit', minute:'2-digit'});
    }catch(e){ return new Date(ts).toISOString().slice(5, 16).replace('T', ' '); }
  }
  function draw(text){
    const cv = $('#qr'), ctx = cv.getContext('2d');
    if(!text){ ctx.clearRect(0,0,cv.width,cv.height); return; }
    const qr = qrcode(0, 'M'); qr.addData(text, 'Byte'); qr.make();
    const n = qr.getModuleCount(), quiet = 4, total = n + quiet*2;
    const cell = Math.max(2, Math.floor(320/total)), dim = cell*total;
    cv.width = dim; cv.height = dim;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0,0,dim,dim);
    ctx.fillStyle = '#000000';
    for(let r=0;r<n;r++) for(let c=0;c<n;c++) if(qr.isDark(r,c)) ctx.fillRect((c+quiet)*cell, (r+quiet)*cell, cell, cell);
  }
  function show(text, quiet){
    cur = text || '';
    draw(cur);
    $('#cap').textContent = cur;
    if(!quiet && cur) toast(T('saved'));
  }
  function renderList(){
    const box = $('#list');
    $('#cnt').textContent = String(hist.length);
    if(!hist.length){
      box.innerHTML = '<div class="note" style="margin:0">' + esc(L.empty || '') + '</div>';
      $('#clr').style.display = 'none';
      return;
    }
    $('#clr').style.display = '';
    box.innerHTML = hist.map(function(h, i){
      return '<div class="fileitem" data-i="' + i + '">'
        + '<span class="n" dir="auto">' + esc(h.t.length > 46 ? h.t.slice(0, 45) + '…' : h.t) + '</span>'
        + '<span style="font-size:10.5px;color:#98a2b3;white-space:nowrap;flex:none">' + esc(fmt(h.ts)) + '</span>'
        + '<button class="x" data-x="' + i + '" aria-label="delete">×</button></div>';
    }).join('');
  }
  function add(text){
    const t = String(text || '').trim();
    if(!t) return '';
    const old = hist.findIndex(function(h){ return h.t === t; });
    if(old >= 0 && old !== 0) hist.splice(old, 1);
    if(old === 0){
      hist[0].ts = Date.now();
    } else {
      hist.unshift({t: t, ts: Date.now()});
    }
    if(hist.length > MAX) hist.length = MAX;
    save();
    return t;
  }
  let clrArmed = 0;
  $('#gen').onclick = function(){
    const t = $('#txt').value.trim();
    if(!t){ toast(L.empty2 || T('err')); return; }
    try{
      const q = qrcode(0, 'M'); q.addData(t, 'Byte'); q.make();
    }catch(e){
      toast(L.big || T('err')); return;
    }
    const v = add(t);
    show(v, true);
    renderList();
    $('#txt').value = '';
    toast(L.saved2 || T('saved'));
  };
  $('#list').addEventListener('click', function(ev){
    const x = ev.target.closest ? ev.target.closest('button[data-x]') : null;
    if(x){
      const i = +x.getAttribute('data-x');
      hist.splice(i, 1); save(); renderList();
      if(!hist.length){ cur = ''; draw(''); $('#cap').textContent = ''; }
      return;
    }
    const row = ev.target.closest ? ev.target.closest('.fileitem') : null;
    if(row){
      const h = hist[+row.getAttribute('data-i')];
      if(h){ show(h.t, true); $('#txt').value = h.t; }
    }
  });
  $('#clr').onclick = function(){
    if(!hist.length) return;
    const now = Date.now();
    if(now - clrArmed > 4000){
      clrArmed = now;
      $('#clr').textContent = L.confirm || '';
      setTimeout(function(){ if(Date.now() - clrArmed >= 3900){ $('#clr').textContent = L.clearAll || ''; clrArmed = 0; } }, 4100);
      return;
    }
    hist = []; save(); clrArmed = 0; $('#clr').textContent = L.clearAll || '';
    cur = ''; draw(''); $('#cap').textContent = '';
    renderList();
  };
  $('#cp').onclick = function(){ if(cur) copyText(cur); else toast(T('err')); };
  $('#dl').onclick = function(){ if(!cur){ toast(T('err')); return; } const cv = $('#qr'); cv.toBlob(function(b){ if(b) saveBlob(b, 'qr-history.png'); }, 'image/png'); };
  const D = CFG.demo || {};
  if(isDemo()){
    if(!hist.length && D.history && D.history.length){
      const now = Date.now();
      D.history.forEach(function(t, i){ hist.push({t: t, ts: now - (i + 1) * 2400 * 1000}); });
      save();
    }
    const first = hist.length ? hist[0].t : (D.text || CFG.demoText || '');
    if(first){ $('#txt').value = first; show(first, true); }
  } else if(hist.length){
    show(hist[0].t, true);
  }
  renderList();
})();
