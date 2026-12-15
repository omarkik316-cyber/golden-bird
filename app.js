/* أدواتي: البيانات والواجهة. الحفظ في ملف data.json داخل مستودع GitHub. */
{
const CFG = { owner: 'omarkik316-cyber', repo: 'golden-bird', branch: 'main', path: 'data.json' };
const API = `https://api.github.com/repos/${CFG.owner}/${CFG.repo}`;
const RAW = `https://raw.githubusercontent.com/${CFG.owner}/${CFG.repo}/${CFG.branch}/`;
const TK = 'adawati_token', RK = 'adawati_runner', MAXIMG = 6;

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
const rnd = () => Math.random().toString(36).slice(2, 8);
const ic = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const okId = id => /^[A-Za-z0-9-]{1,80}$/.test(String(id || ''));
const okImg = p => /^images\/[A-Za-z0-9._-]{1,140}$/.test(String(p || ''));
const okFile = p => /^files\/[A-Za-z0-9-]{1,80}\/[^\/\\]{1,180}$/.test(String(p || ''));
const MAXSMALL = 25 * 1024 * 1024;
const fmtB = b => { b = +b || 0; return '\u2066' + (b >= 1073741824 ? (b / 1073741824).toFixed(2) + ' GB' : b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB') + '\u2069'; };
const encPath = p => String(p).split('/').map(encodeURIComponent).join('/');
const fx = (n, ...a) => { try { return window.FX && window.FX[n] ? window.FX[n](...a) : undefined; } catch (e) { console.warn(e); } };
const KIND = { cmd: 'أمر', file: 'برنامج / ملف', link: 'رابط' };
const KICON = { cmd: 'term', file: 'box', link: 'link' };
const SHELL = { ps: 'PowerShell', cmd: 'CMD' };
const SUGGEST = ['برامج', 'أوامر وتويكات', 'مودات'];
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

let token = lsGet(TK), sha = null, owner = false, ready = false, runnerOn = !!lsGet(RK);
let sections = [], items = [], cur = 'all', q = '', sort = 'new';
try { cur = decodeURIComponent(location.hash.slice(1)) || 'all'; } catch (e) {}
let editId = null, editSec = null, runItem = null, askFn = null, tAct = null, tExpire = null, tTimer = 0;
let queue = Promise.resolve(), saving = 0, termCur = null;
let draft = [], removed = [], lb = { imgs: [], k: 0, name: '' };
let dlgId = null, fdraft = [], fremoved = [], assets = new Map(), assetsSig = null, watchUntil = 0, watchTimer = 0, lastAssetFetch = 0;
const runnerV2 = () => lsGet(RK) === '2';
const blobs = new Map();

const state = t => { const e = $('#state'); e.textContent = t || ''; e.style.display = t ? 'block' : 'none'; };
function alertIn(t) { state(t); setTimeout(() => state(''), 6500); }
const secName = id => (sections.find(s => s.id === id) || {}).name || 'بدون قسم';
const sortedSecs = () => [...sections].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.created || 0) - (b.created || 0));
const imgSrc = p => blobs.get(p) || RAW + p.split('/').map(encodeURIComponent).join('/');
function openDlg(d) { d.showModal(); fx('dialog', d); }

/* ---------- GitHub ---------- */
const bytes64 = b => { let x = ''; for (let i = 0; i < b.length; i += 0x8000) x += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(x); };
const b64e = s => bytes64(new TextEncoder().encode(s));
const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(String(s).replace(/\s/g, '')), c => c.charCodeAt(0)));
const gh = (p, opt = {}) => fetch(API + p, { ...opt, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', Authorization: 'Bearer ' + token, ...(opt.body ? { 'Content-Type': 'application/json' } : {}) } });

function clean(data) {
  const str = v => typeof v === 'string' ? v.slice(0, 20000) : '';
  const S = [], I = [];
  for (const s of Array.isArray(data?.sections) ? data.sections : []) {
    if (typeof s?.id !== 'string' || !s.id) continue;
    S.push({ id: s.id.slice(0, 80), name: str(s.name).slice(0, 60) || 'قسم', order: +s.order || 0, created: +s.created || 0 });
  }
  for (const i of Array.isArray(data?.items) ? data.items : []) {
    if (typeof i?.id !== 'string' || !i.id || !KIND[i.kind]) continue;
    const d = { id: i.id.slice(0, 80), name: str(i.name).slice(0, 120) || 'بدون اسم', sec: str(i.sec), kind: i.kind, notes: str(i.notes), created: +i.created || 0, updated: +i.updated || 0 };
    if (i.kind === 'cmd') { d.shell = i.shell === 'cmd' ? 'cmd' : 'ps'; d.admin = !!i.admin; d.code = str(i.code); }
    else { d.url = str(i.url); if (i.kind === 'file') { d.path = str(i.path); d.size = str(i.size); d.ver = str(i.ver); } }
    d.imgs = (Array.isArray(i.imgs) ? i.imgs : []).filter(okImg).slice(0, MAXIMG);
    if (i.kind === 'file') d.files = (Array.isArray(i.files) ? i.files : []).filter(f => f && okFile(f.p)).slice(0, 20).map(f => ({ n: str(f.n).slice(0, 180) || 'ملف', s: +f.s || 0, p: f.p }));
    I.push(d);
  }
  return { sections: S, items: I };
}

async function fetchData() {
  if (token) {
    const r = await gh(`/contents/${CFG.path}?ref=${CFG.branch}`);
    if (r.status === 404) { sha = null; return { sections: [], items: [] }; }
    if (r.status === 401) { logout(); alertIn('انتهت صلاحية المفتاح. ادخل من جديد.'); }
    else if (r.ok) { const j = await r.json(); sha = j.sha; return clean(JSON.parse(b64d(j.content))); }
  }
  const r = await fetch(`${CFG.path}?t=${Date.now()}`, { cache: 'no-store' });
  if (r.status === 404) return { sections: [], items: [] };
  if (!r.ok) throw new Error('load');
  return clean(await r.json());
}
async function checkOwner() {
  if (!token) { owner = false; return; }
  try {
    const r = await gh('');
    if (!r.ok) { owner = false; if (r.status === 401) logout(); return; }
    owner = !!(await r.json()).permissions?.push;
  } catch (e) { owner = false; }
}
function setSaving() { $('#saving').classList.toggle('hide', !saving); }
function enqueue(fn) {
  saving++; setSaving();
  const job = queue.then(fn);
  queue = job.catch(() => {});
  return job.finally(() => { saving--; setSaving(); });
}
async function reload() { try { const d = await fetchData(); sections = d.sections; items = d.items; render(); } catch (e) {} }
function saveErr(err) {
  const s = err?.status;
  alertIn(s === 409 || s === 422 ? 'الملف تغيّر من مكان ثاني. رجّعت آخر نسخة محفوظة، سوّ التعديل مرة ثانية.'
    : s === 401 || s === 403 ? 'المفتاح ما يسمح بالحفظ. تأكد إن صلاحية Contents عليه Read and write.'
    : 'ما انحفظ. تأكد من الإنترنت وجرب مرة ثانية.');
}
function commit(msg) {
  return enqueue(async () => {
    const body = { message: msg, branch: CFG.branch, content: b64e(JSON.stringify({ app: 'adawati', v: 1, sections, items }, null, 2) + '\n') };
    if (sha) body.sha = sha;
    const r = await gh(`/contents/${CFG.path}`, { method: 'PUT', body: JSON.stringify(body) });
    if (!r.ok) { const e = new Error('save'); e.status = r.status; throw e; }
    sha = (await r.json()).content.sha;
  }).catch(async err => { saveErr(err); err.handled = true; await reload(); throw err; });
}
const putFile = (path, blob, msg) => enqueue(async () => {
  const r = await gh(`/contents/${encPath(path)}`, { method: 'PUT', body: JSON.stringify({ message: msg, branch: CFG.branch, content: bytes64(new Uint8Array(await blob.arrayBuffer())) }) });
  if (!r.ok) { const e = new Error('img'); e.status = r.status; throw e; }
});
const delFile = (path, msg) => enqueue(async () => {
  const r = await gh(`/contents/${encPath(path)}?ref=${CFG.branch}`);
  if (!r.ok) return;
  const j = await r.json();
  await gh(`/contents/${encPath(path)}`, { method: 'DELETE', body: JSON.stringify({ message: msg, branch: CFG.branch, sha: j.sha }) });
}).catch(() => {});

/* ---------- ملفات الإصدار (الكبيرة) ---------- */
async function fetchAssets() {
  lastAssetFetch = Date.now();
  const H = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(token ? { Authorization: 'Bearer ' + token } : {}) };
  try {
    const r = await fetch(`${API}/releases/tags/files`, { headers: H, cache: 'no-store' });
    if (r.status === 404) { const ch = assetsSig !== '[]'; assets = new Map(); assetsSig = '[]'; return ch; }
    if (!r.ok) return false;
    const rel = await r.json();
    let all = [];
    for (let page = 1; page < 30; page++) {
      const rr = await fetch(`${API}/releases/${rel.id}/assets?per_page=100&page=${page}`, { headers: H, cache: 'no-store' });
      if (!rr.ok) break;
      const b = await rr.json();
      all = all.concat(b);
      if (b.length < 100) break;
    }
    const m = new Map();
    for (const a of all) {
      if (a.state !== 'uploaded') continue;
      const L = String(a.label || '').split('|');
      if (L.length < 5) continue;
      const [id, stamp, k, count] = L, name = L.slice(4).join('|');
      if (!okId(id) || !/^\d{14,20}$/.test(stamp)) continue;
      if (!m.has(id)) m.set(id, []);
      let g = m.get(id).find(x => x.stamp === stamp);
      if (!g) { g = { stamp, name: name || a.name, count: Math.max(1, +count || 1), parts: [], size: 0 }; m.get(id).push(g); }
      g.parts.push({ k: +k || 1, url: a.browser_download_url, size: +a.size || 0, id: a.id, file: a.name });
      g.size += +a.size || 0;
    }
    for (const list of m.values()) { list.forEach(g => g.parts.sort((x, y) => x.k - y.k)); list.sort((x, y) => x.stamp.localeCompare(y.stamp)); }
    const sig = JSON.stringify([...m].map(([id, l]) => [id, l.map(g => [g.stamp, g.parts.length])]));
    const ch = sig !== assetsSig;
    assets = m; assetsSig = sig;
    return ch;
  } catch (e) { return false; }
}
function watchAssets() {
  watchUntil = Date.now() + 40 * 60 * 1000;
  if (watchTimer) return;
  watchTimer = setInterval(async () => {
    if (Date.now() > watchUntil) { clearInterval(watchTimer); watchTimer = 0; return; }
    if (document.hidden) return;
    if (await fetchAssets()) { renderList(); if ($('#dItem').open) renderFDraft(); }
  }, 8000);
}
async function delGroup(id, stamp) {
  const g = (assets.get(id) || []).find(x => x.stamp === stamp);
  if (!g) return;
  for (const p of g.parts) await enqueue(() => gh(`/releases/assets/${p.id}`, { method: 'DELETE' })).catch(() => {});
  await fetchAssets();
}
async function delAllGroups(id) { for (const g of (assets.get(id) || []).slice()) await delGroup(id, g.stamp); }
function launchUri(u) { const a = document.createElement('a'); a.href = u; document.body.append(a); a.click(); a.remove(); }

const upsert = (arr, id, obj) => { const k = arr.findIndex(x => x.id === id); const v = { ...obj, id }; k < 0 ? arr.push(v) : (arr[k] = v); };
async function putSection(id, doc) { upsert(sections, id, doc); render(); await commit(`قسم: ${doc.name}`); }
async function delSection(id) { const s = sections.find(x => x.id === id); sections = sections.filter(x => x.id !== id); render(); await commit(`حذف قسم: ${s?.name || id}`); }

/* ---------- الصور ---------- */
async function toImg(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  if (bmp.close) bmp.close();
  let b = await new Promise(r => c.toBlob(r, 'image/webp', 0.85));
  if (!b || b.type !== 'image/webp') b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.86));
  if (!b) throw new Error('encode');
  return b;
}
function renderDraft() {
  $('#iImgs').innerHTML = draft.map((d, k) => `<div class="th"><img src="${esc(d.url || imgSrc(d.p))}" alt=""><button type="button" class="thx" data-rmimg="${k}" aria-label="شيل الصورة">${ic('x')}</button></div>`).join('')
    + (draft.length < MAXIMG ? `<label class="addimg">${ic('img')}<span>أضف صور</span><input id="iFiles" type="file" accept="image/*" multiple class="vh"></label>` : '');
}
function dmsg(t) { const m = $('#iMsg'); m.textContent = t || ''; m.classList.toggle('hide', !t); }
function renderFDraft() {
  const rows = fdraft.map((f, k) => `<div class="fd"><span class="fdn">${ic(f.file ? 'plus' : 'box')}<span><bdi>${esc(f.n)}</bdi></span></span><b>${fmtB(f.s)}</b><button type="button" class="x" data-rmfile="${k}" aria-label="شيل الملف">${ic('x')}</button></div>`)
    .concat((assets.get(dlgId) || []).map(g => `<div class="fd"><span class="fdn">${ic('bolt')}<span><bdi>${esc(g.name)}</bdi></span></span><b>${g.parts.length < g.count ? `يرفع ${g.parts.length}/${g.count}` : (g.count > 1 ? g.count + ' أجزاء · ' : '') + fmtB(g.size)}</b><button type="button" class="x" data-rmgroup="${esc(g.stamp)}" aria-label="احذف الملف">${ic('x')}</button></div>`));
  $('#iFlist').innerHTML = rows.join('') || '<p class="note" style="margin:0">ما فيه ملفات للحين.</p>';
}
function addSmall(list) {
  const big = [];
  for (const f of list) {
    if (!f) continue;
    if (f.size > MAXSMALL) { big.push(f); continue; }
    if (fdraft.length >= 20) break;
    fdraft.push({ n: f.name, s: f.size, file: f });
  }
  renderFDraft();
  dmsg(big.length ? `«${big[0].name}» حجمه ${fmtB(big[0].size)}، أكبر من 25 ميجا. ارفعه بزر «ملف كبير بالمشغّل».` : '');
}
function addFiles(list) {
  let skipped = 0;
  for (const f of list) {
    if (!f || !String(f.type).startsWith('image/')) continue;
    if (f.size > 25 * 1024 * 1024) { skipped++; continue; }
    if (draft.length >= MAXIMG) { skipped++; continue; }
    draft.push({ file: f, url: URL.createObjectURL(f) });
  }
  renderDraft();
  dmsg(skipped ? `تجاهلت ${skipped} صورة: الحد ${MAXIMG} صور، وكل صورة أقل من 25 ميجا.` : '');
}

