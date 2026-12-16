'use strict';
const $=s=>document.querySelector(s);
// Appearance is device-local and never enters study data or account sync.
const SCREEN_THEMES=['green','cream','dark'];
const SCREEN_NAMES={green:'연한 초록',cream:'미색',dark:'어둡게'};
function applyScreenTheme(theme){
 if(!SCREEN_THEMES.includes(theme))theme='green';
 if(document.documentElement)document.documentElement.dataset.theme=theme;
 const meta=$('meta[name="theme-color"]');if(meta)meta.content=typeof getComputedStyle==='function'?getComputedStyle(document.documentElement).getPropertyValue('--surface-blue-111318').trim():meta.content;
 const button=$('#themeToggle'),next=SCREEN_THEMES[(SCREEN_THEMES.indexOf(theme)+1)%3];
 if(button){button.textContent='화면: '+SCREEN_NAMES[theme];button.setAttribute('aria-label',button.textContent+'. 누르면 '+SCREEN_NAMES[next]);}
 return theme;
}
let screenTheme='green';
try{screenTheme=localStorage.getItem('chagog-theme')||'green';}catch{}
screenTheme=applyScreenTheme(screenTheme);
if($('#themeToggle'))$('#themeToggle').onclick=()=>{
 screenTheme=applyScreenTheme(SCREEN_THEMES[(SCREEN_THEMES.indexOf(screenTheme)+1)%3]);
 try{localStorage.setItem('chagog-theme',screenTheme);}catch{}
};

function profileKey(uid){return uid?'chagog-user-'+uid:localStorage.getItem('chagog-owner')?'chagog-guest':'chagog-v1';}
let KEY='chagog-v1';try{KEY=profileKey(localStorage.getItem('chagog-active-user'));}catch{}
const {schedule,migrate}=ReviewSchedule;
const day=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
function plus(date,n){const [y,m,d]=date.split('-').map(Number);return day(new Date(y,m-1,d+n));}
// 문제 원문, 정답, 해설은 앱 파일(core-review-pack, practice-bank, 기출)에 있다. 폰 저장소에는 진도(일정)만 남기고,
// 읽을 때 앱 파일에서 원문을 붙인다. 앱 파일에 없는 카드(아직 내려받지 않은 기출 회차 등)는 저장된 원문을 그대로 둔다.
// v247: 자체 제작 문제의 글은 시작할 때 다 읽지 않는다. 내용 창고(content-store.js StudyContent)가 색인으로 과목, 범위 딱지, 문제 수를 주고,
// 글, 해설, 기초 개념 상자는 그 문제를 처음 낼 때 조각(chunks/*.json)으로 받아 붙인다(받기 전 카드에는 과목만 있다).
// 화면 코드의 규칙: 딱지(topic, formula, ruleId, 문제 수, 보기 있음, 상자 있음)는 Content에서 읽고, 글을 쓰는 화면은 먼저 Content.ready를 본다.
const CARD_CONTENT=['subject','question','answer','explanation','source','verified'];
const Content=globalThis.StudyContent;
// Empty this set to show all subjects again. Saved content and progress stay intact.
const HIDDEN_SUBJECTS=new Set(['한국사']);
// 파트별 상태 화면(v145)은 껐다(2026-12-14 사용자 요청). true로 바꾸면 과목 화면 단추와 화면이 다시 나온다. 기록과 판정 규칙은 그대로다.
const PARTS_STATUS=false;
const subjectVisible=s=>!HIDDEN_SUBJECTS.has(s);
function visibleRecords(rows=data.history){if(!HIDDEN_SUBJECTS.size)return rows;const hidden=new Set(data.cards.filter(c=>!subjectVisible(c.subject)).map(c=>c.id));return rows.filter(r=>!hidden.has(r.cardId));}
function visibleViews(){if(!HIDDEN_SUBJECTS.size)return data.explanationViews||[];const byId=new Map(data.cards.map(c=>[c.id,c.subject])),hidden=new Set(data.history.filter(r=>!subjectVisible(byId.get(r.cardId))).map(r=>r.id));return (data.explanationViews||[]).filter(v=>!hidden.has(v.id));}

// 묶음 카드에 없는 연습 문제의 출처 줄(내용 창고가 카드 내용을 만들 때 부른다).
function bankSource(id,lesson){const rule=Content.core(lesson.ruleId);return lesson.srcLine?lesson.srcLine:id.startsWith('ko-read')?'국어 논리 독해 자체 제작 문제.':id.startsWith('ko-logic')?'국어 논리 자체 제작 문제.':id.startsWith('en-day1-')?'영어 문장의 구조와 동사 유형 자체 제작 연습.':id.startsWith('en-day2-')?'영어 동사의 형태, 명사, 일치 자체 제작 연습.':id.startsWith('en-day3-')?'영어 Day 3 문법 포인트 찾기 자체 제작 연습.':id.startsWith('en-day4-')?'영어 Day 4 문법 포인트 찾기 자체 제작 연습.':id.startsWith('en-day5-')?'영어 Day 5 문법 포인트 찾기 자체 제작 연습.':/^en-day1[1-5]-/.test(id)?'영어 Day '+id.slice(6,id.indexOf('-',6))+' 실전문제 연습 기반 자체 제작 연습.':/^en-day([6-9]|10)-/.test(id)?'영어 Day '+id.slice(6,id.indexOf('-',6))+' 문법 포인트 찾기 훈련 기반 자체 제작 연습.':id.startsWith('en-formula-')?'문법 공식 훈련 자체 제작 연습(영어 Day 1~4 문법 포인트를 공식별로 묶음).':rule?.source||'수일치 문서 기반 자체 제작 연습.';}
function cardContent(){return Content.contentMap();}
// 앱 파일이 기준이다. 저장된 옛 사본이 있어도 앱 파일 문장으로 덮어쓴다(문장 수정이 바로 반영된다).
// v131 복습 일정 규칙(7일 → 14일 → 30일 → 외운 문제)으로 한 번 다시 계산한다. 일정은 풀이 기록에서 나오므로 기록은 그대로다.
const SCHEDULE_VERSION=3; // v139: 기회 한 번, 한 단계 내림 규칙으로 다시 계산
function reschedule(state,write=true){if(state.scheduleVersion===SCHEDULE_VERSION||typeof ProgressSync==='undefined')return state;let next;try{next=ProgressSync.merge(state,[]);}catch{return state;}next.scheduleVersion=SCHEDULE_VERSION;if(write)try{writeState(KEY,next);}catch{}return next;}
function hydrateCards(state){const m=cardContent();state.cards=state.cards.map(c=>{const base=m.get(c.id);return base?{...c,...base}:c;});return state;}
function leanState(state){const m=cardContent();return {...state,version:3,cards:state.cards.map(c=>{if(!m.has(c.id))return c;const out={...c};for(const k of CARD_CONTENT)delete out[k];return out;})};}
function writeState(key,state){localStorage.setItem(key,JSON.stringify(leanState(state)));}
let data={version:3,cards:[],history:[]}, storageOK=true;
// v248 저장: 큰 것(문제 일정, 풀이, 해설 열람, 풀이 사본)은 IndexedDB에 조각으로 둔다(storage.js StudyStorage). localStorage 한 줄(한도 5,242,880자)은 풀이 3,000건쯤에서 막혔다.
// , idb가 있으면 IndexedDB 방식, null이면 옛 방식(localStorage 한 줄 — IndexedDB를 못 쓰는 브라우저와 검사 환경, 그리고 옮기기가 실패한 날).
// , IndexedDB 방식에서 메모리의 풀이 줄은 사본(detail) 대신 두 칸만 든다: ex = exerciseId, cid = conceptId. 사본은 IndexedDB에만 있고 올릴 때, 기록 파일을 만들 때 읽는다.
// , 저장이 실패해도 답은 버리지 않는다: 메모리의 상태를 바꾸고 화면을 넘긴 뒤, 띠로 알리고 계속 다시 쓴다(못 쓴 풀이는 localStorage의 chagog-spill:<프로필>에 넘겨 두었다가 다음에 합친다).
const Store=globalThis.StudyStorage||null;
let idb=null,lastWrite=null,saveFailing=false,saveRetry=null,rebasing=false,lastConfirmedAt=Date.now(),spillKey='';
const pendingDetails=new Map(); // 풀이 id → 사본. IndexedDB에 쓰였다고 확인되면 비운다.
const SPILL='chagog-spill:',MARK='chagog-idb:',LEGACY_KEEP_MS=14*86400000;
function slimRows(rows,into=pendingDetails){let out=rows;for(let i=0;i<rows.length;i++){const h=rows[i];if(h.detail===undefined)continue;if(out===rows)out=rows.slice();const {detail,...row}=h;if(row.ex===undefined){into.set(h.id,detail);row.ex=detail.exerciseId;row.cid=detail.conceptId;}out[i]=row;}return out;}
function fullRows(rows,details){return rows.map(h=>{if(h.ex===undefined&&h.cid===undefined)return h;const {ex,cid,...row}=h,d=h.detail||details.get(h.id);return d?{...row,detail:d}:row;});}
// 다른 상태를 합친다(덮어쓰지 않는다): 풀이는 id로 합집합이고 일정은 합친 기록에서 다시 계산, 해설 열람, 의견도 합집합, 기준에 없는 문제 줄만 뒤에 붙임, 설정은 기준 것. 두 번 해도 같다.
function foldIn(base,other){
 const ids=new Set(base.cards.map(c=>c.id));let next={...base,cards:[...base.cards,...other.cards.filter(c=>!ids.has(c.id))]};
 next=ProgressSync.merge(next,other.history);
 const hint=new Map(other.history.filter(h=>h.ex!==undefined).map(h=>[h.id,h]));for(const h of next.history){if(h.detail===undefined&&h.ex===undefined){const o=hint.get(h.id);if(o){h.ex=o.ex;h.cid=o.cid;}}}
 next.guessMarks=ProgressSync.unionGuesses(base.guessMarks||[],other.guessMarks||[]);
 next.explanationViews=StudyCredit.unionExplanations(next.explanationViews||[],other.explanationViews||[]);
 next.notes=ProgressSync.unionNotes(cleanNotes(next.notes),cleanNotes(other.notes));
 return next;
}
function sameValue(a,b){
 if(a===b)return true;if(typeof a!=='object'||typeof b!=='object'||a===null||b===null)return false;
 if(Array.isArray(a)||Array.isArray(b)){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(!sameValue(a[i],b[i]))return false;return true;}
 const ka=Object.keys(a).filter(k=>a[k]!==undefined),kb=Object.keys(b).filter(k=>b[k]!==undefined);if(ka.length!==kb.length)return false;for(const k of ka)if(!sameValue(a[k],b[k]))return false;return true;
}
function readLegacy(raw,key,write){
 const parsed=JSON.parse(raw);validateBackup(parsed);let state=reschedule(hydrateCards(migrate(parsed)),write);if(state.notes!==undefined)state.notes=cleanNotes(state.notes);
 if(parsed.version===1&&!localStorage.getItem(key+'-before-adaptive')){if(write)localStorage.setItem(key+'-before-adaptive',raw);else try{localStorage.setItem(key+'-before-adaptive',raw);}catch{}}
 if(write&&parsed.version!==3)writeState(key,state);return state;
}
function loadLocal(){try{const raw=localStorage.getItem(KEY);if(raw)data=readLegacy(raw,KEY,true);}catch(e){storageOK=false;notify('저장 데이터를 읽지 못했어요. 기존 데이터를 보호하기 위해 저장을 중지했어요.');}}
// 옛 형식 → IndexedDB. 한 트랜잭션으로 쓰고, 다시 읽어 옛 상태와 값이 모두 같은지 본 뒤에야 '확인됨'을 찍는다. 옛 글은 지우지 않는다(backup 저장소에도 그대로 한 부).
// 어느 걸음에서 끊겨도 IndexedDB의 그 프로필은 '확인 안 됨'으로 남아 쓰이지 않고, 다음에 열 때 처음부터 다시 한다.
async function adopt(key,state,raw){
 const lean=leanState(state),details=new Map(),slim={...lean,history:slimRows(lean.history,details)};
 const handle=Store.handle(key,null,null),fp={...Store.fingerprint(raw),at:Date.now()};
 await Store.write(handle,slim,details,{replace:true,verified:false,legacy:fp,backup:{raw,at:fp.at}});
 const loaded=await Store.read(key),asm=Store.assemble(loaded),got=new Map();await Store.eachDetail(key,(id,d)=>got.set(id,d));
 if(got.size!==details.size||!sameValue({...asm.state,history:fullRows(asm.state.history,got)},lean))throw Error('Migrated copy differs');
 await Store.mark(handle,{verified:true});
 try{localStorage.setItem(MARK+key,String(fp.at));}catch{}
 return {state:{...state,history:slim.history},handle};
}
// 프로필을 IndexedDB 방식으로 연다. {state, handle, dirty, note} — null이면 옛 방식으로 돌아야 한다(IndexedDB를 못 쓰거나 옮기기가 실패함). 읽은 상태가 깨져 있으면 던진다(저장을 멈춘다).
async function openProfile(key,boot){
 let loaded;
 if(boot&&boot.key===key){if(!boot.available)return null;loaded=boot.loaded;}else{try{loaded=await Store.read(key);}catch{return null;}}
 let marker=null,legacyRaw=null;try{marker=localStorage.getItem(MARK+key);legacyRaw=localStorage.getItem(key);}catch{}
 let state,handle,dirty=false,note='';
 if(loaded&&loaded.meta.verified){
  const asm=Store.assemble(loaded);validateBackup(asm.state);
  state=hydrateCards(asm.state);handle=Store.handle(key,loaded,asm);
  const before=state.scheduleVersion;state=reschedule(state,false);if(state.scheduleVersion!==before)dirty=true;
  if(state.notes!==undefined)state.notes=cleanNotes(state.notes);
  if(legacyRaw){
   const fp=Store.fingerprint(legacyRaw),was=handle.legacy;
   // 옮긴 뒤에 옛 글이 바뀌었다(옛 판 탭이 더 썼다) → 합친다. 그대로면 14일 뒤에 localStorage의 옛 글만 지운다(backup 저장소의 사본은 남는다).
   if(!was||was.len!==fp.len||was.hash!==fp.hash){try{state=foldIn(state,readLegacy(legacyRaw,key,false));handle.legacyNext={...fp,at:Date.now()};dirty=true;}catch{}}
   else if(Date.now()-was.at>LEGACY_KEEP_MS){try{localStorage.removeItem(key);}catch{}}
  }
  if(!marker)try{localStorage.setItem(MARK+key,String(Date.now()));}catch{}
 }else if(legacyRaw){
  const legacy=readLegacy(legacyRaw,key,false);
  try{({state,handle}=await adopt(key,legacy,legacyRaw));}catch(e){return null;}
  if(marker)note='restored';
 }else{
  state={version:3,cards:[],history:[]};handle=Store.handle(key,null,null);if(marker)note='lost';
 }
 let spill=null;try{spill=localStorage.getItem(SPILL+key);}catch{}
 if(spill){try{const s=JSON.parse(spill);validateBackup(s);state=foldIn(state,s);dirty=true;spillKey=key;}catch{}}
 return {state,handle,dirty,note};
}
function saveAlert(){const box=$('#saveAlert');if(box)box.hidden=!saveFailing;}
// 아직 IndexedDB에 못 쓴 풀이(사본째), 그 무렵의 해설 열람, 의견을 localStorage에 넘겨 둔다. 다음에 열 때 foldIn으로 합친다.
function writeSpill(key){
 try{const since=lastConfirmedAt-60000,rows=fullRows(data.history.filter(h=>pendingDetails.has(h.id)),pendingDetails);
  localStorage.setItem(SPILL+key,JSON.stringify({version:3,cards:[],history:rows,guessMarks:data.guessMarks||[],explanationViews:(data.explanationViews||[]).filter(v=>v.openedAt>=since||pendingDetails.has(v.id)),notes:cleanNotes(data.notes).filter(n=>n.at>=since)}));spillKey=key;}catch{}
}
function saveFailed(key){
 if(idb)writeSpill(key);
 if(!saveFailing){saveFailing=true;notify('이 기기에 저장하지 못했어요. 푼 기록은 화면에 남아 있어요. 위 안내를 봐 주세요.');}
 saveAlert();
 if(saveRetry===null&&typeof setTimeout==='function')saveRetry=setTimeout(()=>{saveRetry=null;if(saveFailing&&storageOK)persist();},15000);
}
function saveWorked(key){
 lastConfirmedAt=Date.now();
 // 이 프로필이 IndexedDB에 있다는 작은 표시(브라우저가 IndexedDB를 지웠는지 다음에 알아채려고).
 if(idb&&idb.key===key&&!idb.marked){idb.marked=true;try{if(!localStorage.getItem(MARK+key))localStorage.setItem(MARK+key,String(Date.now()));}catch{}}
 if(spillKey===key){try{localStorage.removeItem(SPILL+key);}catch{}spillKey='';}
 if(!saveFailing)return;saveFailing=false;if(saveRetry!==null){if(typeof clearTimeout==='function')clearTimeout(saveRetry);saveRetry=null;}saveAlert();notify('다시 저장됐어요.');
}
// 다른 탭이 먼저 썼다(rev가 다르다): 그 상태를 다시 읽어 내 것과 합친 뒤 쓴다. 풀이는 양쪽 다 남는다.
async function rebase(){
 if(rebasing||!idb)return;rebasing=true;const key=KEY;
 try{const loaded=await Store.read(key);if(KEY!==key||!idb)return;
  // 저장소에서 이 프로필이 통째로 사라졌으면(브라우저가 지움) 메모리의 상태를 처음부터 다시 쓴다.
  if(!loaded){idb=Store.handle(key,null,null);rebasing=false;persist();return;}
  const asm=Store.assemble(loaded);validateBackup(asm.state);
  data=foldIn(data,hydrateCards(asm.state));idb=Store.handle(key,loaded,asm);rebasing=false;persist();render();
 }catch(e){saveFailed(key);}finally{rebasing=false;}
}
// 지금 상태를 기기에 쓴다. 실패해도 던지지 않는다(saveFailed가 알리고 다시 시도한다).
function persist(){
 if(!idb){try{writeState(KEY,data);saveWorked(KEY);}catch(e){saveFailed(KEY);}return;}
 if(data.history.some(h=>h.detail!==undefined))data.history=slimRows(data.history);
 const p=idb,key=KEY,details=new Map(pendingDetails),opt=p.legacyNext?{legacy:p.legacyNext}:{};let job;
 try{job=Store.write(p,leanState(data),details,opt);}catch(e){job=Promise.reject(e);}
 lastWrite=job.then(()=>{for(const [id,d]of details)if(pendingDetails.get(id)===d)pendingDetails.delete(id);if(opt.legacy&&p.legacyNext===opt.legacy)delete p.legacyNext;if(idb===p)saveWorked(key);},
  e=>{if(idb!==p)return;if(e&&e.conflict)return rebase();saveFailed(key);});
}
// 기록 파일(옛 형식 version 3 그대로 — 문제 일정, 풀이와 그 사본, 해설 열람, 의견, 설정 전부). 글 조각의 배열로 낸다(풀이가 많으면 한 줄 글로는 너무 크다).
async function buildExport(){
 const lean=leanState(data),details=new Map(pendingDetails);let complete=true;
 if(idb){try{await Store.eachDetail(KEY,(id,d)=>{if(!details.has(id))details.set(id,d);});}catch{complete=false;}}
 const {history,...rest}=lean,head=JSON.stringify({...rest,exportedAt:new Date().toISOString(),exportComplete:complete});
 const parts=[head.slice(0,-1)+',"history":['];fullRows(history,details).forEach((row,i)=>parts.push((i?',':'')+JSON.stringify(row)));parts.push(']}');return parts;
}
async function downloadExport(){
 try{const parts=await buildExport(),url=URL.createObjectURL(new Blob(parts,{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='chagog-backup-'+day()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  notify('기록 파일을 내려받았어요(풀이 '+data.history.length+'건). 안전한 곳에 보관해 주세요.');}
 catch(e){notify('기록 파일을 만들지 못했어요. 다시 시도해 주세요.');}
}
// 조각이 붙으면 그 문제들의 카드에 글을 붙인다(일정 칸은 건드리지 않는다. 저장소에는 원래도 글을 남기지 않는다 — leanState).
Content.onAttach(ids=>{if(!ids.length)return;const m=cardContent(),set=new Set(ids);for(const c of data.cards)if(set.has(c.id)){const base=m.get(c.id);if(base)Object.assign(c,base);}});
function notify(t){$('#message').textContent=t;}
// v248: 저장이 실패해도 답을 버리지 않는다 — 메모리의 상태를 바꾸고(화면이 넘어간다) persist가 알리고 다시 쓴다. false는 읽은 상태가 깨져 저장을 멈춘 때뿐이다.
function commit(next){if(!storageOK){notify('저장소를 확인해야 합니다. 새로고침 후 다시 시도하세요.');return false;}data=next;persist();window.dispatchEvent(new Event('study-progress-saved'));return true;}
function elem(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function btn(text,fn,cls){const b=elem('button',text,cls);b.onclick=fn;return b;}
function validDay(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;return plus(s,0)===s;}
function validateContent(c){if(!c||typeof c!=='object'||['subject','question','answer'].some(k=>typeof c[k]!=='string'||!c[k].trim())||['explanation','source'].some(k=>c[k]!==undefined&&typeof c[k]!=='string'))throw Error('과목, 질문, 정답과 텍스트 형식을 확인하세요.');}
// 의견은 학습 기록이 아니다. 형식이 맞지 않는 의견 하나 때문에 기록 불러오기(=저장 전체)가 멈추지 않도록 막지 않고 걸러낸다.
function cleanNotes(list){const out=[];if(Array.isArray(list))for(const n of list){try{out.push(ProgressSync.note(n));}catch{}}return out;}
function validateBackup(v){if(v?.guessMarks!==undefined){if(!Array.isArray(v.guessMarks))throw Error('Invalid guess marks');ProgressSync.unionGuesses([],v.guessMarks);}if(v?.explanationViews!==undefined){if(!Array.isArray(v.explanationViews))throw Error('Invalid explanation records');StudyCredit.unionExplanations([],v.explanationViews);}if(![1,2,3].includes(v?.version)||!Array.isArray(v.cards)||!Array.isArray(v.history))throw Error('지원하지 않는 백업입니다.');const ids=new Set();for(const c of v.cards){if(v.version!==3||c.question!==undefined)validateContent(c);if(typeof c.id!=='string'||ids.has(c.id)||!validDay(c.created)||!(c.due===null||validDay(c.due))||(v.version===1?(!Number.isInteger(c.stage)||c.stage<0||c.stage>4):(!Number.isFinite(c.ease)||c.ease<1.3||c.ease>3||!Number.isInteger(c.interval)||c.interval<0||c.interval>365||!Number.isInteger(c.streak)||c.streak<0||c.due===null)))throw Error('문제 일정 또는 ID가 올바르지 않습니다.');if(c.retryAt!==undefined&&!Number.isFinite(Date.parse(c.retryAt)))throw Error('잘못된 재학습 시간');if(c.pendingAttempt!==undefined&&(!['remember','partial','none'].includes(c.pendingAttempt.recall)||!validDay(c.pendingAttempt.date)||!Number.isFinite(Date.parse(c.pendingAttempt.at))||typeof c.pendingAttempt.delayedFirst!=='boolean'))throw Error('잘못된 회상 기록');ids.add(c.id);}for(const h of v.history){if(typeof h.id!=='string'||typeof h.cardId!=='string'||!validDay(h.date)||!['correct','unsure','wrong'].includes(h.result))throw Error('복습 기록이 올바르지 않습니다.');}if(v.quizFeedback!==undefined&&(!v.quizFeedback||typeof v.quizFeedback.cardId!=='string'||!Number.isInteger(v.quizFeedback.selectedIndex)||!['correct','wrong','unsure'].includes(v.quizFeedback.result)))throw Error('퀴즈 피드백이 올바르지 않습니다.');if(v.targetExam!==undefined&&JSON.stringify(ExamScore.target(v.targetExam))!==JSON.stringify(v.targetExam))throw Error('목표 점수가 올바르지 않습니다.');if(v.dailyGoals!==undefined&&(!v.dailyGoals||typeof v.dailyGoals!=='object'||Array.isArray(v.dailyGoals)||Object.entries(v.dailyGoals).some(([k,g])=>typeof k!=='string'||k.length>40||!Number.isInteger(g)||g<1||g>500)))throw Error('과목별 하루 목표가 올바르지 않습니다.');if(v.scheduleVersion!==undefined&&!Number.isInteger(v.scheduleVersion))throw Error('일정 버전이 올바르지 않습니다.');if(v.dailyGoal!==undefined&&!(Number.isInteger(v.dailyGoal)&&v.dailyGoal>=1&&v.dailyGoal<=500))throw Error('하루 목표가 올바르지 않습니다.');}
function newCard(c){validateContent(c);return {id:crypto.randomUUID(),subject:c.subject.trim(),question:c.question.trim(),answer:c.answer.trim(),explanation:c.explanation||'',source:c.source||'',verified:c.verified===true,created:day(),due:day(),ease:2.5,interval:0,streak:0};}
// 공무원 기출은 회차 파일을 받기 전에도 풀 수 있는 카드다(색인에 있으면 된다). 보기는 그 회차의 문항을 처음 낼 때 받는다.
function playableRaw(c){return !!c&&subjectVisible(c.subject)&&(Content.hasOptions(c.id)||!!Content.lesson(c.id)||Gichul.known(c.id));}
// BEGIN CORE 20 — 한국사 강마다 핵심 20문제(v179, 2026-09-28 사용자 "20문제가 딱 좋은거 같어", "강 마다 20문제로").
// '강'은 강: 02~05강도 2026-10-10(v278)부터 강 넷(02, 03, 04, 05)으로 갈라 강마다 20이다(그 전에는 한 범위에 핵심 80). 화면 문구의 수는 core 길이를 그대로 쓴다(coreSize).
// 강 범위(STUDY_REVIEW_CATALOG.lectures)의 core = 한능검 심화 57~79회 빈도로 고른 20문제(research/core20-20260928). core가 없는 강은 전부 핵심.
// 나머지 문제는 지우지 않고 접어 둔다: 강마다 '이 강 문제 더 풀기'를 켜면(data.openLectures, 이 기기 설정 — 대기열 모드처럼) 다시 모든 범위, 대기열, 수, 뱃지에 들어온다.
// 접힌 문제는 어디에서도 풀 수 있는 문제로 치지 않는다(isPlayable) — 수, 복습 대기열, 파트, 뱃지가 모두 보이는 문제로만 계산된다. 풀이 기록과 일정은 그대로 남는다.
// 표는 처음 쓸 때 만든다(파일 위쪽 저장소 읽기보다 먼저 불려도 초기화 전 참조가 없게).
// v199(2026-09-30 사용자 "영어도 하루 20문제, 국어도 하루 20문제정도로" → "단원마다 핵심 20"): 영어 Day 1~7, 문법 공식 훈련, 국어 논리 1~6장, 독해 1~3장도
// 단원(parts.js 단원 id)마다 core-units.js(STUDY_CORE_UNITS)의 핵심 20만 보이고 나머지는 접는다(9급 기출 빈도로 고름, research/core20-en-ko-20260930).
// 켜는 열쇠(data.openLectures) = 강 id(한국사), 단원 id('en-day1', 'ko-ko2' …), 'formula:<공식 id>'(영어 문법 공식 하나 — 공식 범위는 여러 단원의 문제를 담아
// 그 공식만 펼 수 있게). 접힌 문제는 자기 열쇠(강, 단원, 영어는 + 공식) 가운데 하나라도 켜져 있으면 보인다. 한국사는 열쇠가 강 하나뿐이라 v179와 같다.
let coreMaps=null,openCache=null;
// 2026-10-10(v278) 갈라진 강: 옛 열쇠 '02-05'를 켜 둔 기기는 네 강 모두 켠 것으로 읽는다. 저장된 값은 그대로 두고 읽을 때 풀어 쓰며, 다음에 켜고 끌 때 새 열쇠로 적힌다.
const SPLIT_LECTURES=new Map([['02-05',['02','03','04','05']]]);
function openLectureKeys(o){const out=[];for(const x of Array.isArray(o)?o:[])if(typeof x==='string')for(const k of SPLIT_LECTURES.get(x)||[x])if(!out.includes(k))out.push(k);return out;}
function lectureCores(){if(!coreMaps){const byId=new Map(),core=new Map(),foldable=new Set();for(const l of globalThis.STUDY_REVIEW_CATALOG?.lectures||[]){if(!Array.isArray(l.core))continue;core.set(l.id,new Set(l.core));for(const id of l.ids)byId.set(id,l.id);}
 const units=new Map((globalThis.STUDY_PARTS?.units||[]).map(u=>[u.id,u]));
 for(const u of globalThis.STUDY_CORE_UNITS||[]){const pu=units.get(u.id);if(!pu||!Array.isArray(u.core))continue;core.set(u.id,new Set(u.core));for(const p of pu.parts)for(const id of p.ids)byId.set(id,u.id);}
 for(const [id,l] of byId)if(!core.get(l).has(id)){foldable.add(l);const f=Content.lesson(id)?.formula;if(f)foldable.add('formula:'+f);}
 coreMaps={byId,core,foldable};}return coreMaps;}
// v502: 핵심 문제만 낸다(사용자 2026-12-09 "핵심문제만 나오게"). '더 풀기'로 펴는 길은 없앴다 — 옛 저장의 openLectures는 읽지 않는다.
const NO_OPEN=new Set();
function openLectureSet(){return NO_OPEN;}
// 핵심 밖 문제면 그 문제를 펴는 열쇠들(첫째 = 강, 단원 id), 핵심이거나 접는 단원 밖이면 null.
function foldKeys(id){const m=lectureCores(),l=m.byId.get(id);if(!l||m.core.get(l).has(id))return null;const f=Content.lesson(id)?.formula;return f?[l,'formula:'+f]:[l];}
// 접힌 문제면 그 강, 단원 id, 아니면 null.
// v386(사용자 2026-10-18 "기본적으로 문제는 항상 전부 보여지게"): 핵심 20 접기를 끈다. 핵심 표시(core-units, 카탈로그 core)는 남아 있지만 접지 않는다.
function foldedLecture(id){const k=foldKeys(id);return k?k[0]:null;}// v502(사용자 2026-12-09 "핵심문제만 나오게"): 핵심 밖 문제는 늘 접는다(펴는 길 없음). 위 v386 주석은 옛 결정.
function coreSize(lecture){return lectureCores().core.get(lecture)?.size||0;}
function hasFold(lecture){return lectureCores().foldable.has(lecture);}
// 열쇠의 종류: 'lecture'(한국사 강), 'unit'(영어, 국어 단원), 'formula'(영어 문법 공식 하나). 화면 문구가 갈린다.
function foldKind(key){return key.startsWith('formula:')?'formula':STUDY_LECTURES.some(l=>l.id===key)?'lecture':'unit';}
function foldTitle(key){const k=foldKind(key);return k==='lecture'?lectureTitle(key):k==='formula'?'문법 공식: '+ENGLISH_FORMULAS.title(key.slice(8)):PARTS.units.find(u=>u.id===key)?.title||'';}
function foldLabel(key){return {lecture:'이 강 문제 더 풀기',unit:'이 단원 문제 더 풀기',formula:'이 공식 문제 더 풀기'}[foldKind(key)];}
// END CORE 20
function isPlayable(c){return playableRaw(c)&&!foldedLecture(c.id);}
const STUDY_SETS=STUDY_REVIEW_CATALOG.sets;
const STUDY_SET_BY_ID=new Map(STUDY_SETS.flatMap(set=>set.ids.map(id=>[id,set.number])));
function studySet(id){return STUDY_SET_BY_ID.get(id)||0;}
function studyScope(value){if(value==='study-20260910')return 0;const match=/^study-20260910-([1-9]\d*)$/.exec(value||'');return match&&STUDY_SETS.some(set=>set.number===Number(match[1]))?Number(match[1]):null;}
const TOPIC_BY_ID=StudyTopics.byCard(STUDY_REVIEW_CATALOG,globalThis.HANNEUNG_TOPICS||{});
function studyTopic(id){return TOPIC_BY_ID.get(id)||'';}
// 'topic-<id>' is the self-made side of one era; 'papers-<id>' is the official 기출 of the same era.
function topicRange(value){const match=/^(topic|papers)-([a-z-]+)$/.exec(value||'');return match&&StudyTopics.list.some(t=>t.id===match[2])?{id:match[2],papers:match[1]==='papers'}:null;}
function topicScope(value){return topicRange(value)?.id||null;}
// 'lecture-<id>' follows the textbook lectures (02강, 03강, 04강, 05강, 06강 …) over the self-made summary questions.
const STUDY_LECTURES=STUDY_REVIEW_CATALOG.lectures||[];
const LECTURE_BY_ID=new Map(STUDY_LECTURES.flatMap(l=>l.ids.map(id=>[id,l.id])));
// 2026-09-16 없앤 범위: 07, 08강 덩어리는 07강으로, 따로 떠 있던 기출형 연습은 그 문제들이 처음 들어간 강으로 이어 연다(저장된 범위가 빈 화면이 되지 않게).
// 2026-10-10(v278) 02~05강 범위를 강 넷으로 갈랐다: 저장된 'lecture-02-05'(지금 범위, 과목별 마지막 범위, 다른 기기에서 온 범위)는 첫 강인 02강으로 이어 연다. 푼 기록은 문제 id에 달려 있어 그대로다.
const RETIRED_LECTURES={'07-08':'07','02-03-04-05':'02','02-05':'02','05-06':'06','10-12':'10','250-256':'250'};
function lectureScope(value){const match=/^lecture-([0-9][0-9-]*)$/.exec(value||'');if(!match)return null;const id=RETIRED_LECTURES[match[1]]||match[1];return STUDY_LECTURES.some(l=>l.id===id)?id:null;}
function lectureTitle(id){return STUDY_LECTURES.find(l=>l.id===id)?.title||'';}
// 'paper-<paperId>' is one official 기출 회차 (예: 2026 지방직 9급 컴퓨터일반). 회차는 과목을 가리지 않는다.
const PAPER_SUBJECTS=new Set(Gichul.subjects);
function paperScope(value){const match=/^paper-([a-z0-9-]+)$/.exec(value||'');return match&&Gichul.has(match[1])?match[1]:null;}
function hasRanges(subject){return subject==='한국사'||PAPER_SUBJECTS.has(subject);}
// 'part-<파트 id>' is one part(같은 내용을 묻는 문제 묶음) of a lecture/Day/chapter — parts.js. 과목을 가리지 않는다(round 칸).
const PARTS=globalThis.STUDY_PARTS||{units:[],unitsFor:()=>[],part:()=>null,unitOf:()=>null,partOf:()=>null,spreadKey:()=>null};
function partScope(value){const match=/^part-([a-z0-9-]+)$/.exec(value||'');return match&&PARTS.part(match[1])?match[1]:null;}
// 회차 범위(한능검 n회, 공무원 기출 한 과목 한 회차)에서는 앱이 문제를 고르지 않는다. 원문 순서대로만 낸다.
// v386: 모든 범위를 번호 순서로 푼다(사용자 "정렬 방식이 너무 복잡… 사용자에게 맡기고 전적만"). 앱이 복습 주기로 문제를 고르지 않는다. 기록과 복습 단계는 평소대로 쌓여 뱃지, 경험치가 그대로 돈다.
function paperRoundScope(scope){return !!paperScope(scope.round)||(scope.subject==='한국사'&&!!scope.round&&Hanneung.rounds.includes(Number(scope.round)));}
function scopeOf(){const s=data.practiceScope||{};return {subject:s.subject||'',topic:s.topic||'',round:s.round||''};}
function roundMatch(c,round){
 if(!round)return true;
 const part=partScope(round);if(part)return PARTS.partOf(c.id)===part;
 const paper=paperScope(round);if(paper)return Gichul.paperOf(c.id)===paper;
 const t=topicRange(round);if(t)return studyTopic(c.id)===t.id&&(t.papers?!!Hanneung.get(c.id):!Hanneung.get(c.id));
 const lecture=lectureScope(round);if(lecture)return LECTURE_BY_ID.get(c.id)===lecture;
 const set=studyScope(round);if(set!==null)return !!studySet(c.id)&&(!set||studySet(c.id)===set);
 if(round==='core')return !Hanneung.get(c.id)&&!Gichul.get(c.id)&&!studySet(c.id);
 return Hanneung.get(c.id)?.round===Number(round);
}
// 진도(topic) 범위를 가진 과목: 영어는 학습 Day, 국어는 논리 독해의 장.
const TOPIC_SUBJECTS=new Set(['영어','국어','컴퓨터일반','정보보호론']);
// 컴퓨터일반 자체 제작(2026-10-07~): parts.js에서 scope.topic이 있는 컴퓨터일반 단원('comq-<파트>' — 단원 하나, topic '컴일 <파트>')이 범위 하나다. 9급 기출 단원(com-u1~)은 scope가 비어 있다.
// 단원 id는 그 장과 같은 주제의 9급 기출 파트 id에 'comq-'를 붙인 것이라, 범위 목록은 기출 단원(com-u1~) 아래에 그 파트 순서로 묶는다. 핵심 20, '이 단원 문제 더 풀기'는 영어 Day, 국어 장과 같은 길(core-units.js).
const COMPUTER_SELF=PARTS.units.filter(u=>u.subject==='컴퓨터일반'&&!!u.scope?.topic);
// 정보보호론 자체 제작(2026-10-14~): 컴퓨터일반과 같은 틀. 단원 'secq-<파트>'(기출 파트 is01~is20의 주제, topic '정보 <파트>')가 범위 하나이고, 범위 목록은 기출 단원(sec-u1~) 아래에 그 파트 순서로 묶는다.
const SECURITY_SELF=PARTS.units.filter(u=>u.subject==='정보보호론'&&!!u.scope?.topic);
// 9급 기출 파트가 있는 과목의 자체 제작 단원과 단원 id 앞머리(같은 주제의 기출 파트 id 앞에 붙는다). 범위 이름, 범위 목록, 파트 범례, 출처 줄이 이것을 본다.
const GICHUL_SELF={'컴퓨터일반':{units:COMPUTER_SELF,prefix:'comq-'},'정보보호론':{units:SECURITY_SELF,prefix:'secq-'}};
const gichulSelf=s=>GICHUL_SELF[s]?.units||[];
// 국어 문법(v219~): 논리 독해와 주제가 달라 범위 묶음을 따로 둔다.
const KOREAN_GRAMMAR_TOPICS={'문법 1장':'국어 문법 1장 음운론','문법 2장':'국어 문법 2장 형태론','문법 3장':'국어 문법 3장 통사론'};
// 공문서 수정, 국어 어휘(2026-10-07): 범위 묶음을 하나씩 더 둔다.
const KOREAN_DOC_TOPICS={'공문서 1장':'국어 공문서 수정 1장 올바른 문장 쓰기','공문서 2장':'국어 공문서 수정 2장 문장 부호 바로 쓰기','공문서 3장':'국어 공문서 수정 3장 〈한글 맞춤법〉 바로 쓰기'};
const KOREAN_VOCAB_TOPICS={'어휘 1장':'국어 어휘 1장 구별해서 써야 하는 주요 어휘','어휘 2장':'국어 어휘 2장 독해에 필요한 주요 한자 어휘'};
// 2025년부터 바뀐 출제 기조의 논리 추론(명제 추론, 강화와 약화, 숨은 전제, 토론 분석) 자체 제작(2026-10-17): 범위 묶음 '국어 새 기조'.
const KOREAN_NEW_TOPICS={'논리 추론':'국어 논리 추론(새 기조)'};
const KOREAN_TOPICS={'논리 1장':'1장 논증의 개념과 유형','논리 2장':'2장 명제 논리','논리 3장':'3장 정언 논리','논리 4장':'4장 술어 논리','논리 5장':'5장 귀납 논증','논리 6장':'6장 논리의 오류','독해 1장':'독해 1장 독해의 원리','독해 2장':'독해 2장 독해와 논증','독해 3장':'독해 3장 실전 독해 훈련'};
// 영어 ‘문법 공식 훈련’의 공식 하나 범위는 topic을 'formula:<공식 id>'로 두고, 그 공식에 속한 영어 Day 문제와 새 훈련 문제를 함께 담는다.
function topicMatch(lesson,topic){return !!lesson&&(lesson.topic===topic||(topic.startsWith('formula:')&&lesson.formula===topic.slice(8)));}
// all: 접힌 문제(핵심 20 밖)도 센다 — '이 강 문제 더 풀기'에 붙일 수를 셀 때만.
function inScope(c,scope,all=false){const subject=scope.subject||'',topic=TOPIC_SUBJECTS.has(subject)?scope.topic||'':'',round=hasRanges(subject)?scope.round||'':'';return (all?playableRaw(c):isPlayable(c))&&(!subject||c.subject===subject)&&(!topic||topicMatch(Content.lesson(c.id),topic))&&roundMatch(c,round);}
function orderedScope(round){return !!partScope(round)||!!topicScope(round)||!!lectureScope(round)||studyScope(round)!==null||!!paperScope(round)||Hanneung.rounds.includes(Number(round));}
const inCurrent=c=>inScope(c,scopeOf());
function sameScope(a,b){return !!a&&!!b&&(a.subject||'')===(b.subject||'')&&(a.topic||'')===(b.topic||'')&&(a.round||'')===(b.round||'');}
function scopeLabel(scope){
 const s=scope.subject;if(!s)return '전체 과목';
 const part=hasRanges(s)?partScope(scope.round):null;if(part)return s+' '+PARTS.unitOf(part).short+': '+PARTS.part(part).title;
 const paper=hasRanges(s)?paperScope(scope.round):null;if(paper)return s+' 기출 '+Gichul.paper(paper).range;
 if(s==='영어'&&(scope.topic||'').startsWith('formula:'))return '영어 문법 공식: '+ENGLISH_FORMULAS.title(scope.topic.slice(8));
 if(s==='영어')return '영어 '+({'':'전체','수일치':'수일치','영문법':'그 밖의 문법 연습','문법 공식 훈련':'문법 공식 훈련 새 문제'}[scope.topic||'']??scope.topic);
 if(s==='국어'&&KOREAN_TOPICS[scope.topic])return '국어 논리 독해 '+KOREAN_TOPICS[scope.topic];
 if(s==='국어'&&KOREAN_GRAMMAR_TOPICS[scope.topic])return '국어 '+KOREAN_GRAMMAR_TOPICS[scope.topic];
 if(s==='국어'&&(KOREAN_DOC_TOPICS[scope.topic]||KOREAN_VOCAB_TOPICS[scope.topic]||KOREAN_NEW_TOPICS[scope.topic]))return '국어 '+(KOREAN_DOC_TOPICS[scope.topic]||KOREAN_VOCAB_TOPICS[scope.topic]||KOREAN_NEW_TOPICS[scope.topic]).replace(/^국어 /,'');
 {const u=scope.topic?gichulSelf(s).find(x=>x.scope.topic===scope.topic):null;if(u)return s+' '+u.title;}
 if(s!=='한국사')return s+' 전체';
 const r=scope.round||'',t=topicRange(r),set=studyScope(r),lecture=lectureScope(r);
 if(t)return '한국사 '+StudyTopics.title(t.id)+(t.papers?' (기출만)':'');if(lecture)return '한국사 '+lectureTitle(lecture);if(set===0)return '한국사 요약자료 전체';if(set)return '한국사 요약자료 '+set+'묶음';if(r==='core')return '한국사 기존 핵심 복습';if(r)return '한국사 기출 '+r+'회';return '한국사 전체';
}
// Summary questions open from the first catalog number, so a new topic starts at its first question.
// Summary questions first (catalog order), then official papers from the newest round.
function catalogOrder(cards){const n=c=>{const q=STUDY_REVIEW_CATALOG.questions[c.id];if(q)return q.number;const g=Gichul.rank(c.id);if(g!==null)return 1000000+g;const p=Hanneung.get(c.id);return p?10000+(1000-p.round)*100+p.number:Infinity;};return cards.map((c,i)=>[c,i]).sort((a,b)=>{const x=n(a[0]),y=n(b[0]);return x===y?a[1]-b[1]:x<y?-1:1;}).map(p=>p[0]);}
function firstPass(ids){const first=new Map();for(const row of data.history.filter(h=>h.mode==='quiz'&&ids.has(h.cardId)).sort((a,b)=>(a.at||a.date).localeCompare(b.at||b.date)||a.id.localeCompare(b.id)))if(!first.has(row.cardId))first.set(row.cardId,row);return {answered:first.size,correct:[...first.values()].filter(h=>h.result==='correct').length};}
function appendPaper(parent,paper){
 if(!paper)return;
 const wrap=elem('div',undefined,'paper-image'),link=elem('a'),img=elem('img');
 link.href=paper.image;link.target='_blank';link.rel='noopener';link.setAttribute('aria-label',Hanneung.title(paper)+' 원문 크게 보기');
 img.src=paper.image;img.alt=Hanneung.title(paper)+' 원문 문제, 사료, 보기';img.width=paper.width;img.height=paper.height;img.loading='lazy';
 link.append(img);wrap.append(link,elem('small','문제를 누르면 크게 볼 수 있어요.'));
 const original=elem('a','국사편찬위원회 원본 문제지');original.href=paper.source;original.target='_blank';original.rel='noopener';wrap.append(original);
 const error=elem('p','문제 이미지를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 불러오세요.');error.hidden=true;
 const update=()=>{if(parent.id==='card'&&parent.querySelector('.paper-image img')===img)for(const b of parent.querySelectorAll('.quiz-choices button'))b.disabled=!!data.quizFeedback||!img.complete||!img.naturalWidth;};
 img.onerror=()=>{error.hidden=false;update();};img.onload=()=>{error.hidden=true;update();};
 error.append(btn('이미지 다시 불러오기',()=>{img.src=paper.image+'?retry='+Date.now();}));wrap.append(error);parent.append(wrap);
}
// 사진 보기 문항: 보기 자체가 사진이라 이름을 붙이면 답이 그대로 드러난다. 채점 전에는 번호만, 채점 뒤에는 이름을 붙인다.
// 공공누리 제1유형, CC BY, CC BY-SA는 출처표시가 의무인데 출처 문구에 국가유산 이름이 들어 있다(라이선스는 사진마다 출처 문구에 적혀 있다). 보기마다 붙이면 정답이 노출되므로
// 네 장의 출처를 보기 순서와 무관한 고정 순서(가나다순)로 문제 아래에 한 번만 모아 띄운다. 사진이 보이는 화면에는 언제나 함께 나온다.
function photoCredits(quiz){
 const box=elem('div',undefined,'photo-credits');
 box.append(elem('p','사진 출처 (보기 순서와 무관하게 가나다순으로 적었습니다)','photo-credit-head'));
 for(const name of Object.keys(quiz.choiceImages).sort((a,b)=>a.localeCompare(b,'ko')))box.append(elem('p',quiz.choiceImages[name].credit,'photo-credit'));
 return box;
}
function appendPhotoChoices(parent,quiz,pick,selected){
 const wrap=elem('div',undefined,'quiz-choices photo-choices'),imgs=[],buttons=[];
 quiz.choices.forEach((choice,i)=>{
  const meta=quiz.choiceImages[choice],cell=elem('div',undefined,'photo-cell'),button=elem('button');
  button.type='button';button.className='photo-choice';button.disabled=true;
  const img=elem('img');img.src=meta.src;img.alt=(i+1)+'번 사진: '+meta.alt;img.loading='lazy';img.decoding='async';
  button.append(img,elem('span',(i+1)+'번','photo-number'));
  if(pick){button.onclick=()=>pick(i);button.setAttribute('aria-label',(i+1)+'번 사진 고르기: '+meta.alt);}
  else{if(i===quiz.correctIndex)button.classList.add('quiz-correct');else if(i===selected)button.classList.add('quiz-wrong');}
  cell.append(button);if(!pick)cell.append(elem('small',(i+1)+'. '+choice,'photo-name'));
  wrap.append(cell);imgs.push(img);buttons.push(button);
 });
 parent.append(wrap);
 if(pick){
  const error=elem('p','보기 사진을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 불러오세요.','photo-error');error.hidden=true;
  const update=()=>{const ready=imgs.every(x=>x.complete&&x.naturalWidth);for(const b of buttons)b.disabled=!ready||!!data.quizFeedback;error.hidden=!imgs.some(x=>x.complete&&!x.naturalWidth);};
  for(const img of imgs){img.onload=update;img.onerror=update;}
  error.append(btn('사진 다시 불러오기',()=>{for(const img of imgs)if(!img.naturalWidth)img.src=img.src.split('?')[0]+'?retry='+Date.now();}));
  parent.append(error);update();
 }
 parent.append(photoCredits(quiz));
}
// '이 강 문제 더 풀기'(v179): 핵심 20 밖의 문제가 있는 한국사 강 범위와 그 강의 파트 범위에서만 보인다.
// 수 = 켜면 지금 범위에 더해지는 문제 수(켜 둔 동안에도 같은 수). 켜고 끄는 것은 강 단위(data.openLectures).
// v199 영어, 국어: 단원 범위(Day, 장)와 그 단원의 파트 범위는 단원 열쇠, 문법 공식 범위는 그 공식 열쇠('이 단원 문제 더 풀기', '이 공식 문제 더 풀기').
function moreScope(scope){const s=scope.subject||'';if(s!=='한국사'){if(!TOPIC_SUBJECTS.has(s))return null;const t=scope.topic||'',part=partScope(scope.round||''),unit=part?PARTS.unitOf(part):t?PARTS.units.find(u=>u.subject===s&&u.scope?.topic===t):null,key=t.startsWith('formula:')&&!part?t:unit?.id;return key&&hasFold(key)?key:null;}
 const r=scope.round||'',part=partScope(r),lecture=lectureScope(r)||(part?lectureScope(PARTS.unitOf(part)?.scope?.round):null);return lecture&&hasFold(lecture)?lecture:null;}
// 수 = 그 열쇠를 켜면 이 범위에 더해지는 문제 수(다른 열쇠로 이미 보이는 문제는 빼고, 켜 둔 동안에도 같은 수).
function moreCount(scope,lecture){const o=openLectureSet();return data.cards.filter(c=>{const k=foldKeys(c.id);return !!k&&k.includes(lecture)&&!k.some(x=>x!==lecture&&o.has(x))&&inScope(c,scope,true);}).length;}
function renderMoreToggle(scope){$('#moreLabel').hidden=true;}
// 범위 목록 한 줄에 붙이는 말(v179 강 줄과 같은 모양): '더 풀기 N문제' / '이 단원 문제 더 풀기 켬'.
function moreNote(sc){return '';}
function renderScopeStatus(scope){renderMoreToggle(scope);
 const r=hasRanges(scope.subject)?scope.round||'':'',numeric=Number(r),isRound=!!r&&Hanneung.rounds.includes(numeric),el=$('#roundScore');el.hidden=true;el.textContent='';
 if(isRound){const s=Hanneung.stats(numeric,data.history);el.textContent='첫 시도 '+s.answered+'/'+s.total+'문제, '+(s.complete?'점수 ':'현재 획득 ')+s.points+'/100점'+(s.bonus?' (공식 오류 문제 2점 포함)':'')+(s.complete?', '+(s.points>=60?'3급 이상 기준 도달':'3급 기준 60점 미만'):'');el.hidden=false;}
 else if(orderedScope(r)){const ids=new Set(data.cards.filter(c=>inScope(c,scope)).map(c=>c.id)),p=firstPass(ids);el.textContent='첫 시도 '+p.answered+'/'+ids.size+'문제, 정답 '+p.correct+'개';el.hidden=false;
  // 파트 하나 범위(v184): 복습 판정(하루 이상 지나 다시 푼 문제)과 한국사면 그 파트 기출 첫 풀이.
  const part=partScope(r);if(part){const byId=new Map(data.cards.filter(c=>isPlayable(c)&&c.subject===scope.subject).map(c=>[c.id,c])),x=partStats(PARTS.part(part),byId);el.textContent+=', '+reviewLine(x)+(x.weak?', ⚠ 약함':'')+(x.gichul?', '+gichulLine(x.gichul):'');}}
 const cancelled=$('#annulledQuestion');cancelled.hidden=!(isRound&&numeric===63);if(!cancelled.hidden&&!cancelled.querySelector('img'))appendPaper(cancelled,Hanneung.get('hanneung-63-42'));
}
function saveDraft(){if(!storageOK)return;persist();}
// BEGIN PICK — 문제 고르기(v502에서 새로 만듦, 사용자 2026-12-09). 규칙은 셋뿐이다:
//  ① 범위 안의 핵심 문제만(isPlayable — 핵심 밖은 접혀 있고 펴는 길이 없다)
//  ② 한 번이라도 푼 문제(맞힘, 틀림, 어느 과목, 기출 회차 포함)는 빼고
//  ③ 남은 문제를 번호 순서(기출은 원문 번호)로 낸다.
// 복습 주기, 재시도 대기, 형제 간격, 오답 위주 같은 옛 대기열은 모두 지웠다. 풀이 기록과 점수, 경험치는 그대로 쌓인다.
// 자리(pickCursor)는 범위를 바꿀 때 처음으로 돌아간다. 답을 내면 그 문제가 목록에서 빠지므로 같은 자리가 곧 다음 문제다.
let paperCursor=null;
// 안 푼 문제만(방금 답한 문제의 해설 화면이면 그 문제는 남긴다).
function unsolvedList(list){const {seen}=historyStats(),fb=data.quizFeedback?.cardId;return list.filter(c=>!seen.has(c.id)||c.id===fb);}
// 이 범위에서 낼 문제 목록(①②③).
function pickList(scope){return unsolvedList(catalogOrder(data.cards.filter(c=>isPlayable(c)&&inScope(c,scope))));}
function paperIndex(scope,list){if(!paperCursor||!sameScope(paperCursor.scope,scope))paperCursor={scope:{subject:scope.subject||'',topic:scope.topic||'',round:scope.round||''},index:0};
 if(paperWant){const k=list.findIndex(c=>c.id===paperWant);paperWant=null;if(k>=0)paperCursor.index=k;}
 if(paperCursor.index>=list.length||paperCursor.index<0)paperCursor.index=0;
 return paperCursor.index;}
function toggleGuess(id){if(!data.cards.some(c=>c.id===id))return false;const rows=data.guessMarks||[],prev=rows.find(r=>r.cardId===id),row={cardId:id,guess:!prev?.guess,at:Math.max(Date.now(),(prev?.at||0)+1)};return commit({...data,guessMarks:ProgressSync.unionGuesses(rows,[row])});}
function paperJump(index){if(!paperCursor)return;paperCursor={...paperCursor,index};sessionDirty=true;render();window.scrollTo(0,0);}
function paperNumber(card,i){const m=paperRoundScope(scopeOf())?/-(\d+)$/.exec(card.id):null;return (m?Number(m[1]):i+1)+'번';}
function paperNav(chosen,at){
 // v433: 파트 마지막 문제에서는 건너뛰기가 꺼져 있어 다음 단원으로 못 갔다(11/7 사용자) → 마지막 문제면 다음 기초 개념으로 간다(안 푼 문제가 남아도, never-dead-end).
 const last=at>=chosen.length-1,nx=last?conceptNextOf(scopeOf()):null;
 const box=elem('div',undefined,'paper-nav'),prev=btn('← 이전',()=>paperJump(at-1)),skip=nx?btn('다음 개념으로 →',()=>conceptOpen(nx),'paper-skip-next'):btn('건너뛰기 →',()=>paperJump(at+1)),pick=elem('select');
 prev.disabled=at<=0;skip.disabled=last&&!nx;
 // v405: ← →도 이 두 단추와 같은 일을 한다(누를 수 없으면 키도 아무것도 안 한다).
 keyAct.prev=prev.disabled?null:prev.onclick;keyAct.next=skip.disabled?null:skip.onclick;
 // 큰 범위(과목 전체 등 수천 문제)는 option을 문제마다 다시 그리지 않고 번호 칸 하나로 받는다.
 if(chosen.length>300){const num=elem('input');num.type='number';num.min='1';num.max=String(chosen.length);num.value=String(at+1);num.setAttribute('aria-label','문제 번호로 이동 (1~'+chosen.length+')');
  num.onchange=()=>{const n=Math.round(Number(num.value));if(n>=1&&n<=chosen.length&&n!==at+1)paperJump(n-1);else num.value=String(at+1);};box.append(prev,num,skip);return box;}
 pick.setAttribute('aria-label','문제 번호로 이동');
 chosen.forEach((c,i)=>{const o=elem('option',paperNumber(c,i));o.value=String(i);pick.append(o);});pick.value=String(at);pick.onchange=()=>paperJump(Number(pick.value));
 box.append(prev,pick,skip);return box;
}
// v386 파트 고르기(사용자 "파트선택 기능"): 문제 아래 고르기 하나. 지금 범위에 든 파트들(파트 범위면 그 단원의 파트들) 가운데 하나를 고르면 그 파트만 번호 순서로 푼다.
// 파트를 고르기 전 범위(partFrom, 이 화면에서만 기억)로 돌아가는 줄을 맨 위에 둔다.
let partFrom=null;
function partPicker(scope,chosen){
 const cur=partScope(scope.round||''),ids=new Set(chosen.map(c=>c.id));
 const units=cur?[PARTS.unitOf(cur)].filter(Boolean):PARTS.unitsFor(scope.subject||'').filter(u=>u.parts.some(p=>p.ids.some(id=>ids.has(id))));
 const parts=units.flatMap(u=>u.parts.filter(p=>cur||p.ids.some(id=>ids.has(id))).map(p=>({p,u})));
 if(!parts.length||(!cur&&parts.length<2))return null;
 const wrap=elem('label',undefined,'part-picker'),sel=elem('select');wrap.append(elem('span','파트'),sel);sel.setAttribute('aria-label','파트 고르기');
 const top=elem('option',cur?(partFrom?'← 파트 고르기 전 범위로':'이 단원 파트 '+parts.length+'개'):'범위 전체 ('+parts.length+'파트)');top.value='';sel.append(top);
 for(const {p,u} of parts){const o=elem('option',(units.length>1?u.short+': ':'')+p.title);o.value=p.id;sel.append(o);}
 sel.value=cur||'';
 sel.onchange=()=>{const v=sel.value,from=partFrom;if(!v){if(cur&&from)openScope(from);sel.value=cur||'';return;}if(v===cur)return;const back=cur?from:scopeOf();openScope({subject:scope.subject,topic:'',round:'part-'+v});partFrom=back;if(back)render();};
 return wrap;
}
// END PICK
// A wrong answer today also brings back the other questions on the same concept (still after the sibling gap).
// 푼 기록 집계(문제별 오답 횟수, 푼 횟수, 시도 여부).
let historyStatsCache=null;
// 문제별 오답 횟수, 푼 횟수와 시도 여부를 기존 history에서만 읽는다. 새 저장 필드가 없어 기기 간 동기화에도 그대로 남는다.
function historyStats(){
 if(historyStatsCache?.rows===data.history)return historyStatsCache.value;
 const wrong=new Map(),seen=new Set(),solves=new Map();
 for(const h of data.history){seen.add(h.cardId);solves.set(h.cardId,(solves.get(h.cardId)||0)+1);if(h.result==='wrong')wrong.set(h.cardId,(wrong.get(h.cardId)||0)+1);}
 const value={wrong,seen,solves};historyStatsCache={rows:data.history,value};return value;
}
const isMastered=c=>(c.streak||0)>=ReviewSchedule.MASTER_STREAK;
// BEGIN PART CHECK — 파트별 복습 판정(규칙은 part-check.js). v502에서 파트별 점검 풀이 모드는 지웠다.
// 파트별 상태: 외움 = 7, 14, 30일 단계를 모두 넘긴 문제(뱃지, 경험치와 같은 ReviewSchedule 단계).
// 복습 판정(v184, 2026-09-29 사용자: "파트별 판정이 애매하긴하다. 자체문제 풀때 해설을 보면 뒤에 문제 풀때 맞히기 쉬워지니까"):
// 하루 이상 지나 다시 푼 풀이만 센다 — 같은 날 앞서 그 문제나 같은 개념의 쌍둥이를 풀었거나 해설을 봤으면 연습이라 뺀다(규칙은 part-check.js delayed, judge).
// 문제마다 가장 최근의 판정 풀이 하나(지금 기억). 약한 파트 = 판정 문제가 20개(파트 문제가 20개보다 적으면 전부) 이상이고 그중 30% 이상이 틀림(설명 보고 맞힘 포함).
// v183의 "푼 적 있음, 틀린 적 있음" 기준은 같은 날 해설을 보고 푼 풀이까지 섞여 판정이 흐렸다.
// 판정 자체는 PartCheck.judge(같은 20, 30%). 여기 값은 안내 문구용 — parts.test가 둘이 같은지 본다(review-policy.test는 이 줄을 PartCheck 없이 읽는다).
const WEAK_MIN=20,WEAK_RATE=0.3;
// 자체 제작 문제 없이 9급 기출만 파트로 나눈 과목(2026-09-25~): 파트별 상태 첫 줄만 다르다.
const GICHUL_PART_SUBJECTS=new Set(['정보보호론','컴퓨터일반']);
let delayedCache=null;
function delayedResults(){
 const views=data.explanationViews||[];if(delayedCache?.rows===data.history&&delayedCache.views===views)return delayedCache.value;
 let value;try{value=PartCheck.delayed(data.history,views,ms=>day(new Date(ms)),h=>h.detail?.conceptId||h.cid||ReviewPolicy.concept(h.cardId));}catch{value=new Map();}
 delayedCache={rows:data.history,views,value};return value;
}
function reviewJudge(ids){return PartCheck.judge(ids,delayedResults());}
const reviewLine=j=>'복습 판정 '+(j.reviewed?j.right+'/'+j.reviewed:'아직');
// 파트별 상태 맨 위 범례(v184 부모 검토: 긴 문단 대신 한 줄에 하나).
function partLegend(s){
 const lines=[GICHUL_PART_SUBJECTS.has(s)?(gichulSelf(s).length?'파트 = 같은 주제를 묻는 9급 기출과 자체 제작 문제 묶음 (누르면 그 파트만 풀어요)':'파트 = 같은 주제를 묻는 9급 기출 묶음 (누르면 그 파트만 풀어요)'):'파트 = 한 강에서 같은 내용을 묻는 문제 묶음 (누르면 그 파트만 풀어요)',
  '외움 = 7일, 14일, 30일 뒤에 다시 맞힌 문제',
  '복습 판정 = 하루 이상 지나 다시 푼 문제 중 맞힌 수 (같은 날 해설 보고 푼 건 빼요)',
  '⚠ 약함 = 복습 판정 '+WEAK_MIN+'문제(파트가 작으면 전부) 중 '+Math.round(WEAK_RATE*100)+'% 이상 틀림'];
 if(s==='한국사')lines.push('기출 첫 풀이 = 이 파트 기출을 처음 풀어 맞힌 수. '+GICHUL_WEAK_MIN+'문제 이상 '+Math.round(GICHUL_WEAK_RATE*100)+'% 미만이면 기출 약함');
 const ul=elem('ul',undefined,'status part-legend');for(const t of lines)ul.append(elem('li',t));return ul;
}
// 한국사 파트의 기출(v184): 기초 개념 대입(basics.js apply)이 그 파트 상자(hist-<파트>)를 가리키는 한능검 심화, 9급 한국사 기출.
// 첫 풀이만(score.js firstAttempts — 설명 보고 맞힘은 틀림). ⚠ 약함과는 따로 보여 주고, 5문제 이상 풀어 70% 미만이면 '기출 약함'.
const GICHUL_WEAK_MIN=5,GICHUL_WEAK_RATE=0.7;
let partGichulIndex=null,firstCache=null;
function partGichulIds(partId){
 if(!partGichulIndex){partGichulIndex=new Map();for(const [id,box] of Content.applyBoxEntries()){if(!/^(hanneung|gichul)-/.test(id)||!box.startsWith('hist-'))continue;const k=box.slice(5);if(!partGichulIndex.has(k))partGichulIndex.set(k,[]);partGichulIndex.get(k).push(id);}}
 return partGichulIndex.get(partId)||[];
}
function firstTries(){if(firstCache?.rows!==data.history){let value;try{value=ExamScore.firstAttempts(data.history);}catch{value=new Map();}firstCache={rows:data.history,value};}return firstCache.value;}
function partGichul(partId){const ids=partGichulIds(partId);if(!ids.length)return null;const first=firstTries();let n=0,k=0;for(const id of ids){const a=first.get(id);if(!a)continue;n++;if(a.ok)k++;}
 return {total:ids.length,n,k,weak:n>=GICHUL_WEAK_MIN&&k/n<GICHUL_WEAK_RATE};}
const gichulLine=g=>g.n?'기출 첫 풀이 '+g.k+'/'+g.n+(g.weak?', 기출 약함':''):'이 파트 기출 '+g.total+'문제 — 아직 안 풂';
function partStats(p,byId){const ids=p.ids.filter(id=>byId.has(id));let mastered=0,fresh=0;const {seen}=historyStats();
 for(const id of ids){if(isMastered(byId.get(id)))mastered++;if(!seen.has(id))fresh++;}
 const j=reviewJudge(ids);return {...j,mastered,fresh,gichul:PARTS.unitOf(p.id)?.subject==='한국사'?partGichul(p.id):null};}
// 범위가 단원 하나(또는 파트 하나)면 그 단원들(파트 상태 화면의 현재 단원 찾기에 쓴다).
function scopeUnits(scope){
 const s=scope.subject||'';if(!s)return null;const units=PARTS.unitsFor(s);if(!units.length)return null;
 const topic=TOPIC_SUBJECTS.has(s)?scope.topic||'':'',round=hasRanges(s)?scope.round||'':'';
 const part=partScope(round);if(part)return [{...PARTS.unitOf(part),parts:[PARTS.part(part)]}];
 if(!topic&&!round)return units;
 const lecture=lectureScope(round),unit=units.find(u=>u.scope.topic===topic&&u.scope.round===(lecture?'lecture-'+lecture:round));
 return unit?[unit]:null;
}
function currentPartUnit(subject){const s=scopeOf();if(s.subject!==subject)return null;const part=partScope(s.round);if(part)return PARTS.unitOf(part).id;const u=scopeUnits(s);return u&&u.length===1?u[0].id:null;}
function renderParts(){
 const s=viewSubject,units=PARTS.unitsFor(s),body=$('#partsBody');$('#partsTitle').textContent=s+' 파트별 상태';body.replaceChildren();
 const byId=new Map(data.cards.filter(c=>isPlayable(c)&&c.subject===s).map(c=>[c.id,c])),open=currentPartUnit(s)||units[0]?.id;
 body.append(partLegend(s));
 for(const u of units){
  const rows=u.parts.map(p=>[p,partStats(p,byId)]).filter(([,x])=>x.n),weak=rows.filter(([,x])=>x.weak).length,total=rows.reduce((n,[,x])=>n+x.n,0);if(!rows.length)continue;
  const fold=elem('details',undefined,'range-fold part-unit'),g=elem('div',undefined,'menu-list');fold.open=u.id===open;fold.dataset.unit=u.id;
  fold.append(elem('summary',u.title+': '+rows.length+'파트, '+total+'문제'+(weak?', 약한 파트 '+weak:''),'range-heading'),g);
  for(const [p,x] of rows){const item=menuItem(p.title+(x.weak?' ⚠ 약함':''),x.n+'문제, 외움 '+x.mastered+', '+reviewLine(x)+', 안 푼 핵심 문제 '+x.fresh+(x.gichul?', '+gichulLine(x.gichul):''),()=>openScope({subject:s,topic:'',round:'part-'+p.id}),'menu-item part-item'+(x.weak?' is-weak':''));item.dataset.part=p.id;g.append(item);if(partBasics(p).length){const b=menuItem('기초 개념 보기',p.title+': 외울 말, 표, 규칙만 한 화면에',()=>openBasics(p.id),'menu-item part-basics');b.dataset.basics=p.id;g.append(b);}}
  body.append(fold);
 }
}
// END PART CHECK
// 경험치, 레벨(xp.js). 풀면 언제나 오르고, 처음 맞힘, 틀렸던 문제 맞힘이 크게 오른다. 하루 목표는 과목마다 사용자가 정했을 때만(전체 목표는 v135에서 없앰).
function renderXp(){
 let s;try{s=StudyXp.summary(visibleRecords(),visibleViews(),StudyXp.day());}catch{$('#xpCard').hidden=true;return;}
 const o=StudyXp.overallBadges(subjectBadges());
 $('#xpCard').hidden=false;$('#xpLevel').replaceChildren(levelBadge(s.level),document.createTextNode(' Lv '+s.level));
 $('#xpAcc').replaceChildren(badgeChip(o.exam,null),badgeChip(o.self,null));
 $('#xpStreak').textContent=s.streak?'🔥 '+s.streak+'일 연속'+(s.solvedToday?'':' (오늘 풀면 이어져요)'):'오늘 한 문제 풀면 🔥 연속 시작';
 $('#xpBar').max=s.need;$('#xpBar').value=s.into;
 $('#xpText').textContent='다음 레벨까지 '+(s.need-s.into)+' XP, 오늘 +'+s.todayXp+' XP ('+s.todaySolves+'문제), 누적 '+s.total+' XP';
 const goals=subjectGoals(),per=todayBySubject(),parts=Object.entries(goals).map(([sub,g])=>sub+' '+(per[sub]||0)+'/'+g+((per[sub]||0)>=g?' ✅':''));
 // v135: 전체 하루 목표는 없앴다(사용자: "전체 목표는 제거"). 과목 목표만 모아 보여 준다.
 $('#xpGoal').textContent=parts.length?'오늘 과목 목표: '+parts.join(', '):'';$('#xpGoal').hidden=!parts.length;
}
// 과목별 하루 목표(v135, 사용자: "오늘 풀 문제 목표도 과목별로 커스텀하게 — 현재는 구분이 안 되어 있음"). data.dailyGoals = {과목: 문제 수}.
function subjectGoals(){const g=data.dailyGoals;return g&&typeof g==='object'?Object.fromEntries(Object.entries(g).filter(([s])=>subjectVisible(s))):{};}
function todayBySubject(){const bySubject=new Map(data.cards.map(c=>[c.id,c.subject]));try{return StudyXp.solvesBySubject(visibleRecords(),id=>bySubject.get(id)||null,StudyXp.day());}catch{return {};}}
function goalLine(done,goal){return done>=goal?'✅ 오늘 목표 달성 '+done+'/'+goal+'문제':'오늘 목표 '+done+'/'+goal+'문제';}
function setSubjectGoal(subject,value){
 const next=structuredClone(data),goals={...(next.dailyGoals||{})};if(value===null)delete goals[subject];else goals[subject]=value;
 if(Object.keys(goals).length)next.dailyGoals=goals;else delete next.dailyGoals;
 if(commit(next)){render();notify(value===null?subject+' 하루 목표를 없앴어요.':subject+' 하루 목표를 '+value+'문제로 정했어요.');}
}
function renderSubjectGoal(s){
 const goal=subjectGoals()[s],done=todayBySubject()[s]||0;
 $('#subjectGoalText').textContent=goal?goalLine(done,goal):'';$('#subjectGoalText').hidden=!goal;
 $('#subjectGoalEdit').querySelector('summary').textContent=goal?'이 과목 하루 목표 바꾸기 ('+goal+'문제)':'이 과목 하루 목표 정하기';
 if(document.activeElement?.id!=='subjectGoalInput')$('#subjectGoalInput').value=goal||'';
}
// 과목 레벨(v124): 육각형 안의 숫자 = 레벨(노력). 색은 없다 — 실력은 v146부터 뱃지 둘(기출, 자체제작)이 따로 보여 준다.
function subjectLevels(history=data.history){const bySubject=new Map(data.cards.map(c=>[c.id,c.subject]));try{return StudyXp.bySubject(visibleRecords(history),visibleViews(),id=>bySubject.get(id)||null);}catch{return {};}}
function levelBadge(level=1,big){const b=elem('span',undefined,'level-badge lv-plain'+(big?' big':''));b.setAttribute('aria-label','레벨 '+level);b.title='Lv '+level;b.append(elem('small','Lv'),elem('b',String(level)));return b;}
// 뱃지(v146, 사용자 결정 2026-09-23) — 과목마다 둘:
// , 기출 뱃지: 예상 점수(score.js, 공무원 9급 기출 첫 풀이)를 등급표(xp.js TIERS)에 %로 댄다. 20문제 미만이면 '아직'.
// , 자체제작 뱃지: 파트마다 외운 비율의 평균(파트마다 같은 무게). 외움 = 복습 일정과 같은 단계 규칙(ReviewSchedule.step)으로 7, 14, 30일 통과.
// selfGroups: 과목의 자체제작 문제를 파트로 나눈다. 파트(parts.js)가 없는 문제는 연습 주제(영어 수일치, 그 밖의 문법 연습)마다 한 파트,
// 주제도 없으면 과목마다 '그 밖의 문제' 한 파트(누를 범위가 없어 설명에서 링크 없이 보인다). 자체제작 문제가 없는 과목은 '아직'.
let selfGroupsCache=null;
function selfGroups(subject){
 if(selfGroupsCache?.cards!==data.cards)selfGroupsCache={cards:data.cards,map:new Map()};
 const hit=selfGroupsCache.map.get(subject);if(hit)return hit;
 const ids=new Set(data.cards.filter(c=>c.subject===subject&&isPlayable(c)&&!StudyXp.isExam(c.id)).map(c=>c.id)),groups=[],rest=new Map();
 for(const u of PARTS.unitsFor(subject))for(const p of u.parts){const g=p.ids.filter(id=>ids.has(id));if(g.length)groups.push({id:p.id,title:u.short+' '+p.title,ids:g,scope:{subject,topic:'',round:'part-'+p.id}});}
 for(const id of ids){if(PARTS.partOf(id))continue;const t=TOPIC_SUBJECTS.has(subject)?Content.lesson(id)?.topic||'':'';if(!rest.has(t))rest.set(t,[]);rest.get(t).push(id);}
 for(const [t,g] of [...rest].sort((x,y)=>Number(!x[0])-Number(!y[0])))groups.push(t?{id:'topic:'+t,title:scopeLabel({subject,topic:t}).replace(subject+' ',''),ids:g,scope:{subject,topic:t,round:''}}:{id:'rest',title:'그 밖의 문제',ids:g,scope:null});
 selfGroupsCache.map.set(subject,groups);return groups;
}
// 과목 → {exam, self} 뱃지. history를 바꿔 넣으면 그 기록 기준(방금 푼 풀이 전후 비교).
let badgeCache=null;
function subjectBadges(history=data.history){
 const live=history===data.history;if(live&&badgeCache&&badgeCache.history===history&&badgeCache.cards===data.cards&&badgeCache.target===data.targetExam)return badgeCache.value;
 const bySubject=new Map(data.cards.map(c=>[c.id,c.subject])),subjectOf=id=>bySubject.get(id)||null,out={};
 let states=new Map(),score=null;
 try{states=StudyXp.conceptStates(StudyXp.ledger(history).filter(r=>!StudyXp.isExam(r.cardId)),ReviewPolicy.concept);}catch{}
 try{score=ExamScore.summary(history,subjectOf,data.targetExam);}catch{}
 // 한국사 기출 뱃지는 한능검 심화 기출로 매긴다(2027년부터 9급 한국사는 한능검 3급으로 대체).
 for(const s of subjectsList()){const row=score?.subjects.find(x=>x.subject===s);out[s]={exam:StudyXp.examBadge(s==='한국사'?row?.hanneung||{source:'한능검 심화',n:0,need:ExamScore.MIN,ready:false}:row),self:StudyXp.selfBadge(states,selfGroups(s),ReviewPolicy.concept)};}
 if(live)badgeCache={history,cards:data.cards,target:data.targetExam,value:out};
 return out;
}
// 뱃지 칩: 작은 육각형 색 + '기출 실버'. 누르면 설명(subject=null이면 홈 카드의 전체 뱃지).
function badgeChip(b,subject){
 const label=b.kind==='exam'?'기출':'자체제작',name=b.ready?b.tier.name:'아직',x=btn('',()=>openBadgeInfo(subject,b.kind),'badge-chip'+(b.ready?'':' is-empty'));
 x.type='button';x.dataset.badge=b.kind;x.dataset.tier=b.ready?b.tier.id:'none';x.setAttribute('aria-label',(subject?subject+' ':'전체 ')+label+' 뱃지 '+name+' — 눌러서 설명 보기');
 x.append(elem('i',undefined,'chip-hex'+(b.ready?' tier-'+b.tier.id:'')),elem('span',label+' '+name));return x;
}
function badgeChips(badges,subject){const row=elem('div',undefined,'badge-chips');row.append(badgeChip(badges.exam,subject),badgeChip(badges.self,subject));return row;}
function emptyBadges(){return {exam:StudyXp.examBadge(null),self:StudyXp.selfBadge(new Map(),[])};}
// 뱃지 설명(#badgeInfo): 화면 아래에 뜨는 짧은 설명. 약한 파트 이름을 누르면 그 파트 범위를 연다.
let badgeInfoOpen=null;
function openBadgeInfo(subject,kind){badgeInfoOpen={subject,kind};renderBadgeInfo();}
function closeBadgeInfo(){badgeInfoOpen=null;$('#badgeInfo').hidden=true;}
function renderBadgeInfo(){
 const box=$('#badgeInfo');if(!badgeInfoOpen){box.hidden=true;return;}
 const {subject,kind}=badgeInfoOpen,all=subjectBadges(),b=subject?(all[subject]||emptyBadges())[kind]:StudyXp.overallBadges(all)[kind],x=StudyXp.explainBadge(b);
 const head=elem('div',undefined,'badge-info-head'),title=elem('h3',undefined,'badge-info-title');title.id='badgeInfoTitle';
 title.append(elem('i',undefined,'chip-hex'+(b.ready?' tier-'+b.tier.id:'')),document.createTextNode((subject?subject+' ':'')+x.title));
 const close=btn('닫기',closeBadgeInfo,'badge-info-close');close.type='button';head.append(title,close);box.replaceChildren(head);
 for(const line of x.lines)box.append(elem('p',line,'badge-info-line'));
 if(x.weak.length){const w=elem('div',undefined,'badge-info-weak');w.append(elem('span',x.weakLabel+':'));
  for(const g of x.weak){const label=g.title+' '+(Number.isInteger(g.pct)?g.pct:g.pct.toFixed(1))+'%';
   if(g.scope){const link=btn(label,()=>{closeBadgeInfo();openScope(g.scope);},'badge-info-part');link.type='button';link.dataset.scope=JSON.stringify(g.scope);w.append(link);}
   else w.append(elem('span',label,'badge-info-part is-plain'));}
  box.append(w);}
 if(x.note)box.append(elem('p',x.note,'badge-info-note'));
 box.hidden=false;
}
// 방금 푼 풀이의 경험치와 과목 레벨, 뱃지 변화. 뱃지는 등급이 오를 때(기출 뱃지가 처음 생길 때 포함)만 알린다 — 내려가는 건 설명에서 본다.
const tierRank=t=>t?StudyXp.TIERS.length-StudyXp.TIERS.findIndex(x=>x[1]===t.id):0;
function xpAwardNode(reviewId){
 let a;try{a=StudyXp.lastAward(visibleRecords(),visibleViews(),reviewId);}catch{return null;}if(!a)return null;
 const box=elem('div',undefined,'xp-award'+(a.parts.length>1?' is-bonus':''));
 box.append(elem('strong','+'+a.xp+' XP'),elem('span',a.parts.map(p=>p.label+' +'+p.xp).join(', ')));
 if(a.levelAfter>a.levelBefore)box.append(elem('p','🎉 레벨 '+a.levelAfter+' 달성!','xp-levelup'));
 const subject=data.cards.find(c=>c.id===a.cardId)?.subject;
 if(subject){const earlier=data.history.filter(h=>h.id!==reviewId),now=subjectLevels()[subject],before=subjectLevels(earlier)[subject];
  if(now){const bNow=subjectBadges()[subject]||emptyBadges(),bBefore=subjectBadges(earlier)[subject]||emptyBadges();
   const line=elem('div',undefined,'xp-subject');line.append(levelBadge(now.level),elem('span',subject+' Lv '+now.level+', 다음까지 '+(now.need-now.into)+' XP','xp-subject-text'),badgeChips(bNow,subject));box.append(line);
   if(now.level>(before?.level||1))box.append(elem('p','🎉 '+subject+' 레벨 '+now.level+' 달성!','xp-levelup'));
   if(bNow.exam.ready&&tierRank(bNow.exam.tier)>tierRank(bBefore.exam.tier))box.append(elem('p','🏅 '+subject+' 기출 '+bNow.exam.tier.name+' 뱃지! 예상 점수 '+bNow.exam.score+'점','xp-levelup'));
   // 자체제작은 아이언(0%)에서 시작하므로 아이언이 '생긴' 것은 알리지 않는다.
   if(bNow.self.ready&&bBefore.self.ready&&tierRank(bNow.self.tier)>tierRank(bBefore.self.tier))box.append(elem('p','🏅 '+subject+' 자체제작 '+bNow.self.tier.name+' 뱃지! 파트별 외운 비율 평균 '+bNow.self.pct+'%','xp-levelup'));}}
 return box;
}
// 예상점수(score.js): 기출 첫 풀이만, 4과목 평균 + 가산점을 사용자가 정한 목표와 비교한다(기본 국가직 전산9급 95, 가산 5).
function examScore(){const bySubject=new Map(data.cards.map(c=>[c.id,c.subject]));return ExamScore.summary(visibleRecords(),id=>bySubject.get(id)||null,data.targetExam);}
const fmt1=x=>Number.isInteger(x)?String(x):x.toFixed(1);
function renderScoreLine(){
 let s;try{s=examScore();}catch{$('#homeScore').hidden=true;return;}$('#homeScore').hidden=false;
 $('#homeScore').textContent=s.total?'예상 '+fmt1(s.total.score)+'점 / 목표 '+fmt1(s.target.cutoff)+'점 ('+(s.total.gap>=0?'+':'')+fmt1(s.total.gap)+'), '+s.target.name+' ›'
  :'예상점수: 기출을 더 풀면 나와요 — '+s.missing.map(m=>m.subject+' '+m.need+'문제').join(', ')+' ›';
}
function renderScore(){
 let s;try{s=examScore();}catch{$('#scoreTotal').textContent='풀이 기록을 확인해야 해요.';return;}
 $('#scoreTarget').textContent='목표: '+s.target.name+', 합격선 '+fmt1(s.target.cutoff)+'점(가산점 포함), 내 가산점 '+fmt1(s.target.bonus)+'점';
 if(s.total){$('#scoreTotal').replaceChildren(document.createTextNode('예상 '+fmt1(s.total.score)+'점'),elem('small','범위 '+fmt1(s.total.low)+'~'+fmt1(s.total.high)+', 4과목 평균 '+fmt1(s.total.raw)+' + 가산 '+fmt1(s.target.bonus),'score-sub'));
  $('#scoreGap').textContent=s.total.gap>=0?'✅ 목표보다 '+fmt1(s.total.gap)+'점 높아요':'목표까지 '+fmt1(-s.total.gap)+'점 더 필요해요';$('#scoreGap').className='score-gap '+(s.total.gap>=0?'is-over':'is-under');}
 else{$('#scoreTotal').textContent='4과목 모두 기출을 20문제 이상 처음 풀면 예상점수가 나와요.';$('#scoreGap').textContent='남은 것: '+s.missing.map(m=>m.subject+' '+m.need+'문제').join(', ');$('#scoreGap').className='score-gap';}
 const body=$('#scoreRows');body.replaceChildren();
 for(const x of s.subjects){if(!subjectVisible(x.subject))continue;if(!x.ranked&&!x.n&&!x.self)continue;const tr=elem('tr',undefined,x.ranked?'':'score-unranked');
  const name=elem('td',x.subject);if(!x.ranked)name.append(elem('small',' 평균 제외'));const tried=elem('td',x.n?x.correct+'/'+x.n:'0');if(x.self)tried.append(elem('small','자체제작 '+x.self.rate+'% ('+x.self.n+')','score-self'));
  tr.append(name,elem('td',x.ready?String(x.score):'—','score-num'),elem('td',x.ready?x.low+'~'+x.high:x.n?x.need+'문제 더':'—','score-num'),tried);body.append(tr);}
 if(document.activeElement?.closest?.('#targetEdit'))return;
 $('#targetName').value=s.target.name;$('#targetCutoff').value=s.target.cutoff;$('#targetBonus').value=s.target.bonus;
}
function saveTarget(value){
 const next=structuredClone(data);if(value===null)delete next.targetExam;else next.targetExam=value;
 if(commit(next)){renderScore();renderScoreLine();notify(value===null?'목표를 기본값으로 되돌렸어요.':'목표를 저장했어요.');}
}
let creditHistoryLimit=14;
function renderStudyCredit(){
 try{
  const s=StudyCredit.summary(visibleRecords(),StudyCredit.day(),visibleViews());
  $('#studyToday').textContent=StudyCredit.format(s.todayMinutes);$('#studyTotal').textContent=StudyCredit.format(s.totalMinutes);
  $('#studyCreditCount').textContent='오늘 풀이 '+s.todayAttempts+'회, 해설 '+s.todayExplanations+'회 / 누적 풀이 '+s.attempts+'회, 해설 '+s.explanations+'회';
  $('#studyCreditExcluded').textContent=s.excluded?'문제풀이 여부가 확인되지 않는 이전 기록 '+s.excluded+'건은 제외했어요.':'';
  const list=$('#studyTimeHistory');list.replaceChildren();
  for(const row of s.days.slice(0,creditHistoryLimit))list.append(elem('li',row.date+': 풀이 '+row.attempts+'회, 해설 '+row.explanations+'회, '+StudyCredit.format(row.minutes)));
  if(!s.days.length)list.append(elem('li','문제를 풀고 채점하면 날짜별 환산 시간이 남아요.'));
  $('#studyTimeMore').hidden=s.days.length<=creditHistoryLimit;
 }catch{
  $('#studyToday').textContent='확인 필요';$('#studyTotal').textContent='확인 필요';$('#studyCreditCount').textContent='저장된 풀이 기록을 확인해야 해요.';$('#studyTimeHistory').replaceChildren();$('#studyTimeMore').hidden=true;
 }
}
function viewed(reviewId){return (data.explanationViews||[]).some(v=>v.id===reviewId);}
function nextLabel(reviewId){return viewed(reviewId)?'다음 문제':'해설 건너뛰고 다음 문제';}
function updateExplanationCredits(){for(const node of document.querySelectorAll('[data-explanation-review]'))node.querySelector('.explanation-credit').textContent=viewed(node.dataset.explanationReview)?'해설 열기: 환산 시간 +1분 반영됨':'이 풀이의 해설을 처음 펼치면 +1분';const next=$('#nextQuestion');if(next)next.textContent=nextLabel(next.dataset.review);}
function creditExplanation(reviewId){
 const review=data.history.find(h=>h.id===reviewId&&h.mode==='quiz');if(!review)return;
 if((data.explanationViews||[]).some(v=>v.id===reviewId)){updateExplanationCredits();return;}
 const next=structuredClone(data);next.explanationViews=StudyCredit.unionExplanations(next.explanationViews||[],[{id:reviewId,openedAt:Date.now()}]);
 if(commit(next)){renderStudyCredit();updateExplanationCredits();}
}
function attachExplanationCredit(details,reviewId,location){
 if(!reviewId||!data.history.some(h=>h.id===reviewId&&h.mode==='quiz'))return;
 details.dataset.explanationReview=reviewId;details.dataset.explanationKey=location+'-'+reviewId;
 details.append(elem('small',(data.explanationViews||[]).some(v=>v.id===reviewId)?'해설 열기: 환산 시간 +1분 반영됨':'이 풀이의 해설을 처음 펼치면 +1분','explanation-credit'));
 // Listen to the user's summary activation, not a programmatic open-state restoration.
 details.querySelector('summary').addEventListener('click',()=>{if(!details.open)creditExplanation(reviewId);});
}
// 그 문제의 지난 풀이 기록 한 줄. 틀린 적이 있으면 그렇다고 먼저 적는다. skipId는 지금 채점한 풀이(채점 화면에서는 뺀다).
function pastRecordLine(cardId,skipId){
 const rows=data.history.filter(h=>h.cardId===cardId&&h.mode==='quiz'&&h.id!==skipId).sort((a,b)=>(a.at||a.date).localeCompare(b.at||b.date)||a.id.localeCompare(b.id));if(!rows.length)return null;
 const wrong=rows.filter(h=>h.result==='wrong').length,mark=h=>h.result==='correct'?'맞음':h.result==='wrong'?'틀림':'헷갈림',when=h=>{const p=String(h.date||'').split('-');return p.length===3?Number(p[1])+'월 '+Number(p[2])+'일':'';};
 const p=elem('p',undefined,'past-record'+(wrong?' past-wrong':''));
 p.append(elem('strong',wrong?'틀린 적 있는 문제':'전에 푼 문제'),document.createTextNode('지난 풀이 '+rows.length+'번'+(wrong?' 가운데 '+wrong+'번 틀림':'')+': '+rows.slice(-5).map(h=>(when(h)+' '+mark(h)).trim()).join(', ')+(rows.length>5?' (최근 5번)':'')));
 return p;
}
function feedbackReviewId(feedback){
 if(feedback.reviewId)return feedback.reviewId;
 return data.history.filter(h=>h.cardId===feedback.cardId&&h.mode==='quiz'&&(!feedback.exercise?.exerciseId||!(h.detail?.exerciseId||h.ex)||Practice.canonical(h.detail?.exerciseId||h.ex)===feedback.exercise.exerciseId)).sort((a,b)=>(a.at||a.date).localeCompare(b.at||b.date)||a.id.localeCompare(b.id)).at(-1)?.id;
}
function restoreExplanationPanels(keys){for(const node of document.querySelectorAll('[data-explanation-key]'))if(keys.has(node.dataset.explanationKey))node.open=true;}
function appendCorrection(parent,snapshot){const update=ContentCorrections.find(snapshot);if(!update)return;const note=elem('div',undefined,'content-correction');note.append(elem('strong','문제와 해설 수정 안내'),elem('p','아래 기록은 수정 전 문제의 당시 채점 결과입니다.'),elem('p',update.note),elem('p','현재 문제: '+update.question),elem('p','현재 정답: '+update.answer),elem('p',update.explanation));parent.append(note);}
// English sentence options carry per-option marks: null when the sentence is right, else [{wrong,fix}]. Show the change in place.
// A mark may carry neighbor words for uniqueness ("tourists visited" → "tourists visiting"); strikeNodes paints only the words that change.
// The right sentence gets a label that fits the question: translation items (우리말을 영어로 옳게 옮긴 것) are judged on meaning too.
function okLabel(quiz){return /옳게 옮긴/.test(quiz?.question||'')?' (옳게 옮김)':' (어법상 옳음)';}
// 낱말 단위로 견주어 실제로 빠지는 낱말만 긋는다. 들어가는 낱말은 inline이면 그 자리에 초록 글씨(내 답 줄),
// 아니면(아래에 고친 문장이 따로 나오는 해설) 빠지는 낱말 옆이 아닌 자리에만 ∨.
// 예: approached to our → approached our = 'to'만, why is the printer jammed → why the printer is jammed = 'is'를 긋고 jammed 앞에 ∨(또는 is).
function strikeNodes(wrong,fix,inline=false){
 const a=wrong.split(' '),b=fix.split(' '),n=a.length,m=b.length,L=Array.from({length:n+1},()=>new Array(m+1).fill(0));
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)L[i][j]=a[i]===b[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
 const ops=[];let i=0,j=0;while(i<n||j<m){if(i<n&&j<m&&a[i]===b[j]){ops.push(['keep',a[i]]);i++;j++;}else if(i<n&&(j>=m||L[i+1][j]>=L[i][j+1]))ops.push(['del',a[i++]]);else{ops.push(['ins']);j++;}}
 const out=[],word=(t,c)=>{if(out.length)out.push(document.createTextNode(' '));out.push(c?elem(c==='choice-fix'?'span':'mark',t,c):document.createTextNode(t));};
 ops.forEach((o,k)=>{if(o[0]==='keep')word(o[1]);else if(o[0]==='del')word(o[1],'choice-error choice-struck');
  else if(ops[k-1]?.[0]!=='ins'){const run=[];for(let x=k;ops[x]?.[0]==='ins';x++)run.push(x);const near=t=>t?.[0]==='del';
   if(inline){const words=[];let jj=0;for(let x=0;x<=run.at(-1);x++)if(ops[x][0]!=='del'){if(x>=k)words.push(b[jj]);jj++;}word(words.join(' '),'choice-fix');}
   else if(!near(ops[k-1])&&!near(ops[run.at(-1)+1])){const g=elem('mark','∨','choice-error choice-gap');g.title='여기에 낱말이 들어감';if(out.length)out.push(document.createTextNode(' '));out.push(g);}}});
 return out;
}
// struck: the option's full corrected sentences follow underneath, so the words that go are only struck out (∨ where words come in).
function markedChoice(text,marks,ok=' (어법상 옳음)',struck=false){
 const span=elem('span');let start=0;
 const hits=(marks||[]).map(m=>({m,at:text.indexOf(m.wrong)})).filter(h=>h.at>=0).sort((a,b)=>a.at-b.at);
 for(const {m,at} of hits){if(at<start)continue;span.append(document.createTextNode(text.slice(start,at)));
  span.append(...strikeNodes(m.wrong,m.fix,!struck));start=at+m.wrong.length;}
 span.append(document.createTextNode(text.slice(start)));if(!marks)span.append(elem('span',ok,'choice-ok'));return span;
}
function markedLine(label,quiz,i){const p=elem('p',label+(i+1)+'. ');p.append(markedChoice(quiz.choices[i],quiz.marks[i],okLabel(quiz)));return p;}
// quiz.fixes[i]: every correct English sentence for option i (null = none written). The first is the one to write on the exam (★ when there are several).
// Words that differ from the option's own English are painted green.
function englishOf(choice){const at=choice.indexOf(' → ');return at<0?choice:choice.slice(at+3);}
function fixLine(base,fix,best){
 const a=base.split(' '),b=fix.split(' ');let s=0,e=0;
 while(s<a.length&&s<b.length&&a[s]===b[s])s++;
 while(e<a.length-s&&e<b.length-s&&a[a.length-1-e]===b[b.length-1-e])e++;
 const pre=b.slice(0,s).join(' '),mid=b.slice(s,b.length-e).join(' '),post=b.slice(b.length-e).join(' ');
 const p=elem('p',undefined,'choice-fix-line');p.append(elem('span','✓','choice-fix-check'));const en=elem('span',undefined,'choice-fix-text');
 en.append(document.createTextNode(pre+(pre&&(mid||post)?' ':'')));if(mid)en.append(elem('mark',mid,'choice-fix-word'));en.append(document.createTextNode((post&&mid?' ':'')+post));
 if(best)en.append(elem('span','★추천','choice-fix-best'));p.append(en);return p;
}
// 대괄호 고르기 문제(보기 = 문장 속 조각)는 고친 문장 전체를 해설 맨 위에 한 번 보여 준다(quiz.sentence).
function sentenceLine(quiz){if(!quiz.sentence)return [];const base=(quiz.question.split('\n').find(l=>l.includes('['))||'').replace(/[\[\]]/g,''),box=elem('div',undefined,'choice-sentence');box.append(elem('strong','바르게 고친 문장'),fixLine(base,quiz.sentence,false));return [box];}
function fixLines(quiz,i){const list=quiz.fixes?.[i];if(!list?.length)return [];const base=englishOf(quiz.choices[i]);return list.map((f,k)=>fixLine(base,f,k===0&&list.length>1));}
// Each option as its own block: the sentence (wrong words marked) and that option's explanation right under it.
function choiceExplanations(quiz,split,picked){
 const box=elem('div',undefined,'choice-explanations');box.append(...sentenceLine(quiz));
 quiz.choices.forEach((c,i)=>{
  const answer=i===quiz.correctIndex,mine=i===picked&&!answer,item=elem('div',undefined,'choice-explain'+(answer?' is-answer':mine?' is-picked':''));
  const head=elem('p',(i+1)+'. ','choice-explain-sentence');head.append(...(quiz.marks?[markedChoice(c,quiz.marks[i],okLabel(quiz),!!quiz.fixes?.[i]?.length)]:underlinedNodes(c)));
  if(answer)head.append(elem('span','정답','choice-answer-tag'));if(mine)head.append(elem('span','내 답','choice-picked-tag'));
  item.append(head,...fixLines(quiz,i),elem('p',split.per[i],'choice-explain-text'));box.append(item);
 });
 if(split.rest.length)box.append(...explanationParts(split.rest.join('\n\n')));
 return box;
}
function markedList(quiz){const box=elem('div',undefined,'marked-choices');box.append(elem('strong','보기별 틀린 곳'));quiz.choices.forEach((c,i)=>{const p=elem('p',(i+1)+'. ','example');p.append(markedChoice(c,quiz.marks[i],okLabel(quiz),!!quiz.fixes?.[i]?.length));box.append(p,...fixLines(quiz,i));});return box;}
// 기출형 자료 제시 문제는 발문 뒤 빈 줄 다음에 [자료 이름]으로 시작하는 자료를 둔다. 발문은 크게, 자료는 상자에 보통 글씨로 보여 준다.
// 자료 상자가 코드('[코드]')이거나 표처럼 칸을 맞춘 글(세로줄 ' | ', 들여쓴 줄)이면 고정폭 글꼴로 보인다(.question-clue.mono) — 들여쓰기와 칸이 어긋나지 않게.
function clueMono(clue){return clue.startsWith('[코드]')||clue.split('\n').some(l=>l.includes(' | ')||/^ {2,}\S/.test(l));}
// 고정폭 자료는 모든 줄에 같이 붙은 앞 공백을 떼고 보인다(폰 화면에서 줄이 덜 꺾인다). 줄끼리의 들여쓰기 차이는 그대로다.
function clueDedent(clue){const [head,...body]=clue.split('\n'),n=Math.min(...body.filter(l=>l.trim()).map(l=>l.match(/^ */)[0].length));return n>0&&Number.isFinite(n)?[head,...body.map(l=>l.slice(Math.min(n,l.match(/^ */)[0].length)))].join('\n'):clue;}
// v361: 9급 기출 가운데 회로도, 흐름도, 그래프처럼 그림이 꼭 있어야 하는 문제는 문제 글 안 그림 자리에 [그림:<파일 이름>.webp]를 둔다(앞뒤에 빈 줄).
// 그 자리는 assets/gichul-fig/<파일 이름>의 원문 그림이 된다(흰 바탕 그대로, 누르면 크게). 그림 앞뒤의 글은 전처럼 발문과 자료 상자로 보인다.
const QUESTION_FIGURE=/\n*\[그림:([a-z0-9-]+\.webp)\]\n*/;
function questionFigure(name){
 const box=elem('figure',undefined,'question-figure'),link=elem('a'),img=elem('img'),src='assets/gichul-fig/'+name;
 link.href=src;link.target='_blank';link.rel='noopener';link.setAttribute('aria-label','문제 그림 크게 보기');
 img.src=src;img.alt='문제의 원문 그림';img.loading='lazy';link.append(img);box.append(link,elem('small','그림을 누르면 크게 볼 수 있어요.'));
 const error=elem('p','그림을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 불러오세요.');error.hidden=true;
 img.onerror=()=>{error.hidden=false;};img.onload=()=>{error.hidden=true;};
 error.append(btn('그림 다시 불러오기',()=>{img.src=src+'?retry='+Date.now();}));box.append(error);return box;
}
// 2026-10-16: 9급 기출의 밑줄 친 글자는 글자마다 밑줄 결합 문자(U+0332)를 붙여 싣는다(영어 밑줄 어법, 기본키 밑줄, 밑줄 친 코드 줄). 화면에서는 이어진 덩어리를 밑줄(u.q-ul)로 보이고 결합 문자는 뗀다 — 결합 문자를 그대로 그리면 글꼴이 바뀌고 밑줄이 끊겨 보인다.
const UNDERLINE_RUN=/(?:[^\u0332\n]\u0332)+/g;
function underlinedNodes(text){const s=String(text);if(!s.includes('\u0332'))return [document.createTextNode(s)];const out=[];let at=0;for(const m of s.matchAll(UNDERLINE_RUN)){if(m.index>at)out.push(document.createTextNode(s.slice(at,m.index).replace(/\u0332/g,'')));out.push(elem('u',m[0].replace(/\u0332/g,''),'q-ul'));at=m.index+m[0].length;}if(at<s.length)out.push(document.createTextNode(s.slice(at).replace(/\u0332/g,'')));return out;}
function underlinedElem(tag,text,cls){if(!String(text).includes('\u0332'))return elem(tag,text,cls);const e=elem(tag,undefined,cls);e.append(...underlinedNodes(text));return e;}
function underlineButton(b,text){if(String(text).includes('\u0332'))b.replaceChildren(...underlinedNodes(text));return b;}
function textQuestionNodes(text){const at=text.indexOf('\n\n[');if(at<0)return [underlinedElem('div',text,'question')];const clue=text.slice(at+2),mono=clueMono(clue);return [underlinedElem('div',text.slice(0,at),'question'),underlinedElem('div',mono?clueDedent(clue):clue,'question-clue'+(mono?' mono':''))];}
function questionNodes(text){
 const m=QUESTION_FIGURE.exec(text);if(!m)return textQuestionNodes(text);
 const before=text.slice(0,m.index),after=text.slice(m.index+m[0].length);
 const rest=!after?[]:after.startsWith('[')&&!after.startsWith('[그림:')?textQuestionNodes('\n\n'+after).slice(1):questionNodes(after);
 return [...(before?textQuestionNodes(before):[]),questionFigure(m[1]),...rest];
}
// 영어 해설 끝의 ‘외우는 공식’ 문단(규칙마다 같은 외우기 블록)은 상자로 따로 보여 준다. 줄 머리(외우는 공식, 입으로 외우기)와 이름표(꿀팁, 함정)만 굵게 한다.
// 2026-09-19: 한국사 해설의 ‘외우는 비결’ 문단은 전수 뗐다(사용자 요청 — 문제에서는 요약만 본다). 이 상자는 이제 영어 공식 전용이다.
function explanationParts(text){
 const paras=String(text).split(/\n\s*\n/),at=paras.findIndex(p=>p.startsWith('외우는 공식\n'));
 if(at<0)return [explanationText(text)];
 const out=[],before=paras.slice(0,at).join('\n\n'),after=paras.slice(at+1).join('\n\n'),box=elem('div',undefined,'formula-box');
 if(before)out.push(explanationText(before));
 paras[at].split('\n').forEach(line=>{const label=/^(꿀팁|함정): /.exec(line),p=elem('p',undefined,/^(외우는 공식|입으로 외우기)$/.test(line)?'formula-head':label?'formula-note':/^✗/.test(line)?'formula-bad':/^예\)/.test(line)?'formula-example':'formula-line');
  if(label)p.append(elem('strong',label[1]+': '),document.createTextNode(line.slice(label[0].length)));else p.append(...keyText(line));box.append(p);});
 out.push(box);if(after)out.push(explanationText(after));return out;
}
// **말** 은 외울 핵심 — 색칠해 보여 준다(외우는 공식 상자, 규칙 정리).
function keyText(line){return line.split(/\*\*(.+?)\*\*/).map((part,i)=>i%2?elem('mark',part,'key-word'):document.createTextNode(part));}
// 규칙 정리: 줄마다 한 문단. [소제목] 줄은 굵게, ✓/✗로 시작하는 줄은 맞는, 틀린 예문으로 색을 달리한다.
function ruleLines(text,cls){return String(text).split('\n').filter(Boolean).map(line=>{const p=elem('p',undefined,cls+(/^✓/.test(line)?' rule-ok':/^✗/.test(line)?' rule-bad':/^【[^】]*】$/.test(line)?' rule-head':''));p.append(...keyText(line));return p;});}
function explanationText(text){
 const p=elem('p',undefined,'explanation-text');let start=0;
 for(const match of text.matchAll(/https:\/\/(?:contents\.history\.go\.kr|www\.heritage\.go\.kr|www\.museum\.go\.kr|encykorea\.aks\.ac\.kr|cl\.mofa\.go\.kr|www\.kookje\.co\.kr|www\.kmdb\.or\.kr)\/[^\s]+/g)){
  p.append(document.createTextNode(text.slice(start,match.index)));const link=elem('a','근거 자료 열기');link.href=match[0];link.target='_blank';link.rel='noopener noreferrer';p.append(link);start=match.index+match[0].length;
 }
 p.append(document.createTextNode(text.slice(start)));return p;
}
function appendNewPaperExplanation(parent,id,previous,reviewId,location){
 if(!Hanneung.hasExplanation(id))return;const current=Hanneung.explanation(id);if(current===previous)return;
 const details=elem('details',undefined,'lesson');details.append(elem('summary','추가된 상세 해설 보기'),explanationText(current));attachExplanationCredit(details,reviewId,location);parent.append(details);
}
// Only explicit user choices move the shared study position; incoming sync and redraws never do.
let sessionDirty=false;
function sessionSnapshot(){const s=data.practiceScope||{},a=data.activePractice,e=a?.exercise;return {subject:s.subject||'',topic:s.topic||'',round:s.round||'',cardId:e?a.cardId:null,exerciseId:e?.exerciseId||null,variantIndex:e?(e.variantIndex??0):null,type:e?e.type:null,choices:e?.type==='choice'?[...e.choices]:null};}
function stampSession(){if(!storageOK)return;let session;try{session=ProgressSync.session({at:Math.max(Date.now(),(data.session?.at||0)+1),...sessionSnapshot()});}catch{return;}data.session=session;persist();window.dispatchEvent(new Event('study-progress-saved'));}
// 화면 아래 출처 줄: 지금 보는 과목의 문제가 어디서 왔는지만 적는다(국어를 풀 때 국사편찬위원회가 뜨지 않게). 컴퓨터일반, 정보보호론은 자체 제작 단원이 있을 때만 자체 제작을 적는다.
function footerText(subject){const exam='인사혁신처 공개 9급 기출',hist='국사편찬위원회 공개 한능검 심화 기출',own='자체 제작 복습 문제';if(subject==='한국사')return [own,exam,hist].join(', ');if(subject==='국어'||subject==='영어'||gichulSelf(subject).length)return [own,exam].join(', ');if(subject==='컴퓨터일반'||subject==='정보보호론')return exam;return [own,exam,...(subjectVisible('한국사')?[hist]:[])].join(', ');}
function footerSubject(){if(view==='home')return '';if(view!=='quiz')return viewSubject;try{const sc=scopeOf();if(sc.subject)return sc.subject;const id=data.session&&data.session.cardId,c=id&&data.cards.find(x=>x.id===id);return c?c.subject:'';}catch{return viewSubject;}}
// 풀이 화면이 조각을 받는 중이면(contentWait) 위치를 아직 찍지 않는다 — 받은 뒤 문제를 그릴 때 그 문제까지 담아 찍는다(받지 못하면 범위만 찍는다).
// 받기 전에 찍어 버리면 범위를 연 직후의 위치에 문제가 빠져, 다른 기기가 같은 문제, 같은 보기 순서로 이어 받지 못한다.
let contentWait=false;
// 새 버전(v259, update.js): 새 판이 준비돼 있으면 안전한 자리에서 스스로 다시 연다. 그리기 직전이 그 자리다 — 다음 문제를 누른 직후(채점 화면은 지워졌고 다음 문제는 아직 안 그렸다),
// 다른 화면으로 옮긴 직후, 범위를 다 푼 끝 화면. 문제가 떠 있거나 채점 화면(해설을 읽는 중), 기초 개념 보기, 외울 것을 읽는 중이면 띠만 띄워 두고 기다린다. 화면이 가려져 있으면 언제든 다시 연다(풀던 문제, 쓰던 답은 저장돼 있다).
let updater=null;
const RESUME='chagog-update-resume';
function updateSafe(){const a=document.activeElement;if(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA')&&a.value&&a.id!=='practiceInput'&&a.id!=='noteInput')return false;if(document.hidden)return true;if(view==='basics'||view==='memorize')return false;return view!=='quiz'||(!data.activePractice&&!data.quizFeedback);}
// 다시 열어도 보던 화면으로 돌아오게 자리를 적어 둔다(풀던 범위, 문제, 보기 순서는 저장 상태에 있다). 기기에 쓰는 중이면 끝난 뒤에 연다.
function keepView(){try{sessionStorage.setItem(RESUME,JSON.stringify({view,subject:viewSubject,part:view==='basics'?basicsPart:'',from:view==='basics'?basicsFrom:'',at:Date.now()}));}catch{}}
function updateReload(){keepView();try{saveNoteDraftNow();}catch{}const open=()=>location.reload();if(lastWrite)lastWrite.then(open,open);else open();}
// 같은 화면을 다시 그릴 때(다른 앱에서 돌아옴, 동기화, 칸 누르기) 펼치고 접은 칸을 그대로 둔다. 칸은 요약 글과 그 글의 몇 번째인지로 찾는다.
// 화면이 바뀌면(다른 문제, 다른 파트) 기억하지 않는다: 다음 문제의 '해설 보기'가 저절로 열리면 안 된다.
// 화면 이름에 지금 보이는 문제 글까지 넣는다(답하기 전 문제끼리 건너뛰어도 다른 화면으로 친다).
function foldSig(){try{return [view,viewSubject,view==='basics'?basicsPart:'',data.quizFeedback?.cardId||'',document.querySelector('#'+view+'View .question')?.textContent||''].join('|');}catch{return '';}}
function foldEach(fn){try{const n=new Map();for(const d of document.querySelectorAll('#'+view+'View details')){const t=d.querySelector('summary')?.textContent||'',i=n.get(t)||0;n.set(t,i+1);fn(d,t+'\n'+i);}}catch{}}
// v427 카운트다운 타이머: 문제(60초)와 기초 개념(글자 수 비례 + 30초) 화면에 남은 시간을 표시한다.
let timerKey='',timerStart=0,timerLimit=0,timerSeen=false,timerId=0;
function timerText(sec){const over=sec<0,a=Math.abs(sec),m=Math.floor(a/60),s=a%60;return (over?'+':'')+m+':'+String(s).padStart(2,'0');}
function timerTick(){const el=$('#countdown');if(!el)return;const sec=timerLimit-Math.floor((Date.now()-timerStart)/1000);el.textContent=timerText(sec);el.classList.toggle('over',sec<0);}
function timerShow(key,limit){timerSeen=true;if(key!==timerKey){timerKey=key;timerStart=Date.now();timerLimit=limit;}const el=$('#countdown');if(el)el.hidden=false;timerTick();if(!timerId)timerId=setInterval(timerTick,1000);}
function timerStop(){timerKey='';const el=$('#countdown');if(el){el.hidden=true;el.classList.remove('over');}clearInterval(timerId);timerId=0;}
function basicsLimit(body){const n=String(body?.textContent||'').replace(/\s+/g,'').length;return Math.ceil(n/400*60)+30;}
function render(){if(updater&&updater.safePoint())return;contentWait=false;
 // Old links, browser back, update restore and remote sessions may point at a hidden subject.
 const memoSubject=viewSubject.startsWith('과목:')?viewSubject.slice(3):MEMORIZE.sets.find(x=>x.id===viewSubject)?.subject;
 if(!subjectVisible(viewSubject)||(view==='memorize'&&!subjectVisible(memoSubject))){view='home';viewSubject='';}
 if(view==='parts'&&!PARTS_STATUS)view='subject'; // 남아 있던 방문 기록이나 새로고침 복원으로 들어와도 과목 화면으로
 if(view==='quiz'&&!subjectVisible(scopeOf().subject)){view='subject';viewSubject=subjectsList()[0]||'';}

 syncMemorizeShown();
 const before=foldSig(),keep=new Map(),y=window.scrollY||0;foldEach((d,k)=>keep.set(k,d.open));
 timerSeen=false;renderView();if(!timerSeen)timerStop();
 if(keep.size&&before&&foldSig()===before){foldEach((d,k)=>{const o=keep.get(k);if(o!==undefined&&d.open!==o)d.open=o;});if(window.scrollY!==y)window.scrollTo(0,y);}{const f=$('#siteFooter');if(f)f.textContent=footerText(footerSubject());}if(sessionDirty&&!contentWait){sessionDirty=false;stampSession();}}
// Screens: home (subjects) → subject (resume / choose range) → range → quiz (question, then explanation). Progress is separate.
const VIEWS=['home','subject','range','quiz','progress','memorize','parts','basics','concepts'];
let view='home',viewSubject='';
function go(name,subject=viewSubject,replace=false){closeBadgeInfo();view=name;viewSubject=subject;const depth=(history.state?.depth||0)+(replace?0:1);try{history[replace?'replaceState':'pushState']({view:name,subject,depth,...(name==='basics'?{part:basicsPart,from:basicsFrom}:{})},'');}catch{}notify('');render();window.scrollTo(0,0);}
function upView(){return view==='basics'?(basicsFrom==='concepts'||!PARTS_STATUS?'concepts':'parts'):view==='quiz'||view==='range'||view==='parts'||view==='concepts'?'subject':'home';}
// v435 '↑ 상위'(11/7 사용자 "뒤로 버튼 옆에 상위버튼 추가"): 지나온 길(history)과 상관없이 바로 위 화면으로.
function goUp(){go(upView(),view==='quiz'?scopeOf().subject:viewSubject,true);}
function goBack(){if(history.state?.depth>0){history.back();return;}goUp();}
try{history.replaceState({view:'home',subject:'',depth:0},'');}catch{}
window.addEventListener('popstate',e=>{closeBadgeInfo();view=VIEWS.includes(e.state?.view)?e.state.view:'home';viewSubject=e.state?.subject||'';if(e.state?.part)basicsPart=e.state.part;if(e.state?.from)basicsFrom=e.state.from;notify('');render();window.scrollTo(0,0);});
function subjectsList(){return [...new Set(data.cards.filter(isPlayable).map(c=>c.subject))];}
function questionCount(cards){return cards.reduce((n,c)=>n+(Content.hasOptions(c.id)||Gichul.known(c.id)?1:0)+(Content.lesson(c.id)?.variants.length||0),0);}
// 화면의 모든 수는 "문제" 한 단위로 센다. 문제 하나가 곧 복습 일정 하나이므로(content-audit.cjs가 강제) 두 수는 같은 단위다.
// 풀어야 할 문제 = 처음 푸는 문제(제한 없음) + 복습 주기가 된 문제. 늘 고른 범위 안에서만 센다.
// v386: 앱이 차례를 고르지 않으므로 '풀어야 할 문제'(복습 대기열) 대신 아직 한 번도 안 푼 문제 수.
function countLine(cards){const {seen}=historyStats();return '안 푼 핵심 문제 '+questionCount(cards.filter(c=>!seen.has(c.id)))+'/'+questionCount(cards);}
// 그날 푼 서로 다른 문제 수. 같은 문제를 여러 번 풀어도 한 문제로 센다(풀이 횟수는 학습량 환산 시간에 따로 나온다).
function solvedOn(ids,date){return new Set(data.history.filter(h=>h.date===date&&ids.has(h.cardId)).map(h=>h.cardId)).size;}
function menuItem(title,detail,fn,cls='menu-item'){const b=btn('',fn,cls);b.type='button';b.append(elem('strong',title));if(detail)b.append(elem('span',detail));return b;}
// v422 이어하기(11/2 사용자 설계, "가장 최근에 본 위치 하나"): 이 과목에서 가장 나중에 일어난 일 하나만 본다.
// ① 기초 개념을 봤으면 그 개념 ② 문제를 보고 답하지 않았으면 그 문제 ③ 답했으면 다음 번호, 파트 마지막 번호면 다음 기초 개념('다음 개념으로' 단추와 같은 곳).
// 회차(1회독, 2회독)는 세지 않는다. 답한 기록은 기기끼리 맞춰지므로 다른 기기에서 더 풀었어도 그 문제 다음부터다.
const timeOf=h=>typeof h.at==='number'?h.at:Date.parse(h.at)||0;
function resumeTarget(subject){
 if(!subjectVisible(subject))return resumeTarget(subjectsList()[0]||'');
 const seat=data.lastScopes?.[subject]||{},bAt=seat.basics?seat.basicsAt||0:-1,cAt=seat.card?seat.cardAt||0:-1;
 const subjectOf=new Map(data.cards.map(c=>[c.id,c.subject]));let ans=null,ansAt=-1;
 for(const h of data.history){const t=timeOf(h);if(t>=ansAt&&subjectOf.get(h.cardId)===subject){ans=h.cardId;ansAt=t;}}
 if(bAt>Math.max(cAt,ansAt)){const x=conceptItem(seat.basics);if(x&&x.unit.subject===subject)return {basics:x};}
 if(cAt>ansAt){const p=cardPlace(subject,seat.card,seat);if(p)return {scope:p.scope,card:seat.card};}
 if(ans){const p=cardPlace(subject,ans,seat);if(p){
  if(p.k<p.list.length-1)return {scope:p.scope,card:p.list[p.k+1].id};
  const part=String(p.scope.round).startsWith('part-')?p.scope.round.slice(5):'';
  if(part){const x=conceptItem(part),xs=x?conceptItems(subject):[],nx=x?xs[xs.findIndex(y=>y.id===part)+1]:null;if(nx)return {basics:nx};
   const ps=PARTS.unitsFor(subject).flatMap(u=>u.parts.map(q=>q.id)),np=ps[ps.indexOf(part)+1];if(np)return {scope:{subject,topic:'',round:'part-'+np}};}
  return {scope:p.scope};}}
 const s=data.lastScopes?.[subject]||(data.practiceScope?.subject===subject?data.practiceScope:null);
 return {scope:s?{subject,topic:s.topic||'',round:s.round||''}:null};
}
// 문제가 놓인 자리: 그 문제를 보던 범위(seat) 안이면 그 범위, 아니면 그 문제의 파트. list는 문제 화면과 같은 차례(catalogOrder).
function cardPlace(subject,id,seat){
 const part=PARTS.partOf(id),scopes=[seat.subject?{subject,topic:seat.topic||'',round:seat.round||''}:null,part?{subject,topic:'',round:'part-'+part}:null];
 for(const scope of scopes){if(!scope)continue;const list=catalogOrder(data.cards.filter(c=>isPlayable(c)&&inScope(c,scope))),k=list.findIndex(c=>c.id===id);if(k>=0)return {scope,list,k};}
 return null;
}
function basicsSeat(id){const x=conceptItem(id);if(!x)return;const s=x.unit.subject,cur=data.lastScopes?.[s];if(cur?.basics===id&&Date.now()-(cur.basicsAt||0)<60000)return;
 const at=Math.max(Date.now(),(data.session?.at||0)+1),next=structuredClone(data);next.lastScopes={...(next.lastScopes||{}),[s]:{...(cur||{subject:s,topic:'',round:''}),basics:id,basicsAt:at}};
 // v423: 본 기초 개념도 다른 기기로 보낸다(세션 문서의 basics 칸).
 try{next.session=ProgressSync.session({at,subject:s,topic:'',round:'',basics:id});}catch{}
 if(commit(next))window.dispatchEvent(new Event('study-progress-saved'));}
// 문제 화면에 문제가 바뀌어 보일 때마다 그 과목 자리에 적는다(그리기 중이라 commit 대신 저장만).
function quizSeat(scope,id){const cur=data.lastScopes?.[scope.subject];if(!cur||!sameScope(cur,scope)||cur.card===id)return;data.lastScopes={...data.lastScopes,[scope.subject]:{...cur,card:id,cardAt:Date.now()}};persist();}
// 이어하기가 고른 문제(paperIndex가 한 번 쓰고 지운다).
let paperWant=null;
function openScope(scope,resume=false,fromConcept='',card=''){
 if(!subjectVisible(scope.subject)){const s=subjectsList()[0];if(s){const to=resumeTarget(s);if(to.basics){conceptOpen(to.basics);return;}return openScope(to.scope||{subject:s},true,'',to.card);}go('home','');return;}
 partFrom=null;conceptSolve=fromConcept;
 scope={subject:scope.subject||'',topic:TOPIC_SUBJECTS.has(scope.subject)?scope.topic||'':'',round:hasRanges(scope.subject)?scope.round||'':''};
 paperWant=card||null;
 if(resume&&sameScope(scopeOf(),scope)){if(card&&!data.quizFeedback)paperCursor=null;go('quiz');return;}
 const next=structuredClone(data);next.practiceScope=scope;if(scope.subject)next.lastScopes={...(next.lastScopes||{}),[scope.subject]:{...scope,at:Date.now()}};delete next.quizFeedback;delete next.activePractice;
 paperCursor=null;
 if(commit(next)){sessionDirty=true;go('quiz');}
}
// v405 키보드로 풀기(research/keyboard-nav-20261024/SPEC.md, 사용자 기기 갤럭시 탭 + 키보드). 화면을 그릴 때 그 화면에서 키가 할 일(keyAct)을 단추와 같은 함수로 적어 두고, 키는 그것만 부른다(새 이동 규칙 없음).
// pick(i) = i번째 보기(화면 번호 i+1, 섞인 순서 그대로) / prev, next = ← → / enter = 포커스 없이 누른 Enter / cards = 영작 카드 화면.
let keyAct={},kbdSeen=false,kbdLast=false,kbdFocused='';
// 다음 개념으로(SPEC 2절): 기초 개념이 있는 파트를 다 풀면(안 푼 문제 0) 다음 파트의 기초 개념을 여는 단추 하나(이어 읽기와 같은 conceptItems 차례). 다른 범위를 열면 지운다(openScope).
// v417: 기초 개념에서 들어왔는지(conceptSolve)는 메모리에만 있어 범위 목록으로 열거나 새로 고치면 단추가 사라졌다(10/31 사용자 "다음 기본개념 넘어가는 버튼이 사라졌네") → 들어온 길과 상관없이 파트로 판단.
let conceptSolve='';
function conceptNextOf(scope){
 const id=String(scope.round||'').startsWith('part-')?scope.round.slice(5):'';if(!id)return null;
 const x=conceptItem(id),xs=x?conceptItems(x.unit.subject):[];return x?xs[xs.findIndex(y=>y.id===x.id)+1]||null:null;}
function conceptNextBtn(scope,chosen){
 const id=String(scope.round||'').startsWith('part-')?scope.round.slice(5):'';
 if(!id||!chosen.length)return null;const {seen}=historyStats();if(chosen.some(c=>!seen.has(c.id)))return null;
 const next=conceptNextOf(scope);
 return next?btn('다음 개념으로: '+next.title,()=>conceptOpen(next),'primary concept-after'):null;}
function keyHints(){const q=$('#quizKeys'),w=$('#writingKeys');if(q)q.hidden=!kbdSeen;if(w)w.hidden=!kbdSeen||!keyAct.cards;}
function renderView(){
 keyAct={};
 $('#date').textContent=new Date().toLocaleDateString('ko-KR',{month:'long',day:'numeric',weekday:'short'});
 if((view==='subject'||view==='range')&&!viewSubject)view='home';
 for(const v of VIEWS)$('#'+v+'View').hidden=v!==view;document.body.dataset.view=view;
 // 과목 선택 화면을 벗어나면 승인 관리는 닫는다: 다시 돌아왔을 때 오래된 목록이 남지 않는다.
 if(view!=='home')$('#adminPanel').hidden=true;
 if(view==='home')renderHome();else if(view==='subject')renderSubject();else if(view==='range')renderRange();else if(view==='progress')renderProgress();else if(view==='memorize')renderMemorize();else if(view==='parts')renderParts();else if(view==='concepts')renderConcepts();else if(view==='basics')renderBasics();else renderQuiz();
 keyHints();
}
function renderHome(){
 renderXp();renderScoreLine();const list=$('#subjectList'),playable=data.cards.filter(isPlayable);list.replaceChildren();
 const levels=subjectLevels(),badges=subjectBadges();
 for(const s of subjectsList()){const cards=playable.filter(c=>c.subject===s),goal=subjectGoals()[s],item=menuItem(s,countLine(cards)+(goal?', '+goalLine(todayBySubject()[s]||0,goal):''),()=>go('subject',s),'menu-item with-badge');item.append(levelBadge(levels[s]?.level||1));
  // 뱃지 칩은 과목 버튼 밖(버튼 안에 버튼을 두지 않는다): 과목 줄 = 과목 버튼 + 그 아래 뱃지 둘.
  const row=elem('div',undefined,'subject-row');row.dataset.subject=s;row.append(item,badgeChips(badges[s]||emptyBadges(),s));list.append(row);}
 if(!list.children.length)list.append(elem('p',data.cards.length?'풀 수 있는 문제가 아직 없어요.':'문제를 불러오는 중입니다.'));
}
// 외울 것: 목록 화면(viewSubject 비어 있음) → 한 목록 화면(viewSubject = 목록 id). 가림, 확인은 이 화면에서만 쓰고 저장하지 않는다.
const MEMO_SCOPE='과목:';
// 영작 연습 목록(memorize.js의 english-writing-day<N>)은 외울 것과 같은 화면에서 영작 카드로 그리고, 영어 연습 범위의 '영작 연습'에서도 연다.
const WRITING_SET='english-writing-';
// 외울 것에서 눌러 연 칸은 풀이 기록과 함께 저장한다(data.memorizeShown, 칸 이름의 목록). 새로 고쳐도, 목록을 다시 열어도 남고 '초기화'로만 가려진다.
let memorizeShown=new Set();
// 사진 목록에서 한 줄에 놓을 사진 수(1~4). 기기마다 따로 기억한다(화면 폭이 기기마다 달라서 동기화하지 않는다).
function photoCols(){try{const n=Number(localStorage.getItem('chagog-photo-cols'));if(n>=1&&n<=4)return n;}catch{}return 2;}
function setPhotoCols(n){try{localStorage.setItem('chagog-photo-cols',String(n));}catch{}}
// v387: 확인 표시와 기초 개념 읽음은 data.memorizeShown이 원본이다. 화면 그리기마다 다시 읽는다(전에는 외울 것 화면을 열 때만 읽어서, 새로 연 앱의 기초 개념 공부에 읽음이 안 보였고 읽음을 누르면 다른 확인 표시를 덮어썼다).
function syncMemorizeShown(){memorizeShown=new Set(Array.isArray(data.memorizeShown)?data.memorizeShown:[]);}
function memorizeSave(){data.memorizeShown=[...memorizeShown];data.memorizeAt=Math.max(Date.now(),(data.memorizeAt||0)+1);saveDraft();window.dispatchEvent(new Event('study-progress-saved'));}
function renderMemorize(){
 memorizeShown=new Set(Array.isArray(data.memorizeShown)?data.memorizeShown:[]);
 // viewSubject는 '과목:<과목 이름>'이면 그 과목의 목록 화면, 아니면 목록 하나의 id다.
 const body=$('#memorizeBody'),subject=viewSubject.startsWith(MEMO_SCOPE)?viewSubject.slice(MEMO_SCOPE.length):'',set=subject?null:MEMORIZE.get(viewSubject);body.replaceChildren();
 $('#memorizeTitle').textContent=set?set.title:subject?subject+' 외울 것':'외울 것';
 // 목록 하나는 그 과목의 외울 것 조각을 받은 뒤에 그린다(목록 화면은 색인의 이름, 칸 수만 쓴다).
 if(!subject&&!set&&Content.memoKnown(viewSubject)){$('#memorizeTitle').textContent=MEMORIZE.sets.find(x=>x.id===viewSubject)?.title||'외울 것';renderContentLoad(body,'',Content.needMemo(viewSubject),null);return;}
 if(!set){
  body.append(elem('p','가려 둔 칸을 먼저 떠올린 뒤 눌러서 확인해요. 공부한 범위까지만 들어 있어요.','status'));
  const list=elem('div',undefined,'menu-list'),sets=MEMORIZE.sets.filter(x=>subjectVisible(x.subject)&&(!subject||x.subject===subject));
  for(const x of sets)list.append(menuItem(x.title,(subject?'':x.subject+', ')+MEMORIZE.size(x)+'칸'+((n=>n?', '+n+'칸 확인':'')([...memorizeShown].filter(k=>k.startsWith(x.id+':')).length))+(data.memorizeLast===x.id?', 마지막으로 본 목록':''),()=>{if(data.memorizeLast!==x.id){data.memorizeLast=x.id;saveDraft();}go('memorize',x.id);}));
  body.append(list);
  {const visibleKey=k=>!conceptKey(k)&&MEMORIZE.sets.some(s=>subjectVisible(s.subject)&&k.startsWith(s.id+':')),cells=[...memorizeShown].filter(visibleKey).length;if(cells){const reset=btn('외울 것 전체 초기화 ('+cells+'칸 확인함)',()=>{memorizeShown=new Set([...memorizeShown].filter(k=>!visibleKey(k)));memorizeSave();render();notify('모든 목록의 확인 표시를 지웠어요.');});reset.type='button';body.append(reset);}}
  return;
 }
 const total=MEMORIZE.size(set),keys=[];keyAct.cards=set.id.startsWith(WRITING_SET);
 const cell=(key,prompt,answer,detail,photo)=>{keys.push(key);const open=memorizeShown.has(key),b=btn('',()=>{if(memorizeShown.has(key))memorizeShown.delete(key);else memorizeShown.add(key);memorizeSave();render();},'memorize-cell'+(open?' shown':'')+(photo?' photo':''));
  b.type='button';b.setAttribute('aria-pressed',String(open));
  // 사진 칸: 앞면이 사진이고 누르면 이름이 나온다. 사진은 열려도 남겨 둔다 — 사진과 이름을 함께 봐야 외워진다.
  if(photo){const im=elem('img');im.src=photo;im.alt=prompt;im.loading='lazy';b.append(im);}
  b.append(elem('strong',open&&answer?answer:(photo?'':prompt)));
  if(!open)b.append(elem('span','눌러서 확인','memorize-hidden'));
  // 영어 공식 카드 뒷면은 **핵심** 색칠, ✗ 줄 빨강, 예) 줄을 해설의 외우는 공식 상자와 같게 보여 준다.
  else if(detail&&detail.includes('**')){const box=elem('span',undefined,'memorize-formula');for(const line of detail.split('\n')){const l=elem('span',undefined,/^✗/.test(line)?'formula-bad':/^예\)/.test(line)?'formula-example':'formula-line');l.append(...keyText(line));box.append(l);}b.append(box);}
  else b.append(elem('span',detail||(answer?'':'—')));return b;};
 // 급한 것 먼저(2026-10-15, 사용자 "근현대 연도 암기 표 양식 좋구만"): 연표처럼 그린다. 뒷면 첫 줄이 연도인 칸은 왼쪽에 연도 칸(닫히면 '연도?'),
 // 나머지 칸은 '→ ' 줄을 차례로, ' / '로 묶은 글을 한 줄씩 나눈다. 괄호 속 해는 숫자 딱지, '고리: ' 줄은 고리 딱지(숫자 고리는 'w(풀이 = 숫자)').
 const yearNodes=s=>String(s).split(/((?:1[89]\d\d|20\d\d)(?:년대)?(?:[~.][ \d.~]*\d)?\.?)/).filter(Boolean).map(p=>/^(1[89]\d\d|20\d\d)/.test(p)?elem('span',p,'urgent-y'):document.createTextNode(p));
 const urgentCell=(key,front,back)=>{keys.push(key);const open=memorizeShown.has(key),first=back.split('\n')[0].split(' / '),timeline=/^(1[89]\d\d|20\d\d)/.test(first[0])&&first[0].length<=16;
  // 연도 칸 = 뒷면 첫 줄의 첫 묶음('1907', '1930년대 후반~1945', '1915, 무단 통치기'). 그 줄의 나머지는 내용으로 내려 보낸다.
  const lines=timeline?[first[0],first.slice(1).join(' / '),...back.split('\n').slice(1)].filter((x,i)=>i===0||x):back.split('\n');
  const b=btn('',()=>{if(memorizeShown.has(key))memorizeShown.delete(key);else memorizeShown.add(key);memorizeSave();render();},'memorize-cell urgent-row'+(open?' shown':'')+(timeline?' timeline':''));
  b.type='button';b.setAttribute('aria-pressed',String(open));
  if(timeline)b.append(elem('span',open?lines[0]:'연도?','urgent-year'+(open?'':' hidden-year')));
  const main=elem('span',undefined,'urgent-main');main.append(elem('strong',front));b.append(main);
  if(!open){main.append(elem('span','눌러서 확인','memorize-hidden'));return b;}
  // 첫 '＋ ' 줄부터 끝까지는 이 칸 주제와 다른 이야기라 아래 '같이 알아 둘 것' 상자에 따로 모은다('→ ' 차례 줄은 표시 없이 뒤따른다).
  let aside=null;
  for(const raw of timeline?lines.slice(1):lines){
   let line=raw,host=aside||main;
   if(raw.startsWith('＋ ')){if(!aside){aside=elem('span',undefined,'urgent-aside');aside.append(elem('span','같이 알아 둘 것 (이 칸과 다른 이야기)','urgent-aside-title'));main.append(aside);}line=raw.slice(2);host=aside;}
   if(line.startsWith('고리: ')){const hs=elem('span',undefined,'urgent-hooks');for(const h of line.slice(4).split(' / ')){const m=h.match(/^(.*)\(([^()]+ = [^()]+)\)$/),c=elem('span',m?m[1]:h,'urgent-hook'+(m?' num':''));if(m)c.append(elem('b',m[2]));hs.append(c);}host.append(hs);continue;}
   const step=line.startsWith('→ ');for(const part of (step?line.slice(2):line).split(' / ')){const p=elem('span',undefined,step?'urgent-step':'urgent-text');p.append(...yearNodes(part));host.append(p);}}
  return b;};
 // 영작 연습(v400, research/english-writing-vocab-20261024/PLAN.md): 앞면 = 우리말 문장 + '재료: '(' / '로 나눈 묶음을 딱지로) + '꼴: ' 지시,
 // 뒷면 = 답 문장 + '또는: '(같은 재료로 똑같이 옳은 문장) + '규칙: '(포인트 이름). 채점, XP, 복습 대기열 없이 눌러서 답만 본다(확인 표시는 외울 것과 같다).
 const writingCell=(key,front,back)=>{keys.push(key);const open=memorizeShown.has(key),[ko,...rest]=front.split('\n');
  const b=btn('',()=>{if(memorizeShown.has(key))memorizeShown.delete(key);else memorizeShown.add(key);memorizeSave();render();},'memorize-cell writing-card'+(open?' shown':''));
  b.type='button';b.setAttribute('aria-pressed',String(open));b.append(elem('strong',ko));
  for(const line of rest){if(line.startsWith('재료: ')){const row=elem('span',undefined,'writing-parts');row.append(elem('span','재료','writing-label'));for(const p of line.slice(4).split(' / '))row.append(elem('span',p,'writing-part'));b.append(row);}
   else b.append(elem('span',line,'writing-form'));}
  if(!open){b.append(elem('span','눌러서 답 확인','memorize-hidden'));return b;}
  const [answer,...more]=back.split('\n');b.append(elem('span',answer,'writing-answer'));
  for(const line of more)b.append(elem('span',line,line.startsWith('규칙: ')?'writing-rule':'writing-alt'));
  return b;};
 const content=[];
 if(set.lines)set.lines.forEach((line,li)=>{
  const group=elem('div',undefined,'memorize-line'),grid=elem('div',undefined,'memorize-grid');
  group.append(elem('p',line.chant,'memorize-chant'));
  line.items.forEach((item,i)=>grid.append(cell(set.id+':'+li+':'+i,(i+1)+'. '+[...line.chant][i],(i+1)+'. '+item.name,item.facts.length?item.facts.join(String.fromCharCode(10)):'아직 공부하지 않은 범위')));
  group.append(grid);content.push(group);
 });
 else if(set.pairs)set.pairs.forEach(([left,leftDetail,right,rightDetail],pi)=>{
  const row=elem('div',undefined,'memorize-pair');
  row.append(cell(set.id+':'+pi+':0',left,'',leftDetail),cell(set.id+':'+pi+':1',right,'',rightDetail));content.push(row);
 });
 else set.groups.forEach((g,gi)=>{
  const group=elem('div',undefined,'memorize-line'),grid=elem('div',undefined,'memorize-grid'+(g.cards.some(c=>c[2])?' photo-cols-'+photoCols():''));
  group.append(elem('p',g.title,'memorize-group-title'));
  g.cards.forEach(([front,back,photo],ci)=>grid.append(set.id.startsWith(WRITING_SET)?writingCell(set.id+':'+gi+':'+ci,front,back):set.id==='hanneung-urgent'&&!photo?urgentCell(set.id+':'+gi+':'+ci,front,back):cell(set.id+':'+gi+':'+ci,front,photo?back.split('\n')[0]:'',photo?back.split('\n').slice(1).join(' '):back,photo)));
  group.append(grid);content.push(group);
 });
 const bar=elem('div',undefined,'memorize-bar'),shown=keys.filter(k=>memorizeShown.has(k)).length;
 const all=btn('모두 보기',()=>{for(const k of keys)memorizeShown.add(k);memorizeSave();render();}),none=btn('이 목록 초기화',()=>{for(const k of keys)memorizeShown.delete(k);memorizeSave();render();});all.type='button';none.type='button';
 bar.append(elem('span',shown+' / '+total+' 확인','memorize-count'),all,none);
 if(set.groups&&set.groups.some(g=>g.cards.some(c=>c[2]))){const size=elem('div',undefined,'memorize-bar photo-size'),now=photoCols();size.setAttribute('role','radiogroup');size.setAttribute('aria-label','사진 크기');size.append(elem('span','사진','memorize-count'));
  [['크게',1],['보통',2],['작게',3],['더 작게',4]].forEach(([label,n])=>{const l=elem('label',undefined,'photo-size-option'),r=elem('input');r.type='radio';r.name='photoCols';r.value=String(n);r.checked=n===now;r.onchange=()=>{setPhotoCols(n);render();};l.append(r,document.createTextNode(label));size.append(l);});
  body.append(elem('p',set.hint,'status'),bar,size,...content);}
 else body.append(elem('p',set.hint,'status'),bar,...content);
}
function renderSubject(){
 const s=viewSubject,cards=data.cards.filter(c=>isPlayable(c)&&c.subject===s),ids=new Set(cards.map(c=>c.id)),today=day();
 $('#subjectTitle').textContent=s;renderSubjectGoal(s);
 {const l=subjectLevels()[s]||{level:1,into:0,need:StudyXp.subjectNeed(1),xp:0};$('#subjectBadge').replaceChildren(levelBadge(l.level,true));
  const bar=elem('progress',undefined,'xp-bar');bar.max=l.need;bar.value=l.into;
  $('#subjectLevel').replaceChildren(elem('span','Lv '+l.level+', 다음 레벨까지 '+(l.need-l.into)+' XP, 이 과목 누적 '+l.xp+' XP'),bar,badgeChips(subjectBadges()[s]||emptyBadges(),s),elem('span','뱃지를 누르면 무엇으로 정해지는지 보여 줘요.','tier-note'));}
 $('#subjectSummary').textContent=countLine(cards)+', 오늘 푼 문제 '+solvedOn(ids,today)+'개';
 // 외울 것은 과목 안에 둔다(2026-09-19 사용자: "외울것들은 과목별로 분류해서 정리해라 … 국어는 국어 클릭하면 거기서 외울것에 넣는방식").
 const sets=MEMORIZE.sets.filter(x=>x.subject===s),memo=$('#openMemorize');memo.hidden=!sets.length;
 if(sets.length)$('#memorizeHint').textContent=sets.length+'개 목록, '+sets.reduce((n,x)=>n+MEMORIZE.size(x),0)+'칸: '+sets.slice(0,3).map(x=>x.title).join(', ')+(sets.length>3?' 외':'');
 // 파트별 상태(v145): 파트가 있는 과목만.
 // 기초 개념 공부(v380): 켠 과목만. 읽음 수와 이어 읽을 파트.
 {const xs=conceptItems(s),b=$('#openConcepts');b.hidden=!xs.length;if(xs.length){const n=xs.filter(x=>conceptRead(x.id)).length;$('#conceptsHint').textContent='파트 목록, 읽음 '+n+'/'+xs.length;}}
 const units=PARTS.unitsFor(s),partsBtn=$('#openParts');partsBtn.hidden=!PARTS_STATUS||!units.length;
 if(!partsBtn.hidden){const byId=new Map(cards.map(c=>[c.id,c])),weak=units.reduce((n,u)=>n+u.parts.filter(p=>partStats(p,byId).weak).length,0);$('#partsHint').textContent=units.length+'개 단원, '+units.reduce((n,u)=>n+u.parts.length,0)+'파트: 외움, 복습 판정, 안 푼 문제'+(weak?' (약한 파트 '+weak+'개)':'');}
 const to=resumeTarget(s),last=to.scope,open=last&&sameScope(scopeOf(),last)&&(data.activePractice||data.quizFeedback);
 $('#resumeHint').textContent=to.basics?'기초 개념: '+to.basics.unit.short+': '+to.basics.title+' (이어 읽기)':last?scopeLabel(last)+(open?' (풀던 문제부터)':' (이어서 풀기)'):s+' 전체의 첫 문제부터 시작해요';
}
function renderRange(){
 const s=viewSubject,root=$('#rangeList'),cards=data.cards.filter(c=>isPlayable(c)&&c.subject===s);
 $('#rangeTitle').textContent=s+' 문제 선택';root.replaceChildren();
 const group=(title,folded)=>{const g=elem('div',undefined,'menu-list');if(folded){const d=elem('details',undefined,'range-fold');d.append(elem('summary',title,'range-heading'),g);root.append(d);}else root.append(elem('h3',title,'range-heading'),g);return g;};
 const scope=(round,topic='')=>({subject:s,topic,round});
 // 회차 범위는 대기열과 무관하게 1번부터 끝까지 나오므로 '지금 풀 차례' 수를 붙이지 않는다. 대신 순서를 알린다.
 const option=(g,title,sc,extra)=>{const inside=cards.filter(c=>inScope(c,sc)),p=firstPass(new Set(inside.map(c=>c.id)));if(!inside.length&&!extra)return;
  const total=questionCount(inside),first='첫 시도 '+p.answered+'/'+total+(p.answered?', 정답 '+p.correct:'');
  const {seen}=historyStats(),left=questionCount(inside.filter(c=>!seen.has(c.id))),detail='안 푼 핵심 문제 '+left+'/'+total+', '+first;
  g.append(menuItem(title,detail+(extra?', '+extra:''),()=>openScope(sc)));};
 // 공무원 기출은 과목마다 회차가 40개 가까이 된다. 한 줄로 늘어놓으면 휴대폰에서 원하는 회차를 찾기 어려워
 // 연도별로 접는다(range-fold 안에 range-fold). 최신 연도가 맨 위이고, 지금 풀던 회차가 든 연도(없으면 최신 연도)만 펼쳐 둔다.
 const paperYears=(parent,current)=>{
  const years=new Map();for(const p of Gichul.forSubject(s)){if(!years.has(p.year))years.set(p.year,[]);years.get(p.year).push(p);}
  const open=paperScope(current)?Gichul.paper(paperScope(current)).year:Math.max(...years.keys());
  for(const [year,list]of years){
   const ids=new Set(cards.filter(c=>list.some(p=>p.id===Gichul.paperOf(c.id))).map(c=>c.id)),first=firstPass(ids);
   const fold=elem('details',undefined,'range-fold paper-year'),g=elem('div',undefined,'menu-list');fold.open=year===open;
   fold.append(elem('summary',year+'년: '+list.length+'회차, 첫 시도 '+first.answered+'/'+ids.size+'문제','range-heading'),g);parent.append(fold);
   for(const p of list)option(g,p.range,scope('paper-'+p.id));
  }
 };
 const paperCount=Gichul.forSubject(s).length;
 if(s==='한국사'){
  const round=scopeOf().round;
  // 자체 제작은 진도순, 기출은 회차별. 같은 문제를 여러 순서로 제공하면 어디까지 풀었는지
  // 알기 어려워진다. 문항 화면은 여전히 시대 주제를 표시하므로 분류 자체는 살아 있다.
  const lectures=group('강별');for(const l of STUDY_LECTURES){const sc=scope('lecture-'+l.id);option(lectures,l.title,sc,'');}
  const papers=group('기출: 회차별 심화 ('+Math.min(...Hanneung.rounds)+'~'+Math.max(...Hanneung.rounds)+'회)',!Hanneung.rounds.includes(Number(round)));for(const n of Hanneung.rounds){const count=Hanneung.rows.filter(r=>r.round===n&&Hanneung.hasExplanation(r.id)).length;option(papers,n+'회',scope(String(n)),count?'해설 '+count+'개':'');}
  const exams=group('기출: 공무원 9급 ('+paperCount+'회차)',!paperScope(round));paperYears(exams,round);
  const other=group('그 밖의 범위',!(studyScope(round)!==null||round==='core'));option(other,'한국사 전체',scope(''));
 }else if(s==='영어'){const g=group('학습 진도');option(g,'Day 1 문장의 구조와 동사 유형',scope('','Day 1'),moreNote(scope('','Day 1')));option(g,'Day 2 동사의 형태, 명사, 일치',scope('','Day 2'),moreNote(scope('','Day 2')));option(g,'Day 3 분사, 준동사, 관사와 도치',scope('','Day 3'),moreNote(scope('','Day 3')));option(g,'Day 4 형용사, 부사와 비교 구문',scope('','Day 4'),moreNote(scope('','Day 4')));option(g,'Day 5 접속사, 관계사, 가정법과 도치',scope('','Day 5'),moreNote(scope('','Day 5')));option(g,'Day 6 무작위 문법 포인트 찾기 훈련',scope('','Day 6'),moreNote(scope('','Day 6')));option(g,'Day 7 무작위 문법 포인트 찾기 훈련',scope('','Day 7'),moreNote(scope('','Day 7')));option(g,'Day 8 무작위 문법 포인트 찾기 훈련',scope('','Day 8'),moreNote(scope('','Day 8')));option(g,'Day 9 무작위 문법 포인트 찾기 훈련',scope('','Day 9'),moreNote(scope('','Day 9')));option(g,'Day 10 무작위 문법 포인트 찾기 훈련',scope('','Day 10'),moreNote(scope('','Day 10')));option(g,'Day 11 실전문제 연습',scope('','Day 11'),moreNote(scope('','Day 11')));option(g,'Day 12 실전문제 연습',scope('','Day 12'),moreNote(scope('','Day 12')));option(g,'Day 13 실전문제 연습',scope('','Day 13'),moreNote(scope('','Day 13')));option(g,'Day 14 실전문제 연습',scope('','Day 14'),moreNote(scope('','Day 14')));option(g,'Day 15 실전문제 연습',scope('','Day 15'),moreNote(scope('','Day 15')));
  // 영작 연습(v400): 학습 Day마다 채점 없는 영작 카드 목록. 누르면 외울 것 화면에서 그 목록을 연다.
  {const sets=MEMORIZE.sets.filter(x=>x.id.startsWith(WRITING_SET));if(sets.length){const w=group('영작 연습 (채점 없이 눌러서 답 확인)');
   for(const x of sets){const n=[...memorizeShown].filter(k=>k.startsWith(x.id+':')).length;w.append(menuItem(x.title,MEMORIZE.size(x)+'문장, 우리말과 재료를 보고 영작'+(n?', '+n+'문장 확인':''),()=>{if(data.memorizeLast!==x.id){data.memorizeLast=x.id;saveDraft();}go('memorize',x.id);}));}}}
  // 문법 공식 훈련: 공식(규칙) 하나가 범위 하나다. 그 공식의 영어 Day 문제와 새 훈련 문제를 함께 담고, 영역별로 접어 둔다(지금 풀던 공식의 영역만 펼침).
  const formulas=group('문법 공식 훈련');option(formulas,'공식 훈련 새 문제 전체',scope('','문법 공식 훈련'),moreNote(scope('','문법 공식 훈련')));
  const nowFormula=(scopeOf().topic||'').startsWith('formula:')?scopeOf().topic.slice(8):'';
  for(const area of ENGLISH_FORMULAS.areas){const fold=elem('details',undefined,'range-fold formula-area'),box=elem('div',undefined,'menu-list');fold.open=area.rules.some(r=>r.id===nowFormula);
   fold.append(elem('summary',area.title+' (공식 '+area.rules.length+'개)','range-heading'),box);formulas.append(fold);
   for(const rule of area.rules){const sc=scope('','formula:'+rule.id);option(box,rule.title,sc,moreNote(sc));}}
  const exams=group('기출: 회차별 ('+paperCount+'회차)',!paperScope(scopeOf().round));paperYears(exams,scopeOf().round);
  const rest=group('그 밖의 범위',true);option(rest,'수일치',scope('','수일치'));option(rest,'그 밖의 문법 연습',scope('','영문법'));option(rest,'영어 전체',scope(''));}
 // 국어는 장별 자체 제작 문제를 먼저 두고, 기출은 영어처럼 풀던 회차가 없으면 접어 둔다.
 else if(s==='국어'){const g=group('논리 독해');for(const [topic,title]of Object.entries(KOREAN_TOPICS))option(g,title,scope('',topic),moreNote(scope('',topic)));
  {const gg=group('국어 문법');for(const [topic,title]of Object.entries(KOREAN_GRAMMAR_TOPICS))option(gg,title,scope('',topic),moreNote(scope('',topic)));}
  for(const [name,topics]of [['국어 공문서 수정',KOREAN_DOC_TOPICS],['국어 어휘',KOREAN_VOCAB_TOPICS],['국어 새 기조',KOREAN_NEW_TOPICS]]){const gg=group(name);for(const [topic,title]of Object.entries(topics))option(gg,title,scope('',topic),moreNote(scope('',topic)));}
  const exams=group('기출: 회차별 ('+paperCount+'회차)',!paperScope(scopeOf().round));paperYears(exams,scopeOf().round);
  option(group('그 밖의 범위',true),'국어 전체',scope(''));}
 // 컴퓨터일반, 정보보호론: 단원별 자체 제작 문제(기출 단원 제목 아래에 그 단원의 장들)를 먼저 두고, 기출 회차는 그대로 펼쳐 둔다.
 else if(gichulSelf(s).length){
  for(const u of PARTS.unitsFor(s)){if(u.scope?.topic)continue;const mine=u.parts.map(p=>gichulSelf(s).find(x=>x.id===GICHUL_SELF[s].prefix+p.id)).filter(Boolean);if(!mine.length)continue;
   const g=group('자체 제작: '+u.title);for(const x of mine){const sc=scope('',x.scope.topic);option(g,x.short,sc,moreNote(sc));}}
  const exams=group('기출: 회차별 ('+paperCount+'회차)');paperYears(exams,scopeOf().round);
  option(group('그 밖의 범위',true),s+' 전체',scope(''));
 }
 else if(PAPER_SUBJECTS.has(s)){
  const exams=group('기출: 회차별 ('+paperCount+'회차)');paperYears(exams,scopeOf().round);
  option(group('그 밖의 범위',true),s+' 전체',scope(''));
 }
 else option(group(s),s+' 전체',scope(''));
}
function renderProgress(){
 const playable=data.cards.filter(isPlayable),today=day(),todayRows=data.history.filter(h=>h.date===today);
 const {seen}=historyStats(),stat=cards=>{const ids=new Set(cards.map(c=>c.id));return {due:questionCount(cards.filter(c=>!seen.has(c.id))),total:questionCount(cards),done:solvedOn(ids,today)};};
 const all=stat(playable);$('#due').textContent=all.due;$('#total').textContent=all.total;$('#done').textContent=all.done;
 const metric=ReviewLearning.metrics(playable,data.history);$('#retention').textContent=metric.total?Math.round(metric.correct/metric.total*100)+'% ('+metric.correct+'/'+metric.total+')':'아직 기록 없음';
 const body=$('#subjectStats');body.replaceChildren();
 for(const s of subjectsList()){const r=stat(playable.filter(c=>c.subject===s)),row=elem('tr');for(const v of [s,r.due,r.total,r.done])row.append(elem('td',String(v)));body.append(row);}
 renderStudyCredit();renderScore();
}
function renderQuiz(){
 const opened=new Set([...document.querySelectorAll('[data-explanation-key][open]')].map(e=>e.dataset.explanationKey));
 const hadFocus=document.activeElement?.id==='practiceInput',caret=hadFocus?document.activeElement.selectionStart:null;
 const noteFocus=document.activeElement?.id==='noteInput',noteCaret=noteFocus?document.activeElement.selectionStart:null;
 const scope=scopeOf(),playable=data.cards.filter(isPlayable),ordered=orderedScope(scope.round);
 $('#scopeLabel').textContent=scopeLabel(scope);renderScopeStatus(scope);
 const paperAll=catalogOrder(playable.filter(c=>inScope(c,scope))),chosen=pickList(scope);
 const sequential=chosen.length>0,at=sequential?paperIndex(scope,chosen):-1;
 const feedback=data.quizFeedback&&chosen.find(c=>c.id===data.quizFeedback.cardId);
 const card=feedback||(sequential?chosen[at]:null);
 if(sequential&&card&&scope.subject)quizSeat(scope,card.id);
 $('#retryStatus').textContent='';
 const place=card?chosen.findIndex(c=>c.id===card.id)+1:chosen.length;
 $('#orderStatus').textContent=sequential?place+'/'+chosen.length+' (안 푼 문제만, '+(paperRoundScope(scope)?'원문 순서)':'번호 순서)'):'';$('#orderStatus').hidden=!sequential;
 const root=$('#card');root.replaceChildren();root.classList.toggle('paper-card',!!Hanneung.get(card?.id)&&!feedback);root.classList.toggle('gichul-card',!!Gichul.get(card?.id));root.classList.toggle('feedback-card',!!feedback);
 if(!card){
  if(paperAll.length&&!chosen.length){
   root.append(elem('h2',paperRoundScope(scope)?'이 회차를 모두 풀었어요':'이 범위 문제를 모두 풀었어요'),elem('p',scopeLabel(scope)+' '+paperAll.length+'문제를 한 번씩 모두 풀었어요. 푼 문제는 다시 나오지 않아요.'));
   {const nb=conceptNextBtn(scope,paperAll);if(nb){keyAct.enter=nb.onclick;root.append(nb);}}
   if(scope.subject)root.append(btn('다른 범위 고르기',()=>go('range',scope.subject)));
   return;
  }
  root.append(elem('h2',data.cards.length&&!playable.length?'풀 수 있는 문제가 아직 없어요':'오늘 풀 문제를 마쳤어요'));
  const t=topicRange(scope.round),index=StudyTopics.list.findIndex(x=>x.id===t?.id),set=studyScope(scope.round);
  const nextTopic=t&&StudyTopics.list.slice(index+1).find(x=>data.cards.some(c=>isPlayable(c)&&inScope(c,{subject:'한국사',round:(t.papers?'papers-':'topic-')+x.id})));
  const lecture=STUDY_LECTURES.findIndex(l=>l.id===lectureScope(scope.round)),nextLecture=lecture>=0?STUDY_LECTURES[lecture+1]:null;
  if(nextTopic)root.append(btn('다음 주제 풀기: '+nextTopic.title,()=>openScope({subject:'한국사',round:(t.papers?'papers-':'topic-')+nextTopic.id}),'primary'));
  else if(nextLecture)root.append(btn('다음 강 풀기: '+nextLecture.title,()=>openScope({subject:'한국사',round:'lecture-'+nextLecture.id}),'primary'));
  else if(set>0&&set<STUDY_SETS.length)root.append(btn('다음 묶음 풀기',()=>openScope({subject:'한국사',round:'study-20260910-'+(set+1)}),'primary'));
  if(scope.subject)root.append(btn('다른 범위 고르기',()=>go('range',scope.subject)));
  return;
 }
 // 자체 제작 문제의 글, 해설, 기초 개념 상자는 그 문제를 처음 낼 때 조각으로 받는다(풀이 화면, 채점 화면 모두). 받는 동안, 받지 못했을 때는 안내만 그린다.
 {const names=Content.need(card.id);if(!Content.ready(names)){
  // 기출이면 회차 파일도 같이 받기 시작한다(조각을 다 받은 뒤에 시작하면 한 번 더 기다린다).
  if(!feedback&&Gichul.known(card.id)&&Gichul.state(Gichul.paperOf(card.id))==='idle')Gichul.load(Gichul.paperOf(card.id)).then(render,render);
  // 위치 기록은 조각을 받은 뒤 문제까지 담아 찍는다. 다만 회차 파일을 아직 받지 않은 기출은 예전처럼 지금 찍는다(받기 전의 기출 회차는 위치에 문제를 담지 않았다).
  renderContentLoad(root,card.subject,names,scope.subject?()=>go('range',scope.subject):null,!(Gichul.known(card.id)&&!Gichul.ready(card.id)));return;}}
 // 기출 회차 파일은 그 회차의 문항을 처음 낼 때 받는다. 받는 동안, 받지 못했을 때는 문제 대신 안내만 그린다.
 if(!feedback&&Gichul.known(card.id)&&!Gichul.ready(card.id)){renderPaperLoad(root,card,scope);return;}
 let active=data.activePractice;
 if(!feedback&&active?.cardId===card.id){const canonical=Content.core(card.id)||card,current=Practice.refresh(canonical,active.exercise,PRACTICE_BANK,QUIZ_OPTIONS);if(JSON.stringify(current)!==JSON.stringify(active.exercise)){const changed=current.question!==active.exercise.question||current.type!==active.exercise.type;active={...active,exercise:current,draft:changed?'':active.draft};data.activePractice=active;saveDraft();if(changed)notify('풀던 문제의 표현이 수정됐어요. 새 문제를 확인해 주세요.');}}
 if(!feedback&&(!active||active.cardId!==card.id)){if(active?.draft){data.practiceDrafts??={};data.practiceDrafts[active.cardId]=active;}const canonical=Content.core(card.id)||card;const exercise=Practice.select(canonical,data.history,PRACTICE_BANK,QUIZ_OPTIONS),saved=data.practiceDrafts?.[card.id];active=saved?.exercise?.exerciseId===exercise.exerciseId?saved:{cardId:card.id,exercise,draft:'',assisted:false};data.activePractice=active;saveDraft();}
 const quiz=feedback?(data.quizFeedback.exercise||{...QUIZ_OPTIONS[card.id],type:'choice',question:QUIZ_OPTIONS[card.id]?.question||card.question,explanation:card.explanation}):active.exercise;
 const lesson=PRACTICE_BANK[card.id],summary=STUDY_REVIEW_CATALOG.questions[card.id];
 const paperRow=Gichul.get(card.id);
 const format=quiz.type==='text'?'직접 쓰기':quiz.choiceImages?'사진 객관식':'객관식';
 const title=card.subject+' '+(lesson?.title||(paperRow?Gichul.title(paperRow):quiz.image?Hanneung.title(Hanneung.get(card.id))+(studyTopic(card.id)?', '+StudyTopics.title(studyTopic(card.id)):''):summary?StudyTopics.title(studyTopic(card.id))+' 복습 '+summary.number+'번, 자체 제작':'개념 복습'))+' ('+format+')';
 // Keep the full title for question notes; hide grammar hints only before answering en-day questions.
 const label=elem('small',!feedback&&card.id.startsWith('en-day')?card.subject+' ('+format+')':title);
 if(feedback){renderFeedback(root,card,quiz,lesson,label,conceptNextBtn(scope,chosen));const past=pastRecordLine(card.id,feedbackReviewId(data.quizFeedback));if(past&&label.isConnected)label.after(past);}
 else{
  timerShow('q:'+card.id,60);
  root.append(label);{const past=pastRecordLine(card.id);root.append(past||elem('p','처음 푸는 문제','past-record past-new'));}root.append(...questionNodes(quiz.question));
  appendPaper(root,Hanneung.get(card.id));
  // v405 숫자 키 = 화면에 보이는 그 번호의 보기(보기 단추와 같은 answerPractice, 섞인 순서는 quiz.choices가 이미 화면 순서다).
  if(quiz.type==='choice'){keyAct.pick=i=>answerPractice(card.id,i);keyAct.count=quiz.choices.length;}
  if(quiz.type==='choice'&&quiz.choiceImages)appendPhotoChoices(root,quiz,i=>answerPractice(card.id,i));
  else if(quiz.type==='choice'){
   const choices=elem('div',undefined,'quiz-choices');if(quiz.image)choices.classList.add('paper-choices');quiz.choices.forEach((choice,i)=>{const label=quiz.fixedOrder?choice:(i+1)+'. '+choice,button=underlineButton(btn(label,()=>answerPractice(card.id,i)),label);button.disabled=!!quiz.image;choices.append(button);});root.append(choices);
  }else{
   const form=elem('form',undefined,'practice-form'),hint=elem('label','지정한 단어나 빈칸의 답만 입력하세요.');hint.htmlFor='practiceInput';
   const input=elem('input');input.id='practiceInput';input.type='text';input.maxLength=2000;input.autocomplete='off';input.autocapitalize='none';input.spellcheck=false;input.setAttribute('lang','en');input.value=active.draft;
   input.oninput=()=>{if(data.activePractice?.cardId===card.id){data.activePractice.draft=input.value;saveDraft();}};
   const submit=elem('button','채점하기','primary');submit.type='submit';form.append(hint,input,submit);form.onsubmit=e=>{e.preventDefault();answerPractice(card.id,input.value);};root.append(form);
  }
  if(sequential){root.append(paperNav(chosen,at));const pp=partPicker(scope,chosen);if(pp)root.append(pp);}
  appendNoteBox(root,card,quiz,'question',title);
 }
 restoreExplanationPanels(opened);
 // 다음에 낼 문제들의 조각을 미리 받아 둔다(과목, 단원이 섞인 대기열에서 문제 사이에 '불러오는 중'이 보이지 않게). 실패는 남기지 않는다.
 Content.prefetch(chosen.slice(at+1,at+3).map(c=>c.id));
 if(hadFocus&&$('#practiceInput')&&!feedback){$('#practiceInput').focus();$('#practiceInput').setSelectionRange(caret,caret);}
 if(noteFocus&&$('#noteInput')){$('#noteInput').focus();$('#noteInput').setSelectionRange(noteCaret,noteCaret);}
 // v405: 키보드로 풀던 중이면(마지막 입력이 키) 직접 쓰기 문제의 칸에 한 번 포커스를 둔다(손가락으로 칸을 누르지 않게). 화면만 다시 그릴 때는 다시 넣지 않는다.
 if(kbdLast&&!feedback&&quiz.type==='text'&&!hadFocus&&!noteFocus){const k=card.id+'|'+data.history.length,i=$('#practiceInput');if(i&&kbdFocused!==k){kbdFocused=k;i.focus({preventScroll:true});}}
}
// 조각을 받는 동안, 받지 못했을 때의 안내(풀이 화면, 기초 개념 보기, 외울 것 목록이 함께 쓴다). 막다른 화면이 없게 언제나 누를 것이 있다.
function renderContentLoad(root,head,names,elsewhere,hold=false){
 const st=Content.status(names),again=()=>{Content.load(names).then(render,render);render();};
 if(head)root.append(elem('small',head));
 if(st.state==='error'){
  root.append(elem('h2',st.stale?'새 버전으로 바뀌었어요':'문제를 불러오지 못했어요'),elem('p',st.stale?'이 화면을 열어 둔 사이에 문제 파일이 새 버전으로 바뀌었어요. 다시 열면 풀던 곳부터 이어져요. 푼 기록은 그대로 남아 있어요.':'문제 파일을 받지 못했어요. 인터넷 연결을 확인하고 다시 불러오세요. 한 번 받은 범위는 이 기기에 남아 연결 없이도 풀 수 있어요.'));
  if(st.stale)root.append(btn('새 버전으로 다시 열기',()=>{keepView();location.reload();},'primary'));
  root.append(btn('다시 불러오기',again,st.stale?'':'primary'));
  if(elsewhere)root.append(btn('다른 범위 고르기',elsewhere));
  return;
 }
 // 조각은 대개 이 기기에 있어 바로 붙는다. 잠깐이면 글자가 깜빡이지 않게 조금 뒤에 드러낸다.
 if(hold)contentWait=true;
 const wait=elem('p','문제를 불러오는 중입니다','status content-loading');
 if(typeof setTimeout==='function'){wait.hidden=true;setTimeout(()=>{wait.hidden=false;},250);}
 root.append(wait);
 if(st.state==='idle')Content.load(names).then(render,render);
}
function renderPaperLoad(root,card,scope){
 const paperId=Gichul.paperOf(card.id),paper=Gichul.paper(paperId),state=Gichul.state(paperId);
 root.append(elem('small',card.subject+' '+paper.title));
 if(state==='error'){
  root.append(elem('h2','기출 문제를 불러오지 못했어요'),elem('p',paper.title+' 문제 파일을 받지 못했어요. 인터넷 연결을 확인하고 다시 불러오세요. 한 번 받은 회차는 이 기기에 남아 연결 없이도 풀 수 있어요.'));
  root.append(btn('다시 불러오기',()=>{Gichul.load(paperId).then(render,render);render();},'primary'));
  if(scope.subject)root.append(btn('다른 범위 고르기',()=>go('range',scope.subject)));
  return;
 }
 root.append(elem('p','기출 문제를 불러오는 중입니다: '+paper.title,'status'));
 if(state==='idle')Gichul.load(paperId).then(render,render);
}
// 기초 개념(basics.js): 규칙마다 한 번 쓴 상자(1. 먼저 알아 둘 말, 2. 표, 3. 규칙, 4. 비교 예문)에 문제마다 5. 이 문제에 대입을 붙인다.
// 해설 화면에서는 '규칙과 비교 예문 더 보기'를 대신하고, 틀렸을 때만 펼쳐 둔다. 파트별 상태의 '기초 개념 보기'는 대입 없이 파트의 상자를 모두 모아 보여 준다.
// 자료는 글자로만 받는다: {s|글} 색 칩, {c|코드} 고정폭 글자 그대로(안의 ** 는 굵게가 아니다), **글** 굵게, ○/✕ 색. 표가 없는 규칙은 번호를 당겨 적는다.
const BASICS=globalThis.STUDY_BASICS||{boxes:{},apply:{},box:()=>null,forQuestion:()=>null};
// 문제 → 상자: 국어, 영어는 문제의 규칙(ruleId)마다 상자, 한국사는 파트마다 상자라서 그 문제의 대입(apply)에 상자 id(box)를 적어 둔다.
const basicsRuleFor=id=>Content.lesson(id)?.ruleId||Content.applyBox(id)||null;
const basicsOpened=new Set();
function basicsInline(text){
 const out=[],re=/\{([spmqrc])\|([^{}|]*)\}|\*\*(.+?)\*\*|([○✕])/g;let last=0,m;
 while((m=re.exec(text))){if(m.index>last)out.push(document.createTextNode(text.slice(last,m.index)));
  out.push(m[1]==='c'?elem('code',m[2],'b-code'):m[1]?elem('span',m[2],'b-role b-'+m[1]):m[3]?elem('b',m[3]):elem('span',m[4],m[4]==='○'?'b-ok':'b-no'));last=re.lastIndex;}
 if(last<text.length)out.push(document.createTextNode(text.slice(last)));return out;
}
function basicsLines(text,cls,tag='p'){const p=elem(tag,undefined,cls);String(text).split('\n').forEach((line,i)=>{if(i)p.append(elem('br'));p.append(...basicsInline(line));});return p;}
function basicsTable(t){const table=elem('table',undefined,'b-table'),head=elem('tr');for(const h of t.head){const th=elem('th');th.append(...basicsInline(h));head.append(th);}table.append(head);
 for(const row of t.rows){const tr=elem('tr');for(const cell of row){const td=elem('td'),[main,...sub]=String(cell).split('\n');td.append(...basicsInline(main));if(sub.length){const s=elem('small');s.append(...basicsInline(sub.join(' ')));td.append(s);}tr.append(td);}table.append(tr);}return table;}
// 한국사 표(상자의 tables): 첫 칸이 짧으면(6자까지) 한 줄로 두고, 긴 칸(20자 넘음)은 문장처럼 왼쪽 맞춤. 다른 과목 표(basicsTable)는 그대로.
const basicsPlainLen=t=>String(t).split('\n')[0].replace(/\{[spmqrc]\|([^{}|]*)\}/g,'$1').replace(/\*\*/g,'').length;
// v281: 문화유산 사진. 표 첫 칸의 글이 아래 열쇠와 같으면 그 줄 바로 아래에 사진 줄을 붙인다. 값은 [assets/heritage의 파일 이름, 사진 설명(첫 칸 글과 사진이 다를 때만)].
// v282: 사진은 위 줄의 것이다. 그 줄과 사진이 있는 표(b-photos)는 항목마다 떨어진 덩어리로 그린다: 줄마다 위에 빈 틈, 설명 줄(b-has-photo)과 사진 줄은 틈 없이 같은 바탕, 사진마다 '▲ 이름'.
// '요약 정리' 표에는 붙이지 않는다(같은 상자의 본 표와 겹친다). 사진 출처와 라이선스는 assets/heritage/CREDITS.md.
const HERITAGE_PHOTOS={
 "금동 연가 7년명 여래 입상":[["geumdong-yeonga7-yeorae-1611565"]],
 "무용총, 각저총, 강서대묘, 안악 3호분":[["gangseodaemyo-sasindo-hyeonmu-commons","강서대묘 사신도(현무)"]],
 "광개토 태왕릉비":[["gwanggaeto-daewangneungbi-commons"]],
 "서산 용현리 마애 여래 삼존상":[["seosan-yonghyeonni-maae-1612263"]],
 "익산 미륵사지 석탑":[["iksan-mireuksaji-seoktap-6256170"]],
 "미륵사지 석탑(익산)":[["iksan-mireuksaji-seoktap-6256170"]],
 "부여 정림사지 5층 석탑":[["buyeo-jeongnimsaji-otap-6347703"]],
 "정림사지 5층 석탑(부여)":[["buyeo-jeongnimsaji-otap-6347703"]],
 "금동 대향로":[["baekje-geumdong-daehyangno-1612303"]],
 "금동 대향로(부여 능산리 절터)":[["baekje-geumdong-daehyangno-1612303"]],
 "산수무늬 벽돌":[["buyeo-oeri-sangyeongmunjeon-1613261"]],
 "칠지도":[["chiljido-replica-commons","칠지도(복제품)"]],
 "공주 무령왕릉":[["muryeongwangneung-jiseok-1612296","무령왕릉 지석"],["muryeongwang-geumje-gwansik-1612272","무령왕릉 금제 관식"]],
 "무령왕릉(공주)":[["muryeongwangneung-jiseok-1612296","무령왕릉 지석"],["muryeongwang-geumje-gwansik-1612272","무령왕릉 금제 관식"]],
 "금관, 금귀고리, 금제 관식":[["cheonmachong-geumgwan-1612860","천마총 금관"],["gyeongju-bubuchong-gwigeori-1611503","경주 부부총 금귀걸이"]],
 "익산 왕궁리 유적":[["iksan-wanggungni-otap-1612379","왕궁리 5층 석탑"]],
 "경주 배동 석조 여래 삼존 입상":[["gyeongju-baedong-samjon-1620135"]],
 "경주 분황사 모전 석탑":[["gyeongju-bunhwangsa-mojeon-6408132"]],
 "경주 황룡사 9층 목탑":[["gyeongju-hwangnyongsaji-moktapji-1627506","지금은 목탑 터만 남아 있다"]],
 "황룡사":[["gyeongju-hwangnyongsaji-moktapji-1627506","황룡사 터의 목탑 자리"]],
 "첨성대":[["gyeongju-cheomseongdae-1612759"]],
 "경주 천마총":[["gyeongju-cheonmachong-cheonmado-1611658","천마총 말다래의 천마도"]],
 "단양 적성비":[["danyang-sinra-jeokseongbi-1612181"]],
 "북한산비, 황초령비, 마운령비":[["bukhansan-jinheungwang-sunsubi-1611462","북한산 순수비"]],
 "석굴암 본존불":[["gyeongju-seokguram-bonjon-1612717"]],
 "경주 감은사지 3층 석탑":[["gyeongju-gameunsaji-samchungtap-1612830"]],
 "감은사":[["gyeongju-gameunsaji-samchungtap-1612830","감은사 터의 동서 3층 석탑"]],
 "경주 불국사 3층 석탑":[["gyeongju-bulguksa-seokgatap-6409180"]],
 "경주 불국사 다보탑":[["gyeongju-bulguksa-dabotap-1612673"]],
 "화순 쌍봉사 철감선사탑":[["hwasun-ssangbongsa-cheolgam-1612532"]],
 "상원사 동종":[["sangwonsa-dongjong-commons"]],
 "성덕대왕 신종":[["seongdeok-daewang-sinjong-1612744"]],
 "무구정광대다라니경":[["mugujeonggwang-daedaranigyeong-replica-commons","무구정광대다라니경(복제품)"]],
 "김유신 묘":[["gyeongju-gimyusinmyo-6282534"]],
 "금동 미륵보살 반가 사유상":[["geumdong-mireuk-banga-78-6497138","국보 78호"],["geumdong-mireuk-banga-83-6497374","국보 83호"]],
 "논산 관촉사 석조 미륵보살 입상":[["nonsan-gwanchoksa-mireuk-10001554"]],
 "평창 월정사 8각 9층 석탑":[["pyeongchang-woljeongsa-palgak-1612071"]],
 "개성 경천사지 10층 석탑":[["gaeseong-gyeongcheonsaji-siptap-commons"]],
 "하남 하사창동 철조 석가여래 좌상":[["hanam-hasachangdong-cheoljo-1613255"]],
 "충주 정토사지 홍법국사탑":[["chungju-jeongtosaji-hongbeop-1611542"]],
 "여주 고달사지 승탑":[["yeoju-godalsaji-seungtap-1612037"]],
 "순청자":[["cheongja-chamoe-byeong-1611512","청자 참외모양 병"],["cheongja-tugak-chilbo-1611513","청자 투각 칠보무늬 향로"]],
 "상감 청자":[["cheongja-sanggam-unhak-maebyeong-commons","청자 상감운학문 매병"],["cheongja-sanggam-moran-pyojubak-1611562","청자 상감모란문 표주박모양 주전자"]],
 "나전 칠기":[["najeon-gyeongham-6693478","나전경함"]],
 "은입사":[["cheongdong-eunipsa-jeongbyeong-1611509","청동 은입사 포류수금문 정병"]],
 "아미타래영도, 수월관음도":[["suwolgwaneumdo-met-commons","수월관음도"]],
 "천산대렵도":[["cheonsan-daeryeopdo-nmk-bon2094"]],
 "사리원 성불사 응진전":[["sariwon-seongbulsa-eungjinjeon-commons"]],
 "안동 봉정사 극락전":[["andong-bongjeongsa-geungnakjeon-6293388"]],
 "영주 부석사 무량수전":[["yeongju-buseoksa-muryangsujeon-6295221"]],
 "예산 수덕사 대웅전":[["yesan-sudeoksa-daeungjeon-6356817"]],
 "영주 부석사 소조 여래 좌상":[["yeongju-buseoksa-sojo-yeorae-commons"]],
 "안동 이천동 마애 여래 입상":[["andong-icheondong-maae-1620217"]],
 "파주 용미리 마애 이불 입상":[["paju-yongmiri-maae-1615672"]],
 "초조대장경":[["chojobon-daebojeokgyeong-6528062"]],
 "팔만대장경(재조대장경)":[["hapcheon-haeinsa-daejanggyeongpan-1612969","팔만대장경판"],["hapcheon-haeinsa-janggyeongpanjeon-commons","해인사 장경판전"]],
 "『직지심체요절』":[["jikji-simche-yojeol-commons"]],
 "경복궁":[["seoul-gyeongbokgung-6400271"]],
 "종묘":[["seoul-jongmyo-6405753"]],
 "창덕궁":[["seoul-changdeokgung-6400927"]],
 "몽유도원도":[["angyeon-mongyudowondo-commons"]],
 "분청사기":[["buncheong-bakji-jarabyeong-1611863","분청사기 자라병"]],
 "백자":[["baekja-cheonghwa-maejojuk-1611621","백자 청화매조죽문 유개항아리"],["baekja-dalhangari-1614840","백자 달항아리"]],
 "5층 탑 모양 나무 건물":[["boeun-beopjusa-palsangjeon-commons","보은 법주사 팔상전"]],
 "겉보기 2층의 큰 불전":[["gurye-hwaeomsa-gakhwangjeon-6320087","구례 화엄사 각황전"]],
 "정선(겸재)":[["jeongseon-inwangjesaekdo-1611690","정선의 인왕제색도"]],
 "김홍도(단원)":[["danwon-ssireum-commons","김홍도의 씨름"]]
};
// v403: 컴퓨터일반 초기 계산 도구와 옛 컴퓨터 사진(사용자 2026-10-24 "계산자니 뭐니 그런것들 간단한 설명과 이미지만 있어도 크게 도움이 되갔어").
// 새 목록을 만들지 않고, 그 기계를 이미 설명하는 줄에 붙인다: 표의 줄은 '줄 id|첫 칸 글', 용어는 '용어 id|낱말'이 열쇠다(id만으로는 다른 상자의 같은 id에도 붙으므로 글까지 맞아야 붙는다).
// 값은 [assets/computer의 파일 이름, 한 줄 설명, 사진 출처와 라이선스, Commons 파일 페이지]. 출처 대장은 assets/computer/CREDITS.md, 검사는 computer-photos.test.cjs.
// 사진은 문화유산 사진처럼 미리 받지 않고 볼 때 받아 캐시한다(sw.js). 누르면 새 창에서 크게(기출 그림과 같은 방식).
const COMPUTER_PHOTOS={
 "nba1|주판":[["abacus","주판: 손으로 알을 올리고 내려 셈한다(수동식, 가장 먼저)","HB, 퍼블릭 도메인","https://commons.wikimedia.org/wiki/File:Boulier1.JPG"]],
 "nba2|파스칼의 계산기":[["pascaline","파스칼의 계산기: 톱니바퀴가 맞물려 돌며 자리올림을 한다","David.Monniaux, CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Arts_et_Metiers_Pascaline_dsc03869.jpg"]],
 "nba3|배비지의 차분 기관 / 분석 기관":[["difference-engine","배비지의 차분 기관(일부 모형): 톱니바퀴 기둥으로 계산하는 기계 장치","Marcin Wichary, CC BY 2.0","https://commons.wikimedia.org/wiki/File:Charles_Babbage_Difference_Engine_No1.jpg"]],
 "nba4|천공 카드 도표 작성기":[["hollerith-tabulator","천공 카드 도표 작성기(홀러리스): 천공 카드의 구멍을 읽어 위쪽 계수판에 센다","Tomwsulcer, CC0","https://commons.wikimedia.org/wiki/File:Hollerith_census_machine_at_CHM_by_Tomwsulcer.jpg"]],
 "nbt1|ENIAC":[["eniac","ENIAC(1946): 진공관 기계가 방을 채웠고, 전선과 스위치로 프로그램을 바꿨다","U.S. Army Photo, 퍼블릭 도메인","https://commons.wikimedia.org/wiki/File:Classic_shot_of_the_ENIAC.jpg"]],
 "nbt2|MARK I":[["harvard-mark1","MARK I: 전기기계식, 종이 테이프의 명령어를 읽어 돌았다(프로그램 내장 아님)","Waldir Pimenta, 퍼블릭 도메인","https://commons.wikimedia.org/wiki/File:Harvard_Mark_I_2.jpg"]],
 "nbt3|분석 기관":[["analytical-engine","분석 기관(배비지가 만든 시험 모형): 끝내 완성되지 못한 톱니바퀴 계산 기계","Daderot, CC0","https://commons.wikimedia.org/wiki/File:Analytical_engine_trial_model,_Charles_Babbage,_1834-1871_-_Science_Museum,_London_-_DSC05565.jpg"]],
 "nbt4|UNIVAC I":[["univac1","UNIVAC I(1951): 미국 인구조사국이 사서 자료 처리에 쓴 상업용 컴퓨터","U.S. Census Bureau, 퍼블릭 도메인","https://commons.wikimedia.org/wiki/File:Univac_I_Census_dedication.jpg"]],
 "nbt5|EDSAC, EDVAC":[["edsac","EDSAC(영국): 프로그램을 기억장치에 넣어 돌린 최초의 컴퓨터","Computer Laboratory, University of Cambridge, CC BY 2.0","https://commons.wikimedia.org/wiki/File:EDSAC_(12).jpg"],["edvac","EDVAC(미국): EDSAC 다음의 프로그램 내장 컴퓨터","U.S. Army Photo, 퍼블릭 도메인","https://commons.wikimedia.org/wiki/File:Edvac.jpg"]],
 "nbt6|트랜지스터":[["transistor","트랜지스터: 진공관보다 작고 전력을 덜 쓰는 2세대 소자","Mister rf, CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Transistorer_(cropped).jpg"]],
 "nbt7|인텔 4004":[["intel-4004","인텔 4004(1971): CPU를 칩 하나에 담은 최초의 마이크로프로세서(4비트)","Thomas Nguyen, CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Intel_C4004.jpg"]],
 "nbb1|1세대":[["vacuum-tubes","진공관: 1세대 회로 소자, 크고 열이 많아 냉각이 필요했다","Stefan Riepl (Quark48), CC BY-SA 2.0 de","https://commons.wikimedia.org/wiki/File:Elektronenroehren-auswahl.jpg"]],
 "nbb2|3세대":[["ic-chips","집적 회로(IC): 많은 소자를 칩 하나에 담았다(3세대)","Kimmo Palosaari, 퍼블릭 도메인","https://commons.wikimedia.org/wiki/File:IC_DIP_chips.JPG"],["ibm-s360","IBM S/360: 3세대 대형 컴퓨터(1966년, 미국 농무부)","U.S. Department of Agriculture, 퍼블릭 도메인","https://commons.wikimedia.org/wiki/File:IBM_System_360_at_USDA.jpg"],["pdp-11","PDP-11/40: DEC가 만든 3세대 미니컴퓨터","Stefan Kögl, CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Pdp-11-40.jpg"]],
 "nbc1|1974년":[["altair-8800","알테어 8800(1974): 개인용 컴퓨터의 시초가 된 마이크로컴퓨터","Michael Holley, 퍼블릭 도메인","https://commons.wikimedia.org/wiki/File:Altair_8800_Computer.jpg"]],
 "nbc2|1977년":[["apple-2","애플 II(1977): 1970년대 애플의 개인용 컴퓨터","FozzTexx, CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Apple_II_typical_configuration_1977.png"]],
 "nbc3|1981년":[["ibm-pc","IBM PC(1981): 설계를 공개해 호환 기종이 쏟아진 표준 PC","Ruben de Rijcke, CC BY-SA 3.0","https://commons.wikimedia.org/wiki/File:Ibm_pc_5150.jpg"]],
 "t3|아날로그, 디지털 컴퓨터":[["slide-rule","계산자: 가운데 자를 밀어 길이로 곱셈을 한다(아날로그)","Jan1959, CC BY-SA 4.0","https://commons.wikimedia.org/wiki/File:Slide_rule.jpg"],["differential-analyser","미분 해석기(1935, 맨체스터): 바퀴와 축이 도는 각도로 미분 방정식을 푼다(아날로그)","Daderot, CC0","https://commons.wikimedia.org/wiki/File:Differential_analyser_built_for_Manchester_University_physicists,_1935_-_Science_Museum,_London_-_DSC05581.jpg"],["fire-control","함포 사격 통제 계산기(Mark 1A): 손잡이로 배와 목표의 속도를 넣어 포 각도를 셈한다(아날로그)","U.S. Navy, 퍼블릭 도메인","https://commons.wikimedia.org/wiki/File:Mark_1A_Fire_Control_Computer_Controls.jpg"]]
};
function computerFigure([file,cap,credit,page]){const fig=elem('figure',undefined,'b-cfig'),a=elem('a'),img=elem('img'),src='assets/computer/'+file+'.webp',name=cap.split(':')[0];
 a.href=src;a.target='_blank';a.rel='noopener';a.setAttribute('aria-label',name+' 사진 크게 보기');img.src=src;img.alt=name+' 사진';img.loading='lazy';img.decoding='async';a.append(img);
 const by=elem('a','사진: '+credit,'b-credit');by.href=page;by.target='_blank';by.rel='noopener';fig.append(a,elem('figcaption','▲ '+cap),by);return fig;}
function computerPhotos(key){const list=COMPUTER_PHOTOS[key];if(!list)return null;const d=elem('div',undefined,'b-cphotos'+(list.length>1?' many':''));for(const x of list)d.append(computerFigure(x));return d;}
function basicsPhotoRow(t,row,rowId){const name=String(row[0]).split('\n')[0].replace(/\*\*/g,''),summary=/^요약 정리/.test(t.title||''),list=summary?null:HERITAGE_PHOTOS[name],comp=summary||!rowId?null:COMPUTER_PHOTOS[rowId+'|'+name];if(!list&&!comp)return null;
 const tr=elem('tr',undefined,'b-photo'),td=elem('td');td.colSpan=row.length;if((list||comp).length>1)tr.classList.add('b-photo-many');
 if(comp)for(const x of comp)td.append(computerFigure(x));
 else for(const [file,cap] of list){const fig=elem('figure'),img=elem('img');img.src='assets/heritage/'+file+'.webp';img.alt=(cap||name)+' 사진';img.loading='lazy';img.decoding='async';fig.append(img,elem('figcaption','▲ '+(cap||name)));td.append(fig);}
 tr.append(td);return tr;}
// 줄 일부만 그리는 표(해설 화면의 제자리 줄, 기초 개념 파트)는 그린 줄의 id만 남긴다(사진 열쇠가 줄 id라서).
const basicsRowsOf=(t,keep)=>{const idx=t.rows.map((r,i)=>i).filter(i=>keep(t.rows[i],i));return {...t,rows:idx.map(i=>t.rows[i]),rowIds:t.rowIds?idx.map(i=>t.rowIds[i]):undefined};};
function basicsHistTable(t){const table=basicsTable(t);table.classList.add('b-hist');
 if(hitNow&&t.rowIds)[...table.children].slice(1).forEach((tr,r)=>{const td=tr.children?.[0];if(td&&hitNow[t.rowIds[r]]){hitMark(td,t.rowIds[r]);td.classList.remove('b-gichul');tr.classList.add('b-gichul');}});
 [...table.children].slice(1).forEach((tr,r)=>[...tr.children].forEach((td,i)=>{const len=basicsPlainLen(t.rows[r][i]);if(i===0&&len<=6)td.classList.add('b-nowrap');else if(i>0&&len>20)td.classList.add('b-long');}));
 {const trs=[...table.children],out=[trs[0]];trs.slice(1).forEach((tr,r)=>{out.push(tr);const p=basicsPhotoRow(t,t.rows[r],t.rowIds?.[r]);if(p){tr.classList.add('b-has-photo');out.push(p);}});if(out.length>trs.length){table.classList.add('b-photos');table.replaceChildren(...out);}}
 return table;}
function basicsDiagram(nodes){const wrap=elem('div',undefined,'b-diagram');
 const draw=n=>{const d=elem('div',undefined,'b-bx b-bx-'+n.c+(n.side?' b-bx-side':''));if(n.label)d.append(elem('span',n.label,'b-bx-label b-'+(n.c==='gap'?'m':n.c)));if(n.text)d.append(basicsLines(n.text,'b-bx-text','div'));for(const k of n.kids||[])d.append(draw(k));return d;};
 for(const n of nodes)wrap.append(draw(n));return wrap;}
function basicsBlock(b){return typeof b==='string'?basicsLines(b,'b-this'):b.table?basicsTable(b.table):basicsDiagram(b.boxes);}
// 여러 상자에 똑같이 실린 말, 표, 규칙(전개 방식 넷의 공통 표 등)은 한 상자를 길게 만들므로, 문제 화면에서는 '함께 보는 정리'로 접고
// (그 문제의 대입이 공통 줄을 쓰면 펼침), 파트 모아 보기에서는 처음 한 번만 보여 준다.
// 공통으로 세는 것은 같은 파트(parts.js — 파트 문제들의 ruleId)에 함께 나오는 상자끼리만이다. 영어 공식 훈련 상자와 Day 상자는
// 같은 공식 줄을 나눠 쓰지만 서로 다른 파트라서, 전체로 세면 파트 밖 상자 때문에 줄이 접혀 버린다.
// 어느 줄이 공통인지는 내용 창고가 안다(v247): 빌드가 상자마다 "어느 파트에서 어느 줄이 공통인가"를 미리 계산해 상자 조각에 싣는다(StudyContent.sharedSlots — 전체 방식은 같은 함수로 그 자리에서 계산).
// partId를 주면 그 파트 안에서, 없으면 그 상자가 나오는 어느 파트에서든 공통인지.
function basicsShared(x,rule,partId){const box=rule&&BASICS.box(rule);return !!box&&Content.isShared(box,x,partId);}
// 공식이 많은 상자(규칙 id 앞머리 — 'dn-1'이면 dn — 로 묶은 공식이 넷 이상): 해설 화면에서는 이 문제의 대입이 쓰는 공식의 규칙, 비교 예문만
// 제자리에 두고, 나머지 공식은 닫힌 '이 정리의 다른 공식 N개 더 보기' 하나에 모은다. 'm-'으로 시작하는 줄은 줄마다 따로 센다.
const basicsGroup=id=>{const i=String(id).lastIndexOf('-');return id.startsWith('m-')||i<0?id:id.slice(0,i);};
function basicsFormulaSplit(box,rule,rules,apply){
 if(!apply||!rules.length||!rules.every(r=>String(r.id).includes('-')))return null;
 const groups=[...new Set(rules.map(r=>basicsGroup(r.id)))];if(groups.length<4)return null;
 const used=new Set((apply.use||[]).map(u=>{const [a,b]=String(u).split(':');return b===undefined?a:a===rule?b:null;}).filter(Boolean).map(basicsGroup));
 const keep=new Set(groups.filter(g=>used.has(g)));if(!keep.size||keep.size===groups.length)return null;
 const other=groups.filter(g=>!keep.has(g)),inGroups=new Set(groups);
 return {keep,other,rules:rules.filter(r=>keep.has(basicsGroup(r.id))),examples:box.examples.filter(x=>!inGroups.has(basicsGroup(x.id))||keep.has(basicsGroup(x.id))),
  hidden:other.map(g=>({rules:rules.filter(r=>basicsGroup(r.id)===g),examples:box.examples.filter(x=>basicsGroup(x.id)===g)}))};
}
// 공식을 나눈 상자는 용어도: 대입이 쓰는 용어만 제자리(쓰는 용어가 없으면 제자리에 둔 규칙 글에 나오는 용어), 나머지는 닫힌 '이 정리의 다른 용어 N개 더 보기'.
function basicsTermSplit(terms,rule,split,apply){
 const ids=new Set((apply.use||[]).map(u=>{const [a,b]=String(u).split(':');return b===undefined?a:a===rule?b:null;}).filter(Boolean));
 let keep=terms.filter(t=>ids.has(t.id));
 if(!keep.length){const text=split.rules.map(r=>r.name+' '+r.text).join(' ');keep=terms.filter(t=>{const w=t.word.replace(/\s*\([^)]*\)$/,'');return !!w&&text.includes(w);});}
 return {keep,rest:terms.filter(t=>!keep.includes(t))};
}
// v428 정보보호론 기초 개념: 9급 기출이 쓴 줄을 노랗게 칠하고 나온 문제 수를 붙인다(gichul-hits.js, node build-gichul-hits.cjs로 만듦).
// hitNow = 지금 그리는 상자의 {줄 id: 횟수}. 상자를 그리는 입구(basicsSections, conceptSection)에서 withHits로 정한다.
let hitNow=null;
function withHits(box,fn){const prev=hitNow,id=Content.ruleOfBox(box);hitNow=id&&String(id).startsWith('sec-')?(globalThis.SEC_GICHUL_HITS||{})[id]||null:null;try{return fn();}finally{hitNow=prev;}}
function hitMark(node,id){const n=hitNow&&id?hitNow[id]:0;if(!n)return;node.classList.add('b-gichul');node.append(elem('span','기출 '+n,'b-gichul-n'));}
function basicsTerm(t){const h=elem('div',undefined,'b-term');h.append(elem('span',t.word+(t.hanja?'('+t.hanja+')':''),'b-chip'));hitMark(h,t.id);if(t.origin)h.append(elem('small',t.origin,'b-origin'));const out=[h,basicsLines(t.word==='SSO(통합 인증)'?'**한 번 인증**으로 여러 서비스에 접근한다. 최초 인증이 뚫리면 해당 계정이 이용할 수 있는 서비스가 함께 위험해진다.':t.mean,'b-mean')];
 {const ph=computerPhotos(t.id+'|'+t.word);if(ph)out.push(ph);}
 if(t.rows){const r=elem('div',undefined,'b-rows');for(const row of t.rows)r.append(basicsLines(row,undefined,'div'));out.push(r);}if(t.ex&&t.ex!=='—')out.push(basicsLines('예) '+t.ex,'b-ex'));if(hitNow?.[t.id])for(const n of out.slice(1))n.classList.add('b-gichul-cont');return out;}
// 규칙 묶음(v262): 규칙 줄의 g(묶음 제목)가 바뀌는 자리마다 작은 제목을 한 번 둔다 — 한 제목 아래에는 한 종류의 줄만(요소 / 헷갈리는 짝 가르기 / 판정 순서를 한 목록에 섞지 않는다).
// 보이는 줄만 센다: 접힌 줄, 다른 상자로 간 공통 줄을 뺀 목록에서 같은 g가 이어지면 제목은 하나다.
function basicsRuleList(rs){const out=[];let g;for(const r of rs){if(r.g&&r.g!==g)out.push(elem('h5',r.g,'b-rgroup'));g=r.g;out.push(basicsRule(r));}return out;}
// 본문이 여러 줄(목록 꼴)이면 이름 다음에 줄을 바꾼다(v382, 사용자: '동사로 가르기보면 기밀성'처럼 이름과 첫 줄이 붙어 읽힘).
// 본문이 굵은 글씨로 시작해도 바꾼다(v409, 사용자: '차분 공격과 선형 공격 차분 공격 = …'이 한 덩어리로 보임).
function basicsRule(r){const d=elem('div',undefined,'b-rule');d.append(elem('b',r.name));hitMark(d,r.id);if(String(r.text).includes('\n')||String(r.text).startsWith('**'))d.append(elem('br'));String(r.text).split('\n').forEach((line,i)=>{if(i)d.append(elem('br'));d.append(...basicsInline(line));});return d;}
function basicsExample(x){const p=elem('p',undefined,'b-ex'+(x.ok?'':' bad'));p.append(elem('span',x.ok?'✓':'✗',x.ok?'b-ok':'b-no'),document.createTextNode(' '),...basicsInline(x.text));hitMark(p,x.id);p.append(elem('br'));const s=elem('small');s.append(...basicsInline(x.why));p.append(s);return p;}
// 한국사 상자(split:'lines', 파트마다 하나, 표가 여럿): 해설 화면에서는 이 문제의 대입이 쓰는 줄(용어, 표의 줄, 규칙, 비교 예문)만
// 제자리에 두고, 나머지는 닫힌 '이 정리의 나머지 더 보기' 하나에 같은 순서로 모은다. 대입이 표 id를 쓰면 그 표 전체, 줄 id를 쓰면 그 줄만.
// 제자리에 둘 줄이 없는 절은 제목도 두지 않고 번호를 당긴다. 파트 모아 보기에서는 모두 펼친다(basicsSections의 다른 모드).
function basicsLineSections(box,apply,partId){
 const out=[];let n=0;const head=t=>out.push(elem('h4',(++n)+'. '+t,'b-h')),use=new Set((apply.use||[]).map(u=>String(u).split(':').pop()));
 const split=xs=>[xs.filter(x=>use.has(x.id)),xs.filter(x=>!use.has(x.id))];
 const [inT,restT]=split(box.terms),[inR,restR]=split(box.rules.items),[inX,restX]=split(box.examples);
 const tables=(box.tables||[]).map(t=>{const all=use.has(t.id),keep=[],rest=[];t.rows.forEach((r,i)=>(all||use.has(t.rowIds?.[i])?keep:rest).push(r));return {t,keep,rest};});
 const sub=(t,rows)=>basicsHistTable(basicsRowsOf(t,r=>rows.includes(r)));
 if(inT.length){head('먼저 알아 둘 말');for(const t of inT)out.push(...basicsTerm(t));}
 for(const {t,keep} of tables){const keyIn=!!t.key&&(use.has(t.id)||use.has(t.key.id));if(keep.length||keyIn){head(t.title);if(keep.length)out.push(sub(t,keep));if(keyIn)out.push(basicsLines(t.key.text,'b-key'));}}
 if(inR.length){head('규칙'+(box.rules.title?' — '+box.rules.title:''));out.push(...basicsRuleList(inR));}
 if(inX.length){head('비교 예문');for(const x of inX)out.push(basicsExample(x));}
 const restRows=tables.reduce((s,x)=>s+x.rest.length,0),parts=[restT.length&&'말 '+restT.length,restRows&&'표 '+restRows+'줄',restR.length&&'규칙 '+restR.length,restX.length&&'예문 '+restX.length].filter(Boolean);
 const cx=parts.length?conceptFor(box,use,partId):null;
 // 기초 개념 공부를 켠 과목(v380): 장 전체(약 2만 자)인 '나머지 더 보기' 대신 이 문제가 든 파트의 기초 개념 화면으로 가는 단추 하나.
 if(cx){const b=btn('이 파트 기초 개념 모두 보기: '+cx.title+' →',()=>{basicsPart=cx.id;basicsFrom='quiz';go('basics',cx.unit.subject);},'secondary concept-open');b.type='button';out.push(b);}
 else if(parts.length){const d=elem('details',undefined,'b-more b-rest');d.append(elem('summary','이 정리의 나머지 더 보기 — '+parts.join(', ')));
  if(restT.length){d.append(elem('h4','먼저 알아 둘 말','b-subh'));for(const t of restT)d.append(...basicsTerm(t));}
  for(const {t,rest} of tables)if(rest.length){d.append(elem('h4',t.title,'b-subh'),sub(t,rest));if(t.key&&!(use.has(t.id)||use.has(t.key.id)))d.append(basicsLines(t.key.text,'b-key'));}
  if(restR.length){d.append(elem('h4','규칙'+(box.rules.title?' — '+box.rules.title:''),'b-subh'));d.append(...basicsRuleList(restR));}
  if(restX.length){d.append(elem('h4','비교 예문','b-subh'));for(const x of restX)d.append(basicsExample(x));}
  out.push(d);}
 head('이 문제에 대입');for(const b of apply.blocks)out.push(basicsBlock(b));
 basicsMemoSections(box,apply,head,out);
 return out;
}
// 한국사 상자 끝(v177, 사용자 "기초개념에 외울것을 정리하고 창의적암기법도 같이 표시"): 외울 것 = 외울 것 목록(memorize.js)에서 그 파트에 맞는 짝만 고른 줄,
// 암기법 = 사용자가 만든 외우는 낱말(quiz-options.js HISTORY_MNEMONICS 블록 — 상자에는 id와 부르는 낱말만). 풀이 줄, 상상 장면, '소리만 빌린 말' 주의만 보인다.
// 블록이 넷 이상인 상자는 해설 화면에서 이 문제의 대입에 나오는 블록만 제자리에 두고 나머지는 닫힌 '이 파트의 다른 암기법 N개 더 보기'에.
function basicsMnemonic(id){const b=globalThis.HISTORY_MNEMONICS?.get(id);if(!b)return null;const d=elem('div',undefined,'b-mn');d.dataset.mn=id;
 const words=b.items.map(i=>i[0]);if(words.join(', ')!==b.hook&&words[0]!==b.hook)d.append(elem('p',b.hook,'b-mn-hook'));
 for(const [w,t] of b.items){const p=elem('p',undefined,'b-mn-item');p.append(elem('b',w),document.createTextNode(' — '+t));d.append(p);}
 if(b.scene)d.append(elem('p','상상 장면: '+b.scene,'b-mn-scene'));
 if(b.trap&&/소리만|잘못 만든|외우면 틀린/.test(b.trap))d.append(elem('p','주의: '+b.trap,'b-mn-trap'));
 return d;}
// 제자리에 둘 블록(셋까지): 부르는 낱말이 대입 첫 줄(정답 근거)에 나오면 2점, 다른 줄(오답 지우기)에 나오면 1점 — 점수 높은 셋을 상자 순서대로.
function basicsMnemonicKeep(mn,apply){
 const plain=b=>typeof b==='string'?b.replace(/\{[spmqrc]\|([^{}|]*)\}/g,'$1').replace(/\*\*/g,''):'',blocks=(apply.blocks||[]).map(plain),first=blocks[0]||'',others=blocks.slice(1).join(' ');
 const score=x=>x.keys.filter(k=>first.includes(k)).length*2+x.keys.filter(k=>others.includes(k)).length;
 const top=new Set(mn.map((x,i)=>({x,i,s:score(x)})).filter(o=>o.s>0).sort((a,b)=>b.s-a.s||a.i-b.i).slice(0,3).map(o=>o.x));
 return mn.filter(x=>top.has(x));}
function basicsMemoSections(box,apply,head,out){
 if(box.memorize?.length){head('외울 것');const d=elem('div',undefined,'b-memo');for(const l of box.memorize)d.append(basicsLines(l,'b-memo-line','div'));out.push(d);}
 const mn=(box.mnemonics||[]).filter(x=>globalThis.HISTORY_MNEMONICS?.get(x.id));if(!mn.length)return;
 head('암기법');
 let keep=mn,rest=[];
 if(apply&&mn.length>3){keep=basicsMnemonicKeep(mn,apply);rest=mn.filter(x=>!keep.includes(x));}
 for(const x of keep)out.push(basicsMnemonic(x.id));
 if(rest.length){const d=elem('details',undefined,'b-more b-mn-rest');d.append(elem('summary',keep.length?'이 파트의 다른 암기법 '+rest.length+'개 더 보기':'이 파트의 암기법 '+rest.length+'개 보기'));for(const x of rest)d.append(basicsMnemonic(x.id));out.push(d);}
}
// mode: 'fold' = 공통 줄을 끝에 접어 둠, 'skip' = seen에 든(앞 상자에서 보인) 줄을 빼고 한 줄 안내 / 그 밖 = 모두 제자리에
function basicsSections(box,apply,mode,seen,partId){return withHits(box,()=>basicsSectionsIn(box,apply,mode,seen,partId));}
function basicsSectionsIn(box,apply,mode,seen,partId){
 if(mode==='fold'&&box.split==='lines'&&apply)return basicsLineSections(box,apply,partId);
 const out=[];let n=0;const head=t=>out.push(elem('h4',(++n)+'. '+t,'b-h')),rule=Content.ruleOfBox(box);
 const moved=x=>mode==='fold'?basicsShared(x,rule,partId):mode==='skip'&&!!seen&&seen.has(JSON.stringify(x)),terms=box.terms.filter(t=>!moved(t)),rules=box.rules.items.filter(r=>!moved(r)),table=box.table&&!moved(box.table)?box.table:null;
 const sharedTerms=box.terms.filter(moved),sharedRules=box.rules.items.filter(moved),sharedTable=box.table&&moved(box.table)?box.table:null;
 const split=mode==='fold'?basicsFormulaSplit(box,rule,rules,apply):null,termSplit=split?basicsTermSplit(terms,rule,split,apply):null,exEl=basicsExample;
 head('먼저 알아 둘 말');
 // 영어 해설 화면(v194, 사용자 "문법 용어설명은 기본은 접혀있도록"): 용어 풀이는 닫힌 'b-terms-fold' 하나에 넣는다. 파트 모아 보기는 그대로 펼친다.
 const termFold=mode==='fold'&&/^grammar-/.test(rule||'')&&terms.length?elem('details',undefined,'b-terms-fold'):null,termOut=termFold||{append:(...x)=>out.push(...x)};
 if(termFold){termFold.append(elem('summary','문법 용어 풀이 '+terms.length+'개 보기'));out.push(termFold);}
 for(const t of termSplit?termSplit.keep:terms)termOut.append(...basicsTerm(t));
 if(termSplit&&termSplit.rest.length){const d=elem('details',undefined,'b-more-terms');d.append(elem('summary','이 정리의 다른 용어 '+termSplit.rest.length+'개 더 보기'));for(const t of termSplit.rest)d.append(...basicsTerm(t));termOut.append(d);}
 if(table){head(table.title);out.push(basicsTable(table));if(table.key)out.push(basicsLines(table.key.text,'b-key'));}
 // 표 여럿(tables): 한국사, 전공 과목 상자(split 'lines')는 b-hist 꼴. 국어, 영어 상자(v262 — 나눈 표, 견줌 표)는 첫 표(table)와 같은 꼴로 그린다.
 for(const t of box.tables||[])if(!moved(t)){head(t.title);out.push(box.split==='lines'?basicsHistTable(t):basicsTable(t));if(t.key)out.push(basicsLines(t.key.text,'b-key'));}
 head('규칙'+(box.rules.title?' — '+box.rules.title:''));
 out.push(...basicsRuleList(split?split.rules:rules));
 if(box.rules.key)out.push(basicsLines(box.rules.key.text,'b-key'));
 head('비교 예문');
 for(const x of split?split.examples:box.examples)out.push(exEl(x));
 if(split){const d=elem('details',undefined,'b-more');d.append(elem('summary','이 정리의 다른 공식 '+split.other.length+'개 더 보기'));
  for(const g of split.hidden){d.append(...basicsRuleList(g.rules));for(const x of g.examples)d.append(exEl(x));}
  out.push(d);}
 const nShared=sharedTerms.length+sharedRules.length+(sharedTable?1:0);
 if(nShared&&mode==='skip')out.push(elem('p','함께 보는 정리('+[sharedTable&&sharedTable.title.split(' — ')[0]+' 표',...sharedTerms.map(t=>(t.word.match(/\(([^)]+)\)$/)||[,t.word])[1]),...sharedRules.map(r=>r.name)].filter(Boolean).join(', ')+')는 위 상자에 있어요.','b-shared-note'));
 if(nShared&&mode==='fold'){
  const d=elem('details',undefined,'b-shared'),first=sharedTable?sharedTable.title.split(' — ')[0]:sharedTerms[0]?.word.split(' (')[0]||sharedRules[0].name;
  d.append(elem('summary','함께 보는 정리 — '+first+(nShared>1?' 외 '+(nShared-1)+'개':'')));
  for(const t of sharedTerms)d.append(...basicsTerm(t));
  if(sharedTable){d.append(elem('h4',sharedTable.title,'b-subh'),basicsTable(sharedTable));if(sharedTable.key)d.append(basicsLines(sharedTable.key.text,'b-key'));}
  d.append(...basicsRuleList(sharedRules));
  const ids=new Set([...sharedTerms,...sharedRules,sharedTable].filter(Boolean).map(x=>x.id)),keyIds=sharedTable?.key?[sharedTable.key.id]:[];
  d.open=!!apply?.use?.some(u=>ids.has(u)||keyIds.includes(u));
  out.push(d);
 }
 if(apply){head('이 문제에 대입');for(const b of apply.blocks)out.push(basicsBlock(b));}
 basicsMemoSections(box,apply,head,out);
 return out;
}
function basicsDetails(summary,box,apply,mode,seen,partId){const d=elem('details',undefined,'lesson basics');d.append(elem('summary',summary),...basicsSections(box,apply,mode,seen,partId));globalThis.StudyPrivateBook?.mount(d,Content.ruleOfBox(box));return d;}
function partBasics(p){return [...new Set(p.ids.map(basicsRuleFor).filter(r=>r&&Content.hasBox(r)))];}
// 기초 개념 공부(v380, 사용자 2026-10-18 "기본개념만 따로 한번 보는게 시간 아낄거 같아서"): 과목 화면 → 단원별 파트 목록 → 파트 하나씩 읽기.
// 정보보호론, 컴퓨터일반 단원 상자는 장마다 하나라 파트로 나눈다: concept-map.js(research/concept-parts-20261018)가 상자 줄마다 임자 파트를 정해 둔다
// (그 파트 문제의 대입이 쓰는 줄은 처음 쓰는 파트, 안 쓰는 줄은 내용으로 배정, 단원 개관은 intro, 맞는 파트가 없으면 단원 끝 '그 밖의 개념').
// 읽음 표시는 외울 것 확인 표시와 같은 저장 칸(memorizeShown, 기기끼리 맞춤)에 'concept:<파트>' 열쇠로 둔다. 과목은 차례로 켠다(사용자 "순차적으로").
const CONCEPT_SUBJECTS=new Set(['정보보호론','컴퓨터일반','영어','국어','한국사'].filter(subjectVisible));
const conceptUnitMap=id=>globalThis.CONCEPT_MAP?.units?.[id]||null;
const CONCEPT_KEY='concept:';
// 줄 배정이 있는 과목(정보보호론, 컴퓨터일반)은 배정된 자체 제작 단원만, 나머지 과목(영어 v382~)은 파트마다 상자가 거의 하나라 상자째로 읽는다.
function conceptUnits(subject){if(!CONCEPT_SUBJECTS.has(subject))return [];const us=PARTS.unitsFor(subject),mapped=us.filter(u=>conceptUnitMap(u.id));return mapped.length?mapped:us.filter(u=>u.parts.some(p=>partBasics(p).length));}
// 읽는 차례: 단원마다 파트들, 그 단원에 남은 줄이 있으면 끝에 '그 밖의 개념'(id 'rest:<단원>').
function conceptItems(subject){const out=[];for(const u of conceptUnits(subject)){const m=conceptUnitMap(u.id);for(const p of u.parts)if(m||partBasics(p).length)out.push({id:p.id,title:p.title,unit:u,part:p});if(m?.rest?.length)out.push({id:'rest:'+u.id,title:'그 밖의 개념',unit:u,part:null});}return out;}
function conceptItem(id){if(typeof id!=='string')return null;const u=id.startsWith('rest:')?PARTS.units.find(x=>x.id===id.slice(5)):PARTS.unitOf(id);if(!u||!CONCEPT_SUBJECTS.has(u.subject))return null;return conceptItems(u.subject).find(x=>x.id===id)||null;}
const conceptRead=id=>memorizeShown.has(CONCEPT_KEY+id);
// 마지막으로 본 파트(v391, 2번안): 같은 저장 칸에 과목마다 하나 'conceptAt:<파트>'. 서버 규칙(at, shown만)과 열쇠 글자 제한 안에서 기기끼리 맞춘다.
// 그리기에서는 적지 않고 넘겨 열 때만 적는다(두 기기가 서로 다른 파트를 열어 둔 채 받을 때마다 다시 적어 주고받는 것을 막는다).
const CONCEPT_AT='conceptAt:',conceptKey=k=>k.startsWith(CONCEPT_KEY)||k.startsWith(CONCEPT_AT);
function conceptLast(subject){for(const k of Array.isArray(data.memorizeShown)?data.memorizeShown:[])if(k.startsWith(CONCEPT_AT)){const x=conceptItem(k.slice(CONCEPT_AT.length));if(x&&x.unit.subject===subject)return x;}return null;}
function conceptVisit(id){const x=conceptItem(id);if(!x)return;basicsSeat(id);syncMemorizeShown();const k=CONCEPT_AT+id;if(memorizeShown.has(k))return;for(const o of [...memorizeShown])if(o.startsWith(CONCEPT_AT)&&conceptItem(o.slice(CONCEPT_AT.length))?.unit.subject===x.unit.subject)memorizeShown.delete(o);memorizeShown.add(k);memorizeSave();}
function conceptOpen(x){conceptVisit(x.id);basicsPart=x.id;basicsFrom='concepts';go('basics',x.unit.subject);}
function conceptMark(id,on){syncMemorizeShown();const k=CONCEPT_KEY+id;if(on===memorizeShown.has(k))return;if(on)memorizeShown.add(k);else memorizeShown.delete(k);memorizeSave();}
// 해설 화면의 상자가 가리킬 파트: 이 문제가 든 파트가 그 상자의 파트면 그 파트, 아니면(기출) 대입이 쓰는 줄을 가장 많이 가진 파트.
// 상자째 과목(한국사 v384~)은 그 상자를 쓰는 첫 파트.
function conceptFor(box,use,partId){const rule=Content.ruleOfBox(box);if(!rule)return null;const own=conceptItem(partId);if(own&&(conceptUnitMap(own.unit.id)?conceptUnitMap(own.unit.id).box===rule:partBasics(own.part).includes(rule)))return own;
 const u=PARTS.units.find(x=>CONCEPT_SUBJECTS.has(x.subject)&&conceptUnitMap(x.id)?.box===rule);
 if(!u){for(const w of PARTS.units)if(CONCEPT_SUBJECTS.has(w.subject)&&!conceptUnitMap(w.id))for(const p of w.parts)if(partBasics(p).includes(rule))return conceptItem(p.id);return null;}const m=conceptUnitMap(u.id),U=new Set(use);for(const t of box.tables||[])if(U.has(t.id))(t.rowIds||[]).forEach(r=>U.add(r));let best=u.parts[0],n=-1;
 for(const p of u.parts){const k=(m.parts?.[p.id]?.own||[]).filter(id=>U.has(id)).length;if(k>n){n=k;best=p;}}return conceptItem(best.id);}
function conceptNext(subject){const xs=conceptItems(subject);return xs.find(x=>!conceptRead(x.id))||null;}
// 단원별 첫 강의. 질문, 원리, 예제 단계, 기억할 기준, 함정, 확인 문제, 풀이 순서.
globalThis.FIRST_LESSONS = {
 is01:['파일을 몰래 읽기만 해도 사고일까?',
 '급여 명세서를 지키려면 누가 읽는지, 내용이 맞는지, 제때 열리는지를 각각 따져야 한다.',
 ['옆 팀이 명세서를 봤다 → 기밀성 침해','금액 100이 10으로 바뀌었다 → 무결성 침해','급여일에 서버가 멈췄다 → 가용성 침해'],
 '기밀성은 열람 권한, 무결성은 변조 방지와 확인, 가용성은 필요할 때의 이용이다.',
 '백업은 복구에 유용하지만 사본의 열람 권한도 따로 관리한다.',
 '원본은 그대로인데 사본이 외부에 공개됐다. 어떤 목표가 깨졌을까?', '기밀성. 내용이 바뀌지 않아도 권한 없는 사람이 읽을 수 있다.'],
 is02:['문자를 바꾸는 것과 자리를 바꾸는 것은 어떻게 다를까?',
 '같은 원문 ABCD를 두 규칙으로 바꾼 뒤 어떤 정보가 남는지 보자.',
 ['치환 → 각 글자를 알파벳 다음 글자로 바꾸면 BCDE','복호화 → 한 칸씩 되돌리면 ABCD','전치 → 2, 1, 4, 3번째 순서로 읽으면 BADC','복호화 → 각 쌍의 순서를 다시 바꾸면 ABCD'],
 '치환은 기호를 대체한다. 전치는 원래 기호와 개수를 보존한다. 스테가노그래피는 메시지가 있다는 사실을 숨긴다.',
 '한 번에 여러 문자를 묶어 치환해도 전치로 바뀌지 않는다.',
 'ABBA가 BAAB가 됐다. 글자 수와 종류만 보고 전치라고 확정할 수 있을까?', '확정할 수 없다. A와 B를 서로 치환해도 같은 결과가 나온다. 규칙을 확인한다.'],
 is03:['같은 키를 쓰면 어떻게 원문으로 돌아올까?',
 '비트가 다르면 1을 내는 XOR(배타적 논리합)은 같은 값으로 두 번 연산하면 원래 값으로 돌아온다. 이 성질이 여러 블록 암호 운용 모드에 쓰인다.',
 ['평문 1010 ⊕ 키 흐름 1100 → 암호문 0110','암호문 0110 ⊕ 같은 1100 → 평문 1010','CTR 방식 → 카운터를 암호화해 블록별 키 흐름을 만든다. 양쪽 모두 암호화 함수를 쓴다.','CBC 방식 → 첫 평문에 초기값을 XOR한 뒤 암호화한다. 둘째 평문에는 첫 암호문을 XOR한다.','CBC 복호화 → 둘째 암호문을 복호화한 뒤 첫 암호문을 XOR하면 둘째 평문이 나온다.'],
 'DES는 페이스텔 구조, 유효 키 56비트다. AES는 치환과 순열 구조, 블록 128비트, 키 128, 192, 256비트다.',
 '예제의 XOR 한 번은 AES 전체 연산이 아니다. ECB는 블록을 독립 처리하고 CBC는 앞 암호문에 연결한다.',
 'CBC에서 둘째 암호문을 복호화한 직후 무엇을 XOR할까?', '첫 암호문. 초기값은 첫 블록의 앞 암호문 역할을 한다.'],
 is04:['RSA에서 왜 서로 다른 수로 잠그고 풀까?',
 '받는 사람은 공개키를 나눠 주고 개인키를 보관한다. 작은 수로 나머지 연산을 따라가자. 실제 암호에는 큰 수와 안전한 패딩이 필요하다.',
 ['소수 3과 11을 곱해 n = 33. 두 수에서 각각 1을 빼고 곱하면 φ(n) = 20','공개 지수 3과 개인 지수 7을 고른 이유 → 3 × 7 = 21을 20으로 나눈 나머지가 1이다.','평문 2 → 공개키로 2³ mod 33 = 8. mod는 나눈 나머지다.','개인키로 8⁷ mod 33을 구한다. 8² mod 33 = 31, 8⁴ mod 33 = 31² mod 33 = 4','8⁷ = 8⁴ × 8² × 8 → 4 × 31 × 8 = 992 = 33 × 30 + 2. 평문 2가 돌아왔다.'],
 'RSA는 큰 정수의 소인수분해 어려움과 관련된다. 디피-헬만은 각자 비밀 지수를 보관한 채 공유 비밀을 합의한다.',
 '디피-헬만에서 두 사람이 주고받는 공개값과 최종 공유 비밀을 구분한다.',
 '디피-헬만에서 밑 2, 소수 11, 비밀 지수 2와 3이면 공유값은?', '공개값은 4와 8. 양쪽에서 8²과 4³은 모두 64이고 11로 나눈 나머지는 9다.'],
 is05:['파일 옆에 해시값을 적으면 보낸 사람까지 확인될까?',
 '누구나 파일의 해시를 계산할 수 있다. 파일과 해시를 함께 바꿀 수 있다면 수신자는 진짜 발신자를 가릴 수 없다.',
 ['송신자 → 메시지와 공유 비밀키로 인증 태그를 만든다.','수신자 → 같은 키와 받은 메시지로 태그를 다시 계산한다.','두 태그가 같으면 무결성과 공유키 보유자의 인증을 확인한다.','수신자도 태그를 만들 수 있다 → 제삼자에게 송신자만 만들었다고 입증하기 어렵다.'],
 'MAC은 메시지 인증 코드다. HMAC은 해시 기반, CMAC은 블록 암호 기반이다. CMAC은 마지막 블록이 완전하면 K1, 불완전하거나 비어 있으면 패딩 후 K2를 XOR한다.',
 'HMAC은 길이를 맞춘 키와 안쪽 패드(0x36 반복)를 XOR하고 메시지를 이어 붙여 해시한다. 키와 바깥쪽 패드(0x5C 반복)를 XOR한 값 뒤에 이 해시를 붙여 한 번 더 해시한다.',
 '블록이 16바이트인 CMAC에 30바이트를 넣으면 마지막에 쓰는 보조키는?', '16 + 14바이트이므로 마지막 14바이트에 패딩을 하고 K2를 쓴다. 32바이트였다면 K1이다.'],
 is06:['계약서에 서명하면 내용도 숨겨질까?',
 '공개된 계약서라도 누가 승인했는지 확인해야 한다. 서명은 작성자와 내용의 연결을 검증한다.',
 ['보낸 사람 → 자신의 개인키로 문서에 서명한다.','수신자 → 인증서의 신뢰 경로와 유효성을 확인해 서명자의 공개키를 얻는다.','문서와 서명, 그 공개키로 검증한다. 금액이 바뀌면 기존 서명 검증이 실패한다.'],
 '서명은 무결성과 서명자 인증을 제공하고 부인방지를 돕는다. 인증기관(CA)은 공개키와 소유자의 연결을 인증한다.',
 '서명된 원문도 읽을 수 있다. 내용까지 숨기려면 별도로 암호화한다.',
 '갑이 서명해 을에게 보냈다. 을은 누구의 어떤 키로 확인할까?', '갑의 공개키. 을의 개인키는 을 앞으로 공개키 암호화된 내용을 풀 때 쓴다.'],
 is07:['로그인 확인을 두 번 하면 항상 두 요소 인증일까?',
 '비밀번호를 아는 것과 등록 기기를 가진 것은 서로 다른 증거다. 입력 횟수보다 증거의 종류를 센다.',
 ['비밀번호 → 지식 요소','등록된 보안 토큰 → 소유 요소','지문 → 생체 요소'],
 '생체 인증의 오수락은 타인을 통과시키고 오거부는 본인을 막는다. 커버로스는 티켓과 대칭키를 활용한다.',
 '비밀번호와 비밀 질문은 둘 다 지식 요소다.',
 '일치도가 더 높아야 지문을 통과시키면 오거부율은 보통 어떻게 될까?', '높아진다. 본인의 약간 다른 지문도 거절하기 쉽다. 오수락률은 보통 낮아진다.'],
 is08:['부서 이동 때 권한을 하나씩 다시 정해야 할까?',
 '회계 업무에 필요한 권한을 역할에 묶어 두면 직원이 바뀌어도 같은 묶음을 쓸 수 있다.',
 ['권한 → 전표 조회와 결재를 회계 담당 역할에 연결','직원 → 그 역할을 배정받아 권한 획득','전보 → 기존 역할을 회수하고 새 역할을 배정'],
 '역할 기반은 RBAC, 소유자 재량은 DAC, 보안 등급과 중앙 정책은 강제적 접근통제(MAC)다.',
 '벨-라파둘라는 기밀성 중심으로 위를 읽거나 아래에 쓰는 것을 제한한다. 엄격한 비바는 무결성 중심으로 방향이 반대다.',
 '낮은 신뢰도의 데이터가 높은 신뢰도 기록에 섞이지 않게 하는 모델은?', '비바. 엄격한 모델에서는 낮은 무결성 자료 읽기와 높은 곳에 쓰기를 제한한다.'],
 is09:['보호할 범위가 웹 연결일까, IP 패킷일까?',
 '웹 서비스와 통신할 때와 두 사내망을 잇는 경우는 보호하려는 단위가 다르다.',
 ['웹 연결 → HTTPS에서 TLS가 통신을 보호한다.','망 사이 → IPsec 터널 모드는 원래 IP 패킷을 새 패킷 안에 넣는다.','새 바깥쪽 IP 헤더 → 터널 양 끝의 주소로 전달한다.'],
 'IPsec의 AH는 무결성과 출처 인증, ESP는 기밀성도 제공할 수 있다. SSH는 안전한 원격 접속에 쓰인다.',
 '터널은 포장 범위다. 암호화 여부는 사용하는 보안 프로토콜과 설정을 본다.',
 'AH만으로 데이터 내용을 숨길 수 있을까?', '없다. 인증과 기밀성은 별개의 서비스다.'],
 is10:['메일을 여러 명에게 보낼 때 본문도 여러 번 암호화할까?',
 '용량이 큰 본문은 대칭키로 처리하고 작은 키만 각 수신자에게 전달할 수 있다.',
 ['일회용 세션 키로 본문을 한 번 암호화','공개키 방식의 키 전달을 쓸 때 각 수신자의 공개키로 세션 키를 각각 보호','각자 개인키로 세션 키를 복구한 뒤 같은 본문을 읽음'],
 'S/MIME은 인증서 기반 메일 보호에 쓰인다. 무선랜에서는 WEP, WPA, WPA2, WPA3의 세대와 인증 방식을 구분한다.',
 '무선 구간 보호와 메일 내용 자체의 보호는 적용 범위가 다르다.',
 '이 예에서 수신자가 세 명이면 보호된 세션 키 사본은 몇 개일까?', '세 개. 본문 암호문은 하나를 공유할 수 있다.'],
 is11:['통신 기록에서 어떤 피해가 발생했을까?',
 '공격 이름이 낯설 때는 기밀성, 신원, 가용성 중 무엇이 위협받는지 먼저 찾는다.',
 ['통신 내용이 노출됐다 → 엿듣기와 기밀성 문제','보낸 주체가 거짓으로 표시됐다 → 스푸핑과 신원 문제','정상 사용자가 서비스를 이용하지 못한다 → 서비스 거부와 가용성 문제'],
 '스니핑은 통신 관찰, 스푸핑은 신원이나 주소 위장이다. 분산 서비스 거부(DDoS)는 여러 출발지에 분산된 형태다.',
 '내용이 암호화돼도 통신량과 시각 같은 정보는 드러날 수 있다.',
 '내용을 바꾸지 않고 통신 빈도만 관찰하는 행위는?', '트래픽 분석. 관찰만 하므로 소극적 공격으로 분류한다.'],
 is12:['경보가 울렸다면 통신도 끊겼을까?',
 '관찰해서 알리는 역할과 전송을 막는 역할을 구분한다.',
 ['방화벽 → 정책을 기준으로 통신을 허용하거나 거부','침입 탐지 시스템(IDS) → 의심스러운 활동을 찾아 경보','침입 방지 시스템(IPS) → 탐지 결과에 따라 차단도 가능'],
 '허니팟은 관찰을 위해 마련한 유인 시스템이다. 오탐은 정상을 이상으로, 미탐은 이상을 정상으로 본다.',
 '경보 기록만으로 차단까지 성공했다고 판단할 수 없다.',
 '정상적인 주문 요청을 침입으로 분류했다. 미탐일까?', '오탐이다. 실제 상태가 정상인데 경보가 발생했다.'],
 is13:['악성코드 이름이 많을 때 무엇부터 구분할까?',
 '복제 여부, 숙주 필요 여부, 피해 종류를 서로 다른 질문으로 나누면 한 프로그램에 여러 이름이 붙는 이유가 보인다.',
 ['다른 프로그램에 붙어 복제 → 전형적인 바이러스','숙주 없이 독립적으로 전파 → 웜','정상 기능처럼 보이도록 위장 → 트로이 목마의 특징'],
 '랜섬웨어는 접근 제한과 금전 요구, 키로거는 키 입력 기록이 단서다. 사회공학은 사람의 신뢰와 판단을 노린다.',
 '전파 방식과 피해 종류는 동시에 설명할 수 있다.',
 '파일을 잠그고 금전을 요구했다는 사실만으로 웜이라고 할 수 있을까?', '아니다. 랜섬웨어의 특징은 보이지만 독립 전파 여부는 주어지지 않았다.'],
 is14:['파일 권한 640은 누가 읽을 수 있을까?',
 '유닉스의 기본 권한 세 자리는 소유자, 소속 그룹, 기타 사용자 순서다. 각 자리에서 읽기 4, 쓰기 2, 실행 1을 더한다.',
 ['6 = 4 + 2 → 소유자는 읽기와 쓰기','4 → 그룹은 읽기만','0 → 기타 사용자에게 허용된 권한 없음'],
 '일반 파일에서 실행 비트와 디렉터리에서 탐색 비트의 뜻을 구분한다. 메모리 안전에서는 버퍼의 길이와 입력 경계 검사가 핵심이다.',
 'umask는 새로 만드는 파일에서 허용하지 않을 비트를 지정한다. 요청 권한 666에 027을 적용하면 소유자 6은 그대로, 그룹은 쓰기 2를 꺼서 4, 기타는 모두 꺼서 0이다. 산술 뺄셈으로 계산하면 틀린다.',
 '일반 파일의 소유자만 읽고 쓸 수 있게 하는 기본 권한은?', '600. 소유자는 6, 나머지 두 자리는 0이다.'],
 is15:['로그인한 사람이 보낸 요청이면 본인이 원한 작업일까?',
 '웹 서비스에서는 사용자 신원, 요청 의도, 입력값의 해석을 각각 확인한다.',
 ['요청 의도 → CSRF 방어에는 요청 검증 토큰 등을 사용','브라우저 출력 → XSS 방어에는 출력 문맥에 맞는 인코딩 사용','DB 질의 → SQL 문장과 입력값을 매개변수로 분리'],
 'CSRF는 원치 않은 요청, XSS는 브라우저에서 실행되는 신뢰할 수 없는 스크립트, SQL 삽입은 질의 구조가 영향을 받는 문제다.',
 '로그인 확인만으로 요청의 의도까지 입증되지는 않는다.',
 '사용자 입력이 SQL 명령의 일부로 해석되지 않게 하려면?', '값을 매개변수로 바인딩한다. 명령 구조와 값을 분리하기 위해서다.'],
 is16:['한 번의 피해와 일 년치 예상 손실은 어떻게 다를까?',
 '큰 사고라도 발생 빈도가 낮으면 연간 기대 손실은 작아질 수 있다.',
 ['자산 1,000만 원 × 손실률 30% → 단일 예상 손실(SLE) 300만 원','평균 5년에 한 번 → 연간 발생률(ARO) 0.2','연간 예상 손실(ALE) = 300만 원 × 0.2 = 60만 원'],
 '금액으로 비교하면 정량적 분석이다. 복구 목표 시간(RTO)은 중단 허용 시간, 복구 목표 시점(RPO)은 감수할 데이터 손실 구간과 관련된다.',
 '보험은 손실 부담 일부를 이전한다. 사고 가능성이 사라지지는 않는다.',
 '단일 손실이 80만 원이고 연평균 2회라면?', '연간 160만 원. 횟수가 연 단위인지 먼저 확인한다.'],
 is17:['보안 제품을 사면 관리체계가 완성될까?',
 '관리체계는 조직이 정한 정책을 실행하고 효과를 점검해 계속 고치는 과정이다.',
 ['계획 → 보호할 정보와 책임자, 위험을 파악','실행 → 통제를 적용하고 기록을 남김','점검 → 기록과 실제 업무를 대조','개선 → 미흡한 절차를 고치고 다시 확인'],
 'ISO/IEC 27001은 정보보호 관리체계 요구사항을 다룬다. ISMS-P는 개인정보 처리 단계별 요구사항도 포함한다.',
 '조직의 관리체계 인증과 특정 제품의 안전성 평가는 대상이 다르다.',
 '접근권한 회수 절차가 실제로 지켜졌는지 기록과 대조했다면?', '점검 단계다. 그 결과에 따라 절차를 수정하는 일은 개선이다.'],
 is18:['보안 기능이 많으면 보증 등급도 높을까?',
 '공통평가기준(CC)은 무엇을 평가하는지, 어떤 기능을 주장하는지, 얼마나 엄밀히 확인하는지를 나눈다.',
 ['평가 대상(TOE) → 실제 평가할 제품과 범위','보호 프로파일(PP) → 제품 유형에 공통인 요구사항','보안 목표 명세서(ST) → 특정 평가 대상의 보안 요구사항과 주장'],
 '평가 보증 등급(EAL)은 1~7이다. 기능 요구사항과 보증 요구사항은 구별한다. 오렌지 북은 미국의 TCSEC이다.',
 '보증 등급만으로 서로 다른 제품의 보안 기능 수를 비교할 수 없다.',
 '여러 제품에 공통으로 적용할 요구사항을 적는 문서는?', 'PP. 개별 평가 대상에 맞추는 문서는 ST다.'],
 is19:['증거 파일의 해시값만 같으면 충분할까?',
 '파일 내용의 동일성과 누가 언제 다뤘는지는 서로 다른 기록으로 확인한다.',
 ['수집 → 대상과 시각, 담당자를 기록','복제 → 원본과 분석 사본의 해시값 비교','인계 → 보관 장소와 전달자, 인수자, 시간을 기록'],
 '해시는 무결성 확인을 돕고 관리 연속성은 취급 이력을 뒷받침한다. 블록체인은 이전 블록의 해시를 참조해 변경을 알아차릴 수 있게 한다.',
 '해시값 자체가 저작자나 수집 경위를 증명하지 않는다.',
 '사본과 원본의 해시값이 같지만 인계자 기록이 없다. 무엇이 부족할까?', '증거 관리 연속성 기록이다. 내용 대조만으로 인계 과정을 재구성할 수 없다.'],
 is20:['이름을 지우면 개인을 알아볼 수 없게 될까?',
 '표에서 이름을 지운 뒤에도 다른 정보와 연결할 수 있는지 살핀다.',
 ['원본 → 이름과 진료 기록이 함께 있다.','가명처리 예 → 이름을 번호로 바꾸고 대응표를 별도 관리한다.','대응표가 있으면 사람과 기록을 다시 연결할 수 있다.'],
 '가명정보와 익명정보의 구분에는 추가 정보와 재식별 가능성이 중요하다. 기출에서는 수집, 이용, 제3자 제공, 위탁을 나누어 읽는다.',
 '가명처리만으로 개인정보 보호 대상에서 자동 제외된다고 판단하지 않는다. 조문과 예외는 적용 시점을 확인한다.',
 '번호와 실명이 연결된 대응표가 남아 있다. 번호로 바꿨다는 이유만으로 익명이라고 할 수 있나?', '없다. 대응표를 이용하면 개인을 알아볼 수 있다.'],
 is21:['비슷한 법률 이름을 어떻게 구별할까?',
 '보기에서 먼저 보호 대상과 행위 주체에 밑줄을 긋는다. 기관 이름은 맨 나중에 대조한다.',
 ['개인정보의 처리 → 개인정보 보호법부터 확인','주요정보통신기반시설의 지정과 보호 → 정보통신기반 보호법 확인','정보통신망의 안정성과 침해사고 대응 → 정보통신망법 관련 규정 확인'],
 '지정하는 기관, 관리하는 기관, 지원하는 기관을 별도 칸에 정리한다. 법문에 있는 의무와 재량을 구별한다.',
 '기출 당시의 기관명과 기한은 개정될 수 있다. 대상과 행위만으로 현행 의무까지 단정하지 않는다.',
 '주요정보통신기반시설이라는 단서가 보이면 어느 법부터 찾을까?', '정보통신기반 보호법. 그다음 지정 주체를 묻는지 관리기관의 일을 묻는지 확인한다.'],
 cg01:['문자 한 글자는 언제나 1바이트일까?',
 '문자에 번호를 붙이는 일과 그 번호를 실제 바이트에 담는 일은 다르다.',
 ['영문 A → 유니코드 U+0041 → UTF-8에서 1바이트','한글 가 → U+AC00 → UTF-8에서 3바이트','A가 → 1 + 3 = 4바이트. 별도 표시나 종료 문자는 제외한다.'],
 '1바이트는 8비트다. 기본 ASCII는 7비트, EBCDIC은 8비트다. 워드 크기는 처리 장치의 구조에 따라 달라진다.',
 '유니코드 문자라고 모두 2바이트를 차지하지 않는다.',
 'UTF-8로 A가B를 저장하면 데이터는 몇 비트일까?', '1 + 3 + 1 = 5바이트. 5 × 8 = 40비트다.'],
 cg02:['음수 앞에는 왜 0 대신 1을 채울까?',
 '2의 보수에서 최상위 비트의 자릿값만 음수다. 자릿수를 늘릴 때도 전체 값은 보존해야 한다.',
 ['4비트 1011 → −8 + 2 + 1 = −5','앞에 0을 붙인 01011 → 8 + 2 + 1 = 11. 값이 달라졌다.','앞에 1을 붙인 11011 → −16 + 8 + 2 + 1 = −5','8비트까지 같은 방식으로 확장 → 1111 1011. 16진수로 FB다.'],
 'n비트 2의 보수 범위는 −2ⁿ⁻¹부터 2ⁿ⁻¹−1까지다. 예를 들어 4비트는 −8부터 7까지다. 음수의 크기를 구할 때 비트를 반전한 뒤 1을 더한다.',
 '부호 확장과 부호 없는 수의 0 확장을 구분한다. 산술 우측 시프트는 부호 비트를 복사한다.',
 '12비트 2의 보수 E5C를 16비트로 늘리면?', 'E는 1110으로 시작하므로 부호 비트가 1이다. 앞에 1111을 붙인 FE5C다.'],
 cg03:['같은 입력인데 출력이 달라질 수 있을까?',
 '이번 입력만 보는 회로와 지난 상태까지 기억하는 회로를 비교한다.',
 ['반가산기 입력 1, 1 → 합은 XOR로 0, 자리올림은 AND로 1','다시 1, 1을 넣어도 합과 자리올림은 같다 → 조합회로','T 플립플롭에서 T = 1 → 유효 클록마다 이전 출력이 0이면 1, 1이면 0 → 순차회로'],
 '가산기, 디코더, 멀티플렉서는 조합회로다. 플립플롭, 레지스터, 카운터는 상태를 저장한다.',
 'XOR는 두 입력이 다를 때 1이다. OR는 둘 다 1이어도 1이다.',
 'A AND (A OR B)를 간단히 하면?', 'A다. A가 0이면 전체가 0이고 A가 1이면 괄호도 1이다. 흡수 법칙이다.'],
 cg04:['주소와 그 주소에 든 값은 어떻게 다를까?',
 '메모리를 번호가 붙은 칸으로 생각하자. 명령어가 준 수를 그대로 쓸지, 칸 번호로 쓸지를 주소 지정 방식이 정한다.',
 ['명령어의 주소 필드 10, 메모리[10] = 30, 메모리[30] = 7','즉시 방식 → 10을 그대로 사용','직접 방식 → 10번 칸에서 30을 읽음','간접 방식 → 10번 칸의 30을 주소로 다시 사용해 7을 읽음'],
 'PC는 다음에 가져올 명령어의 주소, IR은 현재 명령어, MAR은 메모리 주소, MDR은 주고받는 데이터를 담는다.',
 '간접 방식에서 유효 주소 30과 최종 피연산자 7을 구분한다.',
 '위 간접 방식에서 명령어 인출을 빼고 데이터를 몇 번 읽을까?', '두 번. 첫 번째는 유효 주소를 얻고 두 번째는 값을 얻는다.'],
 cg05:['파이프라인을 쓰면 첫 명령도 빨라질까?',
 '세 단계가 각각 한 클록이고 지연이 없다고 하자. 앞 명령이 다음 단계로 이동하면 빈 단계에서 뒤 명령을 시작한다.',
 ['1클록 → A 인출','2클록 → A 해독, B 인출','3클록 → A 실행, B 해독, C 인출','4~5클록 → B와 C가 차례로 완료. 세 명령이 모두 끝난다.'],
 'k단계에서 명령 n개의 이상적 완료 시간은 k + n − 1클록이다. 첫 결과 뒤로는 매 클록 하나씩 나온다.',
 '처리량과 개별 명령 지연을 구분한다. 자원 충돌, 데이터 의존, 분기 때문에 멈출 수 있다.',
 '5단계에서 8개 명령을 처리하며 총 2클록 멈추면?', '5 + 8 − 1 + 2 = 14클록이다.'],
 cg06:['캐시에 빈칸이 있는데 왜 데이터를 밀어낼까?',
 'CPU 가까이 자주 쓰는 데이터를 두면 느린 메모리까지 갈 일이 줄어든다. 직접 사상은 찾을 곳을 한 군데로 정해 탐색을 단순하게 한다.',
 ['캐시 4칸 → 번호는 0, 1, 2, 3. 메모리 블록 번호를 4로 나눈 나머지가 자리다.','블록 5 요청 → 5 mod 4 = 1 → [ — | 5 | — | — ]','블록 9 요청 → 9 mod 4 = 1 → [ — | 9 | — | — ]','블록 5 재요청 → 1번 칸에 9가 있다. 다시 미스가 난다.'],
 '직접 사상은 한 칸, 완전 연관은 어느 칸이든, 집합 연관은 정해진 집합 안에서 선택한다. 태그로 실제 블록을 확인한다.',
 '바이트 주소가 주어지면 먼저 블록 크기로 나눠 몫을 구한다. 미스 때 추가 시간과 전체 시간을 구별한다.',
 '매번 캐시에 2ns, 미스 때 추가 50ns가 든다. 적중률 90%면 평균은?', '10번 중 평균 한 번만 50ns를 더 쓴다. (10 × 2 + 50) ÷ 10 = 7ns다.'],
 cg07:['많은 데이터를 옮길 때 CPU는 매번 관여할까?',
 '누가 데이터를 옮기는지와 완료를 어떻게 알리는지는 별개다.',
 ['CPU → DMA 제어기에 전송 위치와 크기 등을 설정','직접 메모리 접근(DMA) → 버스 사용권을 얻어 입출력 장치와 메모리 사이의 데이터를 전송','완료 → 보통 인터럽트로 CPU에 알림'],
 '폴링은 상태를 반복 확인하고 인터럽트는 사건 발생을 알린다. 버스 중재는 여러 요청 중 누가 버스를 쓸지 정한다.',
 'DMA에서도 CPU는 초기 설정과 완료 처리에 관여할 수 있다.',
 '디스크 두 개에 같은 데이터를 복제하는 기본 RAID 방식은?', 'RAID 1이다. 같은 크기의 디스크 두 개라면 사용 가능 용량은 한 개 분량이다.'],
 cg08:['스레드 하나가 멈추면 같은 프로그램도 전부 멈출까?',
 '한 프로세스 안에서는 스레드마다 실행 위치와 호출 기록이 다르다. 운영체제가 스레드를 몇 개로 보는지도 중요하다.',
 ['공유 → 코드, 전역 데이터, 힙','개별 → 각 스레드의 스택, 레지스터, 프로그램 카운터','다대일 → 사용자 스레드 여러 개가 커널 스레드 하나에 연결된다. 그 커널 스레드가 대기하면 모두 영향을 받는다.','일대일 → 다른 커널 스레드가 계속 실행될 수 있다.'],
 '실행할 준비가 됐지만 CPU가 없으면 준비 상태다. 입출력 완료 같은 사건을 기다리면 대기 상태다.',
 '동시에 진행되는 것처럼 보이는 동시성과 여러 코어에서 실제로 함께 실행되는 병렬성을 구별한다.',
 '지역 변수와 전역 변수 중 같은 프로세스의 스레드가 기본적으로 함께 보는 쪽은?', '전역 변수다. 함수 호출마다 생기는 자동 지역 변수는 보통 각 스레드의 스택에 놓인다.'],
 cg09:['반환 시간과 대기 시간은 왜 다를까?',
 '식당에 도착해서 나갈 때까지가 반환 시간이다. 그중 실제로 서비스를 받은 시간을 빼면 기다린 시간이 남는다. 입출력 없는 단일 CPU 예제로 보자.',
 ['선착순(FCFS) → A는 0에 도착해 5만큼 실행, B는 2에 도착해 3만큼 실행','시간표 → 0 ── A ── 5 ─ B ─ 8','B의 반환 시간 → 종료 8 − 도착 2 = 6','B의 대기 시간 → 반환 6 − 실행 3 = 3'],
 '반환 = 종료 − 도착. 응답 = 최초 실행 시작 − 도착. 라운드 로빈은 시간 할당량이 끝나면 남은 작업을 준비 큐 뒤로 보낸다.',
 '선점되면 처음 CPU를 받은 뒤에도 다시 기다릴 수 있다. 응답 시간과 총대기 시간이 달라진다.',
 '두 작업의 평균 반환 시간은?', 'A는 5 − 0 = 5, B는 8 − 2 = 6이다. 평균은 5.5다.'],
 cg10:['방금 읽은 페이지인데 왜 쫓겨났을까?',
 '빈 프레임이 두 개일 때 1, 2, 1, 3을 순서대로 요청한다. 들어온 시각과 마지막 사용 시각을 따로 기록한다.',
 ['1, 2 → 두 번 부재. 현재 [1, 2]','1 재사용 → 적중. 가장 오래전에 들어온 것은 1, 가장 오래 안 쓴 것은 2','3 요청 → FIFO는 1을 내보내 [3, 2]','같은 상황에서 LRU는 2를 내보내 [1, 3]'],
 'FIFO는 들어온 순서, LRU는 최근 사용 이력, 최적 교체는 앞으로 가장 늦게 쓰일 페이지를 본다.',
 '처음 빈 프레임에 넣을 때도 페이지 부재로 센다. FIFO의 적중은 입장 순서를 바꾸지 않는다.',
 '마지막에 1을 한 번 더 요청하면 각 방식의 누적 부재 횟수는?', 'FIFO는 한 번 더 부재가 나서 4회, LRU는 적중해 3회다.'],
 cg11:['같은 0으로 나누기인데 Java의 결과가 왜 다를까?',
 '식을 먼저 계산하기 전에 피연산자의 자료형을 표시한다. 대입할 변수의 형만 봐서는 계산 방식을 알 수 없다.',
 ['int x = 0일 때 1 / x → 정수 나눗셈이므로 ArithmeticException','1.0 / x → 실수 나눗셈으로 바뀌어 양의 무한대 Infinity','0.0 / x → 정할 수 없는 값 NaN'],
 '컴파일러는 코드를 번역하고 링커는 목적 파일의 외부 참조를 연결한다. 실행 중 발생하는 예외와 번역 오류를 나눈다.',
 'double 변수에 넣어도 오른쪽 식이 정수끼리라면 정수 나눗셈이 먼저다.',
 'Java에서 double a = 5 / 2의 결과는?', '정수끼리 계산해 2가 된 뒤 실수 2.0으로 저장된다.'],
 cg12:['증가 연산에서 어느 값을 먼저 쓸까?',
 'C 코드를 볼 때 식이 낸 값과 실행 뒤 변수의 값을 두 칸에 나눠 적는다.',
 ['int i = 2 → 시작값 2','int a = i++ → 기존 2를 사용. 문장 뒤 a = 2, i = 3','int b = ++i → 먼저 4로 증가. b = 4, i = 4'],
 '반복문은 초기화, 조건 검사, 본문, 증감 순으로 표를 만든다. static 지역 변수는 호출 사이에도 값을 유지한다.',
 'C에서 순서가 정해지지 않은 채 한 변수를 한 식 안에서 여러 번 변경하면 결과를 단정할 수 없는 경우가 있다.',
 '위 세 문장이 끝난 뒤 a + b + i는?', '2 + 4 + 4 = 10이다.'],
 cg13:['함수 안에서 값을 바꾸면 원본도 바뀔까?',
 'C 함수의 인수는 값으로 전달된다. 복사된 값이 주소라면 같은 원본 칸을 찾아갈 수 있다.',
 ['int x = 3 → x라는 칸에 3 저장','int *p = &x → p에는 x의 주소 저장','*p = 7 → p가 가리키는 칸에 7 저장. x도 7이다.'],
 '주소를 구하는 &와 주소를 따라가는 *를 구별한다. 재귀 함수는 호출마다 매개변수와 자동 지역 변수를 따로 추적한다.',
 '복사된 포인터 자체에 다른 주소를 넣는 일과 그 주소의 값을 바꾸는 일은 다르다.',
 'f(int *p)에서 *p += 2를 실행한다. x = 7일 때 f(&x) 뒤의 x는?', '9다. 복사된 주소를 따라가 원본 x에 2를 더했다.'],
 cg14:['부모형 변수에 자식 객체를 넣으면 누구의 코드가 실행될까?',
 'Java의 일반 인스턴스 메서드 호출에서는 컴파일할 때 선택한 메서드 서명과 실행할 때 선택한 구현을 나눠 본다.',
 ['부모 A가 show()를 정의하고 자식 B가 같은 메서드를 재정의한다.','A x = new B() → 변수의 선언형은 A, 실제 객체는 B','x.show() → 실제 객체 B의 재정의된 메서드 실행'],
 '오버라이딩은 상속받은 메서드의 재정의, 오버로딩은 이름은 같고 매개변수 목록이 다른 메서드다.',
 '필드 접근과 정적 메서드에는 같은 동적 선택 규칙을 적용하지 않는다.',
 '매개변수 목록이 같은데 반환형만 바꿔 Java 메서드를 오버로딩할 수 있을까?', '없다. 이름과 매개변수 목록으로 구분할 수 있어야 한다.'],
 cg15:['같은 순서로 넣었는데 왜 다른 값이 나올까?',
 '어느 끝에서 꺼내는지가 자료구조의 사용 방식을 정한다.',
 ['A, B, C 순서로 삽입 → [A, B, C]','스택 → 마지막 C가 먼저 나온다. 함수 호출에서 가장 최근 호출이 먼저 끝나는 것과 같다.','큐 → 먼저 들어온 A가 먼저 나온다. 덱은 양 끝에서 삽입과 삭제가 가능하다.'],
 '후위 표기는 숫자를 스택에 넣고 연산자를 만나면 두 값을 꺼내 계산한 뒤 결과를 다시 넣는다.',
 '뺄셈과 나눗셈에서는 먼저 꺼낸 값이 오른쪽 피연산자다.',
 '후위 표기 8 3 − 2 × 의 값은?', '3을 먼저 꺼내고 8을 꺼낸다. 8 − 3 = 5를 넣은 뒤 5 × 2 = 10이다.'],
 cg16:['최대 힙이라면 왼쪽 자식이 오른쪽보다 클까?',
 '힙은 맨 위에서 최댓값이나 최솟값을 빨리 찾는 구조다. 모든 원소를 순서대로 정렬할 필요가 없다.',
 ['최대 힙 [9, 4, 7] → 부모 9는 두 자식보다 크다.','8 삽입 → 빈 마지막 자리에 넣어 [9, 4, 7, 8]','부모 4보다 크므로 교환 → [9, 8, 7, 4]. 부모 9에서 멈춘다.'],
 '힙은 완전 이진 트리 모양과 부모와 자식의 순서를 지킨다. 이진 탐색 트리의 중위 순회는 키를 정렬된 순서로 방문한다.',
 '최대 힙의 형제 사이에는 대소 조건이 없다. 이진 탐색은 정렬된 자료에서 절반씩 범위를 줄인다.',
 '결과 힙에서 9를 제거하고 마지막 4를 루트로 옮겼다. 어느 자식과 바꿀까?', '더 큰 자식 8과 바꿔 [8, 4, 7]이 된다.'],
 cg17:['웹 요청 하나에 왜 주소가 여러 개 필요할까?',
 '다른 네트워크까지 가는 목적지, 다음 구간의 장비, 도착 후 전달할 프로그램을 따로 찾아야 한다.',
 ['전송 계층 → 포트 번호로 응용 통신을 구분','네트워크 계층 → 목적지 IP 주소로 네트워크 사이를 전달','데이터 링크 계층 → 이더넷에서는 다음 구간의 MAC 주소로 프레임을 전달'],
 '일반적인 분류에서 리피터는 물리 계층, 스위치는 2계층, 라우터는 3계층이다. TCP/IP 4계층의 응용 계층은 OSI 상위 세 계층에 대응한다.',
 '다른 망으로 갈 때 첫 프레임의 목적지 MAC은 보통 기본 게이트웨이의 주소다.',
 '주소 변환 없는 라우터를 지나 다음 이더넷 구간으로 넘어간다. 목적지 IP와 프레임 주소 중 바뀌는 것은?', '프레임 주소다. 다음 구간에 맞춰 프레임을 새로 만든다.'],
 cg18:['메일을 보낼 때와 읽을 때 쓰는 규약이 왜 다를까?',
 '서비스 역할을 먼저 고르고 그 아래에서 전송 규약이 무엇을 보장하는지 본다.',
 ['메일 발송과 중계 → SMTP','서버에 둔 메일함을 여러 기기에서 동기화 → IMAP','신뢰성 있는 순서 보장이 필요한 이 연결들 → TCP 사용'],
 'TCP는 순서와 재전송을 관리한다. UDP 자체에는 전달과 순서 보장이 없다. SSH는 암호화된 원격 접속, SNMP는 네트워크 관리에 쓰인다.',
 '포트 번호는 TCP와 UDP 모두 쓴다. TCP만의 특징으로 고르면 안 된다.',
 'TELNET 대신 통신 내용을 보호하는 원격 접속 규약을 묻는다면?', 'SSH다. 메일 전송용 SMTP, 장비 관리용 SNMP와 구분한다.'],
 cg19:['192.168.1.70/26은 어느 구간에 들어갈까?',
 'IPv4는 32비트다. 앞 26비트가 망을 구분하면 뒤 6비트가 한 망 안의 주소를 정한다.',
 ['주소 수 → 2⁶ = 64개. 마스크는 255.255.255.192','끝자리 구간 → 0~63, 64~127, 128~191, 192~255','70은 64~127에 들어간다 → 네트워크 주소 .64, 브로드캐스트 주소 .127','통상 호스트 주소 → .65~.126으로 62개'],
 'IPv4는 32비트, IPv6는 128비트다. 일반적인 이더넷 MAC 주소는 48비트라 16진수 12자리다.',
 '주소 블록 전체 크기와 할당 가능한 호스트 수를 구분한다. /31과 /32에는 일반적인 2개 제외 규칙을 그대로 적용하지 않는다.',
 '같은 /26에서 끝자리가 130이면 네트워크 주소 끝자리는?', '128이다. 128~191 구간의 첫 주소다.'],
 cg20:['네트워크 선 하나가 끊어지면 모두 멈출까?',
 '연결 모양을 그린 뒤 끊어진 부분을 지운다. 나머지 장비 사이에 길이 남는지 확인한다.',
 ['별형 → 각 단말이 중앙 장비와 개별 연결','단말 하나의 선이 끊김 → 다른 단말은 중앙을 통해 계속 통신','중앙 장비가 멈춤 → 단일 중앙 장비에만 의존하면 전체 통신 중단'],
 '완전 연결형에서 장비 n개의 양방향 연결 수는 n(n−1)/2다. 고전 공유 이더넷은 충돌 감지, 무선랜은 충돌 회피가 핵심이다.',
 '현대의 전이중 스위치 이더넷에 고전적인 충돌 감지 방식을 그대로 적용하지 않는다.',
 '장비 5개를 모두 한 쌍당 선 하나로 직접 이으면?', '5 × 4 ÷ 2 = 10개. A와 B를 잇는 선은 한 번만 센다.'],
 cg21:['표에서 행의 순서를 바꾸면 다른 릴레이션일까?',
 '관계 모델에서 릴레이션은 튜플의 집합이다. 학생 번호가 같다면 화면에 몇 번째로 보이는지와 관계없이 같은 학생을 찾을 수 있다.',
 ['학생(학번, 이름, 학과) → 속성 3개이므로 차수 3','학생 20명에 한 행씩 → 튜플 20개이므로 카디널리티 20','학번만으로 유일하게 식별 → 학번은 후보키. 학번과 이름을 묶으면 최소성이 깨진다.'],
 '후보키는 유일성과 최소성을 갖는다. 기본키는 선택된 후보키다. SQL의 뷰는 질의로 정의한 가상 테이블이다.',
 '관계 모델의 튜플에는 중복이 없다. SQL의 일반 SELECT 결과에는 중복이 남을 수 있다.',
 '학과가 4종류이고 NULL이 없다. SELECT DISTINCT 학과 FROM 학생의 결과 행 수는?', '4행이다. 학과 열만 고른 뒤 같은 값을 하나로 합친다.'],
 cg22:['한 교수의 연락처를 왜 여러 행에서 고쳐야 할까?',
 '학생마다 담당 교수와 교수 전화번호를 함께 적으면 같은 교수 정보가 반복된다. 무엇이 무엇을 결정하는지 화살표로 그린다.',
 ['학생당 담당 교수 한 명 → 학번 → 교수번호','교수당 전화번호 하나 → 교수번호 → 전화번호','학번 → 교수번호 → 전화번호라는 이행 종속을 분리 → 학생(학번, 교수번호), 교수(교수번호, 전화번호)'],
 '제2정규형은 부분 함수 종속, 제3정규형은 비주요 속성의 이행 종속 문제를 살핀다. 트랜잭션은 원자성, 일관성, 격리성, 지속성을 구분한다.',
 '중복을 줄이는 정규화와 작업 전체를 성공 또는 취소시키는 원자성은 목적이 다르다.',
 '송금 중 출금만 반영되고 입금은 실패했다. 둘 다 취소해야 하는 성질은?', '원자성. 하나의 트랜잭션을 전부 처리하거나 전부 취소한다.'],
 cg23:['할인 규칙을 바꿀 때 결제 화면까지 고쳐야 할까?',
 '서로 다른 책임을 분리하면 변경이 퍼지는 범위를 줄일 수 있다.',
 ['문제 → 결제 화면 안에 회원별 할인 계산이 섞여 있다.','분리 → 할인 계산을 공통 인터페이스 뒤에 둔다.','교체 → 일반 할인과 회원 할인을 같은 호출 방식으로 바꿔 쓸 수 있다. 전략 패턴의 예다.'],
 '한 모듈 안에서 책임이 잘 모이면 응집도가 높다. 모듈 사이 의존이 적으면 결합도가 낮다. 시험에서는 개발 모형과 테스트 단계도 구별한다.',
 '전략은 알고리즘 교체, 옵서버는 변화 통지, 어댑터는 인터페이스 변환이 핵심이다.',
 '내부 소스 구조를 모르고 입력 경계와 출력만 확인하는 테스트는?', '블랙박스 테스트다. 입력 범위의 경계값을 고르는 방식이 대표적이다.'],
 cg24:['소리 파일의 크기는 어떻게 계산할까?',
 '1초에 몇 번 측정하는지, 한 번에 몇 비트를 쓰는지, 몇 채널인지 차례로 곱한다. 압축과 파일 헤더는 제외한다.',
 ['표본화 → 40kHz는 채널당 초당 40,000개의 표본','양자화와 부호화 → 표본당 10비트면 채널당 초당 400,000비트','스테레오 2채널로 5초 → 400,000 × 2 × 5 = 4,000,000비트','8로 나누면 500,000바이트'],
 '표본화는 시간 간격, 양자화는 진폭 단계와 관련된다. 10비트로 1,024단계를 표현한다.',
 '비트와 바이트, 1,000바이트인 kB와 1,024바이트인 KiB를 구분한다.',
 '같은 조건에서 모노로 10초를 저장하면?', '채널 수는 절반이고 길이는 두 배라 500,000바이트로 같다.'],
 cg25:['정답표가 없으면 무엇을 학습할까?',
 '한 게임의 플레이 기록으로도 학습 목표에 따라 서로 다른 방법을 쓴다.',
 ['이탈 여부를 표시한 기록으로 다음 이탈을 예측 → 지도학습 분류','정답 없이 행동이 비슷한 이용자를 묶음 → 비지도학습 군집화','행동 뒤의 보상을 바탕으로 장기 누적 보상을 높이는 정책 학습 → 강화학습'],
 'LSTM은 순환 신경망 계열로 순서가 있는 데이터의 장기 의존성을 다룬다. 합성곱 신경망은 국소 패턴을 추출한다.',
 '신경망 구조와 학습 방식을 구분한다. 딥러닝이라고 모두 지도학습인 것은 아니다.',
 '실제 구매 금액을 정답으로 주고 다음 달 금액을 예측한다면?', '지도학습의 회귀다. 범주 대신 연속적인 수치를 예측한다.'],
 cg26:['파일을 잠그는 일과 출처를 확인하는 일은 어떻게 다를까?',
 '유료 콘텐츠를 배포할 때 열람 제한, 변조 확인, 배포 경로 추적은 각각 다른 문제다.',
 ['열람 제한 → 암호화와 키 관리','변조 확인 → 신뢰하는 원본 해시와 대조하거나 전자서명을 검증','유출 경로 추적 → 구매자마다 다른 표식을 넣는 디지털 핑거프린팅'],
 '대칭키는 같은 비밀키를 공유한다. 공개키 암호는 공개키와 개인키를 짝으로 쓴다. 디지털 저작권 관리(DRM)는 이용 권한을 관리한다.',
 '워터마크 삽입만으로 파일을 읽을 수 없게 되는 것은 아니다.',
 '받는 사람만 읽게 공개키 방식으로 암호화할 때 누구의 키를 쓸까?', '수신자의 공개키로 암호화한다. 대응하는 개인키는 수신자가 보관한다.']
};

// 첫 강의는 단원별로 한 번씩만 만든다. 기출 미리보기는 정규 풀이, 읽음, 복습 기록을 건드리지 않는다.
// 한 값만 바꿔 중간 상태가 달라지는 지점을 비교한다.
function firstLab(id){
 const bits=(x,n)=>x.toString(2).padStart(n,'0');
 const labs={
  is03:['평문 값',0,15,10,x=>{
   const y=x^12;
   return ['평문 '+bits(x,4)+' ⊕ 1100','암호문 '+bits(y,4)+' ⊕ 1100','복원 '+bits(y^12,4)+' = '+x];
  }],
  is04:['평문 값',0,32,2,x=>{
   const c=x**3%33,a=c*c%33,b=a*a%33;
   return ['암호화  '+x+'³ mod 33 = '+c,'제곱의 나머지  '+c+'² → '+a+' / '+c+'⁴ → '+b,'복호화  '+b+' × '+a+' × '+c+' mod 33 = '+(b*a*c%33)];
  }],
  is05:['메시지 길이(바이트)',0,48,30,x=>{
   const last=x===0?0:(x-1)%16+1;
   return ['블록 수  '+Math.max(1,Math.ceil(x/16))+'개 (패딩 포함)','마지막 블록  '+last+' / 16바이트',last===16?'빈자리 없음 → K1':'패딩 '+(16-last)+'바이트 → K2'];
  }],
  cg02:['4비트 정수',-8,7,-5,x=>{
   const v=x&15;
   return ['원래  '+bits(v,4)+' = '+x,'앞에 0  0'+bits(v,4)+' = '+v,'부호 확장  '+bits(x&31,5)+' = '+x];
  }],
  cg06:['다음 블록 번호',0,15,9,x=>{
   const line=x%4,slots=['—','5','—','—'];
   slots[line]=x;
   return ['처음  [ — | 5 | — | — ]',x+' mod 4 = '+line+'번 칸  →  '+(x===5?'적중':line===1?'미스, 5 교체':'미스, 빈칸 사용'),'결과  [ '+slots.join(' | ')+' ]'];
  }],
  cg09:['B 도착 시각',0,9,2,x=>{
   const start=Math.max(5,x),end=start+3;
   return ['A 종료 5  →  B 시작 '+start+'  →  종료 '+end,'반환  '+end+' − '+x+' = '+(end-x),'대기  '+start+' − '+x+' = '+(start-x)];
  }],
  cg10:['요청 개수',1,5,4,n=>{
   const seq=[1,2,1,3,1].slice(0,n);
   function trace(lru){
    const slots=[],age=[];let misses=0;
    seq.forEach((page,t)=>{
     let i=slots.indexOf(page);
     if(i<0){
      misses++;i=slots.length<2?slots.length:age.indexOf(Math.min(...age));
      slots[i]=page;age[i]=t;
     }else if(lru)age[i]=t;
    });
    return '[ '+slots[0]+' | '+(slots[1]??'—')+' ]  부재 '+misses+'회';
   }
   return ['요청  '+seq.join(' → '),'FIFO  '+trace(false),'LRU  '+trace(true)];
  }]
 };
 const spec=labs[id];if(!spec)return null;
 const [label,min,max,initial,compute]=spec;
 const root=elem('div',undefined,'first-lab'),slider=elem('input'),value=elem('strong'),result=elem('output');
 slider.type='range';slider.min=min;slider.max=max;slider.value=initial;
 slider.setAttribute('aria-label',label);
 slider.oninput=()=>{
  value.textContent=label+'  '+slider.value;
  result.textContent=compute(Number(slider.value)).join('\n');
 };
 slider.oninput();root.append(value,slider,result);
 return root;
}
// 부분별 강의는 현재 파트에 배정된 도입과 예문만 쓴다. 도입이 없거나 따로 예시가 필요한 곳은 직접 구성한다.
const PART_STARTS={
 'sq07-5':['한 번 로그인하면 결재도 마음대로 할 수 있을까?',
  '출근해서 메일에 로그인했다. 전자결재를 열어도 다시 로그인하라는 화면이 뜨지 않는다. **SSO(통합 인증)**는 같은 인증 결과를 여러 서비스가 받아들이게 한다.',
  '그런데 결재 버튼은 팀장에게만 보인다. 신원은 확인했어도 **권한**은 사람마다 다르다. 접근 권한을 관리하는 EAM과 계정의 생성부터 삭제까지 관리하는 IAM을 구분한다.',
  '가입 도중 사진에서 신호등을 고르는 검사가 나왔다. **CAPTCHA**는 사람이 조작하는지 판단하는 시험이다. 그 사람이 팀장인지는 알 수 없다.',
  '한 번 로그인은 SSO, 한 번만 쓰는 비밀번호는 OTP, 사람과 자동 프로그램의 구분은 CAPTCHA다.'],
 'sq06-2':['서명한 문서는 누구나 읽을 수 있을까?','서명자는 원문과 함께 서명 값을 보낸다. 수신자는 서명자의 공개키로 검증한다.','원문이 바뀌면 검증에 실패한다. 무결성 확인과 서명자 인증, 부인방지에 도움이 된다.','서명만 붙인 원문은 그대로 읽을 수 있다. 기밀성까지 원하면 별도로 암호화한다.'],
 'cq01-1':['두 수를 더하면 장치들이 무슨 일을 할까?','키보드로 수를 입력해 메모리에 담는다.','제어장치가 명령을 해석하고 연산장치가 두 수를 더한다.','결과는 메모리에 저장하거나 모니터로 출력한다.'],
 'cq01-2':['기기를 켜자마자 실행되는 코드는 어디 있을까?','손으로 만지는 기판과 칩은 하드웨어다.','칩에 저장돼 기기를 초기화하는 제어 프로그램은 펌웨어다.','펌웨어도 소프트웨어다. 저장된 프로그램과 저장하는 물리 장치를 구분한다.'],
 'cq01-3':['문서를 저장할 때 누가 디스크를 관리할까?','사용자가 글을 쓰는 문서 편집기는 응용 소프트웨어다.','편집기가 저장을 요청하면 운영체제가 파일과 장치를 관리한다.','다른 프로그램이 일할 환경을 제공하는 운영체제는 시스템 소프트웨어다.'],
 'cq01-4':['계산 도구의 역사를 무엇으로 구분할까?','파스칼의 계산기는 톱니바퀴로 덧셈과 뺄셈을 처리했다.','배비지의 해석기관 설계에는 계산과 기억을 맡는 부분이 따로 있었다.','전자식 컴퓨터에서는 전자 소자가 계산을 담당한다. 설계와 실제 완성 여부도 구분한다.'],
 'cq01-5':['컴퓨터 세대를 가르는 부품은?','초기 진공관은 크고 열이 많이 났다. 다음 세대에서 트랜지스터를 썼다.','여러 부품을 한 칩에 모은 집적회로가 등장했다.','대표 소자는 1세대 진공관, 2세대 트랜지스터, 3세대 집적회로, 4세대 고밀도 집적회로 순이다.'],
 'cq01-6':['같은 장치가 두 종류에 동시에 속할 수 있을까?','연속량을 다루는지 이산적인 값을 다루는지로 아날로그와 디지털을 나눈다.','용도를 기준으로는 범용과 전용을 나눈다.','여러 프로그램을 실행하는 일반 PC는 디지털이면서 범용이다.'],
 'cq01-7':['비트 네 개로 몇 가지를 표현할까?','한 비트의 선택은 0과 1 두 가지다.','네 비트는 2⁴ = 16가지다. 이 네 비트를 니블이라고 한다.','두 니블은 8비트, 즉 한 바이트다. 값은 256가지다.'],
 'cq01-8':['2 MiB를 KiB로 바꾸면 왜 곱할까?','작은 상자로 바꿔 담으면 같은 양이라도 상자 수가 늘어난다.','1 MiB는 1,024 KiB이므로 2 MiB는 2,048 KiB다.','반대로 큰 단위로 갈 때는 나눈다. 십진 접두어 MB와 이진 접두어 MiB를 구분한다.'],
 'cq01-9':['표준 BCD 문자 코드는 어떻게 64가지를 만들까?','표준 BCD 문자 코드의 정보 비트는 구역 2비트와 숫자 4비트다.','구역 4가지와 숫자 부분 16가지의 조합은 최대 64가지다.','십진 한 자리를 4비트로 나타내는 BCD 숫자 표현과 구분한다.'],
 'cq01-10':['ASCII에서 8비트를 전송해도 문자가 128가지인 이유는?','기본 ASCII 문자 번호는 7비트이므로 2⁷ = 128가지다.','패리티 비트 하나를 더하는 예에서는 8비트를 보낸다.','덧붙인 비트는 오류 검출용이다. 문자 번호 범위를 늘리지 않는다.'],
 'cq01-11':['문자 코드가 한 비트 길어지면 어떻게 될까?','첫 비트를 0으로 둔 경우와 1로 둔 경우가 각각 생긴다.','6비트는 최대 64가지, 7비트는 128가지, 8비트는 256가지다.','표준 BCD 문자 코드, 기본 ASCII, EBCDIC 순으로 정보 비트가 하나씩 늘어난다.'],
 'cq01-12':['터치스크린은 입력일까 출력일까?','화면에 메뉴를 보여 줄 때는 출력이다.','손가락이 닿은 위치를 읽을 때는 입력이다.','하나의 장치가 두 역할을 할 수 있다. 자료가 컴퓨터 기준 어느 쪽으로 흐르는지 본다.'],
 'cq01-13':['작성한 명령을 CPU가 바로 실행할 수 있을까?','CPU가 직접 해석하는 것은 기계어다.','어셈블러는 어셈블리어의 기호 명령을 기계어로 옮긴다.','고급 언어의 구현에는 컴파일과 인터프리트 방식을 함께 쓰기도 한다.'],
 'cq01-14':['전원을 켠 뒤 문서 편집기가 뜨기까지','펌웨어가 하드웨어를 초기화하고 부팅을 시작한다.','부트로더가 운영체제 커널을 메모리에 올려 실행한다.','운영체제가 문서 편집기를 실행하고 필요한 메모리와 입출력을 관리한다.'],
 'cq08-7':['실행 흐름 두 개는 무엇을 따로 기억할까?','한 스레드는 그림을 그리고 다른 스레드는 파일을 읽는다. 두 스레드는 같은 프로세스의 힙을 공유한다.','각자 멈춘 위치가 다르므로 프로그램 카운터, 레지스터와 스택은 따로 필요하다.','스레드 제어 블록(TCB)은 다시 실행할 때 필요한 상태 정보를 관리한다.'],
 'cq21-8':['학생 20명과 속성 3개 중 무엇이 차수일까?','학생 한 명을 한 행에 적는다. 이 한 행이 튜플이다.','학번, 이름, 학과는 열 세 개다. 속성 수인 차수는 3이다.','튜플 수인 카디널리티는 20이다. 행을 정렬해도 두 수 모두 그대로다.']
};
const PART_LABS={'sq03-7':'is03','sq04-5':'is04','sq05-6':'is05','cq02-9':'cg02','cq06-14':'cg06','cq09-8':'cg09','cq09-13':'cg09','cq10-10':'cg10'};
const PART_RECALL={
 'sq04-1':['키 분배 센터가 있으면 왜 각자 보관할 키가 줄어들까?','각 사용자는 센터와 장기 비밀키를 공유한다. 모든 상대와 미리 하나씩 키를 나눌 필요 없이 센터를 통해 통신용 세션 키를 얻는다.'],
 'sq13-4':['상급자라고 속여 자료를 요구하는 상황에서 주로 노리는 것은?','사람의 신뢰와 권위에 따르려는 심리다. 사회공학을 가르는 단서다.'],
 'sq18-7':['암호모듈을 검증하면 그 모듈이 들어간 제품 전체도 인증된 걸까?','아니다. 검증한 모듈의 범위와 제품 평가의 범위를 따로 확인해야 한다.'],
 'sq20-16':['개인정보 영향평가와 유출 통지 중 위험을 미리 살피는 쪽은?','영향평가다. 유출 통지는 유출 사실을 알게 된 뒤의 대응이다.'],
 'cq01-2':['메모리 칩과 그 안의 펌웨어 중 물리 장치는?','칩이다. 펌웨어는 기기를 제어하는 프로그램이다.'],
 'cq01-3':['운영체제와 문서 편집기 중 시스템 소프트웨어는?','운영체제다. 편집기는 사용자 작업을 수행하는 응용 소프트웨어다.'],
 'cq01-11':['정보 비트가 6개에서 8개로 늘면 조합은 몇 배일까?','64가지에서 256가지로 네 배가 된다.'],
 'cq01-12':['터치스크린에 그림을 표시할 때와 손가락 좌표를 받을 때의 역할은?','그림 표시는 출력, 좌표 수신은 입력이다.'],
 'cq01-14':['응용 프로그램을 실행할 때 메모리를 관리하는 것은?','운영체제다. 펌웨어는 부팅 초기에 하드웨어를 초기화한다.']
};
// 파트 강의의 근거. 개별 파트 배정이 없던 기출은 단원 밖의 대응 파트도 허용한다.
// 번호를 외우게 하지 않도록 정답 번호나 원문 선지는 수록하지 않는다.
const COURSE_BRIDGES={
 'local9-2021-computer-14':['cq20-19','프록시 서버는 요청을 중계한다. 같은 응답을 캐시에 보관해 두면 원 서버에 다시 요청하는 시간을 줄일 수 있다.'],
 'local9-2016-computer-14':['cq18-1','TELNET은 텍스트 기반의 양방향 원격 터미널 통신에 쓰이는 응용 계층 프로토콜이다.'],
 'local9-2016-computer-15':['cq18-1','브라우저가 웹 서버에 자원을 요청하고 응답을 받을 때 쓰는 응용 계층 규약은 HTTP다.'],
 'local9-2014-computer-11':['cq18-1','DNS는 도메인 이름을 IP 주소 등과 연결한다. 웹 문서 전송과 주소 조회를 구분한다.'],
 'local9-2021-computer-07':['cq25-10','가상 머신 모니터는 하드웨어에 직접 설치할 수도 있다. 반드시 호스트 운영체제 위에서만 실행된다는 설명은 틀리다.'],
 'national9-2018-computer-15':['cq25-10','1형 하이퍼바이저는 하드웨어 위에서 직접, 2형은 호스트 운영체제 위에서 동작한다.'],
 'national9-2008-computer-08':['cq11-1','C의 함수형 매크로는 전처리 과정에서 호출 위치에 치환된다. 같은 본문을 여러 번 펼치면 코드가 커질 수 있다.'],
 'local9-2022-computer-15':['cq12-5','역순 반복에서 i > 0이면 인덱스 0은 제외된다. 배열 길이가 4면 3, 2, 1만 방문한다.'],
 'local9-2018-computer-01':['cq15-1','배열과 리스트는 한 줄로 연결되는 선형 구조다. 이진 트리는 한 노드 아래에서 가지가 갈라지는 비선형 구조다.'],
 'national9-2021-computer-07':['cq16-1','회의실 배정에서 건수와 총 사용 시간은 다른 목표다. 각 후보 규칙 순으로 겹치는 구간을 제외하고 채택한 구간의 길이를 합산해 비교한다. 긴 회의부터 고르는 방법이 언제나 최적이라는 뜻은 아니다.'],
 'national9-2021-computer-01':['cq16-1','컴퓨팅 사고에서 중요한 특징만 남겨 문제를 단순하게 표현하면 추상화다. 작은 문제로 나누는 분해와 구별한다.'],
 'local9-2019-computer-16':['cq01-3','셰어웨어는 시험 사용 뒤 계속 쓰려면 등록이나 비용을 요구할 수 있다. 무료 이용과 소스 공개는 별개의 조건이다.'],
 'local9-2015-computer-16':['cq08-14','안드로이드에서 화면과 사용자 상호작용은 액티비티, 앱 사이의 데이터 공유는 콘텐츠 제공자가 맡는다.'],
 'national9-2013-computer-15':['cq26-3','다른 프로그램에 붙어 복제하는 바이러스와 독립 전파가 가능한 웜을 구별한다.'],
 'national9-2011-computer-18':['cq26-1','기밀성은 허가되지 않은 공개를 막고 무결성은 권한 없는 변경이나 훼손을 막는다. 누구나 수정해도 된다는 뜻이 아니다.']
};
// 한 문제에 여러 파트의 말이 섞이면 해당 근거 줄만 각 파트로 보낸다.
function courseRoutes(u,m,box,apply,papers){
 const index=new Map(u.parts.map(p=>[p.id,{papers:new Set(),keys:new Set(),facts:[],bridges:[]}]));
 const owners=new Map();
 for(const p of u.parts)for(const key of m.parts[p.id].own)owners.set(key,p.id);
 const routes=new Map();
 for(const id of papers){
  const a=apply[id];if(!a||a.box!==m.box)continue;
  const targets=new Set(),left=[];
  for(const k of a.use){
   const rows=box.tables.find(t=>t.id===k)?.rowIds;
   for(const key of rows||[k]){
    const part=owners.get(key);
    if(part){targets.add(part);index.get(part).keys.add(key);}
    else left.push(key);
   }
  }
  for(const part of targets){
   const r=index.get(part);r.papers.add(id);
   for(const k of left)r.keys.add(k);
  }
  routes.set(id,targets);
 }
 for(const [key,[part,text]] of Object.entries(COURSE_BRIDGES)){
  const r=index.get(part);if(!r)continue;
  const id='gichul-'+key;
  r.papers.add(id);r.bridges.push({text,src:[id]});
 }
 // 시험 기준은 실제로 연결된 문제를 공유하는 파트 중 용어가 가장 잘 맞는 곳에 한 번만 배치한다.
 const words=s=>new Set(String(s).toLowerCase().match(/[a-z][a-z0-9]*|[가-힣]{2,}|\d+/g)||[]);
 const terms=new Map(u.parts.map(p=>{
  const own=new Set(m.parts[p.id].own);
  return [p.id,words([p.title,...box.terms.filter(t=>own.has(t.id)).map(t=>t.word),
   ...box.rules.items.filter(r=>own.has(r.id)).map(r=>r.name)].join(' '))];
 }));
 for(const line of box.must.lines){
  const hits=new Map();
  for(const id of line.src)for(const part of routes.get(id)||[]){
   if(!hits.has(part))hits.set(part,[]);
   hits.get(part).push(id);
  }
  let winner,high=-1;
  const names=words(line.text);
  for(const [part,src] of hits){
   let score=Math.min(3,src.length);
   if(m.box==='sec-is07'&&part==='sq07-5'&&/SSO|CAPTCHA|NAC|DRM|DLP/.test(line.text))score+=100;
   for(const w of names)if(terms.get(part).has(w))score+=4;
   if(score>high){high=score;winner=part;}
  }
  if(winner)index.get(winner).facts.push({text:line.text,src:hits.get(winner)});
 }
 return index;
}
// 기존 연습 예시가 모두 맞는 문장인 파트에 반례를 보충한다.
const COURSE_COUNTEREXAMPLES={
 'sq09-3':'AH가 원문까지 암호화한다 → AH는 인증과 무결성을 제공하지만 내용을 숨기지 않는다.',
 'sq09-4':'전송 모드가 원래 패킷을 새 IP 헤더로 감싼다 → 원래 IP 패킷까지 감싸는 것은 터널 모드다.',
 'sq13-6':'자기 복제가 가능하면 반드시 웜이다 → 바이러스도 복제한다. 숙주가 필요한지 확인한다.',
 'sq13-9':'원격 관리 기능이 있으면 전부 악성코드다 → 정당한 관리 기능도 있다. 승인 여부와 목적을 살핀다.',
 'sq13-11':'정적 분석은 프로그램 실행 중의 동작을 관찰한다 → 실행 중 관찰은 동적 분석이다.',
 'sq20-6':'쓸모가 있을지 모르니 정보를 최대한 모은다 → 목적에 필요한 최소한의 정보라는 기준에 어긋난다.',
 'sq20-9':'민감정보와 고유식별정보는 같은 분류다 → 건강 정보와 주민등록번호처럼 서로 다른 분류의 예를 구별한다.',
 'sq20-10':'영업양도로 정보가 이전되면 어떤 목적으로든 이용할 수 있다 → 이전과 이용 목적 변경은 별개다.',
 'sq21-7':'법률 제목에 정보가 들어가면 담당 기관은 모두 같다 → 법의 목적과 업무별 주체를 각각 대조한다.',
 'cq04-9':'중첩 호출은 먼저 저장한 복귀 주소부터 꺼낸다 → 스택에서는 가장 나중에 저장한 주소부터 꺼낸다.',
 'cq07-14':'입출력 프로세서가 있으면 CPU가 모든 전송 명령을 하나씩 실행한다 → 입출력 전용 프로세서가 맡는 일을 구분한다.',
 'cq07-17':'임베디드 장치는 운영체제를 사용할 수 없다 → 전용 기능을 수행하면서 운영체제를 쓰는 장치도 있다.',
 'cq26-3':'생체 인식은 본인을 항상 정확히 판별한다 → 타인을 통과시키는 오수락과 본인을 거부하는 오거부가 생길 수 있다.'
};
function coursePlan(part,box,bank,apply,route,boxes){
 const keys=new Set(route.keys),rules=new Map(),traps=new Set(),practice=[];
 for(const id of part.ids){
  const lesson=bank[id],a=apply[id];
  if(!lesson?.rule||!a?.use)throw Error('강의 자료 누락 '+id);
  practice.push(id);
  for(const k of a.use)keys.add(k);
  for(const section of lesson.rule.split(/(?=【[^】]+】)/)){
   const match=section.trim().match(/^【([^】]+)】\s*([\s\S]+)$/);
   if(!match)continue;
   const [,h,text]=match;
   if(!rules.has(h))rules.set(h,new Set());
   rules.get(h).add(text);
  }
  for(const line of lesson.examples)traps.add(line);
 }
 if(COURSE_COUNTEREXAMPLES[part.id])traps.add('✗ '+COURSE_COUNTEREXAMPLES[part.id]);
 const groups=[...rules].map(([h,set])=>({h,lines:[...set]}));
 const facts=[...route.facts,...route.bridges],extra=new Map();
 for(const bridge of route.bridges){
  const id=bridge.src[0],a=apply[id],other=boxes[a.box];
  if(!extra.has(a.box))extra.set(a.box,new Set());
  for(const k of a.use){if(other===box)keys.add(k);else extra.get(a.box).add(k);}
  for(const line of other.must.lines)if(line.src.includes(id)&&!facts.some(f=>f.text===line.text))facts.push({text:line.text,src:[id]});
 }
 for(const k of [...keys]){
  const table=box.tables.find(t=>t.id===k);
  if(table?.rowIds){keys.delete(k);for(const row of table.rowIds)keys.add(row);}
 }
 return {groups,traps:[...traps],facts,keys,extra,practice,papers:[...route.papers]};
}
const courseRoutesCache=new WeakMap();
function courseFor(x,box){
 const m=conceptUnitMap(x.unit.id);
 if(!courseRoutesCache.has(box)){
  const papers=Content.applyBoxEntries().filter(([id,b])=>b===m.box&&Gichul.known(id)).map(([id])=>id);
  courseRoutesCache.set(box,courseRoutes(x.unit,m,box,BASICS.apply,papers));
 }
 return coursePlan(x.part,box,PRACTICE_BANK,BASICS.apply,courseRoutesCache.get(box).get(x.id),BASICS.boxes);
}
function courseChunks(x,m){
 const names=new Set(Content.needBoxes([m.box]));
 if(x.part){
  for(const id of x.part.ids)for(const name of Content.need(id))names.add(name);
  // 같은 과목의 기출 대입은 한 조각이다. 시험지 원문은 직접 연습을 누를 때만 받는다.
  for(const [id,[part]] of Object.entries(COURSE_BRIDGES)){
   if(part===x.id)for(const name of Content.need('gichul-'+id))names.add(name);
  }
  const paper=Content.applyBoxEntries().find(([id,b])=>b===m.box&&Gichul.known(id));
  if(paper)for(const name of Content.need(paper[0]))names.add(name);
 }
 return [...names];
}
// 지나치게 넓은 표현과 계산의 전제는 원리와 같은 화면에서 바로잡는다.
const COURSE_NOTES={
 'sq07-5':[
  ['SSO와 신원 연합','SSO는 한 번 인증한 뒤 연결된 서비스에서 다시 로그인하는 수고를 줄인다. 조직 사이에서 한쪽이 확인한 신원을 다른 쪽이 신뢰하는 약속을 **신원 연합(Federation)**이라고 한다.'],
  ['SSO의 약점','최초 인증이나 로그인 세션이 탈취되면 연결된 여러 서비스가 함께 위험해질 수 있다. 이용자는 여전히 허가된 범위에서만 일한다. 한 번 로그인했다고 모든 서버의 관리자 권한이 생기지는 않는다.'],
  ['보기에서 가르는 말','단말의 망 접속을 통제하면 **NAC**, 콘텐츠 이용 권한을 관리하면 **DRM**, 내부 자료 유출을 막으면 **DLP**다. Snort는 침입 탐지에 쓰인다. 이 네 가지는 통합 로그인 기술이 아니다.'],
  ['CAPTCHA','사람과 자동 프로그램을 가리는 자동화된 공개 튜링 테스트다. 왜곡된 문자, 그림, 잡음 섞인 소리 등을 이용한다. 사람이 풀기 쉽고 프로그램에는 어렵게 만드는 것이 목표다. 내용을 숨기는 암호가 아니므로 기밀성을 보장하지 않는다.']
 ],
 'sq03-6':[['두 번째 블록을 복원하는 순서','CBC의 첫 블록에는 초기값을 쓴다. 둘째 블록은 먼저 둘째 암호문을 복호화하고, 그 결과에 첫 암호문을 XOR한다. 같은 값을 두 번 XOR하면 사라지기 때문이다. ECB는 앞 암호문을 쓰지 않는다.']],
 'sq03-7':[['블록 암호의 다음 입력','블록 암호에 다음번 입력으로 무엇을 넣는지 본다. CFB는 앞 암호문을 피드백하고, OFB는 블록 암호의 출력을 피드백한다. CTR은 카운터 값을 바꾸므로 앞 블록의 결과를 기다릴 필요가 없다.']],
 'sq04-5':[['교과서식 RSA와 실제 적용','이 파트의 작은 정수와 곱셈 성질은 패딩을 생략한 수학 예제에 해당한다. 예를 들어 3 × 7 = 21이고 21을 20으로 나눈 나머지가 1이어서 지수 3과 7이 짝을 이룬다.']],
 'sq05-6':[['같은 16바이트 블록이라도','CMAC에서 30바이트는 16 + 14라서 마지막 블록에 패딩한 뒤 K2를 쓴다. 32바이트는 16 + 16으로 꽉 차서 K1이다. 길이가 0인 입력은 빈 블록에 패딩하고 K2를 쓴다.']],
 'cq02-9':[['가장 왼쪽 비트의 무게','4비트 1011은 −8 + 2 + 1 = −5다. 앞에 1을 붙이면 −16 + 8 + 2 + 1 = −5라 값이 유지된다. 앞에 0을 붙이면 11이 된다.']],
 'cq06-14':[['주소를 세 칸으로 나누기','바이트 주소 16비트, 캐시 1 KiB, 블록 16바이트, 4방향 집합 연관이라 하자. 라인 1,024 ÷ 16 = 64개, 집합 64 ÷ 4 = 16개다. 오프셋과 집합에 각각 4비트가 필요하므로 태그는 16 − 4 − 4 = 8비트다.']],
 'cq09-8':[['전체 시간에서 실제 실행 시간을 빼기','도착 2, 처음 실행 5, 종료 8이라면 반환 시간은 8 − 2 = 6이다. 입출력 대기 없이 3만큼 실행했다면 준비 큐의 대기 시간은 6 − 3 = 3이다.']],
 'cq19-4':[['주소 범위의 전제','일반적인 IPv4 서브넷의 호스트 개수는 전체 주소에서 네트워크 주소와 브로드캐스트 주소를 뺀다. 지점 간 링크의 /31이나 단일 주소를 뜻하는 /32에 이 규칙을 기계적으로 적용하지 않는다.']]
};
function courseTable(box,keys,body){
 const out=[];
 // 표 전체를 가리키는 문제도 행 단위로 되돌려 표 머리와 함께 표시한다.
 const expanded=new Set(keys);
 for(const t of box.tables)if(expanded.has(t.id))for(const key of t.rowIds||[])expanded.add(key);
 basicsPick(box,expanded,out,h=>out.push(elem('h4',h,'b-h')));
 body.append(...out);
}
function courseReview(x,box,plan){
 const root=elem('section',undefined,'course-review');
 const heading=text=>root.append(elem('h3',text));
 heading('시험에서 가르는 기준');
 const notes=COURSE_NOTES[x.id]||[];
 const groups=[...notes.map(([h,t])=>({h,lines:[t]})),...(x.id==='sq07-5'?[]:plan.groups)];
 for(const g of groups){
  root.append(basicsLines(g.h,'course-key','h4'));
  for(const line of g.lines)root.append(basicsLines(line,'course-line'));
 }
 const compare=box.summaries?.[x.id]?.filter(g=>g.table)||[];
 if(compare.length&&x.id!=='sq07-5'){
  const matrix=elem('details',undefined,'first-check');
  matrix.append(elem('summary','비교표로 정리하기'));
  for(const group of compare)matrix.append(basicsLines(group.h,'course-key','h4'),basicsHistTable(group.table));
  root.append(matrix);
 }
 const traps=elem('ul',undefined,'course-traps');
 heading('헷갈리는 보기');
 for(const t of plan.traps)traps.append(basicsLines(t,undefined,'li'));
 root.append(traps);
 if(plan.facts.length){
  heading('기출에서 확인할 것');
  const facts=elem('ul',undefined,'course-facts');
  const recent=l=>Math.max(...l.src.map(id=>Number(id.split('-')[2])));
  const sorted=plan.facts.slice().sort((a,b)=>recent(b)-recent(a));
  for(const l of sorted){
   const li=basicsLines(l.text,undefined,'li');
   const labels=l.src.slice().sort((a,b)=>Gichul.rank(a)-Gichul.rank(b)).map(mustSrcLabel);
   li.append(elem('small',labels.slice(0,2).join(', ')+(labels.length>2?' 외 '+(labels.length-2)+'문제':''),'course-source'));
   facts.append(li);
  }
  root.append(facts);
 }
 const evidence=elem('details',undefined,'first-check');
 evidence.append(elem('summary','문제를 풀 때 쓰는 개념과 예시 더 보기'));
 evidence.ontoggle=()=>{
  if(!evidence.open||evidence.childElementCount>1)return;
  courseTable(box,plan.keys,evidence);
  for(const [key,keys] of plan.extra)if(BASICS.box(key)!==box)courseTable(BASICS.box(key),keys,evidence);
 };
 root.append(evidence);
 return root;
}
function partStart(x,box,own){
 const ids=new Set(own),custom=PART_STARTS[x.id];
 const intro=box.terms.find(t=>ids.has(t.id)&&t.word.startsWith('처음부터 읽기'));
 if(!custom&&!intro)return null;
 const [title,...lines]=custom||[intro.word.replace(/^처음부터 읽기[: ]*/,''),
  ...intro.mean.split('\n'),...(intro.rows||[]),intro.ex&&intro.ex!=='—'?'예시 — '+intro.ex:''];
 const steps=lines.filter(s=>s&&s.trim()).map(s=>s.replace(/^[①-⑳]\s*/,''));
 const example=box.examples.find(e=>ids.has(e.id)&&!e.ok)||box.examples.find(e=>ids.has(e.id));
 const card=elem('details',undefined,'first-lesson part-start');
 card.dataset.part=x.id;card.open=true;
 card.append(basicsLines('파트 강의 — '+title,undefined,'summary'));
 const plan=courseFor(x,box);
 card.append(elem('small','이 파트 연습 '+plan.practice.length+'문제'+(plan.papers.length?' / 연결 기출 '+plan.papers.length+'문제':''),'course-count'));
 const after=elem('div'),lab=firstLab(PART_LABS[x.id]);
 if(lab)after.append(lab);
 after.append(courseReview(x,box,plan));
 const question=box.terms.find(t=>ids.has(t.id)&&t.word.includes('?'));
 const recall=PART_RECALL[x.id]||(question&&[question.word.replace(/^궁금한 점:\s*/,''),question.mean]);
 if(example||recall){
  const check=elem('details',undefined,'first-check');
  const prompt=example?'맞을까, 틀릴까? '+example.text:'스스로 풀기 — '+recall[0];
  const answer=example?(example.ok?'맞아요. ':'틀려요. ')+example.why:recall[1];
  check.append(basicsLines(prompt,undefined,'summary'),basicsLines(answer,'b-mean'));
  after.append(check);
 }
 if(plan.papers.length)after.append(firstLessonPapers(null,plan.papers));
 lessonSteps(card,steps,after);
 return card;
}
function lessonSteps(card,steps,after){
 const list=elem('ol'),controls=elem('div',undefined,'first-controls');
 list.setAttribute('aria-live','polite');
 let count=0;
 const back=btn('이전',()=>draw(count-1)),more=btn('다음 단계',()=>draw(count+1),'primary');
 const all=btn(card.dataset.part?'시험 기준까지 펼치기':'한 번에 보기',()=>draw(steps.length));
 controls.append(back,more,all);
 function draw(n){
  count=Math.min(steps.length,Math.max(1,n));
  list.replaceChildren(...steps.slice(0,count).map(t=>basicsLines(t,undefined,'li')));
  back.disabled=count===1;more.disabled=all.disabled=count===steps.length;
  more.textContent=more.disabled?'완료 '+count+'/'+count:'다음 단계 '+count+'/'+steps.length;
  after.hidden=!more.disabled;
 }
 card.append(list);if(steps.length>1)card.append(controls);card.append(after);draw(1);
}
function firstLesson(unit){
 const box=conceptUnitMap(unit.id)?.box;
 const lesson=box&&globalThis.FIRST_LESSONS?.[box.slice(4)];
 if(!lesson)return null;
 const [title,why,steps,memory,trap,prompt,answer]=lesson;
 const wrap=elem('details',undefined,'first-lesson');
 wrap.append(elem('summary','단원 강의 — '+title));
 wrap.ontoggle=()=>{
  if(!wrap.open||wrap.childElementCount>1)return;
  const rest=elem('div');
  const lab=firstLab(box.slice(4));if(lab)rest.append(lab);
  const check=elem('details',undefined,'first-check');
  check.append(elem('summary','스스로 풀기 — '+prompt),elem('p',answer));
  rest.append(elem('strong','기억할 기준'),elem('p',memory),elem('strong','헷갈리는 부분'),elem('p',trap),check,firstLessonPapers(box));
  wrap.append(elem('p',why));lessonSteps(wrap,steps,rest);
 };
 return wrap;
}
function firstLessonPapers(box,partIds){
 const ids=partIds?partIds.slice():Content.applyBoxEntries().filter(([id,b])=>b===box&&Gichul.known(id)).map(([id])=>id);
 ids.sort((a,b)=>Gichul.rank(a)-Gichul.rank(b));
 const local=ids.filter(id=>id.startsWith('gichul-local9'));
 const recent=local.filter(id=>Gichul.get(id).paper.year>=2022&&Gichul.get(id).paper.year<=2026);
 const root=elem('details',undefined,'first-check');
 root.append(elem('summary',(partIds?'이 파트 기출 연습 — ':'단원 기출 연습 — ')+ids.length+'문제'),
  elem('p','앱 수록 지방직 '+local.length+'문제 중 2022~2026년 '+recent.length+'문제. 아래 연습은 점수와 풀이 기록에 남지 않아요.','status'));
 const select=elem('select'),out=elem('div');
 select.setAttribute('aria-label',partIds?'파트 기출 선택':'단원 기출 선택');
 out.setAttribute('aria-live','polite');
 for(const id of ids){const option=elem('option',Gichul.title(Gichul.get(id)));option.value=id;select.append(option);}
 // 최신순 목록을 유지하되 계산과 개념이 직접 이어지는 회차부터 제시한다.
 const examples={
  'sec-is03':'national9-2024-security-04','sec-is04':'national9-2023-security-14',
  'sec-is05':'national9-2025-security-19','sec-is06':'national9-2025-security-02',
  'sec-is09':'local9-2025-security-06','sec-is14':'national9-2024-security-10',
  'sec-is17':'national9-2026-security-12','sec-is20':'local9-2026-security-18',
  'com-cg02':'national9-2026-computer-04','com-cg04':'local9-2025-computer-12',
  'com-cg07':'local9-2017-computer-08','com-cg08':'local9-2026-computer-19',
  'com-cg10':'national9-2026-computer-14','com-cg12':'local9-2021-computer-11',
  'com-cg15':'local9-2026-computer-14','com-cg16':'national9-2025-computer-18',
  'com-cg19':'local9-2021-computer-13','com-cg20':'national9-2020-computer-05',
  'com-cg22':'national9-2025-computer-06','com-cg23':'national9-2026-computer-09',
  'com-cg26':'national9-2024-computer-03'
 };
 const example='gichul-'+examples[box];
 select.value=ids.includes(example)?example:(recent[0]||ids[0]);
 const show=btn('문제 보기',async()=>{
  const id=select.value,paperId=Gichul.paperOf(id);
  show.disabled=select.disabled=true;
  out.replaceChildren(elem('p','기출을 불러오고 있어요.'));
  try{await Gichul.load(paperId);}
  catch{out.replaceChildren(elem('p','기출을 받지 못했어요. 연결을 확인한 뒤 문제 보기를 다시 눌러 주세요.'));return;}
  finally{show.disabled=select.disabled=false;}
  const {paper,question:q}=Gichul.get(id),feedback=elem('div');
  const choices=q.c.map((choice,i)=>btn(choice,()=>{
   for(const b of choices)b.disabled=true;
   choices[q.a-1].classList.add('first-correct');
   feedback.replaceChildren(elem('strong',q.a===i+1?'정답이에요.':'다시 짚어 봐요. 선택한 보기 '+(i+1)+'번'),
    elem('p',courseExplanation(id,Gichul.explanation(paper,q))),elem('small',Gichul.source(paper,q)));
  },'first-choice'));
  out.replaceChildren(...questionNodes(q.q),...choices,feedback);
 });
 select.onchange=()=>out.replaceChildren();
 root.append(select,show,out);return root;
}
function renderConcepts(){
 const s=viewSubject,body=$('#conceptsBody'),xs=conceptItems(s);$('#conceptsTitle').textContent=s+' 기초 개념 공부';body.replaceChildren();
 if(!xs.length){body.append(elem('p','이 과목은 아직 기초 개념 공부가 없어요.','status'));return;}
 const read=xs.filter(x=>conceptRead(x.id)).length,next=conceptNext(s);
 body.append(elem('p','파트마다 그 파트에서 쓰는 말, 표, 규칙만 모았어요. 파트 아래 읽음 버튼을 누르면 읽음으로 표시돼요. 읽음 '+read+'/'+xs.length+'.','status'));
 const openUnit=(next||xs[xs.length-1]).unit.id;
 for(const u of conceptUnits(s)){const items=xs.filter(x=>x.unit===u),n=items.filter(x=>conceptRead(x.id)).length;
  const fold=elem('details',undefined,'range-fold concept-unit'),g=elem('div',undefined,'menu-list');fold.open=u.id===openUnit;fold.dataset.unit=u.id;
  fold.append(elem('summary',u.short+': 읽음 '+n+'/'+items.length,'range-heading'),g);
  const intro=firstLesson(u);if(intro)g.append(intro);
  for(const x of items){const done=conceptRead(x.id),item=menuItem((done?'✓ ':'')+x.title,done?'읽음':'',()=>openBasics(x.id),'menu-item concept-item'+(done?' is-read':''));item.dataset.concept=x.id;g.append(item);}
  body.append(fold);}
}
// 상자의 줄 가운데 ids에 든 것만 상자 차례대로 그린다(용어, 표마다 그 줄과 열쇠, 규칙, 비교 예문). 절 번호는 이어서 센다.
function basicsPick(box,ids,out,head){
 const has=x=>ids.has(x.id),T=box.terms.filter(has),R=box.rules.items.filter(has),X=box.examples.filter(has);
 if(T.length){head('먼저 알아 둘 말');for(const t of T)out.push(...basicsTerm(t));}
 for(const t of box.tables||[]){const rows=t.rows.filter((r,i)=>ids.has(t.rowIds?.[i])),keyIn=!!t.key&&ids.has(t.key.id);
  if(rows.length||keyIn){head(t.title);if(rows.length)out.push(basicsHistTable(basicsRowsOf(t,(r,i)=>ids.has(t.rowIds?.[i]))));if(keyIn)out.push(basicsLines(t.key.text,'b-key'));}}
 if(R.length){head('규칙'+(box.rules.title?' — '+box.rules.title:''));out.push(...basicsRuleList(R));}
 if(X.length){head('비교 예문');for(const x of X)out.push(basicsExample(x));}
 return T.length+R.length+X.length+(box.tables||[]).reduce((n,t)=>n+t.rows.filter((r,i)=>ids.has(t.rowIds?.[i])).length+(t.key&&ids.has(t.key.id)?1:0),0);
}
function conceptSection(title,box,ids,cls){const d=elem('details',undefined,'lesson basics'+(cls?' '+cls:''));d.append(elem('summary',title));let n=0;const out=[];withHits(box,()=>basicsPick(box,ids,out,t=>out.push(elem('h4',(++n)+'. '+t,'b-h'))));d.append(...out);return {d,n:out.length};}
function conceptLesson(lesson,open=true){
 const d=elem('details',undefined,'lesson basics b-steps');d.open=open;d.append(elem('summary','차근차근 설명'));
 for(const step of lesson.steps){d.append(elem('h4',step.h,'b-h'));for(const text of step.text.split('\n'))if(text.trim())d.append(basicsLines(text,'b-step-text'));if(step.fig)d.append(elem('pre',step.fig,'b-fig'));}
 d.append(elem('h4','외울 것과 그 까닭','b-h'),basicsHistTable({head:['외울 것','왜'],rows:lesson.recap}));return d;
}
function conceptSummary(title,groups){
 const d=elem('details',undefined,'lesson basics b-summary');d.open=true;d.append(elem('summary','요약: '+title));
 for(const g of groups){d.append(elem('h4',g.h,'b-h'));
  // 고리(v503, 사용자 2026-12-09 "연결고리(암기, 말장난, 연상) 추가"): g.hooks는 lines 또는 table.rows와 같은 길이, 빈 칸('')은 고리 없음. 외울 것 고리와 같은 모양.
  const hk=i=>Array.isArray(g.hooks)&&typeof g.hooks[i]==='string'&&g.hooks[i].trim()?g.hooks[i]:'';
  if(g.lines){const ul=elem('ul',undefined,'b-sum-list');g.lines.forEach((t,i)=>{const li=basicsLines(t,'b-sum-line'+(/^✗/.test(t)?' b-sum-trap':''),'li');if(hk(i))li.append(elem('small','고리: '+hk(i),'b-must-hook b-sum-hook'));ul.append(li);});d.append(ul);}
  if(g.table){d.append(basicsHistTable({head:g.table.head,rows:g.table.rows}));
   const hs=g.table.rows.map((r,i)=>[r[0],hk(i)]).filter(x=>x[1]);
   if(hs.length){const ul=elem('ul',undefined,'b-sum-list b-sum-hooks');for(const [k,h]of hs){const li=elem('li',undefined,'b-sum-line');li.append(...basicsInline(k));li.append(elem('small','고리: '+h,'b-must-hook b-sum-hook'));ul.append(li);}d.append(ul);}}}
 return d;
}
function renderConceptPart(x,body){
 const u=x.unit,m=conceptUnitMap(u.id),box=BASICS.box(m.box),inUnit=conceptItems(u.subject).filter(y=>y.unit===u);
 $('#basicsTitle').textContent='기초 개념: '+x.title;
 body.append(conceptListBtn(u));
 body.append(elem('p',u.short+' — '+(inUnit.findIndex(y=>y.id===x.id)+1)+'/'+inUnit.length+(conceptRead(x.id)?', 읽음':''),'status'));
 if(u.subject==='정보보호론')body.append(gichulNote());
 const own=x.part?m.parts?.[x.id]?.own||[]:m.rest||[],also=x.part?m.parts?.[x.id]?.also||[]:[];
 // 이어 읽기, 문제 해설에서 돌아오기, 다음 개념으로 진입 모두 같은 파트 강의와 정규 풀이를 쓴다.
 const start=x.part&&partStart(x,box,own);
 if(start)body.append(start,conceptSolveButton(x));
 const reference=elem('details',undefined,'course-reference');
 reference.append(elem('summary','기존 요약과 상세 설명 참고하기'));
 const archive=start?reference:body;
 let sum=box.summaries?.[x.id];
 if(x.id==='sq07-5'&&sum){
  sum=structuredClone(sum);
  const group=sum.find(g=>g.table?.rows[0]?.[0]?.includes('SSO'));
  if(group){group.table.rows[0][2]='인증이 뚫리면 허용된 여러 서비스가 함께 위험해진다.';group.hooks[0]='로그인 통합과 권한 부여는 별개';}
 }
 {const first=inUnit[0]?.id===x.id,mb=mustBlock(box,{open:first&&!sum&&!start,again:!first});if(mb)archive.append(mb);}
 if(sum){const summary=conceptSummary(x.title,sum);summary.open=!start;archive.append(summary);}
 if(x.part&&u.parts[0]===x.part&&m.intro?.length){const s=conceptSection('이 장 들어가기',box,new Set(m.intro),'concept-intro');s.d.open=!sum&&!start;archive.append(s.d);}
 const lesson=box.lessons?.[x.id];if(lesson)archive.append(conceptLesson(lesson,!sum&&!start));
 const main=conceptSection(sum?'자세한 설명: '+x.title:lesson?'요약 정리: '+x.title:x.title,box,new Set(own));main.d.open=!lesson&&!sum&&!start;main.d.dataset.rule=m.box;
 if(!main.n)main.d.append(elem('p','이 파트만의 새 개념은 없어요. 아래 앞 파트에서 본 개념을 다시 확인해요.','status'));
 globalThis.StudyPrivateBook?.mount(main.d,m.box);archive.append(main.d);
 if(also.length){const s=conceptSection('앞 파트에서 본 개념 '+also.length+'줄 다시 보기',box,new Set(also),'b-more concept-also');archive.append(s.d);}
 if(start)body.append(reference);
 conceptNav(x,body,!!start);
}
// 파트 화면 위: 목록(기록을 쌓지 않고 목록으로 바꾼다).
function gichulNote(){return elem('p','노란 줄은 9급 기출에 나온 내용이에요. 숫자는 나온 문제 수.','b-gichul-note');}
// '반드시 외울 것'(v432, 사용자 2026-11-07 "기출은 어디서 나왔다. 그래서 이건 반드시 외워야 한다"): 상자 칸 must = {scope, lines:[{text, src:[기출 id]}], drop}.
// 과목과 상관없이 must가 있는 상자면 그린다. 기초 개념 공부는 단원 첫 파트에서 펼치고 나머지 파트는 닫아 둔다(요약 글을 달리 해 같은 화면 다시 그리기의 펼침 기억이 넘어오지 않게). 해설 화면은 이 문제가 근거인 줄이 있으면 펼치고 그 줄을 노랗게.
const MUST_EXAM={national9:'국가',local9:'지방',local9extra:'지방 추가'};
function mustSrcLabel(id){const m=String(id).match(/^gichul-([a-z0-9]+)-(\d{4})[a-z]?-[a-z]+-(\d+)$/);return m?m[2]+' '+(MUST_EXAM[m[1]]||m[1])+' '+(+m[3]):String(id);}
function mustBlock(box,{open=false,hit='',again=false}={}){
 const m=box&&box.must;if(!m||!Array.isArray(m.lines)||!m.lines.length)return null;
 const d=elem('details',undefined,'b-must');d.open=open;d.append(elem('summary',(again?'이 장 반드시 외울 것 '+m.lines.length+'줄 다시 보기':'반드시 외울 것 '+m.lines.length+'줄 (기출 근거)')));
 if(m.scope)d.append(basicsLines(m.scope,'b-must-scope'));
 // v500: 소제목(group)이 있으면 소제목마다 머리 줄 + 번호가 이어지는 목록(ol start), 없으면 전처럼 목록 하나.
 let ol=elem('ol',undefined,'b-must-lines'),group=null,count=0;const groups=Array.isArray(m.groups)&&m.groups.length;
 for(const l of m.lines){if(groups&&l.group!==group){if(ol.children.length)d.append(ol);group=l.group;d.append(elem('div',group,'b-must-group'));ol=elem('ol',undefined,'b-must-lines');if(count)ol.setAttribute('start',String(count+1));}count++;const li=elem('li');li.append(...basicsInline(l.text));if(l.hook)li.append(elem('small','고리: '+l.hook,'b-must-hook'));const src=[...(l.src||[])].sort((a,b)=>mustSrcLabel(b).localeCompare(mustSrcLabel(a))),shown=src.slice(0,4).map(mustSrcLabel);
  li.append(elem('small','기출 '+src.length+': '+shown.join(', ')+(src.length>4?' 외 '+(src.length-4):''),'b-must-src'));if(hit&&src.includes(hit))li.classList.add('b-gichul');ol.append(li);}
 if(ol.children.length||!groups)d.append(ol);if(m.drop)d.append(basicsLines(m.drop,'b-must-drop'));return d;
}
function conceptListBtn(u){return btn('목록',()=>go('concepts',u.subject,true),'secondary concept-list');}
// 파트 화면 아래: 이전 / 읽음(누를 때마다 켜고 끔, 화면 그대로) / 다음(읽음 표시 없이 넘김, 마지막이면 목록으로) / 이 파트 문제 풀기.
// 넘기기는 기록을 쌓지 않는다(뒤로 가면 과목 화면이나 목록). 넘긴 파트는 이어 읽기 자리로 적는다(v391 사용자: "읽은 버튼과 다음 넘어가는 버튼으로").
function conceptSolveButton(x){
 return btn('이 파트 문제 풀기',()=>openScope({subject:x.unit.subject,topic:'',round:'part-'+x.id},false,x.id),'basics-solve');
}
function conceptNav(x,body,solveAbove=false){
 const u=x.unit,xs=conceptItems(u.subject),i=xs.findIndex(y=>y.id===x.id),nav=elem('div',undefined,'concept-nav'),prev=xs[i-1],next=xs[i+1],done=conceptRead(x.id);
 const to=y=>{conceptVisit(y.id);basicsPart=y.id;go('basics',u.subject,true);};
 if(prev)nav.append(btn('← 이전: '+prev.title,()=>to(prev),'secondary concept-prev'));
 nav.append(btn(done?'읽음 ✓':'읽음',()=>{conceptMark(x.id,!conceptRead(x.id));render();},'secondary concept-read'+(done?' is-read':'')));
 nav.append(next?btn('다음: '+next.title+' →',()=>to(next),'primary concept-go'):btn('목록으로',()=>go('concepts',u.subject,true),'primary concept-go'));
 body.append(nav);
 if(x.part&&!solveAbove)body.append(conceptSolveButton(x));
}
// 파트 하나의 기초 개념만 모은 화면(시험 직전 외우기용). 뒤로 가면 파트별 상태로 돌아가고, 아래에서 그 파트를 바로 풀 수 있다.
let basicsPart='',basicsFrom='parts';
// 들어온 곳(basicsFrom): 기초 개념 공부 목록이면 상자째 과목도 읽기 차례(앞 파트 상자 접기, 넘기기)로, 파트별 상태면 전처럼 상자를 모두 펼친다.
function openBasics(partId){basicsPart=partId;basicsFrom=view==='concepts'?'concepts':'parts';if(basicsFrom==='concepts')conceptVisit(partId);else basicsSeat(partId);go('basics',viewSubject);}
function renderBasics(){
 const body=$('#basicsBody');body.replaceChildren();
 const cx=conceptItem(basicsPart),cm=cx&&conceptUnitMap(cx.unit.id);
 if(cm){const names=courseChunks(cx,cm);if(!Content.ready(names)){$('#basicsTitle').textContent='기초 개념: '+cx.title;renderContentLoad(body,'',names,null);return;}renderConceptPart(cx,body);timerShow('b:'+basicsPart,basicsLimit(body));return;}
 const p=PARTS.part(basicsPart);
 if(!p){$('#basicsTitle').textContent='기초 개념';body.append(elem('p','파트를 찾지 못했어요. 뒤로 가서 파트를 다시 골라 주세요.','status'));return;}
 const rules=partBasics(p),u=PARTS.unitOf(p.id);$('#basicsTitle').textContent='기초 개념: '+p.title;
 {const names=Content.needBoxes(rules);if(!Content.ready(names)){renderContentLoad(body,'',names,null);return;}}
 // 기초 개념 공부 목록에서 왔으면(wx) 차례에서 앞 파트가 이미 펼친 상자는 접어 둔다(여러 파트가 함께 쓰는 상자).
 const wx=basicsFrom==='concepts'?cx:null,xs=wx?conceptItems(u.subject):[],seenBefore=new Set(wx?xs.slice(0,xs.findIndex(y=>y.id===wx.id)).flatMap(y=>partBasics(y.part)):[]),inUnit=xs.filter(y=>y.unit===u);
 if(wx)body.append(conceptListBtn(u));
 body.append(elem('p',wx?u.short+' — '+(inUnit.findIndex(y=>y.id===wx.id)+1)+'/'+inUnit.length+(conceptRead(wx.id)?', 읽음':''):u.short+': 이 파트 문제를 풀 때 필요한 말, 표, 규칙, 비교 예문을 한 화면에 모았어요. 정리 '+rules.length+'개.','status'));
 if(u.subject==='정보보호론')body.append(gichulNote());
 const shown=new Set();
 for(const r of rules){const b=BASICS.box(r),again=seenBefore.has(r),mb=mustBlock(b,{open:!again}),d=basicsDetails((again?'앞 파트에서 본 정리: ':'')+b.title,b,null,'skip',new Set(shown));
  for(const x of [...b.terms,...b.rules.items,b.table,...(b.tables||[])])if(x&&basicsShared(x,r,p.id))shown.add(JSON.stringify(x));
  d.open=!again;d.dataset.rule=r;if(mb)body.append(mb);body.append(d);}
 if(wx){conceptNav(wx,body);timerShow('b:'+basicsPart,basicsLimit(body));return;}
 body.append(btn('이 파트 문제 풀기',()=>openScope({subject:u.subject,topic:'',round:'part-'+p.id},false,p.id),'primary basics-solve'));
 timerShow('b:'+basicsPart,basicsLimit(body));
}
// 기출 원문, 공식 정답, 저장해 둔 시도는 유지하고 보기 비교에서 빠진 번호만 보충한다.
function courseExplanation(id,text){
 return id==='gichul-local9-2018-security-07'?text.replace('② / ④의 죽음의 핑','②, ③, ④에 포함된 죽음의 핑'):text;
}
// Explanation page after grading: result first, explanation folded (opening it earns +1 minute), skippable.
function renderFeedback(root,card,quiz,lesson,label,after){
 if(card.id==='gichul-local9-2018-security-07')quiz={...quiz,explanation:courseExplanation(card.id,quiz.explanation||card.explanation||'')};
 if(card.id==='secq-is07-032'&&quiz.explanation){
  quiz={...quiz,explanation:quiz.explanation
   .replace('최초 인증 하나만 통과하면 모든 서버와 사이트에 접속할 수 있다는 것이다. 최초 인증 정보가 새면 공격자도 묶여 있는 서버 전부에 들어갈 수 있다.','최초 인증이 침해되면 해당 계정에 허용된 여러 서비스에 피해가 이어질 수 있다는 점이다.')
   .replace('한 번으로 다 열리므로, 그 한 번이 뚫리면 다 뚫린다.','인증은 공유해도 업무별 권한은 다를 수 있다.')};
 }
 const f=data.quizFeedback,reviewId=feedbackReviewId(f),correct=quiz.type==='text'?quiz.answers.join(' / '):quiz.choices[quiz.correctIndex];
 root.append(elem('p','채점 결과와 해설','eyebrow'));
 const banner=elem('div',undefined,'result-banner result-'+f.result);
 banner.append(elem('strong',f.result==='correct'?'정답입니다':f.result==='unsure'?'정답이에요. 설명을 보고 풀어서 내일 다시 연습해요':'틀렸어요'));
 if(f.result==='wrong')banner.append(quiz.marks&&quiz.choices[f.selectedIndex]!==undefined?markedLine('내 답: ',quiz,f.selectedIndex):elem('p','내 답: '+(quiz.type==='text'?f.userAnswer:quiz.choices[f.selectedIndex]??'')));
 banner.append(quiz.marks?markedLine('정답: ',quiz,quiz.correctIndex):elem('p','정답: '+correct));root.append(banner);{const award=xpAwardNode(reviewId);if(award)root.append(award);}
 const guessBtn=btn('찍었음',()=>{if(toggleGuess(card.id))paintGuess();},'secondary guess-toggle');guessBtn.id='guessToggle';function paintGuess(){guessBtn.setAttribute('aria-pressed',String(!!data.guessMarks?.find(r=>r.cardId===card.id)?.guess));}paintGuess();root.append(guessBtn);
 appendCorrection(root,quiz);
 const main=elem('details',undefined,'lesson explanation-main');main.append(elem('summary','해설 보기'));const byChoice=Practice.explainByChoice(quiz);if(byChoice)main.append(choiceExplanations(quiz,byChoice,f.selectedIndex));else{if(quiz.marks)main.append(markedList(quiz));main.append(...explanationParts(quiz.explanation||card.explanation||''));}attachExplanationCredit(main,reviewId,'feedback');root.append(main);if(card.id.startsWith('en-'))WordOrder.mount(root,quiz);
 appendNewPaperExplanation(root,card.id,quiz.explanation||card.explanation,reviewId,'feedback-supplement');
 const basicsRule=lesson?lesson.ruleId:basicsRuleFor(card.id),basicsBox=basicsRule&&BASICS.box(basicsRule);
 if(basicsBox){{const hit=basicsBox.must?.lines?.some(l=>(l.src||[]).includes(card.id)),mb=mustBlock(basicsBox,{open:!!hit,hit:card.id});if(mb)root.append(mb);}const key=card.id+'|'+(reviewId||''),details=basicsDetails('기초 개념',basicsBox,BASICS.forQuestion(card.id),'fold',null,PARTS.partOf(card.id));details.open=basicsOpened.has(key);details.addEventListener('toggle',()=>{if(details.open)basicsOpened.add(key);else basicsOpened.delete(key);});attachExplanationCredit(details,reviewId,'basics');root.append(details);}
 else if(lesson){root.append(elem('p',lesson.hook,'hook'));const details=elem('details',undefined,'lesson');details.append(elem('summary','규칙과 비교 예문 더 보기'),...ruleLines(lesson.rule,'rule-line'));for(const example of lesson.examples)details.append(...ruleLines(example,'example'));attachExplanationCredit(details,reviewId,'lesson');root.append(details);}
 const recap=elem('details',undefined,'lesson recap');recap.append(elem('summary','문제 다시 보기'),label,...questionNodes(quiz.question));appendPaper(recap,Hanneung.get(card.id));
 if(quiz.type==='choice'&&quiz.choiceImages)appendPhotoChoices(recap,quiz,null,f.selectedIndex);
 else if(quiz.type==='choice'){const choices=elem('div',undefined,'quiz-choices recap-choices');if(quiz.image)choices.classList.add('paper-choices');quiz.choices.forEach((choice,i)=>{const label=quiz.fixedOrder?choice:(i+1)+'. '+(quiz.marks?'':choice),b=underlineButton(elem('button',label),label);if(quiz.marks)b.append(markedChoice(choice,quiz.marks[i],okLabel(quiz)));b.type='button';b.disabled=true;if(i===quiz.correctIndex)b.classList.add('quiz-correct');else if(i===f.selectedIndex)b.classList.add('quiz-wrong');choices.append(b);});recap.append(choices);}
 root.append(recap);
 root.append(elem('p','풀이 완료: 환산 시간 +1분','study-credit-award'));
 const source=(Content.core(card.id)||card).source;if(quiz.type==='text'||source)root.append(elem('small',quiz.type==='text'?(card.id.startsWith('en-day1-')?'영어 문장의 구조와 동사 유형 자체 제작 연습':card.id.startsWith('en-day2-')?'영어 동사의 형태, 명사, 일치 자체 제작 연습':card.id.startsWith('en-day3-')?'영어 Day 3 문법 포인트 찾기 자체 제작 연습':card.id.startsWith('en-day4-')?'영어 Day 4 문법 포인트 찾기 자체 제작 연습':card.id.startsWith('en-day5-')?'영어 Day 5 문법 포인트 찾기 자체 제작 연습':/^en-day1[1-5]-/.test(card.id)?'영어 Day '+card.id.slice(6,card.id.indexOf('-',6))+' 실전문제 연습 기반 자체 제작 연습':/^en-day([6-9]|10)-/.test(card.id)?'영어 Day '+card.id.slice(6,card.id.indexOf('-',6))+' 문법 포인트 찾기 훈련 기반 자체 제작 연습':card.id.startsWith('en-formula-')?'문법 공식 훈련 자체 제작 연습':'대화 학습과 수일치 정리 기반 자체 제작 연습'):source,'source-line'));
 const next=btn(nextLabel(reviewId),()=>{const state=structuredClone(data);delete state.quizFeedback;delete state.activePractice;if(commit(state)){sessionDirty=true;render();window.scrollTo(0,0);}},'primary next-question');next.id='nextQuestion';next.dataset.review=reviewId||'';root.append(next);
 // v405: 채점 뒤 Enter와 →는 '다음 문제'. 이 답으로 기초 개념에서 들어온 파트를 다 풀었으면 '다음 개념으로'도 여기 둔다(건너뛴 문제를 마지막에 푼 때도 끝 화면까지 넘기지 않게).
 keyAct.enter=keyAct.next=next.onclick;if(after){after.classList.remove('primary');root.append(after);}
 appendNoteBox(root,card,quiz,'explanation',label.textContent);
}
// 문제 의견: 버튼을 누르면 입력칸이 열린다. 쓰던 내용은 화면을 다시 그리거나 닫았다 열어도 남고,
// 보낸 의견은 이 기기에 먼저 저장된 뒤 로그인한 계정으로 전송된다(답안 기록 동기화와 별도).
let noteSaveTimer=null;
function saveNoteDraftSoon(){clearTimeout(noteSaveTimer);noteSaveTimer=setTimeout(()=>{noteSaveTimer=null;saveDraft();},600);}
function saveNoteDraftNow(){if(noteSaveTimer){clearTimeout(noteSaveTimer);noteSaveTimer=null;saveDraft();}}
window.addEventListener('pagehide',saveNoteDraftNow);document.addEventListener('visibilitychange',()=>{if(document.hidden)saveNoteDraftNow();});
function appendNoteBox(root,card,quiz,stage,title){
 const box=elem('div',undefined,'note-box'),draft=data.noteDraft?.cardId===card.id?data.noteDraft:null,open=!!draft?.open,sent=(data.notes||[]).filter(n=>n.cardId===card.id).length;
 const toggle=btn(open?'의견 입력 닫기':'✎ 문제 의견 남기기',()=>{const d=data.noteDraft?.cardId===card.id?data.noteDraft:{cardId:card.id,text:''};d.open=!open;data.noteDraft=d;clearTimeout(noteSaveTimer);noteSaveTimer=null;saveDraft();render();if(d.open)$('#noteInput')?.focus();},'note-toggle');
 toggle.type='button';toggle.setAttribute('aria-expanded',String(open));box.append(toggle);
 if(sent)box.append(elem('small','이 문제에 남긴 의견 '+sent+'개','note-count'));
 if(open){
  const panel=elem('div',undefined,'note-panel'),hint=elem('label','틀린 곳, 헷갈린 점, 바라는 점을 적어 주세요.'),input=elem('textarea');
  hint.htmlFor='noteInput';input.id='noteInput';input.maxLength=2000;input.rows=4;input.value=typeof draft.text==='string'?draft.text:'';
  input.oninput=()=>{if(data.noteDraft?.cardId===card.id){data.noteDraft.text=input.value;saveNoteDraftSoon();}};
  const close=btn('닫기',()=>{if(data.noteDraft?.cardId===card.id){data.noteDraft.open=false;clearTimeout(noteSaveTimer);noteSaveTimer=null;saveDraft();}render();}),send=btn('보내기',()=>sendNote(card,quiz,stage,title),'primary');
  close.type='button';send.type='button';const actions=elem('div',undefined,'note-actions');actions.append(close,send);
  panel.append(hint,input,actions);box.append(panel);
 }
 root.append(box);
}
function sendNote(card,quiz,stage,title){
 const text=String(data.noteDraft?.cardId===card.id?data.noteDraft.text:'').trim();if(!text){notify('의견을 입력한 다음 보내 주세요.');return;}
 let note;try{note=ProgressSync.note({id:crypto.randomUUID(),cardId:card.id,exerciseId:String(quiz.exerciseId||'').slice(0,160),stage,subject:String(card.subject||'').slice(0,80),question:(String(title||'')+'\n'+String(quiz.question||card.question||'')).slice(0,6000),text:text.slice(0,2000),at:Date.now()});}
 catch{notify('의견을 저장할 수 없어요. 내용 길이를 확인해 주세요.');return;}
 clearTimeout(noteSaveTimer);noteSaveTimer=null;const next=structuredClone(data);next.notes=[...(next.notes||[]),note];delete next.noteDraft;
 if(commit(next)){notify('의견을 저장했어요. 로그인돼 있으면 자동으로 전송돼요.');render();}
}
function answerPractice(id,input){
 if(data.quizFeedback)return;const active=data.activePractice;
 // 화면과 기록이 어긋난 채로 누른 답은 조용히 버리지 않고 화면을 다시 그린 뒤 알려 준다.
 const stale=()=>{render();notify('풀 차례가 바뀌어 문제를 다시 불러왔어요. 다시 골라 주세요.');};
 if(active?.cardId!==id){stale();return;}const quiz=active.exercise;
 if(quiz.image){const img=$('#card .paper-image img');if(!img?.complete||!img.naturalWidth){notify('문제 이미지가 표시된 뒤 답을 골라 주세요.');return;}}
 if(quiz.choiceImages&&[...document.querySelectorAll('#card .photo-choices img')].some(img=>!img.complete||!img.naturalWidth)){notify('보기 사진이 모두 표시된 뒤 답을 골라 주세요.');return;}
 // 지금 차례인 문항(pickList의 자리)의 답만 받는다.
 {const list=pickList(scopeOf());if(list[paperIndex(scopeOf(),list)]?.id!==id){stale();return;}}
 if(quiz.type==='text'&&!String(input).trim()){notify('답을 입력한 다음 채점해 주세요.');return;}
 if(quiz.type==='choice'&&(!Number.isInteger(input)||input<0||input>=quiz.choices.length))return;
 const correct=quiz.type==='text'?Practice.grade(quiz,input):input===quiz.correctIndex;
 const next=structuredClone(data),c=next.cards.find(c=>c.id===id),result=correct?(active.assisted?'unsure':'correct'):'wrong';
 delete c.pendingAttempt;c.pendingAttempt=ReviewLearning.begin(c,data.history,result==='correct'?'remember':result==='unsure'?'partial':'none');
 // 같은 날 한 회차를 몰아서 풀어도 간격이 부풀지 않도록 드릴과 같은 assess 래퍼를 그대로 쓴다.
 const assessed=ReviewLearning.assess(c,data.history,result);
 next.cards[next.cards.findIndex(c=>c.id===id)]=assessed.card;
 if(!quiz.exerciseId)quiz.exerciseId=id+'-'+Practice.fingerprint(JSON.stringify([quiz.type,quiz.question,quiz.answers||quiz.choices[quiz.correctIndex]]));
 let detail;try{detail=ReviewRecord.create(c,quiz,input,PRACTICE_BANK[id],ReviewPolicy.concept(id),active.assisted);}catch{notify('답안이나 문제 정보를 저장할 수 없어요. 입력 길이를 확인해 주세요.');return;}
 const reviewId=crypto.randomUUID();next.history.push({id:reviewId,...assessed.entry,mode:'quiz',detail});
 if(next.practiceDrafts)delete next.practiceDrafts[id];
 next.quizFeedback={cardId:id,reviewId,selectedIndex:quiz.type==='choice'?input:-1,userAnswer:quiz.type==='text'?String(input):'',result,exercise:quiz};
 delete next.activePractice;notify('');if(commit(next)){sessionDirty=true;render();window.scrollTo(0,0);}
}
// 설치 묶음에 없는 연습 문제(영어: 나뉜 규칙 문제, 영어 Day 1~15, 문법 공식 훈련 / 국어: 논리 독해 1~6장, 독해 1~3장, 국어 문법, 공문서 수정, 어휘)는 그 문제 자체에서 카드 내용을 만든다. 문제 하나 = 카드 하나다.
// 과목은 연습 문제에 적힌 subject를 따르고, 적혀 있지 않으면 영어다(기존 영어 문제는 subject를 따로 적지 않았다).
// 새로 만든 문제는 '팩 이름'이 바뀔 때만 기기에 들어왔다. 배포할 때 이름을 손으로 안 올리면 영영 안 들어온다 —
// 2026-09-17 뒤에 만든 158문항(16강 80, 문화유산 사진 70, 궁궐 사진 8)이 그래서 이미 쓰던 기기에서 안 보였다.
// 이제 이름을 보지 않고 대조한다. 기기에 없는 문제는 언제나 넣고, 넣을 것이 없으면 저장도 하지 않는다.
// v247: 글을 아직 받지 않은 문제는 과목만 가진 일정 카드로 넣는다(일정 칸은 같다. 글은 조각이 붙을 때 채운다).
function installCorePack(){const ids=new Set(data.cards.map(c=>c.id));const cards=[...cardContent()].filter(([id])=>!ids.has(id)).map(([id,c])=>c.question===undefined?{id,subject:c.subject,verified:true,created:day(),due:day(),ease:2.5,interval:0,streak:0}:({...newCard(c),id}));if(!cards.length)return;commit({...data,cards:[...data.cards,...cards]});}
// v405 키 하나가 하는 일(SPEC 1절). 글 쓰는 칸, 고르기 칸 안에서는 끈다(Enter 제출은 칸이 그대로 하고, Esc는 칸에서 빠져나오기만).
// Ctrl, Alt, Meta와 같이 누른 키는 보지 않는다. 뱃지 설명 창이 열려 있으면 Esc(창 닫기) 말고는 아무것도 하지 않는다.
// 포커스가 단추, 링크, 접는 칸 머리에 있으면 Enter와 Space는 브라우저가 그것을 누른다(보기를 ↑ ↓로 고르고 Enter = 그 보기로 답하기).
const typingIn=t=>!!t&&(!!t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||''));
function appKey(e){
 if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
 const t=e.target,typing=typingIn(t),a=document.activeElement,k=e.key,stop=()=>e.preventDefault();
 if(!typing&&k&&k!=='Unidentified'&&k!=='Process'){kbdLast=true;if(!kbdSeen){kbdSeen=true;keyHints();}}
 if(k==='Escape'){if(badgeInfoOpen){closeBadgeInfo();return;}if(typing){t.blur();return;}if(view!=='home'){stop();goBack();}return;}
 if(typing||badgeInfoOpen)return;
 const control=!!a&&a!==document.body&&/^(BUTTON|A|SUMMARY|SELECT|INPUT|TEXTAREA)$/.test(a.tagName||'');
 // 영작 카드: 화살표 = 앞뒤 카드로 포커스, Space(또는 Enter) = 그 카드 답 보기(포커스가 없으면 아직 안 연 첫 카드). 다시 그린 뒤에도 같은 카드에 포커스.
 if(view==='memorize'&&keyAct.cards){const cards=()=>[...document.querySelectorAll('#memorizeBody .writing-card')],cs=cards(),i=cs.indexOf(a);if(!cs.length)return;
  if(/^Arrow(Up|Down|Left|Right)$/.test(k)){stop();const d=k==='ArrowUp'||k==='ArrowLeft'?-1:1;cs[i<0?(d>0?0:cs.length-1):Math.max(0,Math.min(cs.length-1,i+d))].focus();return;}
  if((k===' '||k==='Enter')&&(i>=0||!control)){stop();if(e.repeat)return;const j=i>=0?i:cs.findIndex(b=>!b.classList.contains('shown'));if(j<0)return;cs[j].click();cards()[j]?.focus();}
  return;}
 if(view!=='quiz')return;
 if(/^[1-9]$/.test(k)){if(!keyAct.pick||e.repeat)return;const n=Number(k);if(n<=keyAct.count){stop();keyAct.pick(n-1);}return;}
 if(k==='ArrowUp'||k==='ArrowDown'){const bs=[...document.querySelectorAll('#card > .quiz-choices button')].filter(b=>!b.disabled);if(!bs.length)return;stop();const i=bs.indexOf(a),d=k==='ArrowDown'?1:-1;bs[i<0?(d>0?0:bs.length-1):Math.max(0,Math.min(bs.length-1,i+d))].focus();return;}
 if(k==='ArrowLeft'||k==='ArrowRight'){const f=k==='ArrowLeft'?keyAct.prev:keyAct.next;if(f){stop();f();}return;}
 if(k==='Enter'&&!control&&keyAct.enter){stop();if(!e.repeat)keyAct.enter();}
}
// v248: 여기부터 첫 그리기까지는 저장 상태를 읽은 뒤에 돈다(startApp). IndexedDB 읽기는 storage.js가 맨 앞에서 시작해 두었다.
function startApp(){
installCorePack();
// 더는 없는 문제(v57에서 문제 하나씩으로 나눈 영어 규칙 카드 등)를 가리키던 풀이 화면, 채점 화면만 비운다.
// 그대로 두면 채점 화면이 남아 다음 답을 받지 못한다. 채점 기록(history)과 카드 일정은 한 건도 지우지 않는다.
{const gone=id=>!!id&&!isPlayable(data.cards.find(c=>c.id===id));if(gone(data.quizFeedback?.cardId)||gone(data.activePractice?.cardId)){const next=structuredClone(data);if(gone(next.quizFeedback?.cardId))delete next.quizFeedback;if(gone(next.activePractice?.cardId))delete next.activePractice;commit(next);}}
if(!data.quizUiVersion){const next=structuredClone(data);for(const c of next.cards)delete c.pendingAttempt;next.quizUiVersion=1;commit(next);}
else if(data.cards.some(c=>c.pendingAttempt)){const next=structuredClone(data);for(const c of next.cards)delete c.pendingAttempt;if(commit(next))data=next;}
$('#resumeStudy').onclick=()=>{const to=resumeTarget(viewSubject);if(to.basics)conceptOpen(to.basics);else openScope(to.scope||{subject:viewSubject},true,'',to.card);};
$('#chooseRange').onclick=()=>go('range');
$('#openProgress').onclick=()=>go('progress');
$('#openMemorize').onclick=()=>go('memorize',MEMO_SCOPE+viewSubject);
$('#openParts').onclick=()=>go('parts');
// v420: 이어 읽기는 이어하기 하나로 합쳤다(10/31 사용자 "이어가기 버튼은 한개만 남길것"). 기초 개념 공부는 늘 파트 목록.
$('#openConcepts').onclick=()=>go('concepts');
for(const b of document.querySelectorAll('[data-back]'))b.onclick=goBack;
$('#quizBack').onclick=goBack;
for(const b of document.querySelectorAll('[data-back],#quizBack')){const u=document.createElement('button');u.type='button';u.className='back up';u.textContent='↑ 상위';u.onclick=goUp;b.after(u);}
$('#studyTimeMore').onclick=()=>{creditHistoryLimit+=30;renderStudyCredit();};
$('#subjectGoalSave').onclick=()=>{const v=Number($('#subjectGoalInput').value);if(!Number.isInteger(v)||v<1||v>500){notify('하루 목표는 1~500 사이의 숫자로 적어 주세요.');return;}setSubjectGoal(viewSubject,v);};
$('#subjectGoalClear').onclick=()=>setSubjectGoal(viewSubject,null);
$('#homeScore').onclick=()=>go('progress');
document.addEventListener('keydown',appKey);
// 손가락으로 누르면 '키보드로 풀던 중'을 끈다(직접 쓰기 칸에 저절로 포커스를 두지 않는다. 키 안내 줄은 그대로).
document.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')kbdLast=false;});
// 설명 밖(다른 뱃지 칩 제외)을 누르면 닫는다.
document.addEventListener('click',e=>{if(badgeInfoOpen&&!e.target?.closest?.('#badgeInfo,.badge-chip'))closeBadgeInfo();});
$('#targetSave').onclick=()=>{const t={name:$('#targetName').value.trim(),cutoff:Number($('#targetCutoff').value),bonus:Number($('#targetBonus').value||0)};
 if(JSON.stringify(ExamScore.target(t))!==JSON.stringify(t)){notify('목표 이름(40자 이내), 목표 점수(1~110), 가산점(0~10)을 확인해 주세요.');return;}saveTarget(t);};
$('#targetReset').onclick=()=>saveTarget(null);
// 새 버전으로 스스로 다시 연 직후면 보던 화면으로 돌아간다.
{let r=null;try{r=JSON.parse(sessionStorage.getItem(RESUME)||'null');sessionStorage.removeItem(RESUME);}catch{}
 if(r&&VIEWS.includes(r.view)&&r.view!=='home'&&Date.now()-r.at<120000){view=r.view;viewSubject=typeof r.subject==='string'?r.subject:'';if(view==='basics'){if(typeof r.part==='string'&&(PARTS.part(r.part)||conceptItem(r.part))){basicsPart=r.part;if(r.from==='concepts')basicsFrom='concepts';}else view='parts';}
  try{history.pushState({view,subject:viewSubject,depth:1,...(view==='basics'?{part:basicsPart,from:basicsFrom}:{})},'');}catch{}if(view==='quiz')sessionDirty=true;}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});render();
// 서비스 워커 등록 + 새 버전 알아채기. v258까지는 시작할 때 한 번만 sw.js를 다시 봤다 — 탭을 열어 둔 채로는 새 판을 영영 몰랐고,
// 다른 탭이 새 워커를 켜도(skipWaiting + clients.claim) 이 탭은 메모리의 옛 스크립트로 계속 돌았다. 이제 시작, 앞으로 나옴, 포커스, 연결됨, 몇 분마다 확인한다.
{const AU=globalThis.AppUpdate,build=globalThis.APP_BUILD||'',v=$('#appVersion');if(v)v.textContent=AU?AU.label(build):'';
 const sw=typeof navigator!=='undefined'&&'serviceWorker'in navigator?navigator.serviceWorker:null;
 const begin=()=>{if(!AU||!build||typeof location==='undefined'||!/^https?:$/.test(location.protocol||''))return;
  let store=null;try{store=sessionStorage;}catch{}
  const bar=$('#updateBanner'),again=$('#updateReload');
  updater=AU.create({running:build,fetch:(u,o)=>fetch(u,o),sw,store,online:()=>navigator.onLine!==false,safe:updateSafe,reload:updateReload,banner:on=>{if(bar)bar.hidden=!on;}});
  if(again)again.onclick=()=>{updater.reloadNow();};
  updater.start();};
 if(sw)sw.register('./sw.js',{updateViaCache:'none'}).catch(()=>{}).then(begin);else begin();}
for(const id of ['#exportState','#saveAlertExport']){const b=$(id);if(b)b.onclick=()=>{void downloadExport();};}
{const b=$('#saveAlertRetry');if(b)b.onclick=()=>{if(storageOK)persist();};}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&saveFailing&&storageOK)persist();});
saveAlert();
}
const START_NOTES={lost:'이 기기에 저장해 둔 기록을 브라우저가 지웠어요. 로그인돼 있으면 서버의 기록을 다시 받아요.',restored:'이 기기에 저장해 둔 기록을 브라우저가 지워서, 남아 있던 예전 기록으로 되살렸어요. 로그인돼 있으면 서버의 기록을 다시 받아요.',unavailable:'저장소를 열지 못해 예전 방식으로 열었어요. 지금 푸는 기록은 따로 저장했다가 다음에 열 때 합쳐요.'};
// 저장 상태를 읽고 앱을 시작한다. StudyStorage가 없으면(검사 환경) 지금 자리에서 바로, 있으면 IndexedDB 읽기가 끝난 뒤에.
function begin(){
 if(!Store||Store.none){loadLocal();startApp();return Promise.resolve();}
 return Store.ready.then(async boot=>{
  let note='';
  try{const o=await openProfile(KEY,boot);
   if(o){data=o.state;idb=o.handle;note=o.note;if(o.dirty)persist();void Store.persist();}
   else{loadLocal();try{if(localStorage.getItem(MARK+KEY))note='unavailable';}catch{}}
  }catch(e){storageOK=false;notify('저장 데이터를 읽지 못했어요. 기존 데이터를 보호하기 위해 저장을 중지했어요.');}
  startApp();if(note&&storageOK)notify(START_NOTES[note]);
 });
}

let sessionWait=0;
globalThis.StudyProgress={
 get:()=>structuredClone(data),
 guesses:()=>structuredClone(data.guessMarks||[]),
 mergeGuesses(rows){const guessMarks=ProgressSync.unionGuesses(data.guessMarks||[],rows);if(JSON.stringify(guessMarks)!==JSON.stringify(data.guessMarks||[])){if(!commit({...data,guessMarks}))throw Error('Local save failed');render();}},
 merge(rows){const next=ProgressSync.merge(data,rows);if(idb)next.history=slimRows(next.history);if(JSON.stringify(next)!==JSON.stringify(data)){if(!commit(next))throw Error('Local save failed');render();}},
 // 올릴 풀이 문서에 사본을 붙인다(IndexedDB 방식의 메모리 줄에는 사본이 없다). 읽기가 실패하면 던진다 — 사본 없이 올리면 서버 문서를 다시는 못 고친다.
 async withDetails(events){
  if(!idb)return events;const rows=new Map(data.history.map(h=>[h.id,h])),found=new Map(),miss=[];
  for(const e of events){if(e.detail!==undefined)continue;const d=pendingDetails.get(e.id);if(d)found.set(e.id,d);else if(rows.get(e.id)?.ex!==undefined)miss.push(e.id);}
  if(miss.length)for(const [id,d]of await Store.details(KEY,miss))found.set(id,d);
  return events.map(e=>found.has(e.id)?ProgressSync.event({...e,detail:found.get(e.id)}):e);
 },
 session:()=>data.session?structuredClone(data.session):null,
 // 외울 것에서 연 칸: 이 기기에서 한 번이라도 바꾼 적이 있을 때만 보낸다. 받은 것이 더 새것이면 통째로 바꾼다(초기화도 같이 넘어온다).
 memo:()=>data.memorizeAt?{at:data.memorizeAt,shown:Array.isArray(data.memorizeShown)?[...data.memorizeShown]:[]}:null,
 mergeMemo(row){if(!(row.at>(data.memorizeAt||0)))return;data.memorizeShown=[...row.shown];data.memorizeAt=row.at;saveDraft();syncMemorizeShown();if(['#memorizeView','#conceptsView','#basicsView','#subjectView'].some(id=>{const v=$(id);return v&&!v.hidden;}))render();},
 // A newer position from another device reopens the same scope, question and choice order.
 mergeSession(row){
  const remote=ProgressSync.session(row);if(remote.at<=(data.session?.at||0))return;
  // v423 다른 기기에서 본 기초 개념: 이어하기 자리만 바꾸고 풀던 화면은 건드리지 않는다.
  if(remote.basics){const next=structuredClone(data),cur=next.lastScopes?.[remote.subject];next.session=remote;if(remote.subject)next.lastScopes={...(next.lastScopes||{}),[remote.subject]:{...(cur||{subject:remote.subject,topic:'',round:''}),basics:remote.basics,basicsAt:remote.at}};if(!commit(next))throw Error('Local save failed');if(view==='subject')render();return;}
  // 그 문제의 조각을 아직 받지 않았으면 받은 뒤 같은 문제, 같은 보기 순서로 연다. 받지 못하면 범위만 옮긴다(받지 않은 기출 회차와 같다).
  if(remote.cardId){const names=Content.need(remote.cardId);if(!Content.ready(names)&&sessionWait!==remote.at){sessionWait=remote.at;const again=()=>{try{globalThis.StudyProgress.mergeSession(row);}catch{}};Content.load(names).then(again,again);return;}}
  paperCursor=null;
  const next=structuredClone(data),scope={subject:remote.subject,topic:remote.topic,round:remote.round};next.session=remote;next.practiceScope=scope;if(scope.subject)next.lastScopes={...(next.lastScopes||{}),[scope.subject]:{...scope,at:remote.at,...(remote.cardId?{card:remote.cardId,cardAt:remote.at}:{})}};delete next.quizFeedback;
  const card=remote.cardId&&next.cards.find(c=>c.id===remote.cardId);let exercise=null;
  if(card&&isPlayable(card)&&Content.ready(Content.need(card.id))&&(!Gichul.known(card.id)||Gichul.ready(card.id)))exercise=Practice.refresh(Content.core(card.id)||card,{exerciseId:remote.exerciseId,variantIndex:remote.variantIndex,type:remote.type,choices:remote.choices},PRACTICE_BANK,QUIZ_OPTIONS);
  if(exercise&&exercise.exerciseId===Practice.canonical(remote.exerciseId)){const own=data.activePractice?.cardId===card.id&&data.activePractice.exercise?.exerciseId===exercise.exerciseId?data.activePractice:null;next.activePractice={...(own||{cardId:card.id,draft:'',assisted:false}),exercise};}else delete next.activePractice;
  if(!commit(next))throw Error('Local save failed');render();
 },
 notes:()=>structuredClone(data.notes||[]),
 mergeNotes(rows){const notes=ProgressSync.unionNotes(cleanNotes(data.notes),rows);if(JSON.stringify(notes)!==JSON.stringify(data.notes||[])){if(!commit({...data,notes}))throw Error('Local save failed');}},
 mergeExplanations(rows){const views=StudyCredit.unionExplanations(data.explanationViews||[],rows);if(JSON.stringify(views)!==JSON.stringify(data.explanationViews||[])){if(!commit({...data,explanationViews:views}))throw Error('Local save failed');renderStudyCredit();updateExplanationCredits();}},
 // 계정 바꾸기. IndexedDB 방식에서는 비동기다(sync.js가 기다린다). 시작이 끝난 뒤에, 한 번에 하나씩 돈다.
 switchUser(uid){if(!Store||Store.none)return switchLocal(uid);const job=switching.then(()=>started).then(()=>switchProfile(uid));switching=job.catch(()=>{});return job;}
};
// 옛 방식(localStorage 한 줄)의 계정 바꾸기.
// v248: 여기서 reschedule이 '지금 프로필'(KEY)에 쓰지 않게 한다 — v247까지는 옮겨 갈 프로필의 상태(처음이면 빈 상태)를 지금 프로필 자리에 써서,
// 처음 로그인할 때 손님 기록이 합쳐지기 직전에 지워졌고, 로그아웃할 때는 계정의 기기 사본이 빈 상태로 덮였다(서버 기록은 그대로라 다시 로그인하면 내려받았다).
function switchLocal(uid){
 const target=profileKey(uid);if(target===KEY)return;
 const raw=localStorage.getItem(target);let next=raw?JSON.parse(raw):{version:3,cards:[],history:[]};validateBackup(next);next=reschedule(hydrateCards(migrate(next)),false);if(next.notes!==undefined)next.notes=cleanNotes(next.notes);
 const owner=localStorage.getItem('chagog-owner');
 if(uid&&!owner){const guest=localStorage.getItem('chagog-v1');if(guest){const parsed=JSON.parse(guest);validateBackup(parsed);const old=migrate(parsed);const ids=new Set(next.cards.map(c=>c.id));next.cards.push(...old.cards.filter(c=>!ids.has(c.id)));next=ProgressSync.merge(next,old.history);next.explanationViews=StudyCredit.unionExplanations(next.explanationViews||[],old.explanationViews||[]);next.notes=ProgressSync.unionNotes(cleanNotes(next.notes),cleanNotes(old.notes));next=hydrateCards(next);}}
 delete next.quizFeedback;delete next.activePractice;for(const c of next.cards)delete c.pendingAttempt;
 writeState(target,next);
 if(uid){if(!owner)localStorage.setItem('chagog-owner',uid);localStorage.setItem('chagog-active-user',uid);}else localStorage.removeItem('chagog-active-user');
 KEY=target;data=next;creditHistoryLimit=14;storageOK=true;paperCursor=null;installCorePack();render();
}
// IndexedDB 방식의 계정 바꾸기: 그 프로필을 열고(없으면 옛 글에서 옮기고), 처음 로그인이면 손님 기록(chagog-v1)을 합친다.
async function readProfile(key){
 try{const loaded=await Store.read(key);if(loaded&&loaded.meta.verified){const asm=Store.assemble(loaded);validateBackup(asm.state);const got=new Map();await Store.eachDetail(key,(id,d)=>got.set(id,d));return {...asm.state,history:fullRows(asm.state.history,got)};}}catch{}
 const raw=localStorage.getItem(key);if(!raw)return null;const parsed=JSON.parse(raw);validateBackup(parsed);return migrate(parsed);
}
async function switchProfile(uid){
 const target=profileKey(uid);if(target===KEY)return;
 if(lastWrite)await lastWrite.catch(()=>{});
 const o=await openProfile(target,null);
 if(!o){idb=null;pendingDetails.clear();saveFailing=false;saveAlert();switchLocal(uid);return;}
 let next=o.state;const owner=localStorage.getItem('chagog-owner');
 // 합친 손님 문제 줄에는 글 없는 일정 칸만 있다 → 과목, 글을 다시 붙인다(안 붙이면 그 문제들이 범위에서 빠진다).
 if(uid&&!owner){const guest=await readProfile('chagog-v1');if(guest)next=hydrateCards(foldIn(next,guest));}
 delete next.quizFeedback;delete next.activePractice;for(const c of next.cards)delete c.pendingAttempt;
 if(uid){if(!owner)localStorage.setItem('chagog-owner',uid);localStorage.setItem('chagog-active-user',uid);}else localStorage.removeItem('chagog-active-user');
 pendingDetails.clear();saveFailing=false;saveAlert();
 KEY=target;idb=o.handle;data=next;creditHistoryLimit=14;storageOK=true;paperCursor=null;persist();installCorePack();render();
 if(o.note)notify(START_NOTES[o.note]);
}
let switching=Promise.resolve();
const started=begin();
