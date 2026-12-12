/* Timeline Builder v1.3 (2026-12-12): multi-step Undo/Redo + History (kept through reloads), per-unit minutes, snapping
   A question-led year timeline for teachers. Ohio room types and age spans, Ohio / Extended / Early Learning / SEL standards.
   Timelines save in this browser, and to the Timeline sheet (connect/timeline-connect.gs) when config.js has an api link. */
(function(){
'use strict';
var CFG=window.TB_CONFIG||{};
var $=function(id){return document.getElementById(id)};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function uid(p){return (p||'')+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function clone(o){return JSON.parse(JSON.stringify(o))}
function fmtMin(m){m=Math.round(m||0);if(m<60)return m+' min';var h=Math.floor(m/60),r=m%60;return h+' hr'+(r?' '+r+' min':'')}
function plural(n,w){return n+' '+w+(n===1?'':'s')}

/* ---------------- dates ---------------- */
function iso(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function pd(s){var a=String(s).split('-');return new Date(+a[0],+a[1]-1,+a[2])}
function addD(d,n){var x=new Date(d);x.setDate(x.getDate()+n);return x}
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function nice(s){if(!s)return '';var d=pd(s);return DOW[d.getDay()]+' '+MON[d.getMonth()]+' '+d.getDate()}
function nthDow(y,m,dow,n){var d=new Date(y,m,1),c=0;while(true){if(d.getDay()===dow&&++c===n)return d;d=addD(d,1)}}
function lastDow(y,m,dow){var d=new Date(y,m+1,0);while(d.getDay()!==dow)d=addD(d,-1);return d}
function breaksFor(start,end){var s=pd(start),e=pd(end),out=[];
  for(var y=s.getFullYear()-1;y<=e.getFullYear();y++){
    var thx=nthDow(y,10,4,4),sb=lastDow(y,2,1);
    [['Labor Day',nthDow(y,8,1,1),0],['Thanksgiving break',addD(thx,-1),3],['Winter break',new Date(y,11,22),12],
     ['MLK Day',nthDow(y,0,1,3),0],['Presidents Day',nthDow(y,1,1,3),0],['Spring break (check your district)',sb,5],['Memorial Day',lastDow(y,4,1),0]]
    .forEach(function(b){var f=b[1],t=addD(f,Math.max(0,b[2]-1));if(t>=s&&f<=e)out.push({label:b[0],from:iso(f),to:iso(t),on:true})})}
  out.sort(function(a,b){return a.from<b.from?-1:1});return out}
function schoolDays(tl){var off={};(tl.off||[]).forEach(function(b){if(b.on===false)return;var d=pd(b.from),t=pd(b.to||b.from);while(d<=t){off[iso(d)]=1;d=addD(d,1)}});
  var out=[],d=pd(tl.start),e=pd(tl.end),g=0;if(!(d<=e))return out;
  while(d<=e&&g<800){if(tl.days.indexOf(d.getDay())>=0&&!off[iso(d)])out.push(iso(d));d=addD(d,1);g++}return out}
function defaultDates(){var t=new Date(),y=t.getFullYear(),m=t.getMonth();
  var nextMon=addD(t,((8-t.getDay())%7)||7);
  if(m>=5&&m<=7)return {start:iso(new Date(y,7,19)),end:iso(new Date(y+1,4,27))};
  return {start:iso(nextMon),end:iso(new Date(m>=8?y+1:y,4,27))}}
function nextYearDates(){var t=new Date(),y=t.getFullYear()+(t.getMonth()>=5?1:0);return {start:iso(new Date(y,7,19)),end:iso(new Date(y+1,4,27))}}

/* ---------------- Ohio room types (OAC 3301-51-09 (I)(2)) ---------------- */
var RULE_URL='https://codes.ohio.gov/ohio-administrative-code/rule-3301-51-09';
var ROOMS=[
 {id:'gen',name:'General education',kind:'gen',about:'Ohio sets no age-span limit for general education classes. Templates cover single grades and 2 to 3 grade split classes.',sets:['O','S']},
 {id:'pk',name:'Preschool',kind:'pk',about:'Ages 3 to 5, including preschool special education. Uses Ohio\'s Early Learning and Development Standards (2022).',sets:['P']},
 {id:'multi',name:'Multi-category (cross-categorical)',mo:60,cap:'Up to 16 students per period (24 at high school).',sets:['O','E','S']},
 {id:'id',name:'Intellectual disabilities',mo:60,cap:'Up to 12 students per period (16 at senior high). Caseload 16 (24 at high school).',sets:['E','S']},
 {id:'sld',name:'Specific learning disabilities',mo:60,cap:'Up to 12 students per period. Caseload 16 (24 at high school).',sets:['O','S']},
 {id:'md',name:'Multiple disabilities',mo:60,cap:'Up to 8 students. At least one full-time paraprofessional per class.',sets:['E','S']},
 {id:'asd',name:'Autism, deaf-blindness, TBI',mo:60,cap:'Up to 6 students. At least one full-time paraprofessional per class.',sets:['E','S']},
 {id:'ed',name:'Emotional disturbance',mo:48,cap:'Up to 10 students per period (caseload 12). A classroom management and crisis plan on file, or a full-time paraprofessional.',sets:['O','S']},
 {id:'hi',name:'Hearing, visual, orthopedic, other health',mo:48,cap:'Up to 8 students per period (caseload 10).',sets:['O','S']}
];
function room(id){return ROOMS.filter(function(r){return r.id===id})[0]||ROOMS[0]}
var GN=['K','1','2','3','4','5','6','7','8','9','10','11','12','18-21'];
function gName(i){return i===13?'ages 18-21':(i===0?'K':String(i))}
function spanLabel(c){if(!c)return '';
  if(c.pk)return c.lo===c.hi?'Age '+c.lo+' (preschool)':'Ages '+c.lo+'-'+c.hi+' (preschool)';
  if(c.lo===c.hi)return c.lo===13?'Ages 18-21 (transition)':(c.lo===0?'Kindergarten':'Grade '+c.lo);
  if(c.hi===13)return 'Grade '+gName(c.lo)+' to ages 18-21';
  return 'Grades '+gName(c.lo)+'-'+gName(c.hi)}
function ageText(c){if(c.pk)return 'ages '+c.lo+'-'+(c.hi+1);var a=c.lo+5,b=c.hi===13?21:c.hi+6;return 'about ages '+a+'-'+b}
function combos(r){var out=[];
  if(r.kind==='pk'){[[3,5],[3,4],[4,5],[3,3],[4,4],[5,5]].forEach(function(x){out.push({pk:1,lo:x[0],hi:x[1]})});return out}
  var L=r.kind==='gen'?3:r.mo/12,top=r.kind==='gen'?12:13;
  for(var len=1;len<=L;len++)for(var lo=0;lo+len-1<=top;lo++)out.push({lo:lo,hi:lo+len-1});return out}
function comboGroups(cs,fn){var g={},order=[];cs.forEach(function(c,i){var n=c.hi-c.lo+1,k=c.pk?(n===1?'One age':n+' ages'):(n===1?'One grade':n+' grade levels');if(!g[k]){g[k]=[];order.push(k)}g[k].push(fn(c,i))});
  return order.map(function(k){return '<div class="meta" style="margin:8px 0 3px">'+k+'</div><div class="combos">'+g[k].join('')+'</div>'}).join('')}
function bandOf(c){if(!c||c.pk)return 'PK';var b=function(i){return i<=2?'K-2':i<=5?'3-5':i<=8?'6-8':'9-12'},x=b(c.lo),y=b(c.hi);return x===y?x:x+', '+y}

/* ---------------- standards ---------------- */
var SETS={O:'Ohio Learning Standards',E:'Ohio Extended Standards',P:'Early Learning (preschool)',S:'SEL Standards'};
var TYPEKEY={Ohio:'O',Extended:'E','Early Learning':'P',SEL:'S'};
var SUBJ=['English Language Arts','Math','Science','Social Studies','Social-Emotional Learning'];
var PKSUBJ=['Approaches to Learning','Cognitive Development','Creative Development','Language and Literacy','Mathematics','Physical Development and Wellness','Science','Social and Emotional Development','Social Studies'];
var SHORT={'English Language Arts':'ELA','Social-Emotional Learning':'SEL','Approaches to Learning':'Approaches','Cognitive Development':'Cognitive','Creative Development':'Creative','Language and Literacy':'Language & Literacy','Physical Development and Wellness':'Physical & Wellness','Social and Emotional Development':'Social-Emotional'};
var DN={RL:'Reading: Literature',RI:'Reading: Informational Text',RF:'Reading: Foundational Skills',W:'Writing',SL:'Speaking and Listening',L:'Language',
  CC:'Counting and Cardinality',OA:'Operations and Algebraic Thinking',NBT:'Number and Operations in Base Ten',NF:'Fractions',MD:'Measurement and Data',G:'Geometry',
  RP:'Ratios and Proportions',NS:'The Number System',EE:'Expressions and Equations',F:'Functions',SP:'Statistics and Probability',N:'Number and Quantity',A:'Algebra',S:'Statistics and Probability',M:'Modeling',
  ESS:'Earth and Space Science',LS:'Life Science',PS:'Physical Science',ECON:'Economics',HS:'History',GEO:'Geography',GOV:'Government',SS:'Social Studies'};
var SELN={A:'Self-Awareness',B:'Self-Management',C:'Social Awareness',D:'Relationship Skills',E:'Responsible Decision-Making'};
var STD=null,STDP=null;
function loadStd(){return STDP||(STDP=fetch('data/standards.json').then(function(r){return r.json()}).then(function(d){STD=d;return d}).catch(function(){STD={rows:[],links:[]};return STD}))}
function gIdx(g){if(g==='K')return [0];if(/^\d+$/.test(g))return [+g];
  var M={'HS':[9,10,11,12,13],'9-10':[9,10],'11-12':[11,12,13],'K-2':[0,1,2],'3-5':[3,4,5],'6-8':[6,7,8],'9-12':[9,10,11,12,13]};return M[g]||[]}
function inSpan(r,c){if(c.pk)return r[3]==='PK';if(r[3]==='PK')return false;return gIdx(r[3]).some(function(i){return i>=c.lo&&i<=c.hi})}
function stdKey(r){return TYPEKEY[r[1]]+':'+r[0]}
function stdsFor(c,sets,subject){if(!STD)return [];return STD.rows.filter(function(r){return sets.indexOf(TYPEKEY[r[1]])>=0&&(!subject||r[2]===subject)&&inSpan(r,c)})}
function domOf(r){var c=r[0];if(r[1]==='SEL')return c[0];if(r[1]==='Early Learning')return c;
  var tk=c.split('.').filter(function(x){return /^[A-Z]{1,5}$/.test(x)&&x!=='K'});return tk[0]||c}
function domName(r){var d=domOf(r);if(r[1]==='SEL')return SELN[d]||d;if(r[1]==='Early Learning')return r[4]||d;return DN[d]||d}
function findStd(key){if(!STD)return null;var t=key.slice(0,1),c=key.slice(2);for(var i=0;i<STD.rows.length;i++){var r=STD.rows[i];if(r[0]===c&&TYPEKEY[r[1]]===t)return r}return null}
function chipCls(key){var t=key[0];return t==='E'?'chip ext':t==='S'?'chip sel':t==='P'?'chip el':'chip'}
function chipTxt(key){var t=key[0];return (t==='E'?'Ext ':t==='S'?'SEL ':'')+key.slice(2)}

/* ---------------- storage ---------------- */
var KEY='tb:v1';
function lsGet(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
var DB=lsGet(KEY,null)||{timelines:[],templates:[],rooms:[],me:{},prefs:{}};
DB.timelines=DB.timelines||[];DB.templates=DB.templates||[];DB.rooms=DB.rooms||[];DB.me=DB.me||{};DB.prefs=DB.prefs||{};
if(!DB.me.code)DB.me.code=uid('u').slice(0,14);
function api(){return DB.prefs.api||CFG.api||''}
function plannerUrl(){return DB.prefs.plannerUrl||CFG.plannerUrl||'https://cap136.github.io/LessonPlanner/'}
var dirty={},syncT=null;
function persist(){lsSet(KEY,DB)}
function saved(t){$('saved').textContent=t||''}
function touch(tl){tl.updated=new Date().toISOString();persist();if(!api()){saved('Saved in this browser');return}
  dirty[tl.id]=1;saved('Saving…');clearTimeout(syncT);syncT=setTimeout(flush,1200)}
function flush(){var ids=Object.keys(dirty);dirty={};if(!ids.length)return;
  Promise.all(ids.map(function(id){var tl=DB.timelines.filter(function(t){return t.id===id})[0];if(!tl)return null;
    return tl.shared?remote('roomSave',[tl.shared,DB.me.code,DB.me.name||'',tl]):remote('saveTimeline',[DB.me.code,tl])}))
  .then(function(){saved('Saved to the sheet')},function(e){saved('Saved here only ('+e.message+')');ids.forEach(function(i){dirty[i]=1})})}
function savePrefs(){persist();if(api())remote('savePrefs',[DB.me.code,DB.me.name||'',{plannerUrl:DB.prefs.plannerUrl||'',templates:DB.templates,rooms:DB.rooms}]).catch(function(){})}
function remote(fn,args){var u=api();if(!u)return Promise.reject(new Error('No sheet connected'));
  return fetch(u,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({fn:fn,args:args||[]})})
  .then(function(r){return r.json()}).then(function(j){if(!j.ok)throw new Error(j.error||'Request failed');return j.result})}
function pullAll(){if(!api())return Promise.resolve();saved('Getting your timelines…');
  return remote('pull',[DB.me.code]).then(function(d){
    var byId={};DB.timelines.forEach(function(t){byId[t.id]=t});
    (d.timelines||[]).forEach(function(t){var m=byId[t.id];if(!m||(t.updated||'')>(m.updated||'')){if(m)DB.timelines.splice(DB.timelines.indexOf(m),1,t);else DB.timelines.push(t)}});
    if(d.prefs){if(d.prefs.templates&&d.prefs.templates.length>=DB.templates.length)DB.templates=d.prefs.templates;if(d.prefs.rooms)mergeRooms(d.prefs.rooms);if(d.prefs.plannerUrl)DB.prefs.plannerUrl=d.prefs.plannerUrl}
    if(d.name&&!DB.me.name)DB.me.name=d.name;persist();saved('Up to date')},function(e){saved('Offline: saved in this browser')})}
function mergeRooms(list){list.forEach(function(r){if(!DB.rooms.some(function(x){return x.join===r.join}))DB.rooms.push(r)})}

/* ---------------- toast + undo ---------------- */
/* history: undo / redo many steps per timeline, kept in this browser so it lasts through a reload */
var HIST={},REDO={},HMAX=60;
function hLoad(id){if(!HIST[id]){HIST[id]=lsGet('tb:h:'+id,[]);REDO[id]=lsGet('tb:r:'+id,[])}return HIST[id]}
function hSave(id){var h=HIST[id]||[],r=REDO[id]||[];
  while(true){try{localStorage.setItem('tb:h:'+id,JSON.stringify(h));localStorage.setItem('tb:r:'+id,JSON.stringify(r));break}catch(e){if(!h.length&&!r.length)break;if(r.length>h.length)r.shift();else h.shift()}}}
function snap(tl,label){var h=hLoad(tl.id);h.push({data:JSON.stringify(tl),label:label||'Change',at:Date.now()});if(h.length>HMAX)h.shift();REDO[tl.id]=[];hSave(tl.id);updUndo()}
function labelLast(msg){if(!TL)return;var h=hLoad(TL.id),x=h[h.length-1];if(x&&x.label==='Change'&&Date.now()-x.at<3000){x.label=msg;hSave(TL.id)}}
function restoreTl(id,data){var i=DB.timelines.findIndex(function(t){return t.id===id});if(i<0)return false;DB.timelines[i]=JSON.parse(data);touch(DB.timelines[i]);closeFloat();if(VIEW.tl===id)drawTimeline();return true}
function undo(n){if(!TL||VIEW.v!=='tl')return toast('Open a timeline to undo');var id=TL.id,h=hLoad(id),r=REDO[id],last=null,cur=JSON.stringify(TL),k=0;n=n||1;
  while(k<n&&h.length){last=h.pop();r.push({data:cur,label:last.label,at:last.at});cur=last.data;k++}
  if(!last)return toast('Nothing to undo');hSave(id);restoreTl(id,cur);toast(k>1?'Undid '+k+' steps':'Undid: '+last.label)}
function redo(n){if(!TL||VIEW.v!=='tl')return;var id=TL.id,h=hLoad(id),r=REDO[id]||[],last=null,cur=JSON.stringify(TL),k=0;n=n||1;
  while(k<n&&r.length){last=r.pop();h.push({data:cur,label:last.label,at:last.at});cur=last.data;k++}
  if(!last)return toast('Nothing to redo');hSave(id);restoreTl(id,cur);toast(k>1?'Redid '+k+' steps':'Redid: '+last.label)}
function ago(t){var s=Math.round((Date.now()-t)/1000);if(s<60)return 'just now';var m=Math.round(s/60);if(m<60)return m+' min ago';var hh=Math.floor(m/60);if(hh<24)return fmtMin(m)+' ago';return new Date(t).toLocaleDateString()}
function updUndo(){if(!TL)return;var h=hLoad(TL.id),r=REDO[TL.id]||[],u=$('tUndo'),re=$('tRedo'),hi=$('tHist');
  if(u){u.disabled=!h.length;u.title=h.length?'Undo: '+h[h.length-1].label:'Nothing to undo'}
  if(re){re.disabled=!r.length;re.title=r.length?'Redo: '+r[r.length-1].label:'Nothing to redo'}
  if(hi)hi.textContent='History ('+h.length+')'}
function historyBox(){var h=hLoad(TL.id),r=REDO[TL.id]||[];
  var rows=h.map(function(x,i){return {x:x,steps:h.length-i}}).reverse();
  var o=overlay('<div class="bar" style="justify-content:space-between"><h2>History</h2><button data-x>Done</button></div>'+
    '<p class="meta">Your last '+HMAX+' changes to this timeline, newest first. Tap Undo back to here to undo that change and everything after it. You can redo it after.</p>'+
    '<div class="bar"><button id="hU"'+(h.length?'':' disabled')+'>Undo</button><button id="hR"'+(r.length?'':' disabled')+'>Redo'+(r.length?' ('+r.length+')':'')+'</button></div>'+
    (rows.length?'<table class="tbl"><tr><th>Change</th><th>When</th><th></th></tr><tr><td><b>Now</b></td><td class="meta">current</td><td></td></tr>'+rows.map(function(o){
      return '<tr><td>'+esc(o.x.label)+'</td><td class="meta">'+esc(ago(o.x.at))+'</td><td><button class="link" data-back="'+o.steps+'">Undo back to here</button></td></tr>'}).join('')+'</table>':'<p class="empty">No changes yet.</p>')+
    (h.length?'<div class="bar" style="margin-top:10px"><button class="link" id="hClr">Clear history</button></div>':''));
  $('hU').onclick=function(){o.remove();undo();historyBox()};$('hR').onclick=function(){o.remove();redo();historyBox()};
  [].forEach.call(o.querySelectorAll('[data-back]'),function(b){b.onclick=function(){o.remove();undo(+b.dataset.back)}});
  var c=$('hClr');if(c)c.onclick=function(){HIST[TL.id]=[];REDO[TL.id]=[];hSave(TL.id);updUndo();o.remove();toast('History cleared')}}
var toastT;
function toast(msg,canUndo){var t=$('toast');t.innerHTML='<span>'+esc(msg)+'</span>'+(canUndo?'<button type="button">Undo</button>':'');t.className='show';
  if(canUndo){labelLast(msg);t.querySelector('button').onclick=function(){t.className='';undo()}}clearTimeout(toastT);toastT=setTimeout(function(){t.className=''},canUndo?6000:2500)}

/* ---------------- views ---------------- */
var VIEW={v:'home',tl:null};
function go(v,extra){VIEW={v:v,tl:extra&&extra.tl||null,room:extra&&extra.room||null};closeFloat();
  [].forEach.call(document.querySelectorAll('#nav button'),function(b){b.classList.toggle('on',b.dataset.v===v)});
  var m=$('main');m.innerHTML='';window.scrollTo(0,0);
  if(v==='home')drawHome();else if(v==='new')drawNew(extra);else if(v==='rooms')drawRooms();else if(v==='shared')drawShared();else if(v==='tl')drawTimeline();else if(v==='room')drawRoom()}

/* ---- home ---- */
function miniBars(tl){var days=schoolDays(tl).length||1,lanes=tl.lanes.slice(0,4),h='';
  lanes.forEach(function(l,li){tl.blocks.filter(function(b){return b.lane===l.id}).forEach(function(b){
    h+='<i style="left:'+(b.start/days*100)+'%;width:'+Math.max(1,b.len/days*100-0.6)+'%;top:'+(2+li*8.5)+'px;background:'+esc(b.color||l.color)+'"></i>'})});return h}
function drawHome(){var m=$('main'),mine=DB.timelines.filter(function(t){return !t.shared});
  var h='<div class="bar"><h2 class="grow" style="font-size:24px">My timelines</h2><button class="pri" data-go="new">New timeline</button></div>';
  if(!mine.length)h+='<div class="sec"><h2>Start your first timeline</h2><p>Answer a few questions about your room, ages, standards and school year. You get a draft timeline of units you can drag, rename, stretch, park or delete.</p><div class="bar"><button class="pri" data-go="new">Answer the questions</button><button data-go="rooms">Browse room types</button></div></div>';
  h+='<div class="grid">'+mine.slice().sort(function(a,b){return (b.updated||'')>(a.updated||'')?1:-1}).map(card).join('')+'</div>';
  if(DB.templates.length){h+='<h2 style="font-size:20px;margin:22px 0 10px">My templates</h2><div class="grid">'+DB.templates.map(function(t){
    return '<div class="card"><h3>'+esc(t.name)+'</h3><div class="meta">'+esc(room(t.room).name+' · '+spanLabel(t.span))+' · '+plural(t.blocks.length,'unit')+'</div>'+
    '<div class="bar" style="margin:10px 0 0"><button class="alt" data-usetpl="'+t.id+'">Use it</button><button class="link" data-deltpl="'+t.id+'">Remove</button></div></div>'}).join('')+'</div>'}
  m.innerHTML=h;wireGo(m);
  [].forEach.call(m.querySelectorAll('[data-open]'),function(b){b.onclick=function(){go('tl',{tl:b.dataset.open})}});
  [].forEach.call(m.querySelectorAll('[data-dup]'),function(b){b.onclick=function(){var t=getTl(b.dataset.dup),c=clone(t);c.id=uid('t');c.name=t.name+' (copy)';c.shared='';DB.timelines.push(c);touch(c);drawHome();toast('Copied')}});
  [].forEach.call(m.querySelectorAll('[data-del]'),function(b){b.onclick=function(){var t=getTl(b.dataset.del);delTl(t)}});
  [].forEach.call(m.querySelectorAll('[data-usetpl]'),function(b){b.onclick=function(){useTemplate(DB.templates.filter(function(t){return t.id===b.dataset.usetpl})[0])}});
  [].forEach.call(m.querySelectorAll('[data-deltpl]'),function(b){b.onclick=function(){DB.templates=DB.templates.filter(function(t){return t.id!==b.dataset.deltpl});savePrefs();drawHome();toast('Template removed')}})}
function card(t){var r=room(t.room),days=schoolDays(t).length;
  return '<div class="card tl-card"><h3>'+esc(t.name)+'</h3><div class="meta">'+esc(r.name+' · '+spanLabel(t.span))+'</div><div class="mini">'+miniBars(t)+'</div>'+
   '<div class="meta">'+esc(nice(t.start)+' to '+nice(t.end))+' · '+plural(days,'school day')+' · '+plural(t.blocks.length,'unit')+'</div>'+
   '<div class="bar" style="margin:10px 0 0"><button class="pri" data-open="'+t.id+'">Open</button><button data-dup="'+t.id+'">Copy</button><button class="link" data-del="'+t.id+'">Delete</button></div></div>'}
function wireGo(el){[].forEach.call(el.querySelectorAll('[data-go]'),function(b){b.onclick=function(){go(b.dataset.go)}})}
function getTl(id){return DB.timelines.filter(function(t){return t.id===id})[0]}
function delTl(t){var i=DB.timelines.indexOf(t);if(i<0)return;DB.timelines.splice(i,1);persist();
  if(api()&&!t.shared)remote('deleteTimeline',[DB.me.code,t.id]).catch(function(){});
  go('home');var tt=$('toast');tt.innerHTML='<span>Deleted '+esc(t.name)+'</span><button type="button">Undo</button>';tt.className='show';
  tt.querySelector('button').onclick=function(){DB.timelines.splice(i,0,t);touch(t);tt.className='';go('home')};clearTimeout(toastT);toastT=setTimeout(function(){tt.className=''},7000)}

/* ---- room types browser ---- */
function drawRooms(){var m=$('main');
  var h='<div class="sec"><h2>Room types and age spans</h2><p class="meta">Every starting template below follows Ohio\'s limits. Special education classes are capped by the age range of the students in one instructional period: 60 months for most categories, 48 months for emotional disturbance and for hearing, visual, orthopedic and other health impairments (<a href="'+RULE_URL+'" target="_blank" rel="noopener">OAC 3301-51-09</a>). Grade spans here are a starting point, since the rule counts months between birthdates. Check your real students with the age span checker in New timeline.</p></div>';
  ROOMS.forEach(function(r){var cs=combos(r);
    h+='<div class="sec"><div class="bar" style="margin:0"><h2 class="grow">'+esc(r.name)+'</h2><span class="meta">'+plural(cs.length,'template')+'</span></div>'+
    '<p class="meta" style="margin:4px 0 8px">'+esc(r.kind?r.about:'Age span up to '+r.mo+' months ('+(r.mo/12)+' years). '+r.cap)+'</p>'+
    comboGroups(cs,function(c,i){return '<button data-r="'+r.id+'" data-c="'+i+'" title="'+esc(ageText(c))+'">'+esc(spanLabel(c))+'</button>'})+'</div>'});
  m.innerHTML=h;
  [].forEach.call(m.querySelectorAll('[data-r]'),function(b){b.onclick=function(){var r=room(b.dataset.r);go('new',{room:r.id,combo:combos(r)[+b.dataset.c]})}})}

/* ---- new timeline (the questions) ---- */
var W=null;
function freshW(pre){var d=defaultDates(),r=room(pre&&pre.room||'gen');
  var w={room:r.id,combo:pre&&pre.combo||null,sets:r.sets.slice(),subjects:[],custom:[],start:d.start,end:d.end,days:[1,2,3,4,5],off:breaksFor(d.start,d.end),unit:'fit',minutes:45,name:'',blank:false,tpl:pre&&pre.tpl||null};
  w.subjects=defaultSubjects(w);return w}
function defaultSubjects(w){var r=room(w.room);return r.kind==='pk'?PKSUBJ.slice():SUBJ.filter(function(s){return s!=='Social-Emotional Learning'||w.sets.indexOf('S')>=0})}
function drawNew(pre){if(!W||pre)W=freshW(pre);loadStd().then(renderNew)}
function renderNew(){var m=$('main'),r=room(W.room),cs=combos(r);
  if(W.combo&&!cs.some(function(c){return c.lo===W.combo.lo&&c.hi===W.combo.hi&&!!c.pk===!!W.combo.pk}))W.combo=null;
  var h='';
  if(W.tpl)h+='<div class="sec" style="background:#fff4c7"><b>Starting from your template "'+esc(W.tpl.name)+'".</b> <span class="meta">Its units, lanes and standards come along. Pick the dates for this copy below.</span> <button class="link" id="noTpl">Start fresh instead</button></div>';
  h+=stepBox(1,'What kind of room is it?','<div class="picks">'+ROOMS.map(function(x){return '<button class="pick'+(x.id===W.room?' on':'')+'" data-room="'+x.id+'"><b>'+esc(x.name)+'</b><small>'+esc(x.kind?(x.kind==='gen'?'Single grade or split class':'Ages 3-5'):'Age span up to '+x.mo+' months')+'</small></button>'}).join('')+'</div>'+
    (r.cap?'<div class="rule"><b>Ohio limit:</b> '+esc(r.cap)+' Students in one period can be no more than '+r.mo+' months apart in age. <a href="'+RULE_URL+'" target="_blank" rel="noopener">Read the rule</a></div>':'<div class="rule">'+esc(r.about)+'</div>'));
  h+=stepBox(2,'Which ages or grades share the room?',comboGroups(cs,function(c,i){var on=W.combo&&c.lo===W.combo.lo&&c.hi===W.combo.hi;return '<button data-combo="'+i+'" class="'+(on?'on':'')+'" title="'+esc(ageText(c))+'">'+esc(spanLabel(c))+'</button>'})+
    (W.combo?'<p class="meta">'+esc(spanLabel(W.combo)+', '+ageText(W.combo))+'.</p>':'<p class="meta">Every span listed fits the Ohio limit for this room type.</p>')+
    (r.mo?'<details style="margin-top:6px"><summary class="meta" style="cursor:pointer">Age span checker (stays on this device)</summary><div class="row2" style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label>Oldest student\'s birthday</label><input type="date" id="bOld"></div><div><label>Youngest student\'s birthday</label><input type="date" id="bYoung"></div></div><p id="bRes" class="meta"></p></details>':''));
  var avail={};if(W.combo)Object.keys(SETS).forEach(function(k){avail[k]=stdsFor(W.combo,[k]).length});
  h+=stepBox(3,'Which standards should it pull from?','<div class="checks">'+Object.keys(SETS).map(function(k){return '<label><input type="checkbox" data-set="'+k+'"'+(W.sets.indexOf(k)>=0?' checked':'')+'> '+esc(SETS[k])+(W.combo?' <span class="meta">('+avail[k]+')</span>':'')+'</label>'}).join('')+'</div>'+
    (W.combo&&W.sets.some(function(k){return avail[k]===0})?'<p class="meta">A 0 means that set has nothing for this span (for example, Extended Standards start at grade 3 in this bank, and Early Learning is preschool only).</p>':''));
  var subj=r.kind==='pk'?PKSUBJ:SUBJ;
  h+=stepBox(4,'Which subjects get a lane?','<div class="checks">'+subj.map(function(s){var n=W.combo?stdsFor(W.combo,W.sets,s).length:null;return '<label><input type="checkbox" data-subj="'+esc(s)+'"'+(W.subjects.indexOf(s)>=0?' checked':'')+'> '+esc(s)+(n!=null?' <span class="meta">('+n+')</span>':'')+'</label>'}).join('')+'</div>'+
    '<label for="custom">Add your own lanes (comma between them)</label><input id="custom" style="width:100%" placeholder="Life skills, Vocational, Specials" value="'+esc(W.custom.join(', '))+'">'+
    '<p class="meta">Lanes with no standards in the chosen sets start empty, ready for your own units.</p>');
  var days=schoolDays({start:W.start,end:W.end,days:W.days,off:W.off}).length;
  h+=stepBox(5,'When does it run?','<div class="bar" style="margin:0"><button data-dates="rest">Rest of this year</button><button data-dates="next">Next school year</button></div>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label for="ds">First day</label><input type="date" id="ds" value="'+W.start+'"></div><div><label for="de">Last day</label><input type="date" id="de" value="'+W.end+'"></div></div>'+
    '<label>Teaching days</label><div class="checks">'+[1,2,3,4,5,6].map(function(d){return '<label><input type="checkbox" data-day="'+d+'"'+(W.days.indexOf(d)>=0?' checked':'')+'> '+DOW[d]+'</label>'}).join('')+'</div>'+
    '<label>No-school days</label><div class="checks" style="flex-direction:column;gap:0">'+W.off.map(function(b,i){return '<label><input type="checkbox" data-off="'+i+'"'+(b.on!==false?' checked':'')+'> '+esc(b.label)+' <span class="meta">'+esc(b.from===b.to?nice(b.from):nice(b.from)+' to '+nice(b.to))+'</span></label>'}).join('')+'</div>'+
    '<div class="bar" style="margin-top:6px"><input id="oLab" placeholder="Name (Snow make-up, PD day)" style="flex:1;min-width:150px"><input type="date" id="oFrom"><input type="date" id="oTo"><button id="oAdd">Add</button></div>'+
    '<p class="meta"><b>'+plural(days,'school day')+'</b> in this window.</p>');
  h+=stepBox(6,'How should units be sized?','<div class="combos">'+[['fit','Spread across the year'],[5,'1 week each'],[10,'2 weeks each'],[15,'3 weeks each'],[20,'4 weeks each']].map(function(u){return '<button data-unit="'+u[0]+'" class="'+(String(W.unit)===String(u[0])?'on':'')+'">'+u[1]+'</button>'}).join('')+'</div>'+
    '<label for="mins">Minutes per lesson</label><div class="bar" style="margin:0"><input type="number" id="mins" min="5" max="600" step="5" value="'+W.minutes+'" style="width:100px"><span class="meta" id="minsTxt">'+fmtMin(W.minutes)+' a day</span></div>'+
    '<p class="meta">Units that do not fit in the year go to the Parked tray so nothing is lost.</p>');
  h+=stepBox(7,'Name it','<input id="nm" style="width:100%" placeholder="'+esc(autoName())+'" value="'+esc(W.name)+'">'+
    '<div class="bar" style="margin-top:12px"><button class="pri" id="build"'+(W.combo?'':' disabled')+'>'+(W.tpl?'Make my copy':'Build my timeline')+'</button>'+(W.tpl?'':'<button id="blank"'+(W.combo?'':' disabled')+'>Start with empty lanes</button>')+'<span class="meta">'+(W.combo?'':'Pick the ages or grades in step 2 first.')+'</span></div>');
  m.innerHTML=h;wireNew()}
function stepBox(n,q,body){return '<div class="sec"><div class="step"><div class="n">'+n+'</div><div class="b"><h2>'+esc(q)+'</h2>'+body+'</div></div></div>'}
function autoName(){var r=room(W.room),d=pd(W.start),y=d.getMonth()>=6?d.getFullYear():d.getFullYear()-1;return (W.combo?spanLabel(W.combo)+' · ':'')+r.name+' · '+y+'-'+String(y+1).slice(2)}
function wireNew(){var m=$('main');
  var nt=$('noTpl');if(nt)nt.onclick=function(){W.tpl=null;renderNew()};
  [].forEach.call(m.querySelectorAll('[data-room]'),function(b){b.onclick=function(){W.room=b.dataset.room;var r=room(W.room);W.sets=r.sets.slice();W.combo=null;W.subjects=defaultSubjects(W);renderNew()}});
  [].forEach.call(m.querySelectorAll('[data-combo]'),function(b){b.onclick=function(){W.combo=combos(room(W.room))[+b.dataset.combo];renderNew()}});
  var bo=$('bOld'),by=$('bYoung');if(bo){var chk=function(){var r=room(W.room);if(!bo.value||!by.value){$('bRes').textContent='';return}
    var a=pd(bo.value),b=pd(by.value);if(a>b){var t=a;a=b;b=t}var mo=(b.getFullYear()-a.getFullYear())*12+(b.getMonth()-a.getMonth())-(b.getDate()<a.getDate()?1:0);
    $('bRes').innerHTML=mo<=r.mo?'<span class="ok">'+mo+' months apart. Within the '+r.mo+'-month limit.</span>':'<span class="bad">'+mo+' months apart. That is over the '+r.mo+'-month limit for this room type (a district can ask Ohio for a waiver).</span>'};bo.onchange=chk;by.onchange=chk}
  [].forEach.call(m.querySelectorAll('[data-set]'),function(c){c.onchange=function(){var k=c.dataset.set;W.sets=W.sets.filter(function(x){return x!==k});if(c.checked)W.sets.push(k);renderNew()}});
  [].forEach.call(m.querySelectorAll('[data-subj]'),function(c){c.onchange=function(){var k=c.dataset.subj;W.subjects=W.subjects.filter(function(x){return x!==k});if(c.checked)W.subjects.push(k)}});
  $('custom').onchange=function(){W.custom=this.value.split(',').map(function(s){return s.trim()}).filter(Boolean)};
  [].forEach.call(m.querySelectorAll('[data-dates]'),function(b){b.onclick=function(){var d=b.dataset.dates==='next'?nextYearDates():defaultDates();W.start=d.start;W.end=d.end;W.off=breaksFor(d.start,d.end);renderNew()}});
  $('ds').onchange=function(){W.start=this.value;W.off=breaksFor(W.start,W.end).concat(W.off.filter(function(b){return b.mine}));renderNew()};
  $('de').onchange=function(){W.end=this.value;W.off=breaksFor(W.start,W.end).concat(W.off.filter(function(b){return b.mine}));renderNew()};
  [].forEach.call(m.querySelectorAll('[data-day]'),function(c){c.onchange=function(){var d=+c.dataset.day;W.days=W.days.filter(function(x){return x!==d});if(c.checked)W.days.push(d);renderNew()}});
  [].forEach.call(m.querySelectorAll('[data-off]'),function(c){c.onchange=function(){W.off[+c.dataset.off].on=c.checked;renderNew()}});
  $('oAdd').onclick=function(){var f=$('oFrom').value,t=$('oTo').value||f;if(!f)return toast('Pick a date first');W.off.push({label:$('oLab').value||'No school',from:f,to:t,on:true,mine:true});renderNew()};
  [].forEach.call(m.querySelectorAll('[data-unit]'),function(b){b.onclick=function(){W.unit=b.dataset.unit==='fit'?'fit':+b.dataset.unit;renderNew()}});
  $('mins').oninput=function(){W.minutes=Math.max(5,+this.value||45);$('minsTxt').textContent=fmtMin(W.minutes)+' a day'};
  $('nm').oninput=function(){W.name=this.value};
  $('build').onclick=function(){build(false)};var bl=$('blank');if(bl)bl.onclick=function(){build(true)}}

var COLORS=['#ffcf3f','#ff9e80','#9fe3c6','#8ec5ff','#c9b3f0','#ffb3d1','#b8e07a','#f5c08a','#d9d4de'];
function build(blank){if(!W.combo)return;var tl={id:uid('t'),name:W.name||autoName(),room:W.room,span:W.combo,sets:W.sets.slice(),start:W.start,end:W.end,days:W.days.slice().sort(),off:W.off.slice(),
    unit:W.unit,minutes:W.minutes,lanes:[],blocks:[],parked:[],push:true,dw:22,updated:'',shared:''};
  var N=schoolDays(tl).length;if(!N)return toast('There are no school days between those dates');
  if(W.tpl){var t=clone(W.tpl);tl.lanes=t.lanes;tl.blocks=t.blocks;tl.parked=t.parked||[];tl.unit=t.unit;tl.minutes=t.minutes;tl.sets=t.sets;tl.span=t.span;tl.room=t.room;
    tl.blocks=tl.blocks.filter(function(b){if(b.start>=N){tl.parked.push(b);return false}return true})}
  else{var subj=(room(W.room).kind==='pk'?PKSUBJ:SUBJ).filter(function(s){return W.subjects.indexOf(s)>=0}).concat(W.custom);
    subj.forEach(function(s,i){var lane={id:uid('l'),name:SHORT[s]||s,subject:s,color:COLORS[i%COLORS.length]};tl.lanes.push(lane);if(!blank)fillLane(tl,lane,N)})}
  DB.timelines.push(tl);touch(tl);W=null;go('tl',{tl:tl.id});
  toast(blank?'Empty lanes ready. Double-tap a lane to add a unit.':'Draft built. Drag units to move them, tap a name to rename.')}
function fillLane(tl,lane,N){var rows=stdsFor(tl.span,tl.sets,lane.subject);if(!rows.length)return;
  rows.sort(function(a,b){var ga=gIdx(a[3])[0]||0,gb=gIdx(b[3])[0]||0;return ga-gb});
  var groups=[],byD={};rows.forEach(function(r){var d=domOf(r);if(!byD[d]){byD[d]={title:domName(r),keys:[]};groups.push(byD[d])}var k=stdKey(r);if(byD[d].keys.indexOf(k)<0)byD[d].keys.push(k)});
  var units=[];groups.forEach(function(g){if(g.keys.length<=30){units.push(g);return}var parts=Math.ceil(g.keys.length/20),per=Math.ceil(g.keys.length/parts);
    for(var p=0;p<parts;p++)units.push({title:g.title+' (part '+(p+1)+')',keys:g.keys.slice(p*per,(p+1)*per)})});
  var len,at=0,fit=tl.unit==='fit';if(fit){len=Math.max(1,Math.floor(N/units.length))}else len=tl.unit;var extra=fit?N-len*units.length:0;
  units.forEach(function(u,i){var l=len+(fit&&i<extra?1:0),b={id:uid('b'),lane:lane.id,title:u.title,start:at,len:l,standards:u.keys,notes:'',color:''};
    if(at+l>N){b.start=0;tl.parked.push(b)}else{tl.blocks.push(b);at+=l}})}
function useTemplate(t){go('new',{room:t.room,combo:t.span,tpl:t})}

/* ---------------- the timeline ---------------- */
var TL=null,DAYS=[],BRK={};
function drawTimeline(){TL=getTl(VIEW.tl);if(!TL)return go('home');loadStd();
  TL.parked=TL.parked||[];TL.dw=TL.dw||22;DAYS=schoolDays(TL);BRK={};
  for(var i=1;i<DAYS.length;i++){if((pd(DAYS[i])-pd(DAYS[i-1]))/864e5>4)BRK[i]=1}
  var r=room(TL.room),m=$('main'),wasScroll=(document.querySelector('.scroll')||{}).scrollLeft||0;
  var h='<div class="tlhead"><div class="grow"><h2 id="tlName" title="Tap to rename">'+esc(TL.name)+'</h2>'+
    '<div class="meta">'+esc(r.name+' · '+spanLabel(TL.span)+' · '+TL.sets.map(function(k){return SETS[k]}).join(', '))+'</div>'+
    '<div class="meta">'+esc(nice(TL.start)+' to '+nice(TL.end))+' · '+plural(DAYS.length,'school day')+' · '+fmtMin(TL.minutes)+' lessons'+(TL.shared?' · In shared room '+esc(TL.shared):'')+'</div></div>'+
    '<button data-go="home">All timelines</button></div>'+
    '<div class="tools bar"><button id="tUndo" aria-label="Undo">↶ Undo</button><button id="tRedo" aria-label="Redo">Redo ↷</button><button id="tHist">History</button><button id="tPush" class="'+(TL.push?'on':'')+'" title="On: units in a lane stay end to end. Move one and the others slide to make room or fill the gap; change a start or end date and the unit next to it adjusts.">Snap units together: '+(TL.push?'on':'off')+'</button>'+
    '<label class="meta" style="display:inline-flex;align-items:center;gap:6px;margin:0">Zoom <input type="range" id="tZoom" min="6" max="44" value="'+TL.dw+'" style="width:110px;min-height:0"></label>'+
    '<button id="tLane">Add lane</button><button id="tDates">Dates and days off</button><button id="tTpl">Save as template</button>'+(api()&&!TL.shared?'<button id="tShare">Share to a room</button>':'')+'<button id="tPrint">Print</button></div>'+
    '<div class="board" id="board"><div class="lanes" id="lanes"></div><div class="scroll" id="scroll"><div id="tlin" style="position:relative"></div></div></div>'+
    '<div class="tray" id="tray"></div><p class="meta" style="margin-top:10px">Drag a unit to move it, or into another lane: the others slide over to make room or fill the gap. Drag its left edge to change the start date or its right edge to change the end date, and the unit next to it adjusts to meet it. Tap its name to rename it, tap the dots for details, and tap × to park it. Double-tap an empty spot in a lane to add a unit. Changes save on their own.</p>'+nextSteps();
  m.innerHTML=h;wireGo(m);drawBoard();$('scroll').scrollLeft=wasScroll;
  if(!wasScroll){var ti=todayIdx();if(ti>3)$('scroll').scrollLeft=(ti-3)*TL.dw}
  var nm=$('tlName');inlineEdit(nm,function(v){if(v&&v!==TL.name){snap(TL,'Renamed the timeline');TL.name=v;touch(TL)}});
  $('tUndo').onclick=function(){undo()};$('tRedo').onclick=function(){redo()};$('tHist').onclick=historyBox;updUndo();
  $('tPush').onclick=function(){TL.push=!TL.push;touch(TL);this.classList.toggle('on',TL.push);this.textContent='Snap units together: '+(TL.push?'on':'off')};
  $('tZoom').oninput=function(){var sc=$('scroll'),mid=(sc.scrollLeft+sc.clientWidth/2)/TL.dw;TL.dw=+this.value;drawBoard();sc.scrollLeft=mid*TL.dw-sc.clientWidth/2};
  $('tZoom').onchange=function(){touch(TL)};
  $('tLane').onclick=function(){snap(TL,'Added a lane');var l={id:uid('l'),name:'New lane',subject:'',color:COLORS[TL.lanes.length%COLORS.length]};TL.lanes.push(l);touch(TL);drawBoard();
    var el=document.querySelector('[data-lname="'+l.id+'"] .nm');if(el)startInline(el)};
  $('tDates').onclick=datesBox;$('tTpl').onclick=saveTemplate;$('tPrint').onclick=printBox;wireNext();
  var sh=$('tShare');if(sh)sh.onclick=shareBox}
function todayIdx(){var t=iso(new Date());for(var i=0;i<DAYS.length;i++)if(DAYS[i]>=t)return i;return -1}
function laneRows(laneId){var bs=TL.blocks.filter(function(b){return b.lane===laneId}).sort(function(a,b){return a.start-b.start||b.len-a.len}),rowsEnd=[],pos={};
  bs.forEach(function(b){var r=0;while(rowsEnd[r]!=null&&rowsEnd[r]>b.start)r++;rowsEnd[r]=b.start+b.len;pos[b.id]=r});return {pos:pos,n:Math.max(1,rowsEnd.length)}}
function drawBoard(){var dw=TL.dw,W2=Math.max(DAYS.length,1)*dw,lanesEl=$('lanes'),inn=$('tlin');document.documentElement.style.setProperty('--dw',dw+'px');
  var ruler='<div class="ruler" style="width:'+W2+'px">',lastM=-1,cols='',lastWk=-99;
  DAYS.forEach(function(d,i){var x=pd(d),mo=x.getMonth();if(mo!==lastM){ruler+='<div class="mo" style="left:'+(i*dw)+'px">'+MON[mo]+(mo===0||lastM<0?' '+x.getFullYear():'')+'</div>';lastM=mo}
    var wkStart=i===0||x.getDay()<pd(DAYS[i-1]).getDay()||BRK[i];
    if(wkStart){if(dw*5>=34&&i*dw-lastWk>=44){ruler+='<div class="wk" style="left:'+(i*dw)+'px">'+(dw>=14?MON[mo]+' ':'')+x.getDate()+'</div>';lastWk=i*dw}cols+='<div class="daycol '+(BRK[i]?'brk':'wkst')+'" style="left:'+(i*dw)+'px" '+(BRK[i]?'title="Break"':'')+'></div>'}
    else if(dw>=18)cols+='<div class="daycol" style="left:'+(i*dw)+'px"></div>'});
  ruler+='</div>';
  var lh='<div class="lhead">Lanes</div>',body='';
  TL.lanes.forEach(function(l){var lr=laneRows(l.id),H=Math.max(52,lr.n*44+8);
    lh+='<div class="lname" data-lname="'+l.id+'" style="height:'+H+'px;border-left:8px solid '+esc(l.color)+'"><span class="grip" title="Drag to reorder" aria-label="Drag to reorder">⋮⋮</span><span class="nm" title="Tap to rename">'+esc(l.name)+'</span><button class="x" data-dellane="'+l.id+'" aria-label="Remove lane" title="Remove lane (its units go to Parked)">×</button></div>';
    body+='<div class="lane" data-lane="'+l.id+'" style="height:'+H+'px;width:'+W2+'px">'+cols;
    TL.blocks.filter(function(b){return b.lane===l.id}).forEach(function(b){var top=6+lr.pos[b.id]*44,c=b.color||l.color;
      body+='<div class="blk'+(EDIT===b.id?' sel':'')+'" data-b="'+b.id+'" style="left:'+(b.start*dw+1)+'px;width:'+Math.max(dw*b.len-3,26)+'px;top:'+top+'px;background:'+esc(c)+'" title="'+esc(b.title+' · '+nice(DAYS[b.start])+' · '+plural(b.len,'day'))+'">'+
        '<span class="rs rsl" aria-hidden="true"></span><span class="ttl">'+esc(b.title)+'</span>'+(dw*b.len>150?'<span class="len">'+plural(b.len,'day')+(b.minutes&&b.minutes!==TL.minutes?' · '+fmtMin(b.minutes):'')+'</span>':'')+
        (dw*b.len>60?'<button class="more" data-more="'+b.id+'" aria-label="Details">···</button><button class="x" data-park="'+b.id+'" aria-label="Park">×</button>':'')+'<span class="rs" aria-hidden="true"></span></div>'});
    body+='</div>'});
  var ti=todayIdx();if(ti>=0&&DAYS[ti]===iso(new Date()))body+='<div class="today" style="left:'+(ti*dw)+'px;top:46px"></div>';
  lanesEl.innerHTML=lh;inn.innerHTML=ruler+body;inn.style.width=W2+'px';
  if(!TL.lanes.length)inn.innerHTML+='<div class="empty" style="padding:14px">No lanes yet. Tap Add lane.</div>';
  drawTray();wireBoard()}
function drawTray(){var t=$('tray');if(!t)return;
  t.innerHTML='<h3>Parked <span class="meta">'+(TL.parked.length?'Drag a unit back onto a lane to use it again':'Units you park or that do not fit land here')+'</span></h3>'+
  TL.parked.map(function(b){var l=laneOf(b);return '<span class="pk" data-pk="'+b.id+'" style="background:'+esc(b.color||(l?l.color:'#fff'))+'">'+esc(b.title)+' <span class="meta">'+plural(b.len,'day')+'</span>'+
    '<button class="x" data-pdel="'+b.id+'" aria-label="Delete forever" title="Delete forever">×</button></span>'}).join('')}
function laneOf(b){return TL.lanes.filter(function(l){return l.id===b.lane})[0]}
function blockById(id){return TL.blocks.filter(function(b){return b.id===id})[0]}

function inlineEdit(el,done){el.addEventListener('click',function(){startInline(el,done)});el._done=done}
function startInline(el,done){done=done||el._done;if(el.isContentEditable)return;var old=el.textContent;el.contentEditable='true';el.focus();
  var rg=document.createRange();rg.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(rg);
  function fin(save){el.contentEditable='false';el.removeEventListener('blur',onB);el.removeEventListener('keydown',onK);var v=el.textContent.trim();if(!save||!v){el.textContent=old;return}if(done)done(v)}
  function onB(){fin(true)}function onK(e){if(e.key==='Enter'){e.preventDefault();el.blur()}else if(e.key==='Escape'){fin(false)}}
  el.addEventListener('blur',onB);el.addEventListener('keydown',onK)}

function packAfter(laneId,anchor){if(!TL.push)return;var bs=TL.blocks.filter(function(b){return b.lane===laneId&&b!==anchor&&b.start>=anchor.start}).sort(function(a,b){return a.start-b.start});
  var end=anchor.start+anchor.len;bs.forEach(function(b){if(b.start<end)b.start=end;end=Math.max(end,b.start+b.len)})}
function laneList(laneId,except){return TL.blocks.filter(function(x){return x.lane===laneId&&x!==except}).sort(function(a,b){return a.start-b.start})}
function lay(list,base){var N=DAYS.length,at=Math.max(0,base),over=false;list.forEach(function(x){x.start=at;at+=x.len;if(x.start+x.len>N){over=true;x.start=Math.max(0,N-x.len)}});return over}
/* move a whole unit: it slots in where it is dropped and the lane snaps together around it */
function moveTo(b,laneId,newStart){var oldLane=b.lane,oldStart=b.start,N=DAYS.length;newStart=Math.max(0,Math.min(newStart,Math.max(0,N-b.len)));
  if(!TL.push){b.lane=laneId;b.start=newStart;return false}
  var wasFirst=oldLane===laneId&&!laneList(laneId,b).some(function(x){return x.start<oldStart});
  var others=laneList(laneId,b),idx=0;while(idx<others.length&&others[idx].start+others[idx].len/2<=newStart)idx++;
  others.splice(idx,0,b);b.lane=laneId;
  var base=idx===0?newStart:Math.min(others[0].start,wasFirst?oldStart:1e9);
  var over=lay(others,base);
  if(oldLane!==laneId){var o=laneList(oldLane);if(o.length)lay(o,Math.min(o[0].start,oldStart))}
  return over}
/* change only the start date: the unit before it stretches or shrinks to meet it */
function setStart(b,newStart){var end=b.start+b.len,prev=laneList(b.lane,b).filter(function(x){return x.start<b.start}).pop();
  newStart=Math.max(0,Math.min(newStart,end-1));
  if(TL.push&&prev){newStart=Math.max(newStart,prev.start+1);prev.len=newStart-prev.start}
  b.start=newStart;b.len=end-newStart}
/* change only the end date: the unit after it starts right when this one ends */
function setEnd(b,newEnd){var N=DAYS.length,next=laneList(b.lane,b).filter(function(x){return x.start>=b.start+b.len||x.start>b.start}).shift(),nextEnd=next?next.start+next.len:0;
  newEnd=Math.max(b.start+1,Math.min(newEnd,N));b.len=newEnd-b.start;
  if(!TL.push||!next)return;
  if(newEnd<nextEnd){next.start=newEnd;next.len=nextEnd-newEnd}else packAfter(b.lane,b)}
function closeGap(laneId,from,len){if(!TL.push)return;TL.blocks.forEach(function(b){if(b.lane===laneId&&b.start>=from)b.start=Math.max(0,b.start-len)})}
function clampB(b){var N=DAYS.length;b.len=Math.max(1,Math.min(b.len,N||1));b.start=Math.max(0,Math.min(b.start,Math.max(0,N-b.len)))}
function park(b){snap(TL);TL.blocks=TL.blocks.filter(function(x){return x!==b});TL.parked.push(b);closeGap(b.lane,b.start+b.len,b.len);if(EDIT===b.id)closeFloat();touch(TL);drawBoard();toast('Parked "'+b.title+'"',true)}

/* drag handling */
var DRAG=null,lastTap={t:0,x:0,lane:null};
function wireBoard(){var inn=$('tlin'),lanesEl=$('lanes');
  [].forEach.call(inn.querySelectorAll('.blk'),function(el){el.addEventListener('pointerdown',function(e){blkDown(e,el)})});
  [].forEach.call(inn.querySelectorAll('[data-more]'),function(b){b.addEventListener('pointerdown',function(e){e.stopPropagation()});b.onclick=function(e){e.stopPropagation();openFloat(b.dataset.more)}});
  [].forEach.call(inn.querySelectorAll('[data-park]'),function(b){b.addEventListener('pointerdown',function(e){e.stopPropagation()});b.onclick=function(e){e.stopPropagation();park(blockById(b.dataset.park))}});
  [].forEach.call(inn.querySelectorAll('.lane'),function(ln){
    ln.addEventListener('dblclick',function(e){if(e.target.closest('.blk'))return;addAt(ln.dataset.lane,e.clientX)});
    ln.addEventListener('pointerup',function(e){if(e.pointerType!=='touch'||e.target.closest('.blk')||DRAG)return;var n=Date.now();
      if(n-lastTap.t<350&&lastTap.lane===ln.dataset.lane&&Math.abs(e.clientX-lastTap.x)<30){lastTap.t=0;addAt(ln.dataset.lane,e.clientX)}else lastTap={t:n,x:e.clientX,lane:ln.dataset.lane}})});
  [].forEach.call(lanesEl.querySelectorAll('.lname'),function(row){var id=row.dataset.lname,l=TL.lanes.filter(function(x){return x.id===id})[0];
    inlineEdit(row.querySelector('.nm'),function(v){snap(TL,'Renamed a lane');l.name=v;touch(TL)});
    row.querySelector('.grip').addEventListener('pointerdown',function(e){laneDrag(e,row,l)})});
  [].forEach.call(lanesEl.querySelectorAll('[data-dellane]'),function(b){b.onclick=function(){var id=b.dataset.dellane;snap(TL);
    TL.blocks.filter(function(x){return x.lane===id}).forEach(function(x){TL.parked.push(x)});TL.blocks=TL.blocks.filter(function(x){return x.lane!==id});
    var l=TL.lanes.filter(function(x){return x.id===id})[0];TL.lanes=TL.lanes.filter(function(x){return x.id!==id});
    if(!TL.lanes.length){}touch(TL);drawBoard();toast('Removed lane "'+l.name+'". Its units are in Parked.',true)}});
  [].forEach.call(document.querySelectorAll('#tray .pk'),function(el){el.addEventListener('pointerdown',function(e){if(e.target.closest('[data-pdel]'))return;pkDown(e,el)})});
  [].forEach.call(document.querySelectorAll('#tray [data-pdel]'),function(b){b.onclick=function(){var id=b.dataset.pdel,x=TL.parked.filter(function(p){return p.id===id})[0];snap(TL);
    TL.parked=TL.parked.filter(function(p){return p.id!==id});touch(TL);drawTray();wireBoard();toast('Deleted "'+x.title+'"',true)}})}
function dayAt(laneEl,clientX,offDays){var r=laneEl.getBoundingClientRect();return Math.round((clientX-r.left)/TL.dw-(offDays||0))}
function addAt(laneId,clientX){var ln=document.querySelector('.lane[data-lane="'+laneId+'"]');snap(TL,'Added a unit');var len=TL.unit==='fit'?5:TL.unit;
  var b={id:uid('b'),lane:laneId,title:'New unit',start:Math.floor((clientX-ln.getBoundingClientRect().left)/TL.dw),len:len,standards:[],notes:'',color:''};clampB(b);
  TL.blocks.push(b);packAfter(laneId,b);touch(TL);drawBoard();var t=document.querySelector('.blk[data-b="'+b.id+'"] .ttl');if(t)startInline(t,function(v){b.title=v;touch(TL);drawBoard()})}
function autoScroll(x){var sc=$('scroll'),r=sc.getBoundingClientRect();if(x>r.right-40)sc.scrollLeft+=14;else if(x<r.left+40)sc.scrollLeft-=14}
function blkDown(e,el){if(e.button>0)return;if(e.target.closest('.more,.x,[contenteditable=true]'))return;
  var b=blockById(el.dataset.b),rect=el.getBoundingClientRect();
  DRAG={el:el,b:b,sx:e.clientX,sy:e.clientY,moved:false,resize:e.target.classList.contains('rs'),left:e.target.classList.contains('rsl'),startL:el.offsetLeft,off:(e.clientX-rect.left)/TL.dw,onTtl:!!e.target.closest('.ttl'),startW:rect.width};
  e.preventDefault();window.addEventListener('pointermove',blkMove);window.addEventListener('pointerup',blkUp);window.addEventListener('pointercancel',blkUp)}
function blkMove(e){var D=DRAG;if(!D)return;var dx=e.clientX-D.sx,dy=e.clientY-D.sy;
  if(!D.moved&&Math.abs(dx)+Math.abs(dy)<6)return;if(!D.moved){D.moved=true;D.el.classList.add('drag');D.el.style.pointerEvents='none'}
  autoScroll(e.clientX);
  if(D.left){var w=Math.max(TL.dw-3,D.startW-dx);D.el.style.left=(D.startL+D.startW-w)+'px';D.el.style.width=w+'px';return}
  if(D.resize){D.el.style.width=Math.max(TL.dw-3,D.startW+dx)+'px';return}
  D.el.style.transform='translate('+dx+'px,'+dy+'px)';
  var over=document.elementFromPoint(e.clientX,e.clientY);hl(over&&(over.closest('.lane')||over.closest('#tray')))}
var HL=null;function hl(el){if(HL&&HL!==el)HL.classList.remove('over');HL=el;if(el)el.classList.add('over')}
function blkUp(e){var D=DRAG;DRAG=null;window.removeEventListener('pointermove',blkMove);window.removeEventListener('pointerup',blkUp);window.removeEventListener('pointercancel',blkUp);hl(null);if(!D)return;
  var b=D.b;
  if(!D.moved){if(D.onTtl){var t=D.el.querySelector('.ttl');startInline(t,function(v){snap(TL,'Renamed a unit');b.title=v;touch(TL);drawBoard();refreshFloat()})}else openFloat(b.id);return}
  D.el.style.pointerEvents='';
  if(D.left){snap(TL);setStart(b,b.start+Math.round((e.clientX-D.sx)/TL.dw));touch(TL);drawBoard();refreshFloat();toast(b.title+' now starts '+nice(DAYS[b.start]),true);return}
  if(D.resize){snap(TL);setEnd(b,b.start+Math.max(1,Math.round((D.startW+(e.clientX-D.sx))/TL.dw)));touch(TL);drawBoard();refreshFloat();toast(b.title+' now ends '+nice(DAYS[b.start+b.len-1]),true);return}
  var over=document.elementFromPoint(e.clientX,e.clientY),tray=over&&over.closest('#tray'),ln=over&&over.closest('.lane');
  if(tray){park(b);return}
  if(!ln){drawBoard();return}
  snap(TL);var over=moveTo(b,ln.dataset.lane,dayAt(ln,e.clientX,D.off));touch(TL);drawBoard();refreshFloat();
  toast(over?'Moved. The lane now runs past the last day, so the last units overlap at the end.':'Moved to '+nice(DAYS[b.start]),true)}
function pkDown(e,el){if(e.button>0)return;var b=TL.parked.filter(function(p){return p.id===el.dataset.pk})[0],sx=e.clientX,sy=e.clientY,g=null;e.preventDefault();
  function mv(ev){if(!g&&Math.abs(ev.clientX-sx)+Math.abs(ev.clientY-sy)<6)return;
    if(!g){g=document.createElement('div');g.className='ghost';g.textContent=b.title;g.style.background=el.style.background;document.body.appendChild(g)}
    g.style.left=(ev.clientX+8)+'px';g.style.top=(ev.clientY+8)+'px';autoScroll(ev.clientX);var o=document.elementFromPoint(ev.clientX,ev.clientY);hl(o&&o.closest('.lane'))}
  function up(ev){window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);hl(null);if(!g)return;g.remove();
    var o=document.elementFromPoint(ev.clientX,ev.clientY),ln=o&&o.closest('.lane');if(!ln)return;snap(TL);
    TL.parked=TL.parked.filter(function(p){return p!==b});b.lane=ln.dataset.lane;b.start=dayAt(ln,ev.clientX,0);clampB(b);TL.blocks.push(b);packAfter(b.lane,b);touch(TL);drawBoard();toast('Put "'+b.title+'" back on '+nice(DAYS[b.start]),true)}
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)}
function laneDrag(e,row,l){e.preventDefault();row._to=null;var rows=[].slice.call(document.querySelectorAll('.lname'));
  function mv(ev){var i=rows.findIndex(function(r){var rc=r.getBoundingClientRect();return ev.clientY<rc.top+rc.height/2});rows.forEach(function(r){r.style.borderTop=''});
    var tgt=i<0?null:rows[i];if(tgt)tgt.style.borderTop='4px solid var(--coral)';else rows[rows.length-1].style.borderBottom='4px solid var(--coral)';row._to=i<0?rows.length:i}
  function up(){window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);if(row._to==null)return;var from=TL.lanes.indexOf(l),to=row._to;if(to>from)to--;
    if(to!==from){snap(TL,'Reordered lanes');TL.lanes.splice(from,1);TL.lanes.splice(to,0,l);touch(TL)}drawBoard()}
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)}