/* ---------- العرض ---------- */
function renderTabs() {
  const counts = {}; items.forEach(i => { counts[i.sec] = (counts[i.sec] || 0) + 1; });
  const tab = (id, name, n) => `<button type="button" data-tab="${esc(id)}" aria-pressed="${cur === id}"><span>${esc(name)}</span><span class="n">${n}</span></button>`;
  $('#tabList').innerHTML = tab('all', 'الكل', items.length) + sortedSecs().map(s => tab(s.id, s.name, counts[s.id] || 0)).join('')
    + (ready && owner ? `<button type="button" class="add" data-addsec>${ic('plus')}قسم جديد</button>` : '');
  const inSec = owner && cur !== 'all' && sections.some(s => s.id === cur);
  $('#secTools').innerHTML = inSec ? `<button type="button" data-editsec>${ic('edit')}تعديل القسم</button>` : '';
  $('#curT').innerHTML = esc(cur === 'all' ? 'الكل' : secName(cur)) + `<span class="c">${cur === 'all' ? items.length : (counts[cur] || 0)} عنصر</span>`;
  fx('pill', $('#tabs'), $('#tabList [aria-pressed=true]'));
  if (ready) fx('counts', [...document.querySelectorAll('#tabList .n')]);
}
function matches(i) {
  if (cur !== 'all' && i.sec !== cur) return false;
  if (!q) return true;
  return [i.name, i.notes, i.code, i.url, i.path, i.size, i.ver, secName(i.sec), KIND[i.kind], ...(i.files || []).map(f => f.n), ...(assets.get(i.id) || []).map(g => g.name)].join(' ').toLowerCase().includes(q);
}
function metaLine(i) {
  const bits = [];
  if (cur === 'all') bits.push(esc(secName(i.sec)));
  if (i.kind === 'file') { if (i.size) bits.push(`<bdi>${esc(i.size)}</bdi>`); if (i.ver) bits.push('إصدار <bdi>' + esc(i.ver) + '</bdi>'); if (i.path) bits.push(`<code>${esc(i.path)}</code>`); }
  if (i.kind === 'link' && i.url) bits.push(`<code>${esc(i.url.replace(/^https?:\/\//, '').slice(0, 60))}</code>`);
  if (i.notes) bits.push(esc(i.notes.split('\n')[0].slice(0, 140)));
  return bits.join(' · ');
}
function actions(i) {
  const a = [];
  if (i.kind === 'cmd') a.push(`<button type="button" class="run" data-run="${esc(i.id)}">${ic('play')}تشغيل</button><button type="button" class="ic" data-copy="${esc(i.id)}">${ic('copy')}<span>نسخ</span></button>`);
  if (i.kind === 'file') { const u = safeUrl(i.url); if (u) a.push(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic('down')}تحميل</a>`); if (i.path) a.push(`<button type="button" class="ic" data-copypath="${esc(i.id)}">${ic('copy')}<span>نسخ المسار</span></button>`); }
  if (i.kind === 'link') { const u = safeUrl(i.url); if (u) a.push(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic('out')}فتح</a>`); }
  if (owner) a.push(`<button type="button" class="ic" data-edit="${esc(i.id)}" aria-label="تعديل ${esc(i.name)}">${ic('edit')}</button>`);
  return a.join('');
}
function filesHtml(i) {
  const out = [];
  for (const f of (i.files || [])) out.push(`<a class="fl" href="${esc(encPath(f.p))}" download="${esc(f.n)}">${ic('down')}<span><bdi>${esc(f.n)}</bdi></span><b>${fmtB(f.s)}</b></a>`);
  for (const g of (assets.get(i.id) || [])) {
    if (g.parts.length < g.count) { out.push(`<span class="fl wait"><i class="spin"></i><span><bdi>${esc(g.name)}</bdi></span><b>يرفع ${g.parts.length}/${g.count}</b></span>`); continue; }
    if (g.count === 1) { const u = safeUrl(g.parts[0].url); if (u) out.push(`<a class="fl" href="${esc(u)}" rel="noopener">${ic('down')}<span><bdi>${esc(g.name)}</bdi></span><b>${fmtB(g.size)}</b></a>`); }
    else out.push(`<button type="button" class="fl" data-getparts="${esc(i.id)}|${esc(g.stamp)}">${ic('down')}<span><bdi>${esc(g.name)}</bdi></span><b>${g.count} أجزاء · ${fmtB(g.size)}</b></button>`);
  }
  return out.length ? `<div class="fls">${out.join('')}</div>` : '';
}
function rowHtml(i) {
  const k = KIND[i.kind] ? i.kind : 'link';
  const tag = k === 'cmd' ? (SHELL[i.shell] || 'PowerShell') : KIND[k];
  const snip = k === 'cmd' && i.code ? `<pre class="snip">${esc(i.code.split('\n').slice(0, 4).join('\n'))}</pre>` : '';
  const meta = metaLine(i);
  const im = (i.imgs || []).filter(okImg);
  const pic = im.length ? `<button type="button" class="pic" data-lb="${esc(i.id)}" aria-label="صور ${esc(i.name)}"><img src="${esc(imgSrc(im[0]))}" alt="" loading="lazy" decoding="async">${im.length > 1 ? `<span>+${im.length - 1}</span>` : ''}</button>` : '';
  return `<article class="row k-${k}" data-flip-id="${esc(i.id)}"><span class="ki">${ic(KICON[k])}</span><div class="mid"><div class="nm">${esc(i.name)}<span class="tag">${esc(tag)}</span>${k === 'cmd' && i.admin ? `<span class="tag adm">${ic('shield')}مسؤول</span>` : ''}</div>${meta ? `<div class="meta">${meta}</div>` : ''}${snip}${k === 'file' ? filesHtml(i) : ''}<div class="acts">${actions(i)}</div></div>${pic}</article>`;
}
function renderList() {
  const L = $('#list');
  if (!ready) return;
  const st = fx('beforeList');
  if (!sections.length && !items.length && !owner) { L.innerHTML = '<div class="empty"><h3>ما فيه أدوات للحين</h3><p>صاحب الصفحة ما أضاف شي إلى الآن.</p></div>'; fx('afterList', null); return; }
  if (!sections.length && !items.length) {
    L.innerHTML = `<div class="empty"><h3>رفّك فاضي</h3><p>ابدأ بالأقسام، بعدها أضف أي شي تبي ترجع له: أمر تستخدمه، برنامج حفظته، أو رابط. عندك نسخة احتياطية؟ استرجعها من الإعدادات.</p><div class="go"><button type="button" class="pri" data-suggest>${ic('plus')}أضف: ${SUGGEST.map(esc).join('، ')}</button><button type="button" data-addsec>قسم بنفسي</button></div>
    <div class="kinds3"><div><span class="ki" style="background:var(--goldbg);color:var(--gold)">${ic('term')}</span><span><b>أمر</b>PowerShell أو CMD، يشتغل بضغطة بعد ما توافق.</span></div><div><span class="ki" style="background:var(--bluebg);color:var(--blue)">${ic('box')}</span><span><b>برنامج / ملف</b>رابط تحميله أو مكانه على الهارديسك، مع صوره.</span></div><div><span class="ki" style="background:var(--sagebg);color:var(--sage)">${ic('link')}</span><span><b>رابط</b>موقع أو صفحة تفتحها على طول.</span></div></div></div>`;
    fx('afterList', null); return;
  }
  const by = { new: (a, b) => (b.created || 0) - (a.created || 0), az: (a, b) => String(a.name).localeCompare(String(b.name), 'ar'), kind: (a, b) => String(a.kind).localeCompare(b.kind) || String(a.name).localeCompare(String(b.name), 'ar') };
  const list = items.filter(matches).sort(by[sort]);
  if (!list.length) {
    L.innerHTML = `<div class="empty"><h3>${q ? 'ما لقيت شي' : 'القسم فاضي'}</h3><p>${q ? 'جرب كلمة ثانية، أو امسح البحث وشوف الكل.' : owner ? 'أضف أول عنصر في هذا القسم.' : 'ما فيه عناصر في هذا القسم.'}</p>${q || !owner ? '' : `<div class="go"><button type="button" class="pri" data-addhere>${ic('plus')}أضف عنصر</button></div>`}</div>`;
    fx('afterList', st); return;
  }
  L.innerHTML = list.map(rowHtml).join('');
  fx('afterList', st);
}
function renderHead() {
  $('#bAdd').classList.toggle('hide', !owner);
  $('#viewOnly').classList.toggle('hide', owner || !ready);
  $('#bLogin').classList.toggle('hide', owner || !ready);
  document.querySelectorAll('#dSet .own').forEach(e => e.classList.toggle('hide', !owner));
  renderRunState();
}
function renderRunState() {
  $('#runChip').classList.toggle('on', runnerOn);
  $('#runChipT').textContent = runnerOn ? 'التشغيل بضغطة شغّال' : 'فعّل التشغيل بضغطة';
  $('#runState').textContent = runnerOn ? 'مفعّل في هذا المتصفح. زر «تشغيل» يرسل الأمر للمشغّل على ويندوز.' : 'مو مفعّل. زر «تشغيل» بيوريك طريقة التثبيت أول مرة.';
  $('#bRunToggle').textContent = runnerOn ? 'وقّفه في هذا المتصفح' : 'المشغّل مثبّت عندي';
}
const render = () => { renderHead(); renderTabs(); renderList(); if (ready) fx('termKick'); };

