{
const CFG={owner:'omarkik316-cyber',repo:'golden-bird',branch:'main',path:'data.json'};
const API=`https://api.github.com/repos/${CFG.owner}/${CFG.repo}`;
const TK='adawati_token';

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=u=>/^https:\/\//i.test(String(u||'').trim())?String(u).trim():'';
const newId=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
const ic=n=>`<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const KIND={cmd:'أمر',file:'برنامج / ملف',link:'رابط'};
const KICON={cmd:'term',file:'box',link:'link'};
const SHELL={ps:'PowerShell',cmd:'CMD'};
const SUGGEST=['برامج','أوامر وتويكات','مودات'];
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};

let token=lsGet(TK),sha=null,owner=false,ready=false;
let sections=[],items=[],cur=location.hash.slice(1)||'all',q='',sort='new';
let editId=null,editSec=null,runItem=null,askFn=null,undoDoc=null,tTimer=0,queue=Promise.resolve(),saving=0;

const state=(t)=>{const e=$('#state');e.textContent=t||'';e.style.display=t?'block':'none'};
function alertIn(t){state(t);setTimeout(()=>state(''),6000)}
const secName=id=>(sections.find(s=>s.id===id)||{}).name||'بدون قسم';
const sortedSecs=()=>[...sections].sort((a,b)=>(a.order??0)-(b.order??0)||(a.created||0)-(b.created||0));

/* ---------- GitHub storage ---------- */
const b64e=s=>{const b=new TextEncoder().encode(s);let x='';for(let i=0;i<b.length;i+=0x8000)x+=String.fromCharCode(...b.subarray(i,i+0x8000));return btoa(x)};
const b64d=s=>new TextDecoder().decode(Uint8Array.from(atob(String(s).replace(/\s/g,'')),c=>c.charCodeAt(0)));
const gh=(p,opt={})=>fetch(API+p,{...opt,cache:'no-store',headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',Authorization:'Bearer '+token,...(opt.body?{'Content-Type':'application/json'}:{})}});

function clean(data){
  const str=v=>typeof v==='string'?v.slice(0,20000):'';
  const S=[],I=[];
  for(const s of Array.isArray(data?.sections)?data.sections:[]){if(typeof s?.id!=='string'||!s.id)continue;S.push({id:s.id.slice(0,80),name:str(s.name).slice(0,60)||'قسم',order:+s.order||0,created:+s.created||0})}
  for(const i of Array.isArray(data?.items)?data.items:[]){
    if(typeof i?.id!=='string'||!i.id||!KIND[i.kind])continue;
    const d={id:i.id.slice(0,80),name:str(i.name).slice(0,120)||'بدون اسم',sec:str(i.sec),kind:i.kind,notes:str(i.notes),created:+i.created||0,updated:+i.updated||0};
    if(i.kind==='cmd'){d.shell=i.shell==='cmd'?'cmd':'ps';d.admin=!!i.admin;d.code=str(i.code)}else{d.url=str(i.url);if(i.kind==='file'){d.path=str(i.path);d.size=str(i.size);d.ver=str(i.ver)}}
    I.push(d);
  }
  return {sections:S,items:I};
}

async function fetchData(){
  if(token){
    const r=await gh(`/contents/${CFG.path}?ref=${CFG.branch}`);
    if(r.status===404){sha=null;return {sections:[],items:[]}}
    if(r.status===401){logout();alertIn('انتهت صلاحية المفتاح. ادخل من جديد.')}
    else if(r.ok){const j=await r.json();sha=j.sha;return clean(JSON.parse(b64d(j.content)))}
  }
  const r=await fetch(`${CFG.path}?t=${Date.now()}`,{cache:'no-store'});
  if(r.status===404)return {sections:[],items:[]};
  if(!r.ok)throw new Error('load');
  return clean(await r.json());
}

async function checkOwner(){
  if(!token){owner=false;return}
  try{const r=await gh('');if(!r.ok){owner=false;if(r.status===401)logout();return}const j=await r.json();owner=!!j.permissions?.push}catch(e){owner=false}
}

function commit(msg){
  saving++;setSaving();
  const job=queue.then(async()=>{
    const body={message:msg,branch:CFG.branch,content:b64e(JSON.stringify({app:'adawati',v:1,sections,items},null,2)+'\n')};
    if(sha)body.sha=sha;
    const r=await gh(`/contents/${CFG.path}`,{method:'PUT',body:JSON.stringify(body)});
    if(!r.ok){const e=new Error('save');e.status=r.status;throw e}
    sha=(await r.json()).content.sha;
  });
  queue=job.catch(()=>{});
  return job.then(()=>{saving--;setSaving()},async err=>{
    saving--;setSaving();
    alertIn(err.status===409||err.status===422?'الملف تغيّر من مكان ثاني. رجّعت آخر نسخة محفوظة، سوّ التعديل مرة ثانية.':err.status===401||err.status===403?'المفتاح ما يسمح بالحفظ. تأكد إن صلاحية Contents عليه Read and write.':'ما انحفظ. تأكد من الإنترنت وجرب مرة ثانية.');
    try{const d=await fetchData();sections=d.sections;items=d.items;render()}catch(e){}
    throw err;
  });
}
function setSaving(){const e=$('#saving');if(e)e.classList.toggle('hide',!saving)}

const upsert=(arr,id,obj)=>{const k=arr.findIndex(x=>x.id===id);const v={...obj,id};k<0?arr.push(v):arr[k]=v};
async function putItem(id,doc,msg){upsert(items,id,doc);render();await commit(msg||`حفظ: ${doc.name}`)}
async function delItem(id){const i=items.find(x=>x.id===id);items=items.filter(x=>x.id!==id);render();await commit(`حذف: ${i?.name||id}`)}
async function putSection(id,doc){upsert(sections,id,doc);render();await commit(`قسم: ${doc.name}`)}
async function delSection(id){const s=sections.find(x=>x.id===id);sections=sections.filter(x=>x.id!==id);render();await commit(`حذف قسم: ${s?.name||id}`)}

/* ---------- render ---------- */
function renderTabs(){
  const counts={};items.forEach(i=>counts[i.sec]=(counts[i.sec]||0)+1);
  const tab=(id,name,n)=>`<button type="button" data-tab="${esc(id)}" aria-pressed="${cur===id}"><span>${esc(name)}</span><span class="n">${n}</span></button>`;
  $('#tabs').innerHTML='<div class="hd">الأقسام</div>'+tab('all','الكل',items.length)+sortedSecs().map(s=>tab(s.id,s.name,counts[s.id]||0)).join('')+(ready&&owner?`<button type="button" class="add" data-addsec>${ic('plus')}قسم جديد</button>`:'');
  const inSec=owner&&cur!=='all'&&sections.some(s=>s.id===cur);
  $('#secTools').innerHTML=inSec?`<button type="button" data-editsec>${ic('edit')}تعديل القسم</button>`:'';
  $('#curT').innerHTML=esc(cur==='all'?'الكل':secName(cur))+`<span class="c">${cur==='all'?items.length:(counts[cur]||0)} عنصر</span>`;
}
function matches(i){
  if(cur!=='all'&&i.sec!==cur)return false;
  if(!q)return true;
  return [i.name,i.notes,i.code,i.url,i.path,i.size,i.ver,secName(i.sec),KIND[i.kind]].join(' ').toLowerCase().includes(q);
}
function metaLine(i){
  const bits=[];
  if(cur==='all')bits.push(esc(secName(i.sec)));
  if(i.kind==='file'){if(i.size)bits.push(`<bdi>${esc(i.size)}</bdi>`);if(i.ver)bits.push('إصدار <bdi>'+esc(i.ver)+'</bdi>');if(i.path)bits.push(`<code>${esc(i.path)}</code>`)}
  if(i.kind==='link'&&i.url)bits.push(`<code>${esc(i.url.replace(/^https?:\/\//,'').slice(0,60))}</code>`);
  if(i.notes)bits.push(esc(i.notes.split('\n')[0].slice(0,140)));
  return bits.join(' · ');
}
function actions(i){
  const a=[];
  if(i.kind==='cmd')a.push(`<button type="button" class="run" data-run="${esc(i.id)}">${ic('play')}تشغيل</button><button type="button" class="ic" data-copy="${esc(i.id)}">${ic('copy')}<span>نسخ</span></button>`);
  if(i.kind==='file'){const u=safeUrl(i.url);if(u)a.push(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic('down')}تحميل</a>`);if(i.path)a.push(`<button type="button" class="ic" data-copypath="${esc(i.id)}">${ic('copy')}<span>نسخ المسار</span></button>`)}
  if(i.kind==='link'){const u=safeUrl(i.url);if(u)a.push(`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${ic('out')}فتح</a>`)}
  if(owner)a.push(`<button type="button" class="ic" data-edit="${esc(i.id)}" aria-label="تعديل ${esc(i.name)}">${ic('edit')}</button>`);
  return a.join('');
}
function renderList(){
  const L=$('#list');
  if(!ready)return;
  if(!sections.length&&!items.length&&!owner){L.innerHTML='<div class="empty"><h3>ما فيه أدوات للحين</h3><p>صاحب الصفحة ما أضاف شي إلى الآن.</p></div>';return}
  if(!sections.length&&!items.length){
    L.innerHTML=`<div class="empty"><h3>رفّك فاضي</h3><p>ابدأ بالأقسام، بعدها أضف أي شي تبي ترجع له: أمر تستخدمه، برنامج حفظته، أو رابط. عندك نسخة من موقع claude.ai؟ استرجعها من «نسخة احتياطية».</p><div class="go"><button type="button" class="pri" data-suggest>${ic('plus')}أضف: ${SUGGEST.map(esc).join('، ')}</button><button type="button" data-addsec>قسم بنفسي</button></div>
    <div class="kinds3"><div><span class="ki" style="background:var(--accbg);color:var(--acc)">${ic('term')}</span><span><b>أمر</b>PowerShell أو CMD، تشوفه كامل وتنسخه بعد تأكيد.</span></div><div><span class="ki" style="background:var(--bluebg);color:var(--blue)">${ic('box')}</span><span><b>برنامج / ملف</b>رابط تحميله أو مكانه على الهارديسك، مع الحجم والإصدار.</span></div><div><span class="ki" style="background:var(--olivebg);color:var(--olive)">${ic('link')}</span><span><b>رابط</b>موقع أو صفحة تفتحها على طول.</span></div></div></div>`;return;
  }
  const list=items.filter(matches);
  const by={new:(a,b)=>(b.created||0)-(a.created||0),az:(a,b)=>String(a.name).localeCompare(String(b.name),'ar'),kind:(a,b)=>String(a.kind).localeCompare(b.kind)||String(a.name).localeCompare(String(b.name),'ar')};
  list.sort(by[sort]);
  if(!list.length){
    L.innerHTML=`<div class="empty"><h3>${q?'ما لقيت شي':'القسم فاضي'}</h3><p>${q?'جرب كلمة ثانية، أو امسح البحث وشوف الكل.':owner?'أضف أول عنصر في هذا القسم.':'ما فيه عناصر في هذا القسم.'}</p>${q||!owner?'':`<div class="go"><button type="button" class="pri" data-addhere>${ic('plus')}أضف عنصر</button></div>`}</div>`;return;
  }
  L.innerHTML=list.map(i=>{
    const k=KIND[i.kind]?i.kind:'link';
    const tag=k==='cmd'?(SHELL[i.shell]||'PowerShell'):KIND[k];
    const snip=k==='cmd'&&i.code?`<pre class="snip">${esc(i.code.split('\n').slice(0,3).join('\n'))}</pre>`:'';
    const meta=metaLine(i);
    return `<div class="row k-${k}"><span class="ki">${ic(KICON[k])}</span><div><div class="nm">${esc(i.name)}<span class="tag">${esc(tag)}</span>${k==='cmd'&&i.admin?`<span class="tag adm">${ic('shield')}مسؤول</span>`:''}</div>${meta?`<div class="meta">${meta}</div>`:''}</div><div class="acts">${actions(i)}</div>${snip}</div>`;
  }).join('');
}
function renderHead(){
  ['#bAdd','#bBackup'].forEach(s=>$(s).classList.toggle('hide',!owner));
  $('#viewOnly').classList.toggle('hide',owner||!ready);
  $('#bLogin').classList.toggle('hide',owner||!ready);
}
const render=()=>{renderHead();renderTabs();renderList()};

/* ---------- item dialog ---------- */
function setKind(k){document.querySelectorAll('input[name=kind]').forEach(r=>r.checked=r.value===k);$('#kCmd').classList.toggle('hide',k!=='cmd');$('#kFile').classList.toggle('hide',k!=='file');$('#kLink').classList.toggle('hide',k!=='link')}
function openItem(id,presetSec){
  if(!owner||!ready)return;
  if(!sections.length){openSec(null);return}
  editId=id;const i=items.find(x=>x.id===id)||{};
  $('#dItemT').textContent=id?'تعديل عنصر':'عنصر جديد';
  $('#iSec').innerHTML=sortedSecs().map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  $('#iSec').value=i.sec||presetSec||(cur!=='all'&&sections.some(s=>s.id===cur)?cur:sortedSecs()[0].id);
  $('#iName').value=i.name||'';$('#iShell').value=i.shell||'ps';$('#iAdmin').checked=!!i.admin;$('#iCode').value=i.code||'';
  $('#iFUrl').value=i.kind==='file'?i.url||'':'';$('#iPath').value=i.path||'';$('#iSize').value=i.size||'';$('#iVer').value=i.ver||'';
  $('#iUrl').value=i.kind==='link'?i.url||'':'';$('#iNotes').value=i.notes||'';
  setKind(i.kind||'cmd');$('#bDel').classList.toggle('hide',!id);
  $('#dItem').showModal();$('#iName').focus();
}
async function saveItem(e){
  e.preventDefault();
  const kind=document.querySelector('input[name=kind]:checked').value;
  const old=items.find(x=>x.id===editId);
  const doc={name:$('#iName').value.trim(),sec:$('#iSec').value,kind,notes:$('#iNotes').value.trim(),created:old?.created||Date.now(),updated:Date.now()};
  if(!doc.name)return;
  if(kind==='cmd'){doc.shell=$('#iShell').value;doc.admin=$('#iAdmin').checked;doc.code=$('#iCode').value}
  if(kind==='file'){doc.url=$('#iFUrl').value.trim();doc.path=$('#iPath').value.trim();doc.size=$('#iSize').value.trim();doc.ver=$('#iVer').value.trim()}
  if(kind==='link'){doc.url=$('#iUrl').value.trim()}
  if(doc.url&&!safeUrl(doc.url)){alertIn('الرابط لازم يبدأ بـ https://');return}
  $('#dItem').close();
  try{await putItem(editId||newId(),doc)}catch(err){}
}
function toast(msg,doc){undoDoc=doc;$('#tMsg').textContent=msg;$('#toast').classList.remove('hide');clearTimeout(tTimer);tTimer=setTimeout(()=>{$('#toast').classList.add('hide');undoDoc=null},6000)}

/* ---------- sections ---------- */
function openSec(id){
  if(!owner||!ready)return;
  editSec=id;const s=sections.find(x=>x.id===id);
  $('#dSecT').textContent=id?'تعديل القسم':'قسم جديد';$('#sName').value=s?.name||'';
  $('#bSecDel').classList.toggle('hide',!id);$('#sMsg').classList.add('hide');
  $('#dSec').showModal();$('#sName').focus();
}
async function saveSec(e){
  e.preventDefault();const name=$('#sName').value.trim();if(!name)return;
  const old=sections.find(x=>x.id===editSec);const id=editSec||newId();
  $('#dSec').close();if(!editSec)cur=id;
  try{await putSection(id,{name,order:old?.order??sections.length,created:old?.created||Date.now()})}catch(err){}
}
async function delSec(){
  const n=items.filter(i=>i.sec===editSec).length;
  if(n){const m=$('#sMsg');m.textContent=`القسم فيه ${n} عنصر. انقلها لقسم ثاني أو احذفها أول.`;m.classList.remove('hide');return}
  const id=editSec;$('#dSec').close();cur='all';
  try{await delSection(id)}catch(err){}
}
async function addSuggested(){
  SUGGEST.forEach((name,k)=>sections.push({id:newId(),name,order:k,created:Date.now()+k}));render();
  await commit('أقسام البداية');
}

/* ---------- run: confirm, then copy ---------- */
function openRun(id){
  runItem=items.find(x=>x.id===id);if(!runItem)return;
  const sh=SHELL[runItem.shell]||'PowerShell';
  $('#dRunT').textContent='تشغيل: '+runItem.name;
  $('#rWarn').innerHTML=ic('shield')+'<span></span>';
  $('#rWarn span').textContent=runItem.admin?`هذا الأمر يحتاج ${sh} بصلاحيات المسؤول ويغيّر في النظام. تأكد إنه الأمر اللي تبيه قبل تشغيله.`:`هذا الأمر يشتغل في ${sh}. راجعه قبل التشغيل.`;
  $('#rCode').textContent=runItem.code||'(ما فيه أمر محفوظ)';
  $('#rSteps').classList.add('hide');$('#bCopyRun').textContent='موافق، انسخ الأمر';$('#bCopyRun').disabled=!runItem.code;
  $('#dRun').showModal();
}
async function copyText(t){try{await navigator.clipboard.writeText(t);return true}catch(e){return false}}
async function doCopyRun(){
  const ok=await copyText(runItem.code);
  const ps=runItem.shell!=='cmd';
  const open=runItem.admin?`اضغط <kbd>Win</kbd> + <kbd>X</kbd> واختر <b>Terminal (Admin)</b> أو <b>PowerShell (Admin)</b>، ووافق على نافذة الصلاحيات.`:`اضغط <kbd>Win</kbd> + <kbd>R</kbd> واكتب <kbd>${ps?'powershell':'cmd'}</kbd> واضغط <kbd>Enter</kbd>.`;
  $('#rSteps').innerHTML=(ok?'<li>انتسخ الأمر.</li>':'<li>ما قدرت أنسخ تلقائياً. حدد الأمر فوق وانسخه بـ <kbd>Ctrl</kbd> + <kbd>C</kbd>.</li>')+`<li>${open}</li>${!ps&&runItem.admin?'<li>إذا فتح PowerShell، اكتب <kbd>cmd</kbd> واضغط <kbd>Enter</kbd>.</li>':''}<li>الصق بـ <kbd>Ctrl</kbd> + <kbd>V</kbd> أو كلك يمين، واضغط <kbd>Enter</kbd>.</li>`;
  $('#rSteps').classList.remove('hide');$('#bCopyRun').textContent=ok?'انتسخ ✓':'انسخ مرة ثانية';
}
function ask(title,msg,fn){$('#dAskT').textContent=title;$('#aMsg').textContent=msg;askFn=fn;$('#dAsk').showModal()}

/* ---------- backup ---------- */
function doExport(){
  const d=new Date();const day=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const url=URL.createObjectURL(new Blob([JSON.stringify({app:'adawati',v:1,sections,items},null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=`adawati-backup-${day}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
async function doImport(file){
  const m=$('#bkMsg');m.classList.remove('hide');
  let raw;try{raw=JSON.parse(await file.text())}catch(e){m.textContent='الملف مو نسخة صالحة.';return}
  if(raw?.app!=='adawati'){m.textContent='الملف مو نسخة من «أدواتي».';return}
  const data=clean(raw);
  ask('استرجاع النسخة؟',`بيضيف ${data.sections.length} قسم و${data.items.length} عنصر. العناصر اللي لها نفس المعرّف بتتحدّث.`,async()=>{
    data.sections.forEach(s=>upsert(sections,s.id,s));data.items.forEach(i=>upsert(items,i.id,i));render();
    try{await commit('استرجاع نسخة احتياطية');m.textContent='تم الاسترجاع.'}catch(e){m.textContent='ما انحفظ الاسترجاع.'}
  });
}

/* ---------- owner login ---------- */
async function doLogin(e){
  e.preventDefault();const v=$('#lTok').value.trim();const m=$('#lMsg');
  if(!v)return;token=v;m.classList.remove('hide');m.textContent='أتحقق…';
  await checkOwner();
  if(!owner){token=null;m.textContent='هذا المفتاح ما يقدر يكتب في المستودع. تأكد إنه على مستودع golden-bird وصلاحية Contents عليها Read and write.';return}
  lsSet(TK,v);$('#dLogin').close();$('#lTok').value='';
  try{const d=await fetchData();sections=d.sections;items=d.items}catch(err){}
  render();
}
function logout(){token=null;owner=false;sha=null;lsSet(TK,null);render()}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.matches('[data-close]')){t.closest('dialog').close();return}
  if(t.dataset.tab){cur=t.dataset.tab;history.replaceState(null,'',cur==='all'?location.pathname:'#'+cur);render();return}
  if(t.matches('[data-addsec]')){openSec(null);return}
  if(t.matches('[data-editsec]')){openSec(cur);return}
  if(t.matches('[data-suggest]')){t.disabled=true;try{await addSuggested()}catch(err){}return}
  if(t.matches('[data-addhere]')){openItem(null,cur);return}
  if(t.dataset.run){openRun(t.dataset.run);return}
  const flash=(el,txt,back)=>{const s=el.querySelector('span');if(!s)return;s.textContent=txt;setTimeout(()=>s.textContent=back,1600)};
  if(t.dataset.copy){const i=items.find(x=>x.id===t.dataset.copy);const ok=await copyText(i?.code||'');flash(t,ok?'انتسخ ✓':'ما انتسخ','نسخ');return}
  if(t.dataset.copypath){const i=items.find(x=>x.id===t.dataset.copypath);const ok=await copyText(i?.path||'');flash(t,ok?'انتسخ ✓':'ما انتسخ','نسخ المسار');return}
  if(t.dataset.edit){openItem(t.dataset.edit);return}
});
$('#bAdd').addEventListener('click',()=>openItem(null));
$('#bBackup').addEventListener('click',()=>{if(!owner)return;$('#bkMsg').classList.add('hide');$('#dBk').showModal()});
$('#bLogin').addEventListener('click',()=>{$('#lMsg').classList.add('hide');$('#dLogin').showModal();$('#lTok').focus()});
$('#bLogout').addEventListener('click',()=>{$('#dBk').close();logout()});
$('#fLogin').addEventListener('submit',doLogin);
$('#bExport').addEventListener('click',doExport);
$('#fImport').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)doImport(f)});
$('#fItem').addEventListener('submit',saveItem);
$('#fSec').addEventListener('submit',saveSec);
$('#bSecDel').addEventListener('click',delSec);
$('#bDel').addEventListener('click',async()=>{const id=editId;const i=items.find(x=>x.id===id);if(!i)return;$('#dItem').close();const {id:_,...doc}=i;try{await delItem(id);toast(`انحذف «${i.name}».`,{id,doc})}catch(err){}});
$('#tUndo').addEventListener('click',async()=>{const u=undoDoc;undoDoc=null;$('#toast').classList.add('hide');if(u){try{await putItem(u.id,u.doc,`رجوع: ${u.doc.name}`)}catch(err){}}});
$('#aYes').addEventListener('click',async()=>{$('#dAsk').close();const f=askFn;askFn=null;if(f)await f()});
$('#bCopyRun').addEventListener('click',doCopyRun);
document.querySelectorAll('input[name=kind]').forEach(r=>r.addEventListener('change',()=>setKind(r.value)));
$('#q').addEventListener('input',e=>{q=e.target.value.trim().toLowerCase();renderList()});
$('#sort').addEventListener('change',e=>{sort=e.target.value;renderList()});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.target.closest('input,textarea,select,dialog')){e.preventDefault();$('#q').focus()}else if(e.key==='Escape'&&e.target===$('#q')&&q){$('#q').value='';q='';renderList()}});
addEventListener('beforeunload',e=>{if(saving){e.preventDefault();e.returnValue=''}});

/* ---------- start ---------- */
(async()=>{
  try{
    await checkOwner();
    const d=await fetchData();sections=d.sections;items=d.items;
    if(cur!=='all'&&!sections.some(s=>s.id===cur))cur='all';
    ready=true;render();
  }catch(err){$('#list').innerHTML='<div class="empty"><h3>ما قدرت أحمّل الأدوات</h3><p>تأكد من الإنترنت وحدّث الصفحة.</p></div>'}
})();
}