/* ---------------- floating edit box ---------------- */
var EDIT=null,FPOS=null;
function closeFloat(){var f=$('float');if(f)f.remove();var was=EDIT;EDIT=null;if(was&&TL&&VIEW.v==='tl'){var el=document.querySelector('.blk.sel');if(el)el.classList.remove('sel')}}
function refreshFloat(){if(EDIT)openFloat(EDIT,true)}
function openFloat(id,keep){var b=blockById(id);if(!b)return closeFloat();var prevSmall=$('float')&&$('float').classList.contains('small');var f0=$('float');if(f0)f0.remove();EDIT=id;
  [].forEach.call(document.querySelectorAll('.blk'),function(x){x.classList.toggle('sel',x.dataset.b===id)});
  var l=laneOf(b),f=document.createElement('div');f.className='float'+(keep&&prevSmall?' small':'');f.id='float';
  var mins=b.minutes||TL.minutes,total=b.len*mins;
  f.innerHTML='<div class="fh"><b>'+esc(b.title)+'</b><button data-sm>'+(keep&&prevSmall?'Grow':'Shrink')+'</button><button data-cl aria-label="Close">×</button></div><div class="fb">'+
   '<label>Name</label><input id="fT" style="width:100%" value="'+esc(b.title)+'">'+
   '<div class="row2"><div><label>Lane</label><select id="fL">'+TL.lanes.map(function(x){return '<option value="'+x.id+'"'+(x.id===b.lane?' selected':'')+'>'+esc(x.name)+'</option>'}).join('')+'</select></div>'+
   '<div><label>Minutes per lesson</label><input type="number" id="fMin" min="5" max="600" step="5" value="'+(b.minutes||'')+'" placeholder="'+TL.minutes+'" style="width:100%"></div></div>'+
   '<div class="row2"><div><label>Starts</label><input type="date" id="fS" value="'+(DAYS[b.start]||'')+'" min="'+TL.start+'" max="'+TL.end+'"></div>'+
   '<div><label>Ends</label><input type="date" id="fE" value="'+(DAYS[Math.min(DAYS.length-1,b.start+b.len-1)]||'')+'" min="'+TL.start+'" max="'+TL.end+'"></div></div>'+
   '<div class="row2"><div><label>School days</label><div class="bar" style="margin:0"><button id="fM">−</button><b id="fN">'+b.len+'</b><button id="fP">+</button></div></div>'+
   '<div><label>Time</label><div class="meta" style="padding-top:8px">'+esc(nice(DAYS[b.start])+' to '+nice(DAYS[Math.min(DAYS.length-1,b.start+b.len-1)]))+'</div></div></div>'+
   '<p class="meta" style="margin:6px 0 0">'+plural(b.len,'lesson')+' × '+fmtMin(mins)+' = <b>'+fmtMin(total)+'</b> of teaching time'+(b.minutes?'':' (timeline default; type minutes above to change just this unit)')+'</p>'+
   '<label>Color</label><div class="sw">'+['',].concat(COLORS).map(function(c){return '<button data-c="'+c+'" class="'+((b.color||'')===c?'on':'')+'" style="background:'+(c||(l?l.color:'#fff'))+'" title="'+(c?'Color':'Lane color')+'" aria-label="'+(c?'Color '+c:'Lane color')+'">'+(c?'':'L')+'</button>'}).join('')+'</div>'+
   '<label>Standards <span class="meta">('+b.standards.length+')</span></label><div id="fStd">'+b.standards.map(function(k){var r=findStd(k);return '<span class="'+chipCls(k)+'" title="'+esc(r?(r[4]||r[2]+' grade '+r[3]):'')+'">'+esc(chipTxt(k))+'<button data-rm="'+esc(k)+'" aria-label="Remove '+esc(k)+'">×</button></span>'}).join('')+(b.standards.length?'':'<span class="meta">None yet</span>')+'</div>'+
   '<input id="fQ" style="width:100%;margin-top:6px" placeholder="Add a standard: type a code or topic (RL, 3.OA, Self-Awareness)"><div class="stdlist" id="fRes" hidden></div>'+
   '<label>Notes</label><textarea id="fNo" placeholder="Big ideas, materials, IEP goals to weave in">'+esc(b.notes||'')+'</textarea>'+
   '<div class="bar" style="margin-top:10px"><button class="alt" id="fLP">Send to Lesson Planner</button><button id="fSp">Split into daily lessons</button><button id="fDu">Duplicate</button><button id="fPk">Park</button><button class="link" id="fDe">Delete</button></div></div>';
  document.body.appendChild(f);
  var p=FPOS||{x:Math.max(8,innerWidth-f.offsetWidth-16),y:Math.max(130,innerHeight-f.offsetHeight-16)};f.style.left=Math.min(p.x,innerWidth-60)+'px';f.style.top=Math.min(Math.max(8,p.y),innerHeight-50)+'px';
  var fh=f.querySelector('.fh');fh.addEventListener('pointerdown',function(e){if(e.target.closest('button'))return;e.preventDefault();var sx=e.clientX-f.offsetLeft,sy=e.clientY-f.offsetTop;
    function mv(ev){f.style.left=(ev.clientX-sx)+'px';f.style.top=Math.max(0,ev.clientY-sy)+'px'}function up(){window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);FPOS={x:f.offsetLeft,y:f.offsetTop}}
    window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)});
  f.querySelector('[data-sm]').onclick=function(){f.classList.toggle('small');this.textContent=f.classList.contains('small')?'Grow':'Shrink'};
  f.querySelector('[data-cl]').onclick=closeFloat;
  var once=false;function pre(){if(!once){snap(TL,'Renamed a unit');once=true}}
  $('fT').oninput=function(){pre();b.title=this.value||'Untitled';f.querySelector('.fh b').textContent=b.title;touch(TL);var t=document.querySelector('.blk[data-b="'+b.id+'"] .ttl');if(t)t.textContent=b.title};
  $('fL').onchange=function(){snap(TL,'Moved a unit to another lane');moveTo(b,this.value,b.start);touch(TL);drawBoard();openFloat(b.id,true)};
  function dayIdx(v){var i=DAYS.findIndex(function(d){return d>=v});return i<0?DAYS.length-1:i}
  $('fS').onchange=function(){if(!this.value)return;snap(TL,'Changed a start date');setStart(b,dayIdx(this.value));touch(TL);drawBoard();openFloat(b.id,true)};
  $('fE').onchange=function(){if(!this.value)return;var v=this.value,i=-1;DAYS.forEach(function(d,j){if(d<=v)i=j});snap(TL,'Changed an end date');setEnd(b,Math.max(b.start,i)+1);touch(TL);drawBoard();openFloat(b.id,true)};
  $('fMin').onchange=function(){snap(TL,'Changed lesson minutes');var v=Math.round(+this.value);b.minutes=v>=5?Math.min(600,v):0;if(!b.minutes)delete b.minutes;touch(TL);drawBoard();openFloat(b.id,true)};
  function setLen(n){snap(TL,'Changed a unit length');setEnd(b,b.start+Math.max(1,n));touch(TL);drawBoard();openFloat(b.id,true)}
  $('fM').onclick=function(){setLen(b.len-1)};$('fP').onclick=function(){setLen(b.len+1)};
  [].forEach.call(f.querySelectorAll('[data-c]'),function(x){x.onclick=function(){snap(TL,'Changed a color');b.color=x.dataset.c;touch(TL);drawBoard();openFloat(b.id,true)}});
  [].forEach.call(f.querySelectorAll('[data-rm]'),function(x){x.onclick=function(){snap(TL,'Removed a standard');b.standards=b.standards.filter(function(k){return k!==x.dataset.rm});touch(TL);openFloat(b.id,true)}});
  $('fQ').oninput=function(){var q=this.value.trim().toLowerCase(),res=$('fRes');if(q.length<1){res.hidden=true;return}
    var all=STD?STD.rows.filter(function(r){return (TL.sets.indexOf(TYPEKEY[r[1]])>=0)&&inSpan(r,TL.span)}):[];
    var hits=all.filter(function(r){var k=stdKey(r);return b.standards.indexOf(k)<0&&(r[0].toLowerCase().indexOf(q)>=0||domName(r).toLowerCase().indexOf(q)>=0||(r[4]||'').toLowerCase().indexOf(q)>=0||r[2].toLowerCase().indexOf(q)>=0)}).slice(0,60);
    res.hidden=false;res.innerHTML=hits.length?hits.map(function(r){return '<button data-add="'+esc(stdKey(r))+'"><span class="'+chipCls(stdKey(r))+'">'+esc(chipTxt(stdKey(r)))+'</span> '+esc(domName(r)+' · '+r[2]+(r[3]!=='PK'?' · grade '+r[3]:''))+'</button>'}).join(''):'<div class="meta" style="padding:4px">No match in this timeline\'s standards.</div>';
    [].forEach.call(res.querySelectorAll('[data-add]'),function(x){x.onclick=function(){snap(TL,'Added a standard');b.standards.push(x.dataset.add);touch(TL);openFloat(b.id,true);var q2=$('fQ');q2.value=q;q2.focus();q2.oninput()}})};
  var nt=false;$('fNo').oninput=function(){if(!nt){snap(TL,'Edited notes');nt=true}b.notes=this.value;touch(TL)};
  $('fLP').onclick=function(){sendToPlanner(b)};
  $('fSp').onclick=function(){if(b.len<2)return toast('It is already one day long');snap(TL);var n=b.len,i=TL.blocks.indexOf(b),out=[];
    for(var d=0;d<n;d++)out.push({id:uid('b'),lane:b.lane,title:b.title+' · Day '+(d+1),start:b.start+d,len:1,standards:b.standards.filter(function(_,j){return j%n===d}),notes:d===0?b.notes:'',color:b.color});
    TL.blocks.splice(i,1);Array.prototype.push.apply(TL.blocks,out);closeFloat();touch(TL);drawBoard();toast('Split into '+n+' daily lessons',true)};
  $('fDu').onclick=function(){snap(TL);var c=clone(b);c.id=uid('b');c.title=b.title+' (copy)';c.start=b.start+b.len;clampB(c);TL.blocks.push(c);packAfter(c.lane,c);touch(TL);drawBoard();openFloat(c.id,true);toast('Duplicated',true)};
  $('fPk').onclick=function(){park(b)};
  $('fDe').onclick=function(){snap(TL);TL.blocks=TL.blocks.filter(function(x){return x!==b});closeGap(b.lane,b.start+b.len,b.len);closeFloat();touch(TL);drawBoard();toast('Deleted "'+b.title+'"',true)}}