/* ---------- الطرفية في الأعلى ---------- */
const termList = () => items.filter(i => i.kind === 'cmd' && i.code && i.code.trim());
function termShow(it) { termCur = it || null; $('#termName').textContent = it ? it.name : 'أوامرك بتنكتب هنا'; $('#termRun').classList.toggle('hide', !it); }
function startTerm() {
  if (window.FX && window.FX.terminal) { fx('terminal', termList, termShow); return; }
  const t = termList()[0];
  $('#typed').textContent = t ? (t.code.split('\n').find(l => l.trim()) || '').trim() : '';
  termShow(t);
}

/* ---------- عنصر ---------- */
function setKind(k) { document.querySelectorAll('input[name=kind]').forEach(r => { r.checked = r.value === k; }); $('#kCmd').classList.toggle('hide', k !== 'cmd'); $('#kFile').classList.toggle('hide', k !== 'file'); $('#kLink').classList.toggle('hide', k !== 'link'); }
function openItem(id, presetSec) {
  if (!owner || !ready) return;
  if (!sections.length) { openSec(null); return; }
  editId = id; const i = items.find(x => x.id === id) || {};
  $('#dItemT').textContent = id ? 'تعديل عنصر' : 'عنصر جديد';
  $('#iSec').innerHTML = sortedSecs().map(s => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  $('#iSec').value = i.sec || presetSec || (cur !== 'all' && sections.some(s => s.id === cur) ? cur : sortedSecs()[0].id);
  $('#iName').value = i.name || ''; $('#iShell').value = i.shell || 'ps'; $('#iAdmin').checked = !!i.admin; $('#iCode').value = i.code || '';
  $('#iFUrl').value = i.kind === 'file' ? i.url || '' : ''; $('#iPath').value = i.path || ''; $('#iSize').value = i.size || ''; $('#iVer').value = i.ver || '';
  $('#iUrl').value = i.kind === 'link' ? i.url || '' : ''; $('#iNotes').value = i.notes || '';
  draft = (i.imgs || []).filter(okImg).map(p => ({ p })); removed = []; renderDraft();
  dlgId = id || newId(); fdraft = (i.files || []).map(f => ({ ...f })); fremoved = []; renderFDraft(); dmsg('');
  setKind(i.kind || 'cmd'); $('#bDel').classList.toggle('hide', !id);
  openDlg($('#dItem')); $('#iName').focus();
}
async function saveItem(e) {
  e.preventDefault();
  const kind = document.querySelector('input[name=kind]:checked').value;
  const old = items.find(x => x.id === editId);
  const doc = { name: $('#iName').value.trim(), sec: $('#iSec').value, kind, notes: $('#iNotes').value.trim(), created: old?.created || Date.now(), updated: Date.now() };
  if (!doc.name) return;
  if (kind === 'cmd') { doc.shell = $('#iShell').value; doc.admin = $('#iAdmin').checked; doc.code = $('#iCode').value; }
  if (kind === 'file') { doc.url = $('#iFUrl').value.trim(); doc.path = $('#iPath').value.trim(); doc.size = $('#iSize').value.trim(); doc.ver = $('#iVer').value.trim(); }
  if (kind === 'link') { doc.url = $('#iUrl').value.trim(); }
  if (doc.url && !safeUrl(doc.url)) { alertIn('الرابط لازم يبدأ بـ https://'); return; }
  const id = dlgId || newId();
  const btn = $('#fItem button[type=submit]');
  btn.disabled = true;
  let plan;
  try {
    plan = await Promise.all(draft.map(async d => {
      if (d.p) return { p: d.p };
      const blob = await toImg(d.file);
      return { p: `images/${id}-${rnd()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`, blob, url: d.url };
    }));
  } catch (err) { btn.disabled = false; alertIn('ما قدرت أجهّز الصورة. جرب صورة ثانية.'); return; }
  btn.disabled = false;
  plan.forEach(x => { if (x.url) blobs.set(x.p, x.url); });
  doc.imgs = plan.map(x => x.p);
  const rm = removed.slice();
  let fplan = [], frm = [];
  if (kind === 'file') {
    const used = new Set(fdraft.filter(f => f.p).map(f => f.p));
    fplan = fdraft.map(f => {
      if (f.p) return { n: f.n, s: f.s, p: f.p };
      const nm = String(f.n).replace(/[\\/:*?"<>|#%]+/g, '-').replace(/^\.+/, '').slice(0, 150) || 'file';
      let p = `files/${id}/${nm}`;
      while (used.has(p)) p = `files/${id}/${rnd()}-${nm}`;
      used.add(p);
      return { n: f.n, s: f.s, p, file: f.file };
    });
    doc.files = fplan.map(({ n, s, p }) => ({ n, s, p }));
    frm = fremoved.slice();
  } else frm = (old?.files || []).map(f => f.p);
  $('#dItem').close();
  upsert(items, id, doc); render();
  try {
    for (const x of plan) if (x.blob) await putFile(x.p, x.blob, `صورة: ${doc.name}`);
    for (const x of fplan) if (x.file) await putFile(x.p, x.file, `ملف: ${doc.name}`);
    await commit(`حفظ: ${doc.name}`);
    rm.forEach(p => delFile(p, `حذف صورة: ${doc.name}`));
    frm.forEach(p => delFile(p, `حذف ملف: ${doc.name}`));
  } catch (err) { if (!err.handled) { saveErr(err); reload(); } }
}
function toast(msg, act, onExpire) {
  const t = $('#toast');
  $('#tMsg').textContent = msg;
  const b = $('#tAct');
  tAct = act || null; b.classList.toggle('hide', !act); if (act) b.textContent = act.label;
  if (tExpire) { const f = tExpire; tExpire = null; f(); }
  tExpire = onExpire || null;
  t.classList.remove('hide'); fx('toast', t);
  clearTimeout(tTimer);
  tTimer = setTimeout(() => { t.classList.add('hide'); tAct = null; const f = tExpire; tExpire = null; if (f) f(); }, 6500);
}

/* ---------- أقسام ---------- */
function openSec(id) {
  if (!owner || !ready) return;
  editSec = id; const s = sections.find(x => x.id === id);
  $('#dSecT').textContent = id ? 'تعديل القسم' : 'قسم جديد'; $('#sName').value = s?.name || '';
  $('#bSecDel').classList.toggle('hide', !id); $('#sMsg').classList.add('hide');
  openDlg($('#dSec')); $('#sName').focus();
}
async function saveSec(e) {
  e.preventDefault(); const name = $('#sName').value.trim(); if (!name) return;
  const old = sections.find(x => x.id === editSec); const id = editSec || newId();
  $('#dSec').close(); if (!editSec) setCur(id, true);
  try { await putSection(id, { name, order: old?.order ?? sections.length, created: old?.created || Date.now() }); } catch (err) {}
}
async function delSec() {
  const n = items.filter(i => i.sec === editSec).length;
  if (n) { const m = $('#sMsg'); m.textContent = `القسم فيه ${n} عنصر. انقلها لقسم ثاني أو احذفها أول.`; m.classList.remove('hide'); return; }
  const id = editSec; $('#dSec').close(); setCur('all', true);
  try { await delSection(id); } catch (err) {}
}
async function addSuggested() {
  SUGGEST.forEach((name, k) => sections.push({ id: newId(), name, order: k, created: Date.now() + k })); render();
  await commit('أقسام البداية');
}
function setCur(id, quiet) {
  cur = id;
  history.replaceState(null, '', id === 'all' ? location.pathname + location.search : '#' + encodeURIComponent(id));
  if (!quiet) render();
}

/* ---------- التشغيل ---------- */
const base = () => new URL('.', location.href).href;
const installCmd = () => `$f="$env:TEMP\\adawati-install.ps1"; iwr '${base()}runner/install.ps1' -OutFile $f -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File $f`;
const uninstallCmd = () => `$f="$env:TEMP\\adawati-uninstall.ps1"; iwr '${base()}runner/uninstall.ps1' -OutFile $f -UseBasicParsing; powershell -NoProfile -ExecutionPolicy Bypass -File $f`;
function openRunner(i, upd) {
  runItem = i || null;
  $('#runUpd').classList.toggle('hide', !upd);
  $('#instCmd').textContent = installCmd();
  $('#bTryRun').lastChild.textContent = i ? 'ثبّتته، شغّل الأمر' : 'ثبّتته';
  $('#bRunCopy').classList.toggle('hide', !i);
  openDlg($('#dRunner'));
}
function runId(id, btn) {
  const i = items.find(x => x.id === id); if (!i) return;
  if (!runnerOn) { openRunner(i); return; }
  if (!okId(i.id)) { openCopy(i); return; }
  if (saving) { alertIn('يحفظ الحين. اضغط «تشغيل» بعد ثانية.'); return; }
  fx('burst', btn);
  launchUri('adawati://run/' + i.id);
  toast('انرسل الأمر للمشغّل. وافق على نافذة التأكيد في ويندوز.', { label: 'ما صار شي؟', fn: () => openRunner(i) });
}
function openCopy(i) {
  runItem = i;
  const sh = SHELL[i.shell] || 'PowerShell';
  $('#dRunT').textContent = 'نسخ: ' + i.name;
  $('#rWarn').innerHTML = ic('shield') + '<span></span>';
  $('#rWarn span').textContent = i.admin ? `هذا الأمر يحتاج ${sh} بصلاحيات المسؤول. راجعه قبل التشغيل.` : `هذا الأمر يشتغل في ${sh}. راجعه قبل التشغيل.`;
  $('#rCode').textContent = i.code || '(ما فيه أمر محفوظ)';
  $('#rSteps').classList.add('hide'); $('#bCopyRun').textContent = 'انسخ الأمر'; $('#bCopyRun').disabled = !i.code;
  openDlg($('#dRun'));
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { return false; } }
async function doCopyRun() {
  const ok = await copyText(runItem.code);
  const ps = runItem.shell !== 'cmd';
  const open = runItem.admin ? `اضغط <kbd>Win</kbd> + <kbd>X</kbd> واختر <b>Terminal (Admin)</b>، ووافق على نافذة الصلاحيات.` : `اضغط <kbd>Win</kbd> + <kbd>R</kbd> واكتب <kbd>${ps ? 'powershell' : 'cmd'}</kbd> واضغط <kbd>Enter</kbd>.`;
  $('#rSteps').innerHTML = (ok ? '<li>انتسخ الأمر.</li>' : '<li>ما قدرت أنسخ تلقائياً. حدد الأمر فوق وانسخه بـ <kbd>Ctrl</kbd> + <kbd>C</kbd>.</li>') + `<li>${open}</li>${!ps && runItem.admin ? '<li>إذا فتح PowerShell، اكتب <kbd>cmd</kbd> واضغط <kbd>Enter</kbd>.</li>' : ''}<li>الصق بـ <kbd>Ctrl</kbd> + <kbd>V</kbd> واضغط <kbd>Enter</kbd>.</li>`;
  $('#rSteps').classList.remove('hide'); $('#bCopyRun').textContent = ok ? 'انتسخ ✓' : 'انسخ مرة ثانية';
}
const combineCmd = g => `copy /b ${g.parts.map(p => `"${p.file}"`).join(' + ')} "${String(g.name).replace(/"/g, '')}"`;
function openParts(g) {
  $('#dPartsT').textContent = g.name;
  $('#pList').innerHTML = g.parts.map(p => { const u = safeUrl(p.url); return u ? `<a class="fl" href="${esc(u)}" rel="noopener">${ic('down')}<span>الجزء ${p.k} من ${g.count}</span><b>${fmtB(p.size)}</b></a>` : ''; }).join('');
  $('#pCmd').textContent = combineCmd(g);
  openDlg($('#dParts'));
}
function getParts(id, stamp, btn) {
  const g = (assets.get(id) || []).find(x => x.stamp === stamp);
  if (!g) return;
  if (runnerV2()) {
    fx('burst', btn);
    launchUri(`adawati://get/${id}/${stamp}`);
    toast('المشغّل بيحمّل الأجزاء ويدمجها لك في ملف واحد.', { label: 'بدون مشغّل', fn: () => openParts(g) });
    return;
  }
  openParts(g);
}
function ask(title, msg, fn) { $('#dAskT').textContent = title; $('#aMsg').textContent = msg; askFn = fn; openDlg($('#dAsk')); }

/* ---------- عارض الصور ---------- */
function openLb(id, k) {
  const i = items.find(x => x.id === id); const im = (i?.imgs || []).filter(okImg);
  if (!im.length) return;
  lb = { imgs: im, k: k || 0, name: i.name };
  showLb(); openDlg($('#dImg'));
}
function showLb() {
  $('#lbT').textContent = lb.name;
  $('#lbImg').src = imgSrc(lb.imgs[lb.k]); $('#lbImg').alt = lb.name;
  $('#lbN').textContent = `${lb.k + 1} / ${lb.imgs.length}`;
  $('#lbPrev').disabled = $('#lbNext').disabled = lb.imgs.length < 2;
  fx('swap', $('#lbImg'));
}
const lbGo = d => { if (lb.imgs.length < 2) return; lb.k = (lb.k + d + lb.imgs.length) % lb.imgs.length; showLb(); };

/* ---------- نسخة احتياطية ---------- */
function doExport() {
  const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'adawati', v: 1, sections, items }, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = `adawati-backup-${day}.json`; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
async function doImport(file) {
  const m = $('#bkMsg'); m.classList.remove('hide');
  let raw; try { raw = JSON.parse(await file.text()); } catch (e) { m.textContent = 'الملف مو نسخة صالحة.'; return; }
  if (raw?.app !== 'adawati') { m.textContent = 'الملف مو نسخة من «أدواتي».'; return; }
  const data = clean(raw);
  ask('استرجاع النسخة؟', `بيضيف ${data.sections.length} قسم و${data.items.length} عنصر. العناصر اللي لها نفس المعرّف بتتحدّث.`, async () => {
    data.sections.forEach(s => upsert(sections, s.id, s)); data.items.forEach(i => upsert(items, i.id, i)); render();
    try { await commit('استرجاع نسخة احتياطية'); m.textContent = 'تم الاسترجاع.'; } catch (e) { m.textContent = 'ما انحفظ الاسترجاع.'; }
  });
}

/* ---------- دخول المالك ---------- */
async function doLogin(e) {
  e.preventDefault(); const v = $('#lTok').value.trim(); const m = $('#lMsg');
  if (!v) return; token = v; m.classList.remove('hide'); m.textContent = 'أتحقق…';
  await checkOwner();
  if (!owner) { token = null; m.textContent = 'هذا المفتاح ما يقدر يكتب في المستودع. تأكد إنه على مستودع golden-bird وصلاحية Contents عليها Read and write.'; return; }
  lsSet(TK, v); $('#dLogin').close(); $('#lTok').value = '';
  try { const d = await fetchData(); sections = d.sections; items = d.items; } catch (err) {}
  render(); toast('دخلت. تقدر تضيف وتعدّل الحين.');
}
function logout() { token = null; owner = false; sha = null; lsSet(TK, null); render(); }

/* ---------- الأحداث ---------- */
document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.matches('[data-close]')) { t.closest('dialog').close(); return; }
  if (t.dataset.tab) { setCur(t.dataset.tab); return; }
  if (t.matches('[data-addsec]')) { openSec(null); return; }
  if (t.matches('[data-editsec]')) { openSec(cur); return; }
  if (t.matches('[data-suggest]')) { t.disabled = true; try { await addSuggested(); } catch (err) {} return; }
  if (t.matches('[data-addhere]')) { openItem(null, cur); return; }
  if (t.dataset.run) { runId(t.dataset.run, t); return; }
  if (t.dataset.lb) { openLb(t.dataset.lb, 0); return; }
  if (t.dataset.rmimg != null) { const d = draft.splice(+t.dataset.rmimg, 1)[0]; if (d?.p) removed.push(d.p); renderDraft(); return; }
  if (t.dataset.rmfile != null) { const f = fdraft.splice(+t.dataset.rmfile, 1)[0]; if (f?.p) fremoved.push(f.p); renderFDraft(); return; }
  if (t.dataset.rmgroup) { const st = t.dataset.rmgroup, g = (assets.get(dlgId) || []).find(x => x.stamp === st); if (!g) return; ask('حذف الملف؟', `بينحذف «${g.name}» من GitHub نهائياً.`, async () => { await delGroup(dlgId, st); renderFDraft(); renderList(); }); return; }
  if (t.dataset.getparts) { const [id, st] = t.dataset.getparts.split('|'); getParts(id, st, t); return; }
  const flash = (el, txt, back) => { const s = el.querySelector('span'); if (!s) return; s.textContent = txt; setTimeout(() => { s.textContent = back; }, 1600); };
  if (t.dataset.copy) { const i = items.find(x => x.id === t.dataset.copy); const ok = await copyText(i?.code || ''); flash(t, ok ? 'انتسخ ✓' : 'ما انتسخ', 'نسخ'); return; }
  if (t.dataset.copypath) { const i = items.find(x => x.id === t.dataset.copypath); const ok = await copyText(i?.path || ''); flash(t, ok ? 'انتسخ ✓' : 'ما انتسخ', 'نسخ المسار'); return; }
  if (t.dataset.edit) { openItem(t.dataset.edit); return; }
});
document.addEventListener('change', e => { if (e.target.id === 'iFiles') { addFiles([...e.target.files]); e.target.value = ''; } else if (e.target.id === 'iFileUp') { addSmall([...e.target.files]); e.target.value = ''; } });
const dItem = $('#dItem');
dItem.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].filter(x => x.type.startsWith('image/')); if (f.length) { e.preventDefault(); addFiles(f); } });
dItem.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); dItem.classList.add('drop'); } });
dItem.addEventListener('dragleave', e => { if (e.target === dItem) dItem.classList.remove('drop'); });
dItem.addEventListener('drop', e => { e.preventDefault(); dItem.classList.remove('drop'); const all = [...e.dataTransfer.files], im = all.filter(f => String(f.type).startsWith('image/')), other = all.filter(f => !String(f.type).startsWith('image/')); if (im.length) addFiles(im); if (other.length) { if (document.querySelector('input[name=kind]:checked').value !== 'file') setKind('file'); addSmall(other); } });