function hubEnc(o){return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function sendToPlanner(b){var l=laneOf(b),pick=function(t){return b.standards.filter(function(k){return k[0]===t}).map(function(k){return k.slice(2)}).join('; ')};
  var subj=l&&l.subject?l.subject:(l?l.name:'');
  var plan={Title:b.title,Subject:subj,'Grade Band':bandOf(TL.span),Date:DAYS[b.start]||'','Ohio Standards':pick('O')||pick('P'),'Extended Standards':pick('E'),'SEL Standards':pick('S'),Objective:b.notes||''};
  var url=plannerUrl().split('#')[0]+'#hubplan='+hubEnc({v:1,from:location.href.split('#')[0],plans:[{plan:plan,links:[]}]});
  window.open(url,'_blank','noopener');toast('Opened your Lesson Planner in a new tab')}

/* ---------------- next steps ---------------- */
function nextSteps(){var shared=api()&&!TL.shared;
  var steps=[['plan','Plan the lessons','Tap the dots on a unit, then Send to Lesson Planner. It opens your planner with the unit\'s name, start date and standards filled in.','Open Lesson Planner'],
    ['tpl','Reuse it next year','Save this timeline as a template. Next year, start a new timeline from it and pick the new dates.','Save as template'],
    ['share','Plan with your team',api()?'Share a copy to a room so your team can open it, change it and copy it.':'Shared rooms turn on once the Timeline sheet is connected (Settings).',shared?'Share to a room':'Shared rooms'],
    ['print','Print or post it','Print the whole year on one page, or in 4 rows for bigger text.','Print']];
  return '<div class="sec" style="margin-top:16px"><h2>Where to go from here</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">'+steps.map(function(x,i){
    return '<div class="card"><div class="step"><div class="n">'+(i+1)+'</div><div class="b"><h3>'+esc(x[1])+'</h3><p class="meta" style="margin:4px 0 10px">'+esc(x[2])+'</p><button class="alt" data-next="'+x[0]+'">'+esc(x[3])+'</button></div></div></div>'}).join('')+'</div></div>'}
function wireNext(){[].forEach.call(document.querySelectorAll('[data-next]'),function(b){b.onclick=function(){var k=b.dataset.next;
  if(k==='plan')window.open(plannerUrl(),'_blank','noopener');else if(k==='tpl')saveTemplate();else if(k==='print')printBox();
  else if(k==='share'){if(api()&&!TL.shared)shareBox();else go('shared')}}})}

/* ---------------- print: fit the whole timeline to the page ---------------- */
var PAGE_W=980,PAGE_H=670,LANE_W=118;
function printBox(){var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Print</h2><button data-x>Cancel</button></div>'+
  '<p class="meta">Prints sideways (landscape) and shrinks to fit the page, so the whole timeline shows.</p>'+
  '<div class="picks" style="grid-template-columns:1fr 1fr"><button class="pick on" data-pm="one"><b>Whole year in one row</b><small>Best for a quick look</small></button><button class="pick" data-pm="rows"><b>Split into 4 rows</b><small>Bigger, easier-to-read unit names</small></button></div>'+
  '<div class="checks" style="margin-top:10px"><label><input type="checkbox" id="pList" checked> Add a list of units with dates and standards (next page)</label></div>'+
  '<div class="bar" style="margin-top:12px"><button class="pri" id="pGo">Print</button></div>');
  var mode='one';[].forEach.call(o.querySelectorAll('[data-pm]'),function(b){b.onclick=function(){mode=b.dataset.pm;[].forEach.call(o.querySelectorAll('[data-pm]'),function(x){x.classList.toggle('on',x===b)})}});
  $('pGo').onclick=function(){var list=$('pList').checked;o.remove();buildPrint(mode,list);setTimeout(function(){window.print()},60)}}
function buildPrint(mode,list){var old=$('printArea');if(old)old.remove();if(!TL)return;
  var N=DAYS.length||1,segs=[],r=room(TL.room);
  if(mode==='rows'){var per=Math.ceil(N/4);for(var a=0;a<N;a+=per)segs.push([a,Math.min(N,a+per)])}else segs.push([0,N]);
  var h='<div class="pa-head"><b>'+esc(TL.name)+'</b><span>'+esc(r.name+' · '+spanLabel(TL.span)+' · '+nice(TL.start)+' to '+nice(TL.end)+' · '+plural(N,'school day'))+'</span></div><div class="pa-fit">';
  segs.forEach(function(sg){h+=printSeg(sg[0],sg[1])});h+='</div>';
  if(TL.parked.length)h+='<div class="pa-park"><b>Parked:</b> '+TL.parked.map(function(b){return esc(b.title)}).join(' · ')+'</div>';
  if(list){h+='<div class="pa-list"><h3>'+esc(TL.name)+': units</h3>';
    TL.lanes.forEach(function(l){var bs=TL.blocks.filter(function(b){return b.lane===l.id}).sort(function(a,b){return a.start-b.start});if(!bs.length)return;
      h+='<h4>'+esc(l.name)+'</h4><table><tr><th>Unit</th><th>Dates</th><th>Days</th><th>Standards</th></tr>'+bs.map(function(b){
        return '<tr><td>'+esc(b.title)+(b.notes?'<div class="pa-note">'+esc(b.notes)+'</div>':'')+'</td><td>'+esc(nice(DAYS[b.start])+' to '+nice(DAYS[Math.min(N-1,b.start+b.len-1)]))+'</td><td>'+b.len+' ('+fmtMin(b.len*(b.minutes||TL.minutes))+')</td><td>'+esc(b.standards.map(chipTxt).join(', '))+'</td></tr>'}).join('')+'</table>'});
    h+='</div>'}
  var d=document.createElement('div');d.id='printArea';d.innerHTML=h;document.body.appendChild(d);
  d.classList.add('measure');var fit=d.querySelector('.pa-fit'),fh=fit.offsetHeight,hh=fh+d.querySelector('.pa-head').offsetHeight+(d.querySelector('.pa-park')||{offsetHeight:0}).offsetHeight;d.classList.remove('measure');
  if(hh>PAGE_H){var z=Math.max(0.3,(PAGE_H-40)/fh);fit.innerHTML=segs.map(function(sg){return printSeg(sg[0],sg[1],PAGE_W/z)}).join('');fit.style.width=(PAGE_W/z)+'px';fit.style.zoom=z}}