$('#bAdd').addEventListener('click', () => openItem(null));
$('#bSet').addEventListener('click', () => { $('#bkMsg').classList.add('hide'); $('#uninstCmd').textContent = uninstallCmd(); renderRunState(); openDlg($('#dSet')); });
$('#bLogin').addEventListener('click', () => { $('#lMsg').classList.add('hide'); openDlg($('#dLogin')); $('#lTok').focus(); });
$('#bLogout').addEventListener('click', () => { $('#dSet').close(); logout(); });
$('#fLogin').addEventListener('submit', doLogin);
$('#bExport').addEventListener('click', doExport);
$('#fImport').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) doImport(f); });
$('#fItem').addEventListener('submit', saveItem);
$('#fSec').addEventListener('submit', saveSec);
$('#bSecDel').addEventListener('click', delSec);
$('#bDel').addEventListener('click', async () => {
  const id = editId; const i = items.find(x => x.id === id); if (!i) return;
  $('#dItem').close();
  const { id: _, ...doc } = i;
  items = items.filter(x => x.id !== id); render();
  try { await commit(`حذف: ${i.name}`); } catch (err) { return; }
  toast(`انحذف «${i.name}».`, { label: 'تراجع', fn: async () => { upsert(items, id, doc); render(); try { await commit(`رجوع: ${doc.name}`); } catch (err) {} } },
    () => { (doc.imgs || []).forEach(p => delFile(p, `حذف صورة: ${doc.name}`)); (doc.files || []).forEach(f => delFile(f.p, `حذف ملف: ${doc.name}`)); delAllGroups(id); });
});
$('#tAct').addEventListener('click', () => { const a = tAct; tAct = null; tExpire = null; clearTimeout(tTimer); $('#toast').classList.add('hide'); if (a) a.fn(); });
$('#aYes').addEventListener('click', async () => { $('#dAsk').close(); const f = askFn; askFn = null; if (f) await f(); });
$('#bCopyRun').addEventListener('click', doCopyRun);
$('#runChip').addEventListener('click', () => openRunner(null));
$('#termRun').addEventListener('click', e => { if (termCur) runId(termCur.id, e.currentTarget); });
$('#bCopyInst').addEventListener('click', async e => { const ok = await copyText(installCmd()); toast(ok ? 'انتسخ أمر التثبيت. الصقه في PowerShell.' : 'ما قدرت أنسخ. حدد السطر وانسخه بنفسك.'); fx('burst', e.currentTarget); });
$('#bCopyUninst').addEventListener('click', async () => { const ok = await copyText(uninstallCmd()); toast(ok ? 'انتسخ أمر الإزالة.' : 'ما قدرت أنسخ.'); });
$('#bTryRun').addEventListener('click', () => { runnerOn = true; lsSet(RK, '2'); renderRunState(); $('#dRunner').close(); if (runItem) runId(runItem.id, $(`[data-run="${CSS.escape(runItem.id)}"]`) || $('#termRun')); else toast($('#dItem').open ? 'تمام. اضغط «ملف كبير بالمشغّل» مرة ثانية.' : 'تمام. جرّب زر «تشغيل» على أي أمر.'); });
$('#bRunCopy').addEventListener('click', () => { const i = runItem; $('#dRunner').close(); if (i) openCopy(i); });
$('#bRunSetup').addEventListener('click', () => { $('#dSet').close(); openRunner(null); });
$('#bRunToggle').addEventListener('click', () => { runnerOn = !runnerOn; lsSet(RK, runnerOn ? '2' : null); renderRunState(); });
$('#bBigUp').addEventListener('click', e => {
  const nm = $('#iName');
  if (!nm.value.trim()) { nm.reportValidity(); return; }
  if (!runnerV2()) { openRunner(null, !!lsGet(RK)); return; }
  launchUri(`adawati://upload/${dlgId}`);
  fx('burst', e.currentTarget);
  watchAssets();
  $('#fItem').requestSubmit();
  toast('اختر الملفات من نافذة المشغّل في ويندوز. التقدم يطلع هناك، والملف يطلع هنا أول ما يخلص.');
});
$('#bCopyParts').addEventListener('click', async () => { const ok = await copyText($('#pCmd').textContent); toast(ok ? 'انتسخ أمر الدمج.' : 'ما قدرت أنسخ.'); });
$('#bPartsRunner').addEventListener('click', () => { $('#dParts').close(); openRunner(null, !!lsGet(RK) && !runnerV2()); });
$('#lbPrev').addEventListener('click', () => lbGo(-1));
$('#lbNext').addEventListener('click', () => lbGo(1));
$('#dImg').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') lbGo(1); else if (e.key === 'ArrowRight') lbGo(-1); });
document.querySelectorAll('input[name=kind]').forEach(r => r.addEventListener('change', () => setKind(r.value)));
$('#q').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); renderList(); });
$('#sort').addEventListener('change', e => { sort = e.target.value; renderList(); });
document.addEventListener('keydown', e => {
  if (e.target.closest('input,textarea,select,dialog') || e.ctrlKey || e.metaKey || e.altKey) {
    if (e.key === 'Escape' && e.target === $('#q') && q) { $('#q').value = ''; q = ''; renderList(); }
    return;
  }
  if (e.key === '/') { e.preventDefault(); $('#q').focus(); }
  else if ((e.key === 'n' || e.key === 'ى') && owner) { e.preventDefault(); openItem(null); }
});
addEventListener('hashchange', () => { let h = 'all'; try { h = decodeURIComponent(location.hash.slice(1)) || 'all'; } catch (e) {} if (h !== cur) { cur = h; render(); } });
addEventListener('beforeunload', e => { if (saving) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('focus', async () => { if (!ready || Date.now() - lastAssetFetch < (token ? 5000 : 60000)) return; if (await fetchAssets()) renderList(); });
new ResizeObserver(() => fx('pill', $('#tabs'), $('#tabList [aria-pressed=true]'), true)).observe($('#tabs'));

/* ---------- البداية ---------- */
renderRunState();
fx('intro');
(async () => {
  try {
    await checkOwner();
    const d = await fetchData(); sections = d.sections; items = d.items;
    if (cur !== 'all' && !sections.some(s => s.id === cur)) cur = 'all';
    ready = true; render(); startTerm();
    if (await fetchAssets()) renderList();
  } catch (err) { $('#list').innerHTML = '<div class="empty"><h3>ما قدرت أحمّل الأدوات</h3><p>تأكد من الإنترنت وحدّث الصفحة.</p></div>'; }
})();
}