function printSeg(s,e,W){var len=e-s,dw=((W||PAGE_W)-LANE_W)/len,h='<div class="pa-seg"><div class="pa-row pa-ruler"><div class="pa-ln"></div><div class="pa-tr">',lastM=-1,lastX=-99;
  for(var i=s;i<e;i++){var x=pd(DAYS[i]),mo=x.getMonth(),px=(i-s)*dw;
    if(mo!==lastM){h+='<span class="pa-mo" style="left:'+px+'px">'+MON[mo]+(mo===0||lastM<0?' '+x.getFullYear():'')+'</span>';lastM=mo}
    if((i===s||x.getDay()<pd(DAYS[i-1]).getDay()||BRK[i])){if(px-lastX>=26){h+='<span class="pa-wk" style="left:'+px+'px">'+x.getDate()+'</span>';lastX=px}h+='<i class="pa-tick'+(BRK[i]?' brk':'')+'" style="left:'+px+'px"></i>'}}
  h+='</div></div>';
  TL.lanes.forEach(function(l){var bs=TL.blocks.filter(function(b){return b.lane===l.id&&b.start<e&&b.start+b.len>s}).sort(function(a,b){return a.start-b.start}),ends=[],pos={};
    bs.forEach(function(b){var r=0,st=Math.max(b.start,s);while(ends[r]!=null&&ends[r]>st)r++;ends[r]=Math.min(e,b.start+b.len);pos[b.id]=r});
    var rows=Math.max(1,ends.length);h+='<div class="pa-row" style="height:'+(rows*30+6)+'px"><div class="pa-ln" style="border-left:6px solid '+esc(l.color)+'">'+esc(l.name)+'</div><div class="pa-tr">';
    bs.forEach(function(b){var st=Math.max(b.start,s),en=Math.min(e,b.start+b.len);
      h+='<div class="pa-b" style="left:'+((st-s)*dw)+'px;width:'+Math.max(4,(en-st)*dw-2)+'px;top:'+(3+pos[b.id]*30)+'px;background:'+esc(b.color||l.color)+'">'+(b.start<s?'… ':'')+esc(b.title)+(b.start+b.len>e?' …':'')+'</div>'});
    h+='</div></div>'});
  return h+'</div>'}
window.addEventListener('beforeprint',function(){if(VIEW.v==='tl'&&!$('printArea'))buildPrint('one',false)});
window.addEventListener('afterprint',function(){var d=$('printArea');if(d)d.remove()});

/* ---------------- dialogs ---------------- */
function overlay(html){var o=document.createElement('div');o.className='overlay';o.innerHTML='<div class="sec">'+html+'</div>';document.body.appendChild(o);
  o.addEventListener('pointerdown',function(e){if(e.target===o)o.remove()});var x=o.querySelector('[data-x]');if(x)x.onclick=function(){o.remove()};return o}
function datesBox(){var t=TL,o=overlay('<div class="bar" style="justify-content:space-between"><h2>Dates and days off</h2><button data-x>Done</button></div>'+
  '<p class="meta">Units are placed by school day, so they slide to fit when you add or remove a day off.</p>'+
  '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label>First day</label><input type="date" id="xS" value="'+t.start+'"></div><div><label>Last day</label><input type="date" id="xE" value="'+t.end+'"></div></div>'+
  '<label>Teaching days</label><div class="checks">'+[1,2,3,4,5,6].map(function(d){return '<label><input type="checkbox" data-xd="'+d+'"'+(t.days.indexOf(d)>=0?' checked':'')+'> '+DOW[d]+'</label>'}).join('')+'</div>'+
  '<label>Minutes per lesson</label><input type="number" id="xM" min="5" max="600" step="5" value="'+t.minutes+'" style="width:100px"> <span class="meta" id="xMt">'+fmtMin(t.minutes)+'</span>'+
  '<label>No-school days</label><div id="xOff"></div>'+
  '<div class="bar" style="margin-top:6px"><input id="xLab" placeholder="Name (Snow day, PD day)" style="flex:1;min-width:140px"><input type="date" id="xF"><input type="date" id="xT"><button id="xAdd">Add</button></div>');
  function offList(){$('xOff').innerHTML=t.off.map(function(b,i){return '<div class="checks" style="justify-content:space-between"><label><input type="checkbox" data-xo="'+i+'"'+(b.on!==false?' checked':'')+'> '+esc(b.label)+' <span class="meta">'+esc(b.from===b.to?nice(b.from):nice(b.from)+' to '+nice(b.to))+'</span></label><button class="link" data-xr="'+i+'">Remove</button></div>'}).join('')||'<p class="meta">None</p>';
    [].forEach.call(o.querySelectorAll('[data-xo]'),function(c){c.onchange=function(){snap(t,'Changed dates or days off');t.off[+c.dataset.xo].on=c.checked;ch()}});
    [].forEach.call(o.querySelectorAll('[data-xr]'),function(c){c.onclick=function(){snap(t,'Changed dates or days off');t.off.splice(+c.dataset.xr,1);ch();offList()}})}
  function ch(){touch(t);drawTimeline()}
  offList();
  $('xS').onchange=function(){snap(t,'Changed dates or days off');t.start=this.value;ch()};$('xE').onchange=function(){snap(t,'Changed dates or days off');t.end=this.value;ch()};
  [].forEach.call(o.querySelectorAll('[data-xd]'),function(c){c.onchange=function(){snap(t,'Changed dates or days off');var d=+c.dataset.xd;t.days=t.days.filter(function(x){return x!==d});if(c.checked)t.days.push(d);t.days.sort();ch()}});
  $('xM').oninput=function(){t.minutes=Math.max(5,+this.value||45);$('xMt').textContent=fmtMin(t.minutes);touch(t)};$('xM').onchange=ch;
  $('xAdd').onclick=function(){var f=$('xF').value,to=$('xT').value||f;if(!f)return toast('Pick a date first');snap(t,'Changed dates or days off');t.off.push({label:$('xLab').value||'No school',from:f,to:to,on:true,mine:true});ch();offList()}}
function saveTemplate(){var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Save as template</h2><button data-x>Cancel</button></div>'+
  '<p class="meta">Keeps the lanes, units, lengths, order and standards, without dates. Use it again next year or for another class with the same span.</p>'+
  '<label>Template name</label><input id="tpN" style="width:100%" value="'+esc(TL.name+' template')+'"><div class="bar" style="margin-top:12px"><button class="pri" id="tpGo">Save template</button></div>');
  $('tpGo').onclick=function(){var t={id:uid('p'),name:$('tpN').value||TL.name,room:TL.room,span:TL.span,sets:TL.sets,unit:TL.unit,minutes:TL.minutes,lanes:clone(TL.lanes),blocks:clone(TL.blocks),parked:clone(TL.parked)};
    DB.templates.push(t);savePrefs();o.remove();toast('Template saved. Find it on My timelines.')}}
function shareBox(){var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Share to a room</h2><button data-x>Cancel</button></div>'+
  (DB.rooms.length?'<p class="meta">Puts a copy in the room. Everyone in the room can open it, change it and make their own copy. Your own timeline stays as it is.</p>'+DB.rooms.map(function(r){return '<button class="pick" data-sr="'+esc(r.join)+'" style="margin-bottom:8px"><b>'+esc(r.name)+'</b><small>Room code '+esc(r.join)+'</small></button>'}).join('')
   :'<p>You are not in a room yet. Make one or join one in Shared rooms.</p><button class="pri" data-go="shared">Go to Shared rooms</button>'));
  wireGo(o);[].forEach.call(o.querySelectorAll('[data-go]'),function(b){b.addEventListener('click',function(){o.remove()})});
  [].forEach.call(o.querySelectorAll('[data-sr]'),function(b){b.onclick=function(){var c=clone(TL);c.id=uid('t');c.shared=b.dataset.sr;c.updated=new Date().toISOString();
    remote('roomSave',[c.shared,DB.me.code,DB.me.name||'',c]).then(function(){o.remove();toast('Shared to the room')},function(e){toast('Could not share: '+e.message)})}})}

/* ---------------- shared rooms ---------------- */
function needName(){return !DB.me.name}
function drawShared(){var m=$('main');
  if(!api()){m.innerHTML='<div class="sec"><h2>Shared rooms</h2><p>Shared rooms let a team (a grade-level team, a department, all the intervention specialists in a building) keep timelines and templates in one place, open each other\'s timelines and work on them together.</p>'+
    '<p class="meta">Rooms need the Timeline sheet connected. Whoever runs this copy of the site sets it up once (about 5 minutes): make a Google Sheet, paste <a href="https://github.com/cap136/TimelineBuilder/blob/main/connect/timeline-connect.gs" target="_blank" rel="noopener">connect/timeline-connect.gs</a> into Apps Script, deploy it as a web app, and put the link in <b>config.js</b> (or in Settings on this page). Until then, timelines save in this browser.</p><button class="alt" id="goSet">Open Settings</button></div>';
    $('goSet').onclick=settingsBox;return}
  var h='<div class="sec"><h2>Shared rooms</h2><p class="meta">Everyone with a room\'s code can open its timelines, change them and copy them. Timelines here have no student information. Keep names and birthdays out of them.</p>'+
    '<label>Your name (shown to your room)</label><input id="myName" value="'+esc(DB.me.name||'')+'" placeholder="Ms. Phillips">'+
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:10px"><div><label>Make a room</label><div class="bar" style="margin:0"><input id="rNew" placeholder="Room name (3rd grade team)" class="grow"><button class="pri" id="rMake">Make</button></div></div>'+
    '<div><label>Join with a code</label><div class="bar" style="margin:0"><input id="rCode" placeholder="Room code" class="grow" style="text-transform:uppercase"><button class="alt" id="rJoin">Join</button></div></div></div><p class="meta" id="rMsg"></p></div>';
  h+='<div class="grid">'+DB.rooms.map(function(r){return '<div class="card"><h3>'+esc(r.name)+'</h3><div class="meta">Room code <b>'+esc(r.join)+'</b></div><div class="bar" style="margin:10px 0 0"><button class="pri" data-room="'+esc(r.join)+'">Open</button><button class="link" data-leave="'+esc(r.join)+'">Leave</button></div></div>'}).join('')+'</div>';
  m.innerHTML=h;
  $('myName').onchange=function(){DB.me.name=this.value.trim();savePrefs()};
  $('rMake').onclick=function(){var n=$('rNew').value.trim();if(!n)return;if(needName())return $('rMsg').textContent='Add your name first.';$('rMsg').textContent='Making…';
    remote('createRoom',[n,DB.me.code,DB.me.name]).then(function(r){mergeRooms([r]);savePrefs();go('room',{room:r.join})},function(e){$('rMsg').textContent='Could not make it: '+e.message})};
  $('rJoin').onclick=function(){var c=$('rCode').value.trim().toUpperCase();if(!c)return;if(needName())return $('rMsg').textContent='Add your name first.';$('rMsg').textContent='Joining…';
    remote('joinRoom',[c,DB.me.code,DB.me.name]).then(function(r){mergeRooms([r]);savePrefs();go('room',{room:r.join})},function(e){$('rMsg').textContent='Could not join: '+e.message})};
  [].forEach.call(m.querySelectorAll('[data-room]'),function(b){b.onclick=function(){go('room',{room:b.dataset.room})}});
  [].forEach.call(m.querySelectorAll('[data-leave]'),function(b){b.onclick=function(){DB.rooms=DB.rooms.filter(function(r){return r.join!==b.dataset.leave});savePrefs();drawShared();toast('Left the room. Join again any time with its code.')}})}
function drawRoom(){var m=$('main'),j=VIEW.room,r=DB.rooms.filter(function(x){return x.join===j})[0]||{name:j,join:j};
  m.innerHTML='<div class="bar"><h2 class="grow" style="font-size:24px">'+esc(r.name)+' <span class="meta">code '+esc(j)+'</span></h2><button data-go="shared">All rooms</button></div><p class="meta">Loading…</p>';wireGo(m);
  remote('roomGet',[j,DB.me.code]).then(function(d){
    d.timelines.forEach(function(t){var mine=getTl(t.id);if(mine)DB.timelines.splice(DB.timelines.indexOf(mine),1,t);else DB.timelines.push(t)});persist();
    var h='<div class="bar"><h2 class="grow" style="font-size:24px">'+esc(d.room.name)+' <span class="meta">code '+esc(j)+'</span></h2><button data-go="shared">All rooms</button></div>'+
      '<p class="meta">In this room: '+esc(d.members.join(', ')||'just you')+'. Share one of your timelines here from its page (Share to a room).</p>'+
      '<div class="grid">'+d.timelines.map(function(t){return card(t).replace('data-del=','data-rdel=').replace('data-dup="'+t.id+'">Copy','data-dup="'+t.id+'">Copy to mine')}).join('')+'</div>'+(d.timelines.length?'':'<div class="empty">No timelines in this room yet.</div>');
    m.innerHTML=h;wireGo(m);
    [].forEach.call(m.querySelectorAll('[data-open]'),function(b){b.onclick=function(){go('tl',{tl:b.dataset.open})}});
    [].forEach.call(m.querySelectorAll('[data-dup]'),function(b){b.onclick=function(){var t=getTl(b.dataset.dup),c=clone(t);c.id=uid('t');c.shared='';c.name=t.name+' (my copy)';DB.timelines.push(c);touch(c);toast('Copied to My timelines')}});
    [].forEach.call(m.querySelectorAll('[data-rdel]'),function(b){b.onclick=function(){var t=getTl(b.dataset.rdel);remote('roomDelete',[j,DB.me.code,t.id]).then(function(){DB.timelines=DB.timelines.filter(function(x){return x!==t});persist();drawRoom();toast('Removed from the room')},function(e){toast('Could not remove: '+e.message)})}})},
   function(e){m.querySelector('p').textContent='Could not open the room: '+e.message})}

/* ---------------- settings ---------------- */
function settingsBox(){var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Settings</h2><button data-x>Done</button></div>'+
  '<label>Lesson Planner link ("Send to Lesson Planner" opens this)</label><input id="sPl" style="width:100%" value="'+esc(plannerUrl())+'">'+
  '<label>Timeline sheet web app link</label><input id="sApi" style="width:100%" placeholder="https://script.google.com/macros/s/…/exec" value="'+esc(DB.prefs.api||'')+'">'+
  '<p class="meta">'+(CFG.api?'This copy already has one in config.js. Only fill this in to use a different sheet.':'Leave blank to save in this browser only.')+'</p>'+
  (api()?'<label>Your sync code</label><div class="code">'+esc(DB.me.code)+'</div><p class="meta">Your timelines and templates are saved under this code. To see them on your phone, copy the link below and open it once there. Keep it to yourself.</p>'+
   '<div class="bar"><button class="alt" id="sCopy">Copy my device link</button></div><label>Use a sync code from another device</label><div class="bar"><input id="sCode" class="grow" placeholder="Paste a sync code"><button id="sUse">Use it</button></div>':'')+
  '<label>Backup</label><div class="bar"><button id="sDl">Download a backup</button><label class="link" style="margin:0;cursor:pointer">Load a backup<input type="file" id="sUp" accept=".json" hidden></label></div>');
  $('sPl').onchange=function(){DB.prefs.plannerUrl=this.value.trim();savePrefs();$('lpLink').href=plannerUrl()};
  $('sApi').onchange=function(){DB.prefs.api=this.value.trim();persist();o.remove();pullAll().then(function(){go(VIEW.v==='tl'?'home':VIEW.v);settingsBox()})};
  var cp=$('sCopy');if(cp)cp.onclick=function(){var u=location.href.split('#')[0].split('?')[0]+'#sync='+encodeURIComponent(DB.me.code)+(DB.prefs.api?'&api='+encodeURIComponent(DB.prefs.api):'');
    (navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){toast('Link copied')},function(){prompt('Copy this link',u)})};
  var us=$('sUse');if(us)us.onclick=function(){var c=$('sCode').value.trim();if(!c)return;DB.me.code=c;persist();o.remove();pullAll().then(function(){go('home')})};
  $('sDl').onclick=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(DB,null,1)],{type:'application/json'}));a.download='timeline-builder-backup.json';a.click()};
  $('sUp').onchange=function(){var f=this.files[0];if(!f)return;f.text().then(function(t){var d=JSON.parse(t);(d.timelines||[]).forEach(function(x){if(!getTl(x.id)){DB.timelines.push(x);touch(x)}});
    (d.templates||[]).forEach(function(x){if(!DB.templates.some(function(y){return y.id===x.id}))DB.templates.push(x)});savePrefs();o.remove();go('home');toast('Backup loaded')}).catch(function(){toast('That file is not a Timeline Builder backup')})}}

/* ---------------- start ---------------- */
(function(){var m=location.hash.match(/sync=([^&]+)/);if(m){DB.me.code=decodeURIComponent(m[1]);var a=location.hash.match(/api=([^&]+)/);if(a)DB.prefs.api=decodeURIComponent(a[1]);persist();history.replaceState(null,'',location.pathname)}})();
document.addEventListener('keydown',function(e){var k=(e.key||'').toLowerCase();if((e.ctrlKey||e.metaKey)&&(k==='z'||k==='y')&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)&&!document.activeElement.isContentEditable){e.preventDefault();if(k==='y'||e.shiftKey)redo();else undo()}
  if(e.key==='Escape')closeFloat()});
document.addEventListener('pointerdown',function(e){var f=$('float');if(f&&!f.contains(e.target)&&!e.target.closest('.blk')&&!e.target.closest('#toast')&&!e.target.closest('.overlay'))closeFloat()});
[].forEach.call(document.querySelectorAll('#nav button'),function(b){b.onclick=function(){go(b.dataset.v)}});
$('setBtn').onclick=settingsBox;$('lpLink').href=plannerUrl();
var q=new URLSearchParams(location.search);
loadStd();
if(q.get('open')&&getTl(q.get('open')))go('tl',{tl:q.get('open')});else go(q.get('v')||'home');
pullAll().then(function(){if(VIEW.v==='home')go('home');else if(VIEW.v==='tl'&&!EDIT&&!DRAG)drawTimeline()});
window.addEventListener('beforeunload',function(){if(Object.keys(dirty).length)flush()});
})();
