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
// 영어 Day와 영어 파트만 완주 후 다시 풀 수 있다. 한 바퀴 안에서 같은 문제를 여러 번 풀어도 다음 회독으로 넘기지 않는다.
// 첫 답 전의 시작 선택만 임시로 기억한다. 그 뒤에는 동기화된 풀이 기록으로 이어 간다.
let dayStart=null;
function dayPass(scope,list,skipReview){
 if(scope.subject!=='영어'||!((!scope.round&&/^Day (?:[1-9]|1[0-5])$/.test(scope.topic))||(!scope.topic&&String(scope.round||'').startsWith('part-')))||!list.length)return null;
 const {seen:all}=historyStats();
 if(list.some(c=>!all.has(c.id)))return null;
 const ids=new Set(list.map(c=>c.id)),seen=new Set();
 const rows=data.history.filter(h=>ids.has(h.cardId)&&(!skipReview||h.id!==skipReview))
  .sort((a,b)=>(a.at||a.date||'').localeCompare(b.at||b.date||'')||(a.id||'').localeCompare(b.id||''));
 let done=0;
 for(const h of rows){seen.add(h.cardId);if(seen.size===ids.size){done++;seen.clear();}}
 return done?{done,seen}:null;
}
function pickList(scope,list=catalogOrder(data.cards.filter(c=>isPlayable(c)&&inScope(c,scope))),pass=dayPass(scope,list,data.quizFeedback?.reviewId)){
 if(!pass)return unsolvedList(list);
 if(!pass.seen.size&&!data.quizFeedback&&!(sameScope(dayStart?.scope,scope)&&dayStart.done===pass.done))return [];
 return list.filter(c=>!pass.seen.has(c.id)||c.id===data.quizFeedback?.cardId);
}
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
function basicsLimit(body){
 // 첫 화면의 읽기 시간에 접어 둔 단원 전체와 기출 해설을 더하지 않는다.
 const brief=body?.querySelector?.('.part-start')||body?.querySelector?.('.ko-guides');
 const n=String(brief?.innerText??body?.textContent??'').replace(/\s+/g,'').length;
 return Math.ceil(n/400*60)+30;
}
function render(){if(updater&&updater.safePoint())return;contentWait=false;
 if(securityDialog?.open)securityDialog.close();
 // Old links, browser back, update restore and remote sessions may point at a hidden subject.
 if(view==='memorize'&&!WRITING_ENABLED&&viewSubject.startsWith(WRITING_SET))viewSubject=MEMO_SCOPE+'영어';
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
const WRITING_SET='english-writing-',WRITING_ENABLED=false;
function visibleMemoSets(){return MEMORIZE.sets.filter(s=>subjectVisible(s.subject)&&(WRITING_ENABLED||!s.id.startsWith(WRITING_SET)));}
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
  const list=elem('div',undefined,'menu-list'),visible=visibleMemoSets(),sets=visible.filter(x=>!subject||x.subject===subject);
  for(const x of sets)list.append(menuItem(x.title,(subject?'':x.subject+', ')+MEMORIZE.size(x)+'칸'+((n=>n?', '+n+'칸 확인':'')([...memorizeShown].filter(k=>k.startsWith(x.id+':')).length))+(data.memorizeLast===x.id?', 마지막으로 본 목록':''),()=>{if(data.memorizeLast!==x.id){data.memorizeLast=x.id;saveDraft();}go('memorize',x.id);}));
  body.append(list);
  {const visibleKey=k=>!conceptKey(k)&&visible.some(s=>k.startsWith(s.id+':')),cells=[...memorizeShown].filter(visibleKey).length;if(cells){const reset=btn('외울 것 전체 초기화 ('+cells+'칸 확인함)',()=>{memorizeShown=new Set([...memorizeShown].filter(k=>!visibleKey(k)));memorizeSave();render();notify('모든 목록의 확인 표시를 지웠어요.');});reset.type='button';body.append(reset);}}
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
 const sets=visibleMemoSets().filter(x=>x.subject===s),memo=$('#openMemorize');memo.hidden=!sets.length;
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
  const pass=dayPass(sc,inside),progress=pass?(pass.seen.size?(pass.done+1)+'회독 중 '+pass.seen.size+'/'+total:pass.done+'회독 완료, 다시 풀기')+', '+first:detail;
  g.append(menuItem(title,progress+(extra?', '+extra:''),()=>openScope(sc)));};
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
  {const sets=visibleMemoSets().filter(x=>x.id.startsWith(WRITING_SET));if(sets.length){const w=group('영작 연습 (채점 없이 눌러서 답 확인)');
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
 const paperAll=catalogOrder(playable.filter(c=>inScope(c,scope))),pass=dayPass(scope,paperAll,data.quizFeedback?.reviewId),chosen=pickList(scope,paperAll,pass);
 const sequential=chosen.length>0,at=sequential?paperIndex(scope,chosen):-1;
 const feedback=data.quizFeedback&&chosen.find(c=>c.id===data.quizFeedback.cardId);
 const card=feedback||(sequential?chosen[at]:null);
 if(sequential&&card&&scope.subject)quizSeat(scope,card.id);
 $('#retryStatus').textContent='';
 const place=card?chosen.findIndex(c=>c.id===card.id)+1:chosen.length;
 $('#orderStatus').textContent=pass&&sequential?(pass.done+1)+'회독, '+(pass.seen.size+1)+'/'+paperAll.length:sequential?place+'/'+chosen.length+' (안 푼 문제만, '+(paperRoundScope(scope)?'원문 순서)':'번호 순서)'):'';$('#orderStatus').hidden=!sequential;
 const root=$('#card');root.replaceChildren();root.classList.toggle('paper-card',!!Hanneung.get(card?.id)&&!feedback);root.classList.toggle('gichul-card',!!Gichul.get(card?.id));root.classList.toggle('feedback-card',!!feedback);
 if(!card){
  if(paperAll.length&&!chosen.length){
   if(pass){
    const name=scope.topic||scopeLabel(scope);
    root.append(elem('h2','이 범위 문제를 모두 풀었어요'),elem('p',name+' '+pass.done+'회독 완료. 다시 풀어도 첫 시도 점수와 풀이 기록은 그대로 남아요.'));
    root.append(btn(scope.topic?scope.topic+' 다시 풀기':'이 파트 다시 풀기',()=>{dayStart={scope:{subject:scope.subject,topic:scope.topic||'',round:scope.round||''},done:pass.done};paperCursor=null;render();window.scrollTo(0,0);},'primary'));
   }else root.append(elem('h2',paperRoundScope(scope)?'이 회차를 모두 풀었어요':'이 범위 문제를 모두 풀었어요'),elem('p',scopeLabel(scope)+' '+paperAll.length+'문제를 한 번씩 모두 풀었어요. 푼 문제는 다시 나오지 않아요.'));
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
 if(feedback){renderFeedback(root,card,quiz,lesson,label,!pass||chosen.length===1?conceptNextBtn(scope,chosen):null);const past=pastRecordLine(card.id,feedbackReviewId(data.quizFeedback));if(past&&label.isConnected)label.after(past);}
 else{
  timerShow('q:'+card.id,60);
  root.append(label);{const past=pastRecordLine(card.id);root.append(past||elem('p','처음 푸는 문제','past-record past-new'));}root.append(...questionNodes(quiz.question));
  if(card.id==='comq-cg02-250')root.append(elem('p','보기의 ‘줄’은 세로셈에서 한 자리씩 곱한 중간값(부분곱)을 적는 가로줄이에요.'));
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
// 단원별 암기 목록과 개념 상자는 기초 개념 공부 화면에서만 보여 준다.
// 자료는 글자로만 받는다: {s|글} 색 칩, {c|코드} 고정폭 글자 그대로(안의 ** 는 굵게가 아니다), **글** 굵게, ○/✕ 색. 표가 없는 규칙은 번호를 당겨 적는다.
const BASICS=globalThis.STUDY_BASICS||{boxes:{},apply:{},box:()=>null,forQuestion:()=>null};
// 문제 → 상자: 국어, 영어는 문제의 규칙(ruleId)마다 상자, 한국사는 파트마다 상자라서 그 문제의 대입(apply)에 상자 id(box)를 적어 둔다.
const basicsRuleFor=id=>Content.lesson(id)?.ruleId||Content.applyBox(id)||null;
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
function displayedTerm(t){
 if(t.id==='tw15'&&t.word.includes('곱셈'))t={...t,word:'이진수 곱셈에서 왜 왼쪽으로 옮길까?',mean:'세로셈에서 한 자리씩 곱한 값을 부분곱이라고 해요. 이진수는 왼쪽으로 한 자리 갈 때마다 자릿값이 두 배가 됩니다.',rows:['① 1101 × 1011에서 1011은 8 + 2 + 1이에요. 4의 자리는 0이에요.','② 1101에 0을 하나 붙이면 2배, 세 개 붙이면 8배예요.','③ 1101 + 11010 + 1101000 = 10001111이에요.'],ex:'십진수로는 13 + 26 + 104 = 143이에요.'};
 if(t.id==='net3'&&t.word==='부스 알고리즘')t={...t,mean:'이진수에 1이 연달아 있을 때 덧셈과 뺄셈을 이용해 곱셈을 처리하는 방법이에요.',ex:'0111은 4 + 2 + 1이면서 8 − 1이에요. 그래서 3 × 7을 3 × 8에서 3을 빼서 구할 수 있어요.'};
 return t;
}
function basicsTerm(term){
 const t=displayedTerm(term);
 const h=elem('div',undefined,'b-term');const chip=elem('span',t.word+(t.hanja?'('+t.hanja+')':''),'b-chip');if(document.createTreeWalker){chip.dataset.entry=t.word;chip.dataset.term=t.id;}h.append(chip);hitMark(h,t.id);if(t.origin)h.append(elem('small',t.origin,'b-origin'));const out=[h,basicsLines(t.word==='SSO(통합 인증)'?'**한 번 인증**으로 여러 서비스에 접근한다. 최초 인증이 뚫리면 해당 계정이 이용할 수 있는 서비스가 함께 위험해진다.':t.mean,'b-mean')];
 {const ph=computerPhotos(t.id+'|'+t.word);if(ph)out.push(ph);}
 if(t.rows){const r=elem('div',undefined,'b-rows');for(const row of t.rows)r.append(basicsLines(row,undefined,'div'));out.push(r);}if(t.ex&&t.ex!=='—')out.push(basicsLines('예) '+t.ex,'b-ex'));if(hitNow?.[t.id])for(const n of out.slice(1))n.classList.add('b-gichul-cont');return out;}
// 규칙 묶음(v262): 규칙 줄의 g(묶음 제목)가 바뀌는 자리마다 작은 제목을 한 번 둔다 — 한 제목 아래에는 한 종류의 줄만(요소 / 헷갈리는 짝 가르기 / 판정 순서를 한 목록에 섞지 않는다).
// 보이는 줄만 센다: 접힌 줄, 다른 상자로 간 공통 줄을 뺀 목록에서 같은 g가 이어지면 제목은 하나다.
function basicsRuleList(rs){const out=[];let g;for(const r of rs){if(r.g&&r.g!==g)out.push(elem('h5',r.g,'b-rgroup'));g=r.g;out.push(basicsRule(r));}return out;}
// 본문이 여러 줄(목록 꼴)이면 이름 다음에 줄을 바꾼다(v382, 사용자: '동사로 가르기보면 기밀성'처럼 이름과 첫 줄이 붙어 읽힘).
// 본문이 굵은 글씨로 시작해도 바꾼다(v409, 사용자: '차분 공격과 선형 공격 차분 공격 = …'이 한 덩어리로 보임).
function basicsRule(r){
 if(r.id==='ner5'&&r.name==='부호 없는 2진 곱셈')r={...r,text:'0111 × 0101에서 0101은 4 + 1이에요. 0111(7)을 두 자리 왼쪽으로 옮긴 11100(28)에 원래 값 0111(7)을 더하면 00100011(35)이에요.'};
 if(r.id==='ner6'&&r.name==='곱의 길이')r={...r,text:'N비트 두 수의 곱을 빠짐없이 담으려면 2N비트면 충분해요. 4비트의 최댓값끼리 곱하면 15 × 15 = 225라서 8비트가 필요해요.'};
 const d=elem('div',undefined,'b-rule');d.append(elem('b',r.name));hitMark(d,r.id);if(String(r.text).includes('\n')||String(r.text).startsWith('**'))d.append(elem('br'));String(r.text).split('\n').forEach((line,i)=>{if(i)d.append(elem('br'));d.append(...basicsInline(line));});return d;}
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
function basicsDetails(summary,box,apply,mode,seen,partId){const d=elem('details',undefined,'lesson basics');d.append(elem('summary',summary),...basicsSections(box,apply,mode,seen,partId));const rule=Content.ruleOfBox(box);
 if(/^sec-is\d+$/.test(rule))linkSecurityWords(d,/^sq/.test(partId||'')?partId:'sq'+rule.slice(-2)+'-1');
 if(/^com-cg\d+$/.test(rule))linkComputerWords(d,partId||'cq'+rule.slice(-2)+'-1',rule);
 globalThis.StudyPrivateBook?.mount(d,Content.ruleOfBox(box));return d;}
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
// 파트별 강의 [시작 상황, 시험 핵심]. 기존 상세 자료는 더 알아보기에서 연다.
const PART_STARTS={
  "sq01-1": ["성적표를 남이 봤다, 점수를 고쳤다, 서버가 멈췄다. 각각 무엇이 문제일까?","몰래 보면 기밀성, 값이 달라지면 무결성, 제때 못 쓰면 가용성이 깨진다.","기밀은 눈을 막고, 무결은 손을 막고, 가용은 길을 연다."],
  "sq01-2": ["결재자가 나중에 자기가 한 일이 아니라고 한다.","누군지 확인하면 인증, 행동을 추적하면 책임추적성, 발뺌을 막으면 부인방지다.","인증은 신분증, 추적은 발자국, 부인방지는 서명 한 장."],
  "sq01-3": ["인쇄한 명단을 복도에 두고 가도 정보가 샌다.","정보보호는 종이와 사람도 다룬다. 규정은 관리적, 잠금장치는 물리적, 암호화는 기술적 대책이다.","규정집은 관리, 자물쇠는 물리, 암호는 기술."],
  "sq01-4": ["통화를 듣기만 한 사람과 녹음한 주문을 다시 보낸 사람을 구분하자.","엿듣기와 통신량 분석은 소극적 공격이다. 내용을 그대로 다시 보내도 재전송은 적극적 공격이다.","귀만 대면 소극, 다시 틀면 적극."],
  "sq01-5": ["국제 표준 X.800의 다섯 서비스에 가용성이 들어갈까?","인증, 접근통제, 기밀성, 무결성, 부인방지가 다섯 범주다. 보안의 기본 목표 세 가지와 구분한다.","인증하고 접근해, 기밀과 무결 지켜, 부인은 금지!"],
  "sq01-6": ["편지를 숨기고 싶은 목적과 암호로 바꾸는 행동을 나눠 보자.","기밀성은 제공할 서비스, 암호화는 구현 수단이다. 전자서명처럼 여러 서비스에 쓰이는 수단도 있다.","기밀은 목적지, 암호화는 거기까지 탈 차."],
  "sq02-1": ["금고 설계도가 알려져도 열쇠 없이는 열기 어려워야 한다.","평문을 암호문으로 바꾸는 절차가 알고리즘이다. 케르크호프스 원칙에서는 키를 비밀로 지킨다.","자물쇠 설명서는 공개해도 열쇠는 주머니에."],
  "sq02-2": ["둘이 같은 열쇠를 복사해 쓸까, 공개용과 개인용을 한 쌍으로 만들까?","AES, DES, ARIA는 비밀키를 공유한다. RSA, ElGamal은 공개키와 개인키를 구별한다.","대칭은 열쇠 복사, 공개키는 짝꿍 열쇠."],
  "sq02-3": ["큰 동영상은 빠른 대칭키로 잠근다. 그 열쇠를 상대에게 어떻게 줄까?","받는 사람의 공개키로 대칭키를 감싸 보낸다. 대용량 처리 속도와 키 전달 문제를 함께 해결한다.","큰 짐은 대칭키로, 작은 키는 공개키로."],
  "sq02-4": ["사진 속에 편지를 숨기는 일과 사진에 구매자 번호를 심는 일은 목적이 다르다.","통신 자체를 감추면 스테가노그래피, 권리 표시라면 워터마킹, 유출자 추적이면 핑거프린팅이다.","편지 숨겨 스테가노, 도장 찍어 워터마크, 지문 남겨 핑거프린팅."],
  "sq02-5": ["가나다가 나다라가 되면 글자가 바뀌고 다가나가 되면 순서만 바뀐다.","치환은 기호를 대체하고 전치는 위치를 바꾼다. 순수 전치라면 각 글자의 개수가 그대로다.","치환은 옷 바꾸기, 전치는 자리 바꾸기."],
  "sq02-6": ["글자를 둘씩 묶어 표에서 찾는지, 여러 글자를 행렬로 계산하는지 보자.","두 글자와 정사각형 표는 플레이페어, 행렬 곱은 힐이다. 에니그마는 회전자가 움직여 대응이 달라진다.","플레이는 둘이, 힐은 행렬로, 에니그마는 빙글빙글."],
  "sq02-7": ["주사위 눈이 고르게 나와도 다음 눈을 알 수 있다면 키로 쓰기 어렵다.","균일성과 예측 불가능성은 다르다. 의사난수는 초기값과 알고리즘이 같으면 같은 수열을 재현한다.","같은 씨앗을 심으면 같은 난수 싹이 난다."],
  "sq02-8": ["평문과 암호문 한 쌍을 우연히 얻은 경우와 평문을 직접 정한 경우를 가르자.","전자는 기지 평문, 후자는 선택 평문이다. 복호화할 암호문을 골라 결과를 얻는 조건이면 선택 암호문이다.","이미 알면 기지, 내가 고르면 선택."],
  "sq02-9": ["암호식이 튼튼해도 장치의 소비 전력에서 정보가 샐 수 있다.","구현의 흔적을 보는 부채널과 수학적 공격을 구별한다. 양자 알고리즘 중 쇼어는 소인수분해, 그로버는 탐색과 연결한다.","옆에서 전력 보면 부채널, 수를 쪼개는 쇼어."],
  "sq03-1": ["네 사람이 둘씩 따로 비밀을 나누면 한 사람당 열쇠 셋이 필요하다.","4×3에서 같은 쌍을 두 번 셌으니 2로 나눠 6개다. n명이 쌍마다 다른 키를 쓰면 n(n−1)/2개다.","악수는 두 손이 만나도 한 번이라 둘로 나눈다."],
  "sq03-2": ["DES의 키가 64비트라는 말과 56비트라는 말은 왜 함께 나올까?","64비트 중 패리티 8비트를 빼면 실제 키는 56비트다. 데이터 블록은 64비트이고 16라운드로 처리한다.","데스는 육사 출신, 여덟 빼서 오륙, 열여섯 바퀴."],
  "sq03-3": ["DES를 두 번 걸면 안전성도 키 길이만큼 그대로 늘어날까?","중간 일치 공격 때문에 단순히 두 배로 계산할 수 없다. 3DES의 EDE 순서는 암호화, 복호화, 암호화다.","세 번 잠그는 손놀림은 잠가, 풀어, 잠가."],
  "sq03-4": ["AES-256으로 바꾸면 한 덩어리도 256비트가 될까?","AES로 선정된 라인달의 표준 블록은 128비트다. 키 128, 192, 256비트에 따라 10, 12, 14라운드를 돈다.","블록은 128에 고정, 키가 64씩 클 때 두 바퀴씩 더!"],
  "sq03-5": ["AES가 바이트를 바꾸고 행을 밀고 열을 섞은 뒤 라운드 키를 더한다.","마지막 라운드에서는 열을 섞는 MixColumns만 빠진다. AddRoundKey의 덧셈은 XOR이다.","마지막 춤엔 열을 섞지 마, 믹스만 쉰다."],
  "sq03-6": ["같은 그림 조각을 같은 키로 따로 잠그면 반복 무늬가 드러난다.","ECB는 블록마다 독립적이다. CBC는 직전 암호문과 평문을 XOR한 뒤 잠그며 첫 블록에는 초기값을 쓴다.","ECB는 각자, CBC의 C는 앞 암호문과 체인."],
  "sq03-7": ["평문과 XOR할 숫자열을 만들 때 다음 입력으로 무엇을 돌려보낼까?","CFB는 암호문, OFB는 암호기의 출력, CTR은 카운터 값을 쓴다. CTR은 순서를 기다리지 않고 병렬 계산할 수 있다.","C는 암호문, O는 출력, 카운터는 각자 번호표."],
  "sq03-8": ["전송 중 암호문 한 비트가 뒤집혔다. 복호화한 다음 블록도 틀릴까?","CBC는 해당 블록이 깨지고 다음 블록의 같은 자리도 뒤집힌다. CTR, OFB에서는 그 자리만 바뀐다.","CBC는 이번 장 와장창, 다음 장엔 같은 자리 콕."],
  "sq03-9": ["16바이트씩 묶어 변환하는 방식과 연속된 키 흐름을 섞는 방식을 구분하자.","AES는 블록 암호, ChaCha20은 스트림 암호다. AES도 CTR 모드로 쓰면 스트림처럼 처리할 수 있다.","블록은 각설탕, 스트림은 흐르는 설탕물."],
  "sq03-10": ["알고리즘 이름에서 개발국을 묻는다면 먼저 국내 세 가지를 묶자.","SEED, ARIA, LEA는 국내 블록 암호다. 일본의 Camellia, 벨기에에서 개발한 Rijndael과 가른다.","국산 씨앗 SEED를 심고 아리아를 부르는 레아."],
  "sq04-1": ["100명이 서로 다른 키를 모두 나눠 가지면 4,950개다. 가운데 센터를 두면?","각자 키 분배 센터(KDC)와 장기키 하나만 공유한다. 장기키는 100개로 줄지만 센터를 신뢰해야 한다.","열쇠 꾸러미 대신 각자 센터 열쇠 딱 하나."],
  "sq04-2": ["두 사람이 비밀 숫자를 직접 보내지 않고 같은 값을 계산한다.","디피–헬먼은 공개값을 교환하는 키 합의다. 상대 신원은 별도로 인증해야 한다.","디피와 헬먼, 비밀은 합의해도 얼굴은 모른다."],
  "sq04-3": ["받을 사람이 자물쇠를 공개해 두면 누구나 편지를 잠글 수 있다.","공개키는 나눠 줘도 개인키는 소유자만 보관한다. 공개키 연산은 보통 대칭키 연산보다 느리다.","받을 자물쇠는 밖에, 여는 열쇠는 안에."],
  "sq04-4": ["민수가 지수에게 비밀 편지를 보내면서 자신이 썼다는 증거도 남긴다.","비밀용 암호화는 지수의 공개키, 서명은 민수의 개인키다. 검증할 때는 민수의 공개키를 쓴다.","남몰래는 남의 공개키, 내 사인은 내 개인키."],
  "sq04-5": ["작은 RSA 예로 3과 11을 곱하면 n은 33, φ(n)은 2×10=20이다.","20과 서로소인 공개 지수 3을 고른다. 3×7을 20으로 나눈 나머지가 1이므로 개인 지수는 7이다.","삼칠은 이십일, 스무 칸 돌고 딱 한 칸!"],
  "sq04-6": ["시계처럼 한 바퀴 돌고 남은 값만 보면 3×7도 1이 된다.","20을 법으로 하면 21 mod 20=1이다. 이런 곱셈 역원은 원래 수와 20이 서로소일 때만 있다.","역원 짝꿍은 곱해 한 바퀴 돌고 1에서 만난다."],
  "sq04-7": ["큰 수를 두 소수로 쪼개는 문제와 지수 자리에 숨은 수를 찾는 문제를 구별하자.","RSA는 소인수분해, 디피–헬먼과 ElGamal은 이산로그, ECC는 타원곡선 위의 이산로그와 연결된다.","RSA는 곱을 쪼개고 디피는 지수를 찾는다."],
  "sq04-8": ["전자봉투를 열 때는 본문보다 열쇠부터 꺼낸다.","수신자의 개인키로 세션키를 복원하고 그 대칭키로 본문을 푼다. 송신자 확인에는 별도 서명이 필요하다.","세션키는 수신자 공개키로 잠그고 수신자 개인키로 연다."],
  "sq05-1": ["큰 파일을 받았을 때 짧은 지문 하나로 원본과 비교할 수 있다.","해시는 입력 길이가 달라도 정해진 길이의 요약값을 만든다. 비교 기준인 원본 해시도 믿을 수 있어야 한다.","해시는 파일의 지문, 지문만 보고 사람을 만들 순 없다."],
  "sq05-2": ["같은 지문을 가진 파일 둘을 찾을 때 원본이 미리 정해졌을까?","고정된 원본의 짝을 찾으면 제2역상, 아무 쌍이나 찾으면 충돌이다. 해시값만 주고 입력을 찾으면 역상이다.","원본 지정은 제2역상, 아무 쌍 충돌은 자유 짝짓기."],
  "sq05-3": ["SHA-256으로 1GB 파일을 요약하면 결과는 몇 바이트일까?","256은 출력 비트 수다. 8로 나누면 32바이트다. SHA-256이 입력을 처리하는 블록은 512비트다.","SHA 숫자는 출구 폭, 바이트로 나가려면 8로 나눠."],
  "sq05-4": ["스펀지가 물을 흡수했다가 내놓듯 데이터를 받아 출력을 짜낸다.","SHA-3의 바탕은 Keccak의 스펀지 구조다. 출력 길이를 선택하는 SHAKE와 고정 길이 SHA3-256을 구별한다.","SHA 삼은 스펀지 삼켜 쭉 짠다."],
  "sq05-5": ["파일과 해시값을 함께 바꿔치기하면 단순 비교로는 알아채기 어렵다.","MAC은 공유 비밀키로 인증값을 만든다. 양쪽 모두 만들 수 있어서 제삼자에게 작성자를 증명하기는 어렵다.","둘 다 가진 도장으론 누가 찍었는지 못 가린다."],
  "sq05-6": ["메시지 끝이 블록에 딱 맞을 때와 모자랄 때 CMAC은 다른 키를 섞는다.","완전한 마지막 블록에는 K1, 빈 메시지나 불완전한 끝에는 패딩 후 K2다. HMAC은 블록 암호 대신 해시를 쓴다.","꽉 차면 한 방 K1, 덧대면 두 번째 K2."],
  "sq06-1": ["서명된 계약서에서 금액 한 자리만 바꿔도 검증에 실패한다.","보낸 사람이 개인키로 서명하고 받는 사람은 보낸 사람의 공개키로 문서와 서명을 함께 검증한다.","사인은 내 손으로, 확인은 모두가."],
  "sq06-2": ["게시판에 공개된 공지에도 전자서명을 붙이는 이유는 뭘까?","누가 썼는지, 바뀌었는지 확인하고 부인을 막기 위해서다. 서명만으로 본문이 숨겨지지는 않는다.","서명은 투명한 도장, 찍은 이는 보여도 내용은 안 가린다."],
  "sq06-3": ["전자서명 표준의 이름과 실제 서명 계산법을 나눠 보자.","DSS는 표준 이름이고 DSA는 서명 알고리즘이다. ECDSA는 타원곡선을 쓴다.","S는 표준, A는 알고리즘, EC는 타원곡선."],
  "sq06-4": ["봉투 안의 내용을 보여 주지 않고 겉에서 도장을 받는 상황을 떠올리자.","내용을 숨기면 은닉 서명, 권한을 위임하면 대리 서명, 여러 명이 함께 서명하면 다중 서명이다.","가리면 은닉, 맡기면 대리, 여럿이면 다중."],
  "sq06-5": ["공개키에 이름표를 붙이고 믿을 만한 기관이 그 둘의 관계를 보증한다.","X.509 인증서의 주체는 키 주인, 발급자는 보증 기관이다. 주체의 공개키가 들어가며 개인키는 빠진다.","인증서는 공개키 신분증, 개인키는 집에 둬."],
  "sq06-6": ["인증서를 신청할 때 신분증을 확인하는 창구와 실제 발급처가 다를 수 있다.","등록 기관 RA는 신원을 확인하고 인증 기관 CA는 인증서에 서명해 발급한다. 저장소는 조회를 돕는다.","RA는 등록하러 와라, CA는 인증서 받아 가세!"],
  "sq06-7": ["유효기간이 남은 인증서도 키가 유출되면 폐지될 수 있다.","폐지 목록을 내려받아 대조하면 CRL, 특정 인증서의 상태를 온라인으로 물으면 OCSP다.","목록은 리스트 L, 한 건씩 온라인 O."],
  "sq06-8": ["처음 보는 사이트의 인증서를 왜 믿을 수 있을까?","서명 관계를 따라 중간 인증 기관에서 신뢰하는 루트까지 잇는다. 유효기간과 폐지 여부도 따로 확인한다.","가지의 서명을 따라 신뢰의 뿌리까지."],
  "sq06-9": ["전자문서에 붙인 정보가 서명자와 그 사람의 서명 의사를 나타낸다.","전자서명법 문제에서는 전자적 형태라는 이유만으로 효력을 부인할 수 있는지와 서명자를 식별하는 기능을 구별한다.","전자라서 퇴짜? 누가 어떤 뜻으로 서명했는지 보자."],
  "sq06-10": ["전자서명을 쓰는 개인과 인증 서비스를 운영하는 사업자 중 누가 평가받을까?","운영기준 준수 여부를 보는 대상은 전자서명인증사업자다. 준수 여부를 평가하는 절차와 인정하는 절차를 나눈다.","인증 사업자 성적표를 매겨 평가, 확인 도장 찍어 인정."],
  "sq07-1": ["아이디를 쓰면 누구인지 주장하고 비밀번호를 넣으면 그 주장을 증명한다.","앞은 식별, 뒤는 인증이다. 비밀번호와 PIN은 둘 다 지식 요소여서 두 종류의 요소를 쓴 셈이 아니다.","머릿속은 지식, 주머니는 소지, 몸에 붙으면 생체."],
  "sq07-2": ["같은 비밀번호를 고른 두 사람의 저장값이 서로 다르다.","사용자마다 다른 솔트를 섞어 해시한 결과다. 솔트는 미리 계산한 표의 재사용을 어렵게 한다.","같은 비번도 소금을 따로 치면 해시 맛이 달라!"],
  "sq07-3": ["어제 쓴 번호를 오늘 그대로 제출해도 통하지 않게 하려면?","OTP는 시간이나 횟수에 따라 인증값을 바꾼다. 질의응답 방식은 새 난수를 보내 예전 응답의 재사용을 막는다.","오직 딱 한 번, OTP!"],
  "sq07-4": ["지문 인식기가 남을 들여보냈을까, 주인을 돌려보냈을까?","남을 받아들이면 FAR, 본인을 거절하면 FRR이다. 통과 기준을 엄격하게 하면 보통 FAR은 내려가고 FRR은 올라간다.","FAR은 남을 받아, FRR은 나를 막아."],
  "sq07-5": ["메일에 로그인하니 전자결재도 열린다. 그래도 팀장만 결재할 수 있다.","한 번의 인증을 여러 서비스가 쓰면 SSO다. 권한은 따로 정하며 인증이 뚫리면 여러 서비스가 함께 위험해진다.","로그인은 한 번에 쓱, 결재까지 쓱? 권한은 따로!"],
  "sq07-6": ["매번 서버에 비밀번호를 보여 주는 대신 신뢰하는 기관이 발행한 표를 낸다.","커버로스는 대칭키와 티켓을 쓴다. 키 분배 센터에 인증 서버 AS와 티켓 발급 서버 TGS가 있다.","티켓 창구 둘, AS가 신분 보고 TGS가 행선지 본다."],
  "sq07-7": ["놀이공원에서 교환권을 한 번 받고, 탈 기구마다 탑승권을 받는다.","AS에서 받은 TGT를 TGS에 제시한다. 거기서 받은 서비스 티켓을 최종 서버에 낸다.","AS에서 교환권, TGS에서 탑승권, 기구 입구에서 확인."],
  "sq08-1": ["직원이 인사 파일을 읽는 문장에서 누가, 무엇을, 어떻게 하는지 찾자.","직원은 주체, 파일은 객체, 읽기는 접근 방식이다. 신원 확인 뒤 허용할 행동을 정하는 단계가 인가다.","누가 무엇을 어떻게? 주체, 객체, 권한."],
  "sq08-2": ["장부를 읽을 수 있는 지훈이도 친구에게 읽기 권한을 줄 수 있을까?","읽기와 권한 부여는 별개다. 임의적 접근제어(DAC)는 파일 소유자에게 공유 범위를 정할 재량을 준다. 파일별 권한 목록은 ACL, 사람별로 모으면 능력 리스트다.","문에 붙인 명단은 ACL, 손에 든 출입증은 능력 리스트."],
  "sq08-3": ["문서 주인이 허락했는데도 보안 등급이 모자라 열리지 않는다.","중앙의 등급과 규칙이 우선하는 강제적 접근통제(MAC)다. 소유자 재량을 중시하는 DAC와 가른다.","DAC는 소유자의 재량, MAC은 조직의 등급 규칙."],
  "sq08-4": ["인사팀으로 옮기자 급여 조회 권한이 생겼다. 야간에는 여전히 조회할 수 없다.","직무에 권한을 묶으면 RBAC, 시간, 장소 등 여러 속성을 조건으로 판단하면 ABAC다.","직함을 보면 역할, 시간까지 보면 속성."],
  "sq08-5": ["비밀이 아래 등급으로 흘러가지 않게 하려면 어느 방향을 막을까?","벨–라파둘라는 상위 문서 읽기와 하위 문서 쓰기를 막는다. 낮은 곳으로 비밀을 복사할 통로를 끊는다.","벨은 비밀 지킴이, 위는 못 보고 아래는 못 쓴다."],
  "sq08-6": ["낮은 신뢰도의 자료가 높은 신뢰도의 장부를 오염시키는 상황을 떠올리자.","엄격한 비바 모델은 하위 등급 읽기와 위 쓰기를 금지한다. 기밀성을 지키는 벨–라파둘라와 방향이 반대다.","비바는 깨끗한 윗물 지킴이, 아래 물 마시지 말고 위에 붓지 마."],
  "sq08-7": ["한 회사의 비밀을 본 자문가가 경쟁사의 비밀도 열람하려 한다.","과거 접근 이력으로 이해충돌을 막으면 만리장성 모델이다. 승인된 거래 절차와 직무 분리는 클라크–윌슨이다.","경쟁사 사이엔 만리장성, 장부 절차는 클라크–윌슨."],
  "sq09-1": ["집에서 회사망에 접속할 때 공용 인터넷 위에 사적인 통로를 만든다.","VPN은 가상 사설망이다. 계층을 묻는다면 L2TP는 2계층, IPsec은 IP 계층, TLS는 보통 TCP 위다.","2층 L2TP, 3층 IPsec, TCP 위엔 TLS."],
  "sq09-2": ["IP 패킷에 보안 기능을 붙인다. 내용을 감출지, 바뀌었는지만 확인할지 고른다.","IPsec의 AH는 인증과 무결성을 제공한다. 암호화가 필요하면 ESP를 살핀다.","AH는 확인 도장, ESP는 가리는 봉투도 된다."],
  "sq09-3": ["주소처럼 보이는 숫자와 순서를 세는 숫자가 헤더에 함께 있다.","SPI는 적용할 보안 연관을 찾는 값, 순서 번호는 재전송을 판별하는 값이다. AH는 변경되지 않는 IP 헤더 필드도 보호한다.","SPI는 약속 번호, 순서 번호는 재탕 검사."],
  "sq09-4": ["원래 봉투 전체를 새 봉투에 넣으면 바깥에는 새 주소가 필요하다.","터널 모드는 기존 IP 패킷 전체를 감싼다. 전송 모드는 기존 IP 헤더를 유지하고 주로 그 뒤를 보호한다.","터널엔 봉투째, 전송은 겉주소 그대로."],
  "sq09-5": ["두 지점이 서로 안전하게 통신하려면 방향별로 약속이 필요하다.","IPsec의 보안 연관 SA는 단방향이다. 양방향에는 최소 둘이 필요하며 IKE로 키와 조건을 협상한다.","SA는 일방통행, 왕복엔 두 길."],
  "sq09-6": ["브라우저와 서버가 먼저 보호 방법을 정하고 나서 내용을 주고받는다.","TLS에서 조건을 협상하는 것은 Handshake, 데이터를 단위별로 보호하는 것은 Record, 오류를 알리는 것은 Alert다.","악수로 약속하고 레코드로 보내고 알림으로 경고!"],
  "sq09-7": ["중간에서 주문 금액을 읽거나 바꾸지 못하도록 전송 단위를 보호한다.","기밀성은 내용을 감추고 무결성은 변경을 알아낸다. TLS의 인증 암호는 두 기능을 함께 제공한다.","엿보기는 기밀, 고쳐 쓰기는 무결로 막자."],
  "sq09-8": ["주소창에 HTTPS가 보여도 그 가게가 정직하다는 보장은 없다.","HTTPS는 HTTP를 TLS로 보호한다. TLS 1.3에서는 기존 RSA 키 전송이 빠졌지만 RSA 서명은 쓰일 수 있다.","자물쇠는 통신로 보증, 가게 인품은 별개."],
  "sq09-9": ["원격 서버에 접속할 때 서버를 확인하고 사용자를 확인한 뒤 작업 창을 연다.","SSH 전송 계층은 서버 인증과 암호화, 사용자 인증 계층은 로그인, 연결 계층은 여러 채널을 맡는다.","서버부터 확인, 나를 확인, 채널을 활짝."],
  "sq10-1": ["메일 내용이 비밀인지와 실제 그 사람이 보냈는지는 다른 질문이다.","수신자용 암호화로 내용을 숨기고 발신자 서명으로 출처와 변경 여부를 확인한다. PGP와 S/MIME 모두 지원한다.","수신자 열쇠로 숨기고 발신자 서명으로 밝힌다."],
  "sq10-2": ["메일을 보내는 길과 받은편지함을 읽는 길을 나눠 보자.","SMTP에서 MAIL FROM은 발신자, RCPT TO는 수신자, DATA는 본문 전송을 시작한다. 수신함 조회는 POP3, IMAP이다.","보내는 SMTP, 받는 POP, 맞춰 보는 IMAP."],
  "sq10-3": ["PGP로 서명과 암호화를 함께 한다. 읽을 수 있는 원문에 먼저 서명한다.","보통 서명 후 압축하고 세션키로 암호화한다. 마지막 Radix-64는 메일로 옮기기 위한 문자 변환이다.","사인하고 꾹 눌러 잠그고 글자로 포장!"],
  "sq10-4": ["첨부 파일의 출처를 확인할지 수신자만 열게 할지 정한다.","S/MIME의 SignedData는 서명 검증용이다. EnvelopedData는 암호문과 수신자용으로 보호한 키를 담는다.","사인한 건 Signed, 봉투에 넣은 건 Enveloped."],
  "sq10-5": ["카페 이름과 같은 와이파이가 둘 보인다. 이름만으로 진짜를 구분할 수 있을까?","SSID는 망 이름이다. 같은 이름의 가짜 AP도 가능해 이름 숨김만으로는 인증을 대신할 수 없다.","간판은 복제된다. 와이파이 이름도 간판!"],
  "sq10-6": ["무선랜 보안에서 WPA2와 WPA3의 대표 단서는 어떻게 다를까?","WEP은 RC4, 초기 WPA는 TKIP를 썼다. WPA2의 대표 암호 방식은 AES 기반 CCMP다. WPA3 개인용에서 SAE는 비밀번호 인증에 쓰인다.","WPA2의 AES에서 끝의 S를 앞으로 옮겨 WPA3의 SAE!"],
  "sq10-7": ["회사 와이파이에서는 단말과 인증 서버 사이에서 AP가 출입을 관리한다.","802.1X에서 단말은 요청자, AP는 인증자다. 인증 뒤 4단계 핸드셰이크에서 통신에 쓸 키를 만든다.","문 앞 AP는 경비, 안쪽 서버가 신원 심사."],
  "sq10-8": ["블루투스에서 낯선 메시지가 온 것과 연락처가 빠져나간 것은 다르다.","메시지를 보내면 블루재킹, 정보를 빼내면 블루스나핑, 기기를 원격 조종하면 블루버깅이다.","재킹은 쪽지, 스나핑은 슬쩍, 버깅은 조종."],
  "sq11-1": ["같은 망에서 다른 사람의 통신을 몰래 듣는 일을 스니핑이라 한다.","무차별 모드는 자기 주소가 아닌 프레임도 받아들인다. 암호화하면 패킷이 보여도 본문 노출을 줄일 수 있다.","스니핑은 킁킁 맡기, 암호화하면 냄새만 남는다."],
  "sq11-2": ["집 주소와 실제 문패의 연결이 틀렸다면 엉뚱한 집으로 배달된다.","IP와 MAC 주소의 대응을 속이면 ARP 스푸핑이다. 패킷의 출발지 IP를 위조하는 IP 스푸핑과 가른다.","ARP는 IP 옆 문패, IP 위조는 보낸 주소 거짓말."],
  "sq11-3": ["사이트 이름은 맞게 썼는데 다른 주소로 연결됐다. 어디가 바뀌었을까?","이름과 IP의 대응을 속이면 DNS 위조, 패킷이 따라갈 길을 바꾸면 경로 조작이다.","DNS는 주소록, 라우팅은 이정표."],
  "sq11-4": ["도서관 자리를 전부 점유해 다른 사람이 못 쓰게 했다.","자료가 그대로여도 서비스를 쓸 수 없으면 가용성 침해다. 서비스 거부는 DoS, 여러 곳에서 분산되면 DDoS다.","문이 멀쩡해도 못 들어가면 가용성 꽝."],
  "sq11-5": ["서버에 연결을 기다리는 기록이 쌓여 정상 요청을 받지 못한다.","미완성 TCP 연결이 단서면 SYN 플러딩이다. 대역폭이 소진된 경우와 서버의 연결 자원이 소진된 경우를 가른다.","SYN만 잔뜩, 대기석이 만석!"],
  "sq11-6": ["패킷 수보다 모양이 이상하다는 단서에 주목하자.","재조립 크기 초과는 죽음의 핑, 조각 위치의 겹침은 티어드롭, 출발지와 목적지 일치는 LAND의 특징이다.","핑은 너무 커, 티어는 겹쳐, 랜드는 출발과 도착이 한 땅."],
  "sq11-7": ["망 사용량이 적어도 웹 서버의 일할 자리가 모두 찰 수 있다.","느린 HTTP 공격은 연결 자원을 오래 점유한다. 여러 감염 기기가 동원되면 그 기기 집단을 봇넷이라 한다.","느릿느릿 자리 차지, 떼로 모인 봇은 봇넷."],
  "sq11-8": ["남이 로그인해 둔 상태를 이어받는 경우와 두 사람 사이에서 대화를 중계하는 경우를 구분하자.","기존 연결을 빼앗으면 세션 하이재킹, 양쪽의 상대인 척 끼어들면 중간자 공격이다.","하이재킹은 자리 빼앗기, 중간자는 사이 끼기."],
  "sq11-9": ["검사 결과에 응답이 없다고 적혀 있다. 이것만으로 포트가 닫혔다고 할 수 있을까?","필터링이나 전송 중 유실도 가능하다. 열림, 닫힘은 서비스 상태이고 필터링은 관찰이 제한된 상태다.","침묵만으론 빈집인지 방음벽인지 모른다."],
  "sq11-10": ["IP가 건물 주소라면 포트는 건물 안에서 서비스를 구별하는 번호다.","대표 번호는 SSH 22, DNS 53, HTTP 80, HTTPS 443이다. Nmap은 포트 상태, Wireshark는 패킷 분석과 연결한다.","보안 셸은 쌍둥이 22, 주소록 53, 웹은 80과 443."],
  "sq12-1": ["다른 망의 서버에 보낸 데이터가 그 서버의 특정 프로그램까지 도착한다.","한 구간의 전달에는 MAC 주소, 망 사이 경로에는 IP 주소, 프로그램 구분에는 포트 번호가 쓰인다.","MAC은 한 구간, IP는 목적지, 포트는 담당자."],
  "sq12-2": ["라우터를 지날 때마다 숫자 하나가 줄어 패킷이 끝없이 도는 것을 막는다.","IPv4의 TTL, IPv6의 Hop Limit이다. 주소 길이도 각각 32비트와 128비트로 다르다.","4에서 6으로, 주소는 32에서 네 배 128."],
  "sq12-3": ["TCP에서 다음에 101번 바이트를 달라는 답장이 왔다.","ACK 번호 101은 100번까지 연속으로 받았다는 뜻이다. 연결을 맺을 때는 SYN, SYN+ACK, ACK 순서다.","답장 번호는 받은 끝이 아니라 다음 차례!"],
  "sq12-4": ["같은 망에서 목적지 IPv4 주소만 아는데 프레임은 어디로 보낼까?","ARP로 MAC 주소를 알아낸다. 오류, 상태 통지는 ICMP, 그룹 가입 관리는 IGMP, 장비 관리는 SNMP다.","주소 찾는 ARP, 오류 알리는 ICMP, 그룹 챙기는 IGMP."],
  "sq12-5": ["목적지까지 닿는지와 도중에 어디를 거치는지는 다른 질문이다.","도달 여부와 왕복 시간은 ping, 경유지는 traceroute, 도메인 주소 조회는 nslookup과 연결한다.","핑은 갔다 왔니, 트레이스는 어디 거쳤니?"],
  "sq12-6": ["출입구의 방화벽은 출입구를 지나지 않는 내부 통신을 볼 수 없다.","방화벽은 통과하는 트래픽에 정책을 적용한다. 허용된 통신이라고 내용까지 안전한 것은 아니다.","대문 지키는 방화벽, 뒷문은 못 본다."],
  "sq12-7": ["답장이 원래 요청과 한 쌍인지 방화벽이 기억한다.","헤더만 건별로 보면 패킷 필터링, 연결 기록까지 보면 상태 기반 검사, 대신 연결하면 프록시다.","겉만 보면 필터, 기억하면 상태, 대신 가면 프록시."],
  "sq12-8": ["외부에 공개할 홈페이지를 직원용 데이터베이스와 같은 망에 두지 않는다.","외부망과 내부망 사이의 분리 구역이 DMZ다. 공개 서버에서 내부로 가는 통신도 따로 제한한다.","외부 손님은 현관 DMZ까지만."],
  "sq12-9": ["수상한 파일 변경과 여러 장비 간의 통신 이상은 관찰할 곳이 다르다.","한 호스트의 파일, 로그는 HIDS, 망을 지나는 패킷은 NIDS가 살핀다. 암호문 내부는 망에서 보기 어렵다.","호스트 일기는 H, 네트워크 길목은 N."],
  "sq12-10": ["알려진 수법을 찾을까, 평소와 다른 행동을 찾을까?","서명 기반은 기존 패턴과 대조하고 이상 기반은 정상 기준에서 벗어났는지 본다. 정상 행동에 울린 경보는 오탐이다.","서명은 수배 전단, 이상 탐지는 평소와 비교."],
  "sq12-11": ["실제 업무가 없는 가짜 서버에 누군가 접속했다. 그 자체가 관찰할 단서다.","유인용 시스템은 허니팟, 이런 시스템을 망으로 구성하면 허니넷이다. 실제 업무망과 격리해 피해 확산을 줄인다.","꿀단지 하나는 허니팟, 꿀단지 마을은 허니넷."],
  "sq12-12": ["수상한 통신을 보고 알리는 것과 통신 도중 끊는 것을 구별하자.","IDS는 탐지, 경보가 중심이다. 인라인 IPS는 통신 경로에서 직접 막을 수 있어 오탐 시 정상 통신도 끊길 수 있다.","IDS는 경보음, IPS는 차단봉."],
  "sq12-13": ["회사에 들어오는 기기, 밖으로 나가는 문서, 여러 장비의 로그를 따로 보자.","접속 자격은 NAC, 정보 유출 방지는 DLP, 로그 수집과 연관 분석은 SIEM이 맡는다.","NAC는 입장, DLP는 반출, SIEM은 기록 종합."],
  "sq12-14": ["FTP로 로그인은 됐는데 파일 목록을 받을 수 없다. 두 연결이 따로 있기 때문이다.","명령은 보통 TCP 21번을 쓴다. 데이터 연결은 능동 모드에서 서버가, 수동 모드에서 클라이언트가 시작한다.","능동은 서버가 움직이고 수동은 서버가 기다린다."],
  "sq13-1": ["내용을 못 읽어도 언제 누구와 얼마나 통신했는지 볼 수 있다.","통신량 분석도 소극적 공격이다. 메시지를 넣거나 바꾸거나 서비스를 방해하면 적극적 공격이다.","몰래 세면 소극, 하나라도 손대면 적극."],
  "sq13-2": ["사건 기록에서 사전 조사와 실제 침입, 침입 뒤의 행동을 나눠 보자.","정보 수집 단계와 접근 권한을 얻은 단계는 다르다. 이미 들어온 뒤 더 큰 권한을 얻으면 권한 상승이다.","문밖은 조사, 문안은 접근, 더 높은 층은 권한 상승."],
  "sq13-3": ["한 조직을 오랫동안 노렸다는 말과 패치가 나오기 전에 당했다는 말은 기준이 다르다.","특정 표적과 지속성은 APT, 대응할 틈이 없었던 취약점 악용은 제로데이다.","표적 하나 오래 붙는 APT, 패치할 틈 영일인 제로데이."],
  "sq13-4": ["상사라고 전화해 급하다며 인증번호를 달라고 한다.","사람의 신뢰와 조급함을 이용하는 사회공학이다. 상대가 알려 준 번호 대신 기존 연락처로 확인한다.","다급한 상사 전화, 사람 마음이 공격 대상."],
  "sq13-5": ["가짜 링크를 눌렀을까, 정확히 입력해도 가짜 사이트가 떴을까?","미끼로 유인하면 피싱, 주소 대응을 조작해 돌리면 파밍, 정상 무선 접속점을 흉내 내면 이블 트윈이다.","낚싯줄에 걸리면 피싱, 주소판이 바뀌면 파밍."],
  "sq13-6": ["다른 파일에 붙어 퍼질까, 독립해서 스스로 퍼질까?","숙주에 붙는 것은 바이러스, 독립적으로 전파하는 것은 웜이다. 정상 프로그램으로 위장하면 트로이 목마다.","바이러스는 얹혀 살고 웜은 혼자 기어간다."],
  "sq13-7": ["문서의 자동 실행 기능에 붙는 것과 자신을 들키지 않게 바꾸는 것은 분류 기준이 다르다.","문서 매크로, 부트 영역은 감염 위치다. 감염 흔적을 숨기면 은폐형, 복제 때 표현을 바꾸면 다형성이다.","어디 붙나 매크로, 어떻게 숨나 은폐, 변신."],
  "sq13-8": ["파일을 못 열게 하고 돈을 요구하는 경우와 입력한 글자를 몰래 모으는 경우를 가르자.","금전을 요구하면 랜섬웨어, 사용자 정보를 수집하면 스파이웨어다. 키 입력 기록기는 키로거다.","랜섬은 몸값, 스파이는 정보, 키로거는 키보드."],
  "sq13-9": ["문을 몰래 열어 둔 상태와 여러 기기가 한꺼번에 명령을 받는 상태를 구별하자.","정상 인증 절차를 우회하는 통로는 백도어다. 원격 명령에 따르는 기기는 봇, 그 집단은 봇넷이다.","뒷문은 백도어, 줄 세운 봇은 봇넷."],
  "sq13-10": ["특정 날짜에 작동할 수도 있고 다른 악성 프로그램을 설치하는 역할만 할 수도 있다.","조건을 기다리면 논리 폭탄, 내장 파일을 풀어 놓으면 드로퍼, 외부에서 받아 오면 다운로더다.","조건 오면 쾅, 안에서 툭 드로퍼, 밖에서 쭉 다운로더."],
  "sq13-11": ["파일을 실행하지 않고 구조를 읽을까, 격리 환경에서 동작을 관찰할까?","앞은 정적 분석, 뒤는 동적 분석이다. 디스어셈블러는 명령을 읽게 해 주고 디버거는 실행 상태를 보여 준다.","멈춰서 읽는 정적, 움직임을 보는 동적."],
  "sq14-1": ["열 칸짜리 메모리에 열한 번째 값을 쓰면 옆 칸의 정보까지 달라질 수 있다.","경계를 넘는 쓰기가 버퍼 오버플로다. 함수 호출 스택에는 지역 변수와 돌아갈 위치 등이 놓인다.","컵 넘친 물이 옆칸을 적신다, 버퍼 오버플로."],
  "sq14-2": ["경계에 표시를 둘까, 실행을 막을까, 위치를 바꿀까?","카나리는 값의 변화를 검사하고 DEP는 데이터 영역의 실행을 제한한다. ASLR은 주소 배치를 무작위로 바꾼다.","카나리 울고, DEP 막고, ASLR 이사 간다."],
  "sq14-3": ["파일을 검사했을 때와 실제 사용할 때 대상이 달라졌다.","검사와 사용 사이의 경쟁은 TOCTOU다. 입력을 출력 형식 지시로 해석하면 포맷 스트링 취약점이다.","검사 때와 사용 때, 그 틈이 위험해."],
  "sq14-4": ["메모 앱을 설치했다고 은행 앱의 저장 공간까지 볼 수는 없다.","샌드박스는 앱을 격리한다. 코드 서명은 배포자와 변경 여부를, 권한 체계는 카메라 같은 자원 사용을 다룬다.","모래놀이는 내 상자 안에서만, 샌드박스."],
  "sq14-5": ["인쇄 프로그램에 문서 삭제 권한까지 줄 필요는 없다.","꼭 필요한 권한만 주면 최소 권한, 허용 근거가 없을 때 거절하면 기본 거부, 접근할 때마다 확인하면 완전한 중재다.","딱 필요한 만큼, 허락 없으면 잠금, 들어올 때마다 검사."],
  "sq14-6": ["보호할 자원으로 가는 모든 요청이 접근 검사를 거치게 한다.","참조 모니터는 우회할 수 없고 변조에 강하며 검증 가능해야 한다. 이를 구현한 핵심 부분이 보안 커널이다.","검문소는 못 돌아가고 못 뜯고 검사할 수 있게."],
  "sq14-7": ["윈도에서 계정을 지우고 같은 이름으로 만들어도 옛 권한이 돌아오지 않는다.","계정은 이름보다 SID로 구별한다. 로컬 계정 정보는 SAM, 보안 정책과 인증 처리는 LSA와 연결된다.","이름 갈아도 SID는 새 번호, SAM은 계정 장부."],
  "sq14-8": ["윈도 설정에서 현재 사용자만 바꿀지 컴퓨터 전체를 바꿀지 구별하자.","레지스트리의 HKCU는 현재 사용자, HKLM은 로컬 컴퓨터 설정이다. 키 아래에 이름과 값이 저장된다.","CU는 지금 사용자, LM은 이 컴퓨터."],
  "sq14-9": ["파일 이름을 바꿔도 내용이 그대로인 이유는 이름과 파일 정보가 분리되기 때문이다.","디렉터리는 이름을 아이노드 번호에 연결한다. 셸에서 별표는 여러 문자, 물음표는 한 문자에 대응한다.","이름은 주소록에, 속성은 아이노드에."],
  "sq14-10": ["지금 접속 중인 사람, 과거 접속자, 로그인 실패자를 따로 찾는다.","현재 세션은 utmp, 접속, 종료 이력은 wtmp, 실패 기록은 btmp, 계정별 마지막 접속은 lastlog다.","지금은 유, 왔던 건 더블유, 실패는 배드의 비."],
  "sq14-11": ["계정 목록을 읽을 수 있어도 비밀번호 해시까지 보여 줄 필요는 없다.","리눅스의 /etc/passwd 파일에는 계정명, 사용자 번호, 홈, 셸 등이 있고 보호된 /etc/shadow 파일에 비밀번호 해시와 만료 정보가 있다.","계정은 passwd에, 비밀은 그림자 shadow에."],
  "sq14-12": ["권한 754를 세 자리로 나누면 소유자 7, 그룹 5, 그 밖의 사람 4다.","읽기 4, 쓰기 2, 실행 1을 더한다. 5는 읽기와 실행이다. umask 022는 기본 파일 666을 644로 만든다.","읽고 쓰고 뛰어! 사, 이, 일 더하면 칠."],
  "sq14-13": ["공용 폴더에 파일을 만들 수 있어도 남의 파일은 함부로 지우지 못한다.","디렉터리의 스티키 비트가 삭제를 제한한다. 실행 파일의 SetUID와 SetGID는 각각 유효 사용자와 그룹에 관계한다.","끈끈한 스티키, 남의 파일은 바닥에 딱!"],
  "sq15-1": ["서버는 매 요청이 독립적인 HTTP에서 장바구니 주인을 어떻게 알아볼까?","응답의 Set-Cookie로 값을 저장시키고 브라우저는 조건이 맞는 다음 요청의 Cookie에 담아 보낸다.","서버가 세트해 주면 브라우저가 쿠키를 돌려준다."],
  "sq15-2": ["웹 폴더에 첫 화면이 없을 때 파일 목록이 통째로 드러난다.","디렉터리 리스팅은 목록 노출이다. 허용한 폴더 밖의 파일까지 접근하는 경로 탐색과 구분한다.","폴더 안을 쫙 펼치면 목록, 밖으로 나가면 경로 이탈."],
  "sq15-3": ["웹 위험 순위에서 같은 A01이라도 연도가 다르면 뜻이 달라질 수 있다.","OWASP Top 10의 2017년 1위는 인젝션, 2021년 1위는 접근 권한 통제 실패다. 먼저 판을 확인한다.","17년엔 주입, 21년엔 출입 통제 실패."],
  "sq15-4": ["이름 검색창의 글자가 데이터베이스 명령의 일부로 해석되면 문제가 생긴다.","SQL 삽입을 막는 핵심은 명령 구조와 입력값의 분리다. 미리 준비한 문장에 매개변수로 값을 넘긴다.","명령은 틀에, 입력은 빈칸에 따로."],
  "sq15-5": ["게시판에 쓴 글이 다른 독자의 브라우저에서 프로그램처럼 실행된다.","XSS는 브라우저에서 실행된다. 게시물에 남으면 저장형, 요청에 담긴 값이 응답에 되돌아오면 반사형이다.","글에 남으면 저장, 요청 따라 튀면 반사."],
  "sq15-6": ["로그인한 사용자가 원하지 않은 변경 요청인데도 사이트는 로그인 쿠키를 받는다.","CSRF는 사이트가 사용자의 브라우저를 신뢰하는 점을 악용한다. 요청 전용 토큰으로 의도한 요청인지 확인한다.","내 쿠키로 남의 부탁? 요청 토큰부터 확인!"],
  "sq15-7": ["코드를 실행하기 전에도 찾을 수 있는 결함과 실제 실행 중 드러나는 결함이 있다.","소스 분석은 정적 점검, 실행 결과 관찰은 동적 점검이다. 약점의 종류를 분류하는 목록은 CWE다.","소스는 정지 사진, 실행은 동영상."],
  "sq15-8": ["상점에는 주문을, 결제 기관에는 결제 정보를 보여 주면서 같은 거래임을 증명한다.","SET의 이중 서명은 두 정보의 해시를 결합해 서명한다. 거래 당사자 둘이 각각 서명한다는 뜻이 아니다.","상점은 주문, 은행은 결제, 두 지문에 사인 한 번."],
  "sq15-9": ["급여표에서 이름만 보여 주고 수정은 허용하지 않으려 한다.","뷰로 노출 범위를 줄이고 GRANT로 권한을 주며 REVOKE로 회수한다. 다른 사람에게 다시 줄 권한은 별도다.","뷰는 창문, GRANT는 열쇠 주기, REVOKE는 회수."],
  "sq16-1": ["서버에는 중요한 자료가 있고 침수될 수 있는 지하실에 놓여 있다.","서버와 자료는 자산, 홍수는 위협, 방수 미비는 취약점이다. 피해 가능성과 크기를 함께 따지면 위험이다.","지킬 집은 자산, 큰비는 위협, 새는 지붕은 취약점."],
  "sq16-2": ["무엇을 지킬지도 정하지 않고 대책부터 고르면 우선순위가 엇갈린다.","범위와 자산을 정하고 위협, 취약점을 찾는다. 위험을 분석, 평가해 처리한 뒤 남은 위험을 확인한다.","무엇을 지켜, 뭐가 위험해, 어떻게 줄여, 얼마나 남아?"],
  "sq16-3": ["한 번에 500만 원을 잃는 사고가 평균 5년에 한 번 생긴다.","연간 기대 손실은 500만×1/5=100만 원이다. 금액으로 나타내면 정량, 상, 중, 하로 평가하면 정성 분석이다.","한 번 손해에 한 해 횟수를 곱해 연간 손해."],
  "sq16-4": ["모든 부서에 기본 대책을 적용하고 핵심 부서만 더 깊이 조사한다.","기준선과 상세 분석을 결합한 복합 접근법이다. 전문가의 경험과 판단에 크게 의존하면 비정형 접근법이다.","기본은 다 같이, 상세는 골라서, 둘이 합쳐 복합."],
  "sq16-5": ["위험한 업무를 접을까, 대비할까, 보험에 들까, 감당할까?","차례로 회피, 감소, 전가, 수용이다. 보험은 손실 부담을 옮겨도 사고 자체를 없애지는 않는다.","접어 회피, 줄여 감소, 넘겨 전가, 안고 수용."],
  "sq16-6": ["재해가 났을 때 빈 공간부터 준비된 곳과 즉시 대신 일할 수 있는 곳은 복구 시간이 다르다.","콜드에서 웜, 핫, 미러로 갈수록 대체로 준비 수준과 비용은 높아지고 복구 시간은 짧아진다.","찬방은 텅, 따뜻하면 일부, 뜨거우면 대기, 거울은 복제."],
  "sq16-7": ["두 시간 내 업무 재개, 직전 10분치 자료까지 손실 허용. 두 숫자의 방향을 보자.","복구까지 앞으로 걸릴 시간은 RTO, 과거 어느 시점까지 복구할지는 RPO다. 업무영향분석으로 우선순위를 정한다.","T는 복구까지 똑딱, P는 돌아갈 과거의 한 점."],
  "sq16-8": ["감염된 기기를 분리한 뒤 원인을 없애고 정상 업무로 돌려놓는다.","확산을 막는 격리, 원인 제거, 복구 순서다. 사고 대응팀은 증거와 대응 기록을 남기고 재발 방지 방안을 점검한다.","떼어 놓고 뿌리 뽑고 다시 살려, 격리, 제거, 복구."],
  "sq17-1": ["방화벽을 샀다는 사실과 조직이 보안을 계속 관리한다는 사실은 다르다.","정보보호 관리체계는 책임, 절차, 점검을 묶는다. ISO/IEC 27001은 요구사항, 27002는 통제 구현 지침이다.","끝이 1이면 요구 한 장, 2면 어떻게 할지 지침서."],
  "sq17-2": ["계획을 세워 시행하고 결과를 살펴 다음 계획을 고친다.","PDCA에서 점검은 Check, 점검 결과를 반영한 개선은 Act다. 실제 대책을 실행하면 Do다.","계획해, 해 봐, 확인해, 고쳐! 돌고 도는 PDCA."],
  "sq17-3": ["통제 개수가 114개와 93개로 다르게 보이면 표준의 연도부터 찾자.","ISO/IEC 27001 부속서 A의 2013년판은 14영역 114개, 2022년판은 4개 주제 93개다.","13년엔 열넷에 114, 22년엔 네 묶음 93."],
  "sq17-4": ["2022년판에서 출입문 잠금과 계정 잠금은 같은 주제일까?","출입문은 물리적, 계정 접근 제한은 기술적 통제다. 나머지 두 주제는 조직적 통제와 인적 통제다.","조직의 사람이 문을 잠그고 기술로 지킨다."],
  "sq17-5": ["예전 기출에는 정보보호와 개인정보 보호 인증이 따로 등장한다.","ISMS와 PIMS를 통합한 인증이 ISMS-P다. 끝에 붙은 P를 보면 개인정보 처리 과정까지 떠올리자.","PIMS의 P를 ISMS 뒤에 붙여 개인정보까지."],
  "sq17-6": ["회사의 보안 관리 전반을 볼까, 개인정보 처리 과정까지 함께 볼까?","앞은 ISMS, 뒤는 ISMS-P다. 현장에서 기준을 심사하는 역할과 인증서를 발급하는 역할도 구분한다.","P가 붙으면 개인의 정보 여정까지 따라간다."],
  "sq17-7": ["처음 신청한 회사, 이미 인증받은 회사, 만료를 앞둔 회사가 있다.","순서대로 최초심사, 사후심사, 갱신심사다. 의무 대상인지 묻는 문제에서는 사업 종류와 규모 조건을 먼저 찾는다.","첫 만남은 최초, 중간 안부는 사후, 만료 전엔 갱신."],
  "sq17-8": ["관리의 틀을 잡고 실제 보호대책을 살핀 다음 개인정보의 흐름을 따라가 보자.","ISMS-P 인증기준은 관리체계 수립 및 운영, 보호대책 요구사항, 개인정보 처리 단계별 요구사항의 3개 영역으로 나뉜다.","틀을 세워 대책 펴고 개인정보 따라가자."],
  "sq17-9": ["계정을 만드는 일과 그 계정이 서버에 들어갈 수 있게 하는 일은 초점이 다르다.","계정 발급, 말소는 인증 및 권한 관리, 망과 시스템으로 들어오는 길을 제한하면 접근통제다.","계정은 출입증 발급, 접근통제는 문지기."],
  "sq17-10": ["심사에 참여하는 사람의 자격 문제인지 심사받는 회사의 인증 문제인지 먼저 보자.","심사원보, 심사원, 선임심사원은 사람의 등급이다. 등급을 가르는 경력과 심사 참여 실적을 구분한다.","보조부터 심사, 그다음 선임. 사람의 등급!"],
  "sq17-11": ["인증서를 한 번 받으면 만료될 때까지 아무 점검도 없을까?","기출의 3년 유효기간 안에도 매년 사후심사가 있다. 인증기관 자체의 지정 기간과 구별한다.","삼 년짜리 인증서도 출석 체크는 해마다."],
  "sq18-1": ["미국의 오렌지 북에서는 D에서 시작해 C, B, A로 올라간다.","TCSEC의 C는 임의적 보호, B는 강제적 보호, A는 검증된 보호다. B 안에서는 B1보다 B3이 높다.","오렌지는 D부터 까자! C는 재량, B는 강제, A는 검증."],
  "sq18-2": ["무슨 기능이 있는지와 그 기능을 얼마나 믿을 수 있는지를 각각 평가한다.","유럽의 ITSEC은 기능과 보증을 분리했다. 나라별 평가 기준을 모아 공통 기준인 CC가 만들어졌다.","유럽은 기능과 보증 두 눈금, 세계 공통은 CC."],
  "sq18-3": ["제품을 평가하는 잣대와 국가끼리 평가 결과를 인정하는 약속은 다르다.","CC는 공통평가기준, CCRA는 상호인정 약정이다. 고전적인 3부 구성은 개요, 기능, 보증 순이다.","CC는 공통 자, 뒤에 RA 붙여 인정 약속."],
  "sq18-4": ["사용자를 인증한다는 것과 인증 기능을 제대로 시험했다는 것을 나눠 보자.","기능 요구 클래스는 F로 시작한다. 식별, 인증은 FIA다. 보증 요구는 A로 시작하며 시험은 ATE다.","F는 기능, A는 안심할 보증."],
  "sq18-5": ["방화벽이라면 갖출 조건, 이 제품이 내세운 조건, 실제 시험할 물건을 구별하자.","제품군의 요구 문서는 PP, 특정 제품의 명세는 ST, 평가 대상 자체는 TOE다.","제품군 PP, 특정 명세 ST, 시험대 위엔 TOE."],
  "sq18-6": ["같은 암호 기능을 가진 두 제품도 검증 깊이에 따라 등급이 달라진다.","EAL은 보증 수준이다. 1부터 7까지 올라갈수록 검증이 엄격해진다. 기능 수를 세는 등급은 아니다.","일곱 계단 올라갈수록 기능보다 검증이 깊어진다."],
  "sq18-7": ["제품 안의 암호 부품이 검증됐다고 완제품 전체의 안전까지 입증될까?","KCMVP는 암호모듈을 검증한다. CC 평가는 보안목표명세서에서 정한 대상과 범위에 한정된다.","부품 합격증은 부품까지, 암호모듈은 모듈까지만."],
  "sq19-1": ["장부 한 쪽에 바로 앞 쪽의 지문을 기록해 둔다. 앞 쪽을 고치면 연결이 맞지 않는다.","블록은 이전 블록의 해시로 이어진다. 한 블록 안에서는 머클 루트로 여러 거래의 변경을 확인한다.","앞 장의 지문을 뒷장에 꾹, 고치면 연결이 뚝."],
  "sq19-2": ["누가 다음 블록을 만들지와 누구나 참여할 수 있는지는 별개다.","계산 작업으로 경쟁하면 PoW, 맡긴 지분을 기준으로 삼으면 PoS다. 참여 승인이 필요하면 허가형이다.","일해서 Work, 맡겨서 Stake, 허가받아 입장."],
  "sq19-3": ["참가자가 정해진 하이퍼레저 패브릭에서 거래 순서를 누가 정할까?","오더러가 순서를 정해 블록으로 묶는다. 피어는 거래를 검증하고 원장에 반영한다. 업무 규칙은 체인코드로 구현한다.","오더러는 순서대로, 피어는 펴 보고 장부에."],
  "sq19-4": ["원본 디스크와 복제본의 해시값을 비교하고 누가 언제 옮겼는지 기록한다.","값을 대조하는 이유는 무결성 확인, 인계 기록을 남기는 이유는 증거의 보관 연속성 확보다.","지문은 그대로, 인계는 꼬박꼬박."],
  "sq19-5": ["전자증거를 다루는 문제는 수집 시점과 분석 시점을 나눠 읽자.","수집 범위와 절차는 적법성, 보관 중 변경 여부는 무결성, 같은 절차로 결과를 다시 얻는지는 재현성이다.","절차는 적법, 값은 무결, 다시 해도 같으면 재현."],
  "sq19-6": ["목차를 지워도 본문이 남듯 파일을 지운 뒤 저장 공간에 흔적이 남을 수 있다.","할당된 마지막 공간에서 파일이 쓰지 않은 꼬리가 슬랙이다. 파일 특징으로 데이터를 복구하면 카빙이다.","남는 꼬리는 슬랙, 조각을 깎아 찾는 카빙."],
  "sq19-7": ["전자책을 산 사람만 열게 할지, 유출된 사본의 구매자를 찾을지 구별하자.","사용 권한을 관리하면 DRM, 저작권 표시는 워터마킹, 구매자별 표시는 핑거프린팅이다.","사용은 DRM, 주인은 물도장, 구매자는 지문."],
  "sq20-1": ["회원가입 때 왜 묻는지 밝히는 일과 모은 뒤 다른 일에 쓰지 않는 일을 나눠 보자.","OECD 원칙에서 앞은 목적 명확화, 뒤는 이용 제한이다. 애초에 수집 범위를 줄이는 것은 수집 제한이다.","왜 모아? 목적 명확. 어디 써? 이용 제한."],
  "sq20-2": ["이름을 번호로 바꿨지만 대응표를 합치면 사람을 찾을 수 있다.","추가 정보로 알아볼 수 있으면 가명정보다. 합리적으로 가능한 수단을 고려해도 알아볼 수 없는 익명정보와 가른다.","열쇠표가 남으면 가명, 돌이킬 길 없으면 익명."],
  "sq20-3": ["생년월일을 지우는 대신 나이를 30대로만 표시했다.","항목을 없애면 삭제, 상세 값을 넓은 범주로 바꾸면 일반화, 여러 값을 합계나 평균으로 바꾸면 총계처리다.","싹 지워 삭제, 넓게 묶어 일반화, 합쳐서 총계."],
  "sq20-4": ["값을 키로 변환하는 것과 사람끼리 나이 값을 뒤섞는 것은 다르다.","키를 이용해 값을 변환하면 암호화, 값의 분포를 유지하며 연결만 바꾸면 순열이다.","열쇠로 바꾸면 암호, 자리 바꾸면 순열."],
  "sq20-5": ["이름 하나 없이 부서와 직책만으로 누구인지 알 수 있는 경우가 있다.","개인정보 문제에서는 살아 있는 개인인지, 다른 정보와 쉽게 결합해 알아볼 수 있는지를 확인한다.","이름이 없어도 조각 맞춰 보이면 개인."],
  "sq20-6": ["신청서에 필요 이상의 정보를 요구받았고 저장된 주소도 틀렸다.","필요한 만큼만 모으는 것은 처리자의 최소 수집 원칙, 잘못된 값을 고쳐 달라는 것은 정보주체의 정정 요구다.","적게 모을 의무, 틀리면 고칠 권리."],
  "sq20-7": ["국가 차원의 방향을 정하는 일과 한 기관이 해마다 실행할 일을 구별하자.","개인정보 보호위원회의 기본계획과 각 기관의 시행계획을 나누고 누가 수립하는지 연결한다.","위원회는 큰 그림, 각 기관은 올해 할 일."],
  "sq20-8": ["배송하려고 주소를 받았다. 이 주소를 다른 회사의 광고에 쓰려 한다.","수집, 이용의 목적과 제삼자 제공의 근거를 따로 확인한다. 배송용 동의 하나로 모든 용도가 허용되지는 않는다.","배송표는 배송표, 광고 초대장까지는 아니다."],
  "sq20-9": ["건강 정보와 주민등록번호를 같은 종류로 묶으면 함정에 빠진다.","건강 정보는 민감정보, 주민등록번호는 고유식별정보다. 특히 주민등록번호는 동의만으로 처리할 수 있다고 보면 틀린다.","건강은 민감, 주민번호는 동의 한 장으론 부족."],
  "sq20-10": ["거래가 끝나 정보가 쓸모없어진 경우와 사업 전체를 넘긴 경우를 나누자.","불필요해진 정보는 별도 보존 근거를 확인한 뒤 파기를 판단한다. 영업양도는 이전 사실을 누가 알리는지가 핵심이다.","쓸 일 끝나면 파기 검토, 주인 바뀌면 이전 안내."],
  "sq20-11": ["건물 벽의 카메라와 사람이 착용한 카메라는 움직이는 범위가 다르다.","고정형은 설치 목적과 안내판, 이동형은 촬영 상황과 촬영 사실 표시를 중심으로 구분한다.","벽에 붙으면 고정, 몸에 붙으면 이동."],
  "sq20-12": ["쇼핑몰이 배송을 맡긴 경우와 광고 회사가 자체 마케팅에 쓰는 경우를 가르자.","맡긴 회사의 업무를 대신하면 위탁이다. 받는 쪽의 독자적인 목적을 위해 넘기면 제삼자 제공을 살핀다.","내 일 맡기면 위탁, 남의 일에 쓰면 제공."],
  "sq20-13": ["통계 연구에서 이름을 가렸다고 마음대로 다시 개인을 찾아도 될까?","가명정보 특례의 목적은 통계작성, 과학적 연구, 공익적 기록보존 등이다. 특정인을 알아내기 위한 처리는 금지된다.","통계, 과학, 공익 기록, 가린 이름 다시 찾지 마."],
  "sq20-14": ["고객 명단을 보호하려고 담당자를 정하고 파일을 암호화하고 보관실을 잠갔다.","순서대로 관리적, 기술적, 물리적 조치다. 접속기록은 누가 언제 무엇을 했는지 사후 확인하는 자료다.","사람은 관리, 암호는 기술, 자물쇠는 물리."],
  "sq20-15": ["홈페이지에 공개하는 문서와 업무를 총괄하는 사람을 구분하자.","처리방침은 공개 문서, 보호책임자는 총괄 담당자다. 일정한 국외 사업자를 대신해 국내에서 업무를 맡으면 국내대리인이다.","방침은 읽는 글, 책임자는 총괄, 대리인은 국내 창구."],
  "sq20-16": ["새 시스템이 미칠 위험을 미리 따지는 일과 사고 후 피해를 알리는 일은 시점이 다르다.","도입 전 위험 검토는 영향평가다. 유출 후에는 당사자에게 하는 통지와 관계 기관에 하는 신고를 구분한다.","평가는 미리, 유출 뒤엔 당사자 통지, 기관 신고."],
  "sq20-17": ["내 기록을 보여 달라는 요청과 다툼을 해결해 달라는 요청은 목적이 다르다.","기록 확인은 열람, 합의 지원은 분쟁조정이다. 해외 저장이나 처리 위탁도 국외 이전 문제에서 살펴야 한다.","내 것 보자 열람, 다툼 풀자 조정, 해외 저장도 이전."],
  "sq20-18": ["유럽 고객의 정보를 다룬다. 처리 목적을 정한 곳과 대신 처리하는 곳을 찾자.","GDPR에서 목적과 수단을 결정하면 컨트롤러, 그 지시에 따라 대신 처리하면 프로세서다.","목적을 정하는 컨트롤러, 대신 일하는 프로세서."],
  "sq21-1": ["서비스가 멈춘 사건과 가입자 정보가 새어 나간 사건은 먼저 볼 규정이 다르다.","정보통신망법은 망의 이용과 안전, 개인정보 보호법은 개인을 알아볼 수 있는 정보의 처리를 중심으로 본다.","망이 주인공이면 망법, 사람이 보이면 개인정보."],
  "sq21-2": ["가입자의 신원을 확인하는 데 사이트마다 주민등록번호를 보관할 필요는 없다.","지정된 본인확인기관이 대체수단으로 확인을 돕는다. 신원 확인을 요청하는 사이트와 확인을 수행하는 기관을 나눈다.","번호 대신 대체수단, 신원 확인은 지정 기관."],
  "sq21-3": ["서버 보호대책을 세우고 보안 업무를 총괄할 책임자를 정한다.","정보보호 최고책임자는 CISO다. 개인정보 처리 업무를 총괄하는 개인정보 보호책임자와 구분한다.","CISO는 회사 보안의 지휘자."],
  "sq21-4": ["인증을 신청할 수 있는 사업자와 꼭 받아야 하는 사업자는 범위가 다르다.","ISMS 의무 대상을 묻는다면 정보통신망법에서 사업 유형을 먼저 보고 매출액, 이용자 수 조건을 대조한다.","인증 의무는 업종부터, 그다음 몸집 재기."],
  "sq21-5": ["서비스 장애를 발견한 시각과 원인을 확정한 시각 사이에는 차이가 있다.","침해사고 신고의 기준 시점은 사고를 알게 된 때다. 원인 분석이 끝날 때까지 기다린다는 보기와 가른다.","신고 시계는 ‘알았다’에서 출발!"],
  "sq21-6": ["국가 핵심 시설을 지정하는 사람과 매일 시설을 운영하는 사람을 분리하자.","주요정보통신기반시설 지정은 관계 중앙행정기관의 장, 취약점 분석, 평가와 보호대책 수립은 관리기관의 장과 연결한다.","지정은 중앙, 취약점 점검은 관리 현장."],
  "sq21-7": ["비슷한 법 이름이 나오면 보호할 대상을 먼저 찾는다.","핵심 기반시설은 정보통신기반 보호법, 전자적 서명의 신뢰는 전자서명법, 개인정보 정책은 개인정보 보호위원회와 연결한다.","시설은 기반, 서명은 전자, 개인정보는 위원회."],
  "sq21-8": ["외부 서버에 자료를 맡기는 일과 보안 경보를 계속 지켜보는 일을 구분하자.","클라우드는 외부 컴퓨팅 자원의 이용, 보안관제는 이상 징후의 탐지, 대응, 지능정보화는 기술 활용과 사회 변화가 중심이다.","구름에서 빌리고 관제실에서 지켜본다."],
  "cq01-1": ["계산기에 2와 3을 입력하면 어디서 5가 될까?","입력장치가 값을 받고 기억장치가 담는다. 제어장치의 지시에 따라 연산장치가 더하고 출력장치가 보여 준다.","받고 담고 시켜서 더해 보여 줘! 입력, 기억, 제어, 연산, 출력."],
  "cq01-2": ["공유기의 칩을 교체하는 일과 내부 제어 프로그램을 업데이트하는 일은 다르다.","만질 수 있는 칩은 하드웨어, 명령의 모음은 소프트웨어다. 기기에 내장된 제어 프로그램은 펌웨어다.","딱딱한 하드, 명령은 소프트, 기기에 붙박인 펌웨어."],
  "cq01-3": ["문서 편집기에서 저장을 누르면 운영체제가 디스크에 기록한다.","사용자의 목적을 직접 수행하면 응용 소프트웨어, 자원과 실행 환경을 관리하면 시스템 소프트웨어다.","내 일은 응용, 컴퓨터 살림은 시스템."],
  "cq01-4": ["톱니바퀴 계산기에서 프로그램을 기억하는 전자식 컴퓨터로 발전했다.","파스칼은 기계식 계산기, 배비지는 해석기관 설계, 에니악은 진공관, 에드삭은 프로그램 내장과 연결한다.","파스칼은 바퀴, 배비지는 설계, 에니악은 진공관."],
  "cq01-5": ["컴퓨터의 세대는 외관보다 내부 스위치가 무엇인지로 가른다.","1세대 진공관, 2세대 트랜지스터, 3세대 집적회로, 4세대 마이크로프로세서 순이다.","진공관 타던 트럭에 집적회로 싣고 마이크로 시대로!"],
  "cq01-6": ["자동차 제어기도 숫자로 처리하고 정해진 일만 맡는다.","처리하는 값에 따라 디지털, 아날로그, 쓰임에 따라 범용, 전용으로 나눈다. 디지털이면서 전용일 수 있다.","숫자로 일하면 디지털, 한 우물 파면 전용."],
  "cq01-7": ["전등 네 개를 각각 켜거나 끄면 몇 가지 신호가 될까?","한 자리는 1비트다. 4비트는 2⁴=16가지이며 한 니블이다. 8비트가 한 바이트다.","니블 두 입이면 한 바이트, 네 칸씩 두 번."],
  "cq01-8": ["2 MiB를 더 작은 단위인 KiB로 쓰면 숫자가 커진다.","이진 접두어는 한 단계마다 1,024배라 2,048 KiB다. 십진 접두어로는 2 MB가 2,000 kB다.","작은 단위로 내려가면 수는 커진다. i가 끼면 1024!"],
  "cq01-9": ["십진수 한 자리를 적는 BCD와 문자를 나타내는 표준 BCD의 길이를 구별하자.","숫자 한 자리는 보통 4비트다. 표준 BCD 문자는 존 2비트와 숫자 4비트로 64가지를 표현한다.","문자 BCD는 두 칸 존에 숫자 네 칸, 둘넷 여섯."],
  "cq01-10": ["ASCII 문자를 8비트에 실어 보내면 문자가 256개일까?","표준 ASCII는 7비트라 128개다. 남은 한 자리를 패리티 검사에 쓰면 문자 종류는 늘지 않는다.","아스키 칠 남매, 여덟째는 검사원."],
  "cq01-11": ["문자 코드가 7비트에서 8비트로 늘면 새 문자를 몇 개 더 넣을 수 있을까?","한 자리마다 경우의 수가 두 배다. 2⁸−2⁷=128개가 늘어난다. EBCDIC은 8비트다.","한 자리 더 생기면 0팀 1팀, 인원이 두 배."],
  "cq01-12": ["터치스크린은 글자를 보여 주면서 손가락 위치도 받는다.","컴퓨터로 들어가면 입력, 밖으로 나가면 출력이다. 양쪽 모두 가능하며 주변장치를 잇는 접점이 포트다.","터치로 들어가고 화면으로 나온다."],
  "cq01-13": ["사람이 쓴 소스 코드를 처리기가 이해할 수 있게 바꾼다.","어셈블리어는 어셈블러가 번역한다. 고급 언어에서는 미리 번역하는 컴파일과 실행하며 해석하는 방식을 구별한다.","어셈블리는 어셈블러에게, 통째 번역은 컴파일러에게."],
  "cq01-14": ["전원을 켠 뒤 편집기를 눌렀다. 저장장치의 프로그램이 바로 계산하는 걸까?","펌웨어가 부팅을 시작하고 운영체제가 실행 환경을 마련한다. 실행할 명령을 메모리에서 가져와 처리한다.","펌웨어가 깨우고 운영체제가 차리고 CPU가 먹는다."],
  "cq02-1": ["이진수 101은 백일이 아니다. 오른쪽부터 1, 2, 4 자리다.","1×4+0×2+1=5다. 8진수 한 자리는 0~7, 16진수는 A~F까지 써서 10~15를 나타낸다.","오른발부터 일, 이, 사, 팔, 왼쪽 한 발마다 두 배."],
  "cq02-2": ["13을 2로 계속 나누면 나머지가 1, 0, 1, 1 순으로 나온다.","첫 나머지가 가장 낮은 자리다. 거꾸로 읽으면 1101이다. 8진수와 16진수도 각각 8과 16으로 나눈다.","정수는 나눠서 나머지 거꾸로!"],
  "cq02-3": ["이진수 1011.1을 소수점부터 양쪽으로 묶어 보자.","세 자리씩 001 011.100이면 8진수 13.4다. 네 자리씩 1011.1000이면 16진수 B.8이다.","팔은 세 칸, 십육은 네 칸, 점에서 양쪽 출발."],
  "cq02-4": ["16진수 10과 8진수 17 중 어느 값이 클까?","10진수로 맞추면 1×16=16과 1×8+7=15다. 겉모양이 작은 첫 수가 1 더 크다.","진법 다른 선수들은 십진수 저울 한 대로."],
  "cq02-5": ["세 자리 십진수 027을 999에서 빼면 972, 1000에서 빼면 973이다.","각각 9의 보수와 10의 보수다. 이진수도 모든 비트를 뒤집은 1의 보수에 1을 더하면 2의 보수다.","전부 뒤집어 하나, 거기 하나 더해 둘의 보수."],
  "cq02-6": ["4비트에서 7−3을 덧셈으로 바꾼다. 3의 2의 보수는 1101이다.","0111+1101=10100에서 맨 앞 올림을 버리면 0100, 즉 4다. 1의 보수 방식은 올림을 다시 더한다.","2의 보수는 올림 버려, 1의 보수는 돌려줘."],
  "cq02-7": ["4비트로 −3을 쓸 때 어떤 규칙인지부터 확인하자.","부호와 크기는 1011, 0011을 뒤집은 1의 보수는 1100, 거기서 1을 더한 2의 보수는 1101이다.","부호만, 다 뒤집어, 하나 더! 음수 삼 형제."],
  "cq02-8": ["2의 보수로 적힌 11101은 맨 앞이 1이라 음수다.","전부 뒤집어 00010, 1을 더해 00011이다. 크기가 3이므로 원래 수는 −3이다.","음수의 속마음은 뒤집고 하나 더해야 보인다."],
  "cq02-9": ["4비트 2의 보수 표현에서 1000은 −8이고 0111은 7이다.","n비트 범위는 −2ⁿ⁻¹부터 2ⁿ⁻¹−1까지다. 자릿수를 늘릴 때 부호 비트를 복사하면 1101과 11111101은 모두 −3이다.","음수는 한 칸 더 멀리, 늘릴 때 맨 앞을 복사."],
  "cq02-10": ["0.625를 이진수로 바꾸려면 소수 부분에 2를 곱한다.","1.25에서 1, 0.5에서 0, 1.0에서 1을 얻는다. 곱할 때마다 점 바로 뒤의 비트부터 나오므로 0.101이며 1/2+1/8이다.","소수는 곱해서 정수 줄 서는 대로!"],
  "cq02-11": ["이진수 101.1의 점을 왼쪽으로 두 칸 옮겨 1.011×2²로 쓴다.","점 위치를 고정하면 고정소수점이다. 점을 옮긴 만큼 지수로 보상하면 부동소수점이고 앞을 1로 맞추면 정규화된다.","점이 왼쪽 두 걸음, 지수는 위로 두 칸."],
  "cq02-12": ["음수 지수도 부호 없이 저장하려고 일정한 수를 더해 둔다.","바이어스가 7이면 실제 지수 −2는 5로 저장한다. 읽을 때는 저장값에서 문제에 주어진 바이어스를 뺀다.","바이어스는 보증금, 넣을 때 더하고 찾을 때 뺀다."],
  "cq02-13": ["IEEE 754에서 부호는 항상 한 자리다. 나머지를 지수와 소수부로 나눈다.","단정도는 1, 8, 23비트에 바이어스 127, 배정도는 1, 11, 52비트에 1023이다. 정규수의 맨 앞 1은 생략한다.","단정한 1 / 8 / 23, 두 배 정밀하면 1 / 11 / 52."],
  "cq02-14": ["4비트에서 5+4를 더해 보니 0101+0100=1001이다.","양수 둘의 합이 음수로 읽혀 오버플로다. 부호 있는 덧셈에서는 맨 밖의 올림만 보고 판단하면 안 된다.","같은 부호끼리 더해 딴 부호면 넘쳤다!"],
  "cq02-15": ["부호 없는 이진수 1101 × 1011은 어떻게 계산할까?","1101은 십진수 13이고 1011은 11이에요. 11을 8 + 2 + 1로 나누면 13 × 11은 13 × 8, 13 × 2, 13 × 1을 더한 값이에요.","오른쪽부터 1, 2, 4, 8. 숫자가 1인 자리만 골라 곱해요."],
  "cq02-16": ["1.1×2³과 1.0×2²을 더하려면 먼저 지수를 맞춘다.","뒤를 0.1×2³으로 바꾸면 합은 10.0×2³, 정규화하면 1.0×2⁴이다. 곱셈에서는 지수끼리 더한다.","더할 땐 지수 맞춤, 곱할 땐 지수 더함."],
  "cq02-17": ["1001에서 오른쪽 두 번째 자리만 1로 만들고 싶다.","0010과 OR 하면 1011이다. 다시 지우려면 1101과 AND 한다. 값을 넣을 때는 해당 영역을 지우고 합친다.","켜는 OR은 1을 주고, 끄는 AND는 0을 준다."],
  "cq02-18": ["1010과 1001의 서로 다른 자리만 표시해 보자.","XOR 결과는 0011이다. 1인 위치만 다르다. 같은 마스크로 XOR을 두 번 하면 원래 값으로 돌아온다.","다르면 1로 손들기, 두 번 뒤집으면 제자리."],
  "cq02-19": ["산술 오른쪽 이동은 맨 왼쪽에 항상 1을 넣을까?","아니요. 원래 맨 왼쪽 숫자(부호 비트)를 복사해요. 0으로 시작하면 0을, 1로 시작하면 1을 채워요.","오른쪽으로 한 칸 옮길 때 논리는 0, 산술은 맨 왼쪽, 순환은 맨 오른쪽."],
  "cq03-1": ["왜 AND를 논리곱이라고 부를까?","0과 1을 곱한 결과와 같아요. 1 × 1만 1이고, 하나라도 0이면 0이에요. OR은 하나라도 1이면 1, 두 입력 XOR은 서로 다르면 1이에요.","NAND, NOR, XNOR는 각각 AND, OR, XOR의 최종 결과를 뒤집어요."],
  "cq03-2": ["3상 게이트의 ‘3’은 무엇을 셀까?","출력선 하나가 가질 수 있는 세 상태예요. 0은 낮은 전압, 1은 높은 전압을 내보내요. Z(고임피던스)는 다른 장치가 선을 쓰도록 출력을 끊은 듯한 상태예요.","0은 ‘0이라고 말하기’, Z는 ‘말하지 않기’. 범용 게이트는 NAND와 NOR예요."],
  "cq03-3": ["참과 거짓만 있는 식에서는 1+1도 1이다. 여기서 더하기는 OR이다.","A+A=A이고 A AND A=A다. 반대값과 합치면 A+A′=1이고 A AND A′는 0이다.","A를 두 번 불러도 대답은 A 하나."],
  "cq03-4": ["AB+AB′는 B가 어느 값이든 A만 남는다.","공통 A를 묶으면 A(B+B′)=A다. 괄호 전체를 부정할 때는 드모르간 법칙에 따라 곱과 합도 맞바꾼다.","B든 아니든 A만 있으면 통과!"],
  "cq03-5": ["스위치 A와 B 중 딱 하나만 켜야 불이 들어와요. 이걸 식으로 어떻게 쓸까요?","‘A만 켜짐’에는 두 조건이 있어요. A는 켜져 있고 B는 꺼져 있어야 해요. 이렇게 한 가지 경우를 쓸 때도 A와 B를 모두 쓰는 게 표준형의 특징이에요.","한 경우의 두 조건은 AND, 켜지는 두 경우는 OR."],
  "cq03-6": ["아래 진리표와 똑같은 출력을 내는 가장 간단한 식 F를 찾아보세요.","A와 B는 입력이고, 출력 F는 문제에서 이미 준 값이에요. 이 값을 카르노 맵에 옮기면 결과에 영향을 주지 않는 변수가 보여요.","이웃한 1을 묶고, 묶음 안에서 값이 바뀌는 변수는 빼요."],
  "cq03-7": ["카르노 맵에서 1인 두 칸을 묶었더니 A만 1로 같고 B는 바뀐다.","바뀌는 B를 지워 A만 쓴다. 같은 값이 0이면 A′를 남긴다. 여러 묶음에서 얻은 항은 OR로 합친다.","묶어 보니 변덕쟁이는 탈락, 한결같은 자리만 남아."],
  "cq03-8": ["켜기 버튼에서 손을 뗐는데 왜 불이 계속 켜져 있을까요?","걸쇠를 걸고 손을 떼도 문은 잠겨 있죠. 래치(Latch)도 다음 명령이 올 때까지 상태를 기억해요. 켜짐(1)과 꺼짐(0) 중 하나를 기억하니 1비트예요.","NOR형 R-S 래치는 S로 켜고 R로 꺼요. 둘 다 0이면 유지, 둘 다 1이면 금지예요."],
  "cq03-9": ["현재 값이 1일 때 다음 클록에서 뒤집으려면 어떤 입력을 줄까?","T=1 또는 J=K=1이면 반전해 0이 된다. D형은 현재 값과 관계없이 D를 그대로 저장한다. JK는 00 유지, 01은 0, 10은 1, 11은 반전이다.","T 하나, JK 둘이면 뒤집어! D는 그대로."],
  "cq03-10": ["같은 입력을 다시 줘도 어제까지의 횟수에 따라 표시가 달라지는 계수기가 있다.","지금 입력만 쓰면 조합회로, 저장한 이전 상태도 쓰면 순차회로다. 가산기는 전자, 카운터는 후자다.","지금만 보면 조합, 과거도 보면 순차."],
  "cq03-11": ["1+1에 아래 자리에서 올라온 1까지 합치면 이진수 11이다.","전가산기는 입력 셋으로 합 1과 올림 1을 낸다. 반가산기는 들어오는 올림이 없다. 여러 자리는 올림선을 잇는다.","반은 둘이 더해, 전부는 올림도 데려와."],
  "cq03-12": ["가산기 하나로 뺄셈도 하려면 빼는 수를 음수로 바꾸면 된다.","B의 비트를 뒤집고 첫 올림에 1을 넣어 A+B′+1을 계산한다. 부호 자리로 들어간 올림과 나온 올림이 다르면 부호 오버플로다.","빼고 싶으면 뒤집어 하나 더, 들어온 올림과 나간 올림 비교!"],
  "cq03-13": ["두 수의 크기를 볼 때는 왼쪽부터 처음 다른 자리가 승부를 가른다.","부호 없는 수라면 그 자리의 1이 더 크다. 1의 개수가 홀수인지 찾는 패리티 회로에는 XOR을 쓴다.","크기는 왼쪽 첫 차이, 홀짝은 XOR 릴레이."],
  "cq03-14": ["8개 버튼 중 누른 하나의 번호를 3비트로 표시한다.","여러 입력을 코드로 바꾸면 인코더다. 반대로 3비트로 8개 출력 중 하나를 고르면 디코더다.","인코더는 번호를 붙이고 디코더는 그 번호 문을 연다."],
  "cq03-15": ["카메라 8대 중 한 영상만 화면으로 보내려 한다.","여러 입력 중 하나를 고르는 MUX에는 선택선 3개가 필요하다. 입력 하나를 여러 출력 중 하나로 보내면 DEMUX다.","먹스는 여럿을 하나로, 디먹스는 하나를 갈림길로."],
  "cq03-16": ["플립플롭 네 개를 나란히 놓으면 네 비트를 기억한다.","묶어서 저장하면 레지스터다. 클록마다 옆 칸으로 넘기는 시프트 레지스터는 직렬 입력을 병렬로 꺼낼 수 있다.","플립플롭 한 명당 한 비트, 옆으로 전달하면 시프트."],
  "cq03-17": ["0부터 9까지 세고 돌아오려면 서로 다른 상태가 10개 필요하다.","3비트는 8개라 모자라서 플립플롭 4개가 필요하다. 동기식은 같은 클록을 받고 비동기식은 변화가 차례로 전달된다.","열까지 세려면 여덟 칸으론 모자라, 4비트 열여섯 칸!"],
  "cq04-1": ["CPU 안에서 두 수가 만나 더해지고 결과가 잠시 보관된다.","연산은 ALU, 동작 지시는 제어장치, 임시 보관은 레지스터가 맡는다. 이들 사이로 값을 옮기는 길이 내부 버스다.","연산은 계산대, 제어는 지휘대, 레지스터는 서랍."],
  "cq04-2": ["더하기와 비트 뒤집기 중 어느 결과를 내보낼지 선택한다.","ALU는 가산기 같은 산술 회로와 AND 같은 논리 회로를 갖춘다. 제어 신호가 사용할 연산을 고른다.","산수와 논리를 한 지붕에, ALU."],
  "cq04-3": ["4비트에서 1111에 1을 더하면 0000이 남고 1이 넘친다.","결과가 0이라 Z, 올림이 있어 C가 켜진다. 부호 있는 −1+1은 정상이라 오버플로 V는 꺼진다.","제로 Z, 자리올림 C, 부호 넘침 V."],
  "cq04-4": ["다음에 읽을 곳과 지금 읽은 명령 자체를 구별하자.","PC는 다음 명령 주소, IR은 현재 명령이다. 메모리와 오갈 때 주소는 MAR, 실제 값은 MBR에 놓는다.","PC는 다음 차례, IR은 지금 명령, MAR은 주소, MBR은 물건."],
  "cq04-5": ["두 수를 더하라는 명령을 읽었다. 누가 계산 순서를 지시할까?","제어장치가 명령을 해독하고 값을 가져올 레지스터와 ALU 연산, 결과를 저장할 곳에 차례로 신호를 준다.","제어는 지휘봉, 계산은 연주자."],
  "cq04-6": ["2 GHz라면 1초에 20억 번 박자를 맞춘다. 명령도 20억 개일까?","명령당 평균 4사이클이면 초당 5억 명령, 즉 500 MIPS다. 클록만으로 처리량을 결정할 수 없다.","초당 박자를 한 곡의 박자 수로 나누면 초당 곡 수."],
  "cq04-7": ["한 명령을 처리하려면 우선 그 명령부터 찾아야 한다.","인출 후 해독하고 필요하면 피연산자를 가져와 실행한다. 인터럽트가 허용되고 요청이 있으면 처리 루틴으로 넘어간다.","가져와 읽고 실행해, 급한 일은 틈에 처리해."],
  "cq04-8": ["반복 위치에 숫자 주소 대신 LOOP라는 이름을 붙였다.","어셈블리어는 기호와 니모닉으로 기계 명령을 나타낸다. 어셈블러가 이름을 실제 주소에 대응시킨다.","사람은 이름표, 어셈블러는 번지표."],
  "cq04-9": ["잠깐 다른 함수에 다녀오려면 돌아올 곳을 기억해야 한다.","일반 분기는 실행 위치를 바꾼다. 서브루틴 호출은 복귀 주소도 보존하고 복귀 명령이 그 주소를 사용한다.","호출은 왕복표, 분기는 목적지만."],
  "cq04-10": ["A와 B를 더해 C에 쓰면 세 위치가 등장한다.","3주소식은 세 위치를 명시한다. 2주소식은 한쪽을 덮어쓰고 1주소식은 누산기, 0주소식은 스택을 암묵적으로 쓴다.","셋은 따로, 둘은 덮어, 하나는 누산기, 영은 스택."],
  "cq04-11": ["16비트 명령에서 연산 종류가 32개라면 주소에 몇 비트를 남길까?","2⁵=32라 연산 코드는 5비트다. 다른 필드가 없다면 주소는 11비트로 2,048곳을 가리킨다.","연산이 32가지면 앞에 다섯 칸 예약!"],
  "cq04-12": ["간단한 명령 여러 개로 나눌지 한 명령에 복잡한 일까지 담을지 비교한다.","전형적인 RISC는 고정 길이와 적재, 저장 중심이다. CISC는 가변 길이와 다양한 주소 지정이 특징이다.","리스크는 줄이고, 시스크는 복잡하게."],
  "cq04-13": ["명령에 20이 적혀 있고 메모리 20번에는 70이 들었다.","즉시 방식은 값 20, 직접 방식은 값 70을 쓴다. 간접 방식은 70번을 다시 찾아가 값을 읽는다.","즉시 먹고, 직접 찾아가고, 간접은 주소 한 번 더."],
  "cq04-14": ["명령의 변위가 12이고 기준 레지스터가 100이면 실제 주소는 112다.","어떤 값에 더하는지가 핵심이다. 상대 주소는 PC, 베이스 방식은 기준 레지스터, 인덱스 방식은 인덱스 레지스터를 쓴다.","변위는 걸음 수, 기준점이 PC면 상대."],
  "cq04-15": ["명령 인출을 한 단계 더 쪼개면 주소를 보내고 값을 받아 옮기는 동작이 보인다.","PC의 주소를 MAR로 보내고 메모리에서 읽은 명령을 MBR을 거쳐 IR로 옮긴다. 이런 작은 동작이 마이크로 연산이다.","PC가 MAR에 주소 주면 MBR이 IR에 명령 배달."],
  "cq04-16": ["제어 신호의 순서를 회로에 새길까, 저장된 명령으로 읽을까?","하드와이어드 방식은 회로로 직접 만들어 빠른 편이다. 마이크로프로그램 방식은 제어 기억장치에 순서를 저장한다.","선으로 짜면 빠르게, 글로 짜면 유연하게."],
  "cq04-17": ["CPU 안에 제어 명령만 읽는 작은 실행 흐름이 하나 더 있다.","CAR이 제어 기억장치의 위치를 가리키면 마이크로 명령을 읽는다. 순서 제어기가 다음 주소를 결정한다.","제어 명령이 주차된 곳의 번지는 CAR."],
  "cq04-18": ["제어 신호마다 비트 하나를 주면 여러 신호를 동시에 켜기 쉽다.","수평형은 폭이 넓고 병렬성이 높다. 수직형은 코드를 압축해 폭을 줄이는 대신 해독이 필요하다.","가로로 넓게 한꺼번에, 세로로 좁게 풀어서."],
  "cq04-19": ["10초 중 8초 걸리던 부분만 두 배 빨라졌다.","바뀌지 않은 2초에 8÷2를 더하면 6초다. 암달의 법칙에서 전체 속도 향상은 10÷6, 약 1.67배다.","빨라질 부분만 나누고 그대로인 시간은 꼭 더해!"],
  "cq05-1": ["세탁 중인 옷이 있는 동안 앞선 옷을 건조한다.","파이프라인은 서로 다른 명령의 단계를 겹친다. 한 명령의 지연 시간보다 단위 시간당 완료 수가 개선된다.","세탁 한 번은 그대로, 빨랫감 여러 벌은 겹쳐서."],
  "cq05-2": ["명령 하나가 계산을 마쳐도 결과를 레지스터에 쓰는 단계가 남는다.","대표적인 5단계는 명령 인출, 해독, 실행, 메모리 접근, 결과 기록 순이다. 가장 느린 단계가 클록을 제한한다.","가져와 풀어 계산하고 메모리 거쳐 적어 둬."],
  "cq05-3": ["바로 앞 명령이 만든 값을 다음 명령이 기다린다.","값을 기다리면 데이터 위험이라 전달로 줄인다. 장치가 겹치면 구조적 위험, 분기 방향이 미정이면 제어 위험이다.","값은 전달, 장치는 분리, 갈림길은 예측."],
  "cq05-4": ["4단계 파이프라인에 명령 6개를 넣고 멈춤이 없다고 하자.","첫 결과까지 4박자, 나머지 5개에 5박자라 총 9박자다. 일반식은 단계 수+명령 수−1이다.","첫차만 전 구간, 뒷차는 한 칸씩 더!"],
  "cq05-5": ["한 박자에 독립된 명령 둘을 서로 다른 연산기에 보낸다.","동시 발행 대상을 하드웨어가 고르면 슈퍼스칼라, 컴파일러가 긴 명령에 묶으면 VLIW다.","슈퍼스칼라는 기계가, 긴 명령은 컴파일러가 묶는다."],
  "cq05-6": ["사진의 수많은 픽셀에 똑같은 밝기 계산을 한다.","플린 분류는 명령과 데이터가 각각 하나인지 여럿인지로 나눈다. 둘 다 하나면 SISD, 데이터만 여럿이면 SIMD, 명령만 여럿이면 MISD, 둘 다 여럿이면 MIMD다.","앞은 명령 뒤는 자료, S는 하나 M은 여럿."],
  "cq05-7": ["여러 처리기가 메모리 하나를 함께 쓰면 어느 위치든 같은 시간에 닿을까?","공유 메모리라도 접근 시간이 균일하면 UMA, 위치에 따라 다르면 NUMA다. 분산 메모리 구조는 메시지로 교환한다.","U는 균일, NU는 거리 따라 들쑥날쑥."],
  "cq05-8": ["서버 한 대가 멈췄을 때 다른 서버가 업무를 이어받는다.","여러 컴퓨터를 묶은 클러스터에서 이런 전환은 장애 조치다. 요청을 나누면 부하 분산, 계산을 나누면 병렬 처리다.","죽으면 이어받고, 바쁘면 나눠 받는다."],
  "cq05-9": ["한 센터의 서버를 묶는 일과 여러 기관의 여유 자원을 빌려 쓰는 일을 비교하자.","가까운 장비를 긴밀히 묶으면 클러스터, 여러 관리 영역의 자원을 연계하면 그리드, 필요만큼 서비스로 받으면 클라우드다.","한 울타리 클러스터, 여러 기관 그리드, 빌려 쓰는 구름."],
  "cq06-1": ["테이프는 앞에서부터 감아야 하지만 메모리는 주소를 바로 지정한다.","순차 접근과 임의 접근의 차이다. 요청부터 값이 나올 때까지는 접근 시간, 다음 접근을 시작할 수 있을 때까지는 사이클 시간이다.","테이프는 감아, 램은 바로. 도착과 다음 출발은 달라."],
  "cq06-2": ["당장 쓸 값은 손 가까이 두고 큰 자료는 멀리 보관한다.","레지스터→캐시→주기억장치→보조기억장치 순으로 대체로 느려지고 용량은 커지며 비트당 가격은 낮아진다.","레캐주보, CPU에서 멀수록 큰 창고."],
  "cq06-3": ["메모리 30번에 8을 쓴다. 30과 8은 서로 다른 통로를 탄다.","MAR에는 위치 30, MBR에는 기록할 값 8을 둔다. 읽을 때는 메모리가 값을 MBR로 보내 준다.","MAR은 어디, MBR은 무엇."],
  "cq06-4": ["빈칸이 100, 60, 150이고 55가 필요하다.","최초 적합은 처음 맞는 100, 최적 적합은 들어갈 수 있는 가장 작은 60, 최악 적합은 가장 큰 150을 고른다.","처음 맞아 최초, 꼭 맞아 최적, 널널해 최악."],
  "cq06-5": ["주소선 10개와 데이터선 8개가 있다. 한 번에 8비트를 읽는다.","주소 2¹⁰개에 8비트씩이라 총 8,192비트, 즉 1 KiB다. 주소선은 장소 수, 데이터선은 폭을 정한다.","주소선은 방 개수의 지수, 데이터선은 방 크기."],
  "cq06-6": ["전원이 켜져 있어도 저장한 전하가 조금씩 새어 나간다.","DRAM은 주기적으로 전하를 보충해 주기억장치에 쓴다. SRAM은 재충전이 필요 없고 빨라서 캐시에 쓴다. 둘 다 휘발성이다.","디램은 전하가 달아나 다시 채워, 에스램은 속도!"],
  "cq06-7": ["64K×4 칩에서 64K는 위치 수, 4는 한 위치에 담는 비트 수다.","2¹⁶개라 주소는 16비트다. 행, 열을 8비트씩 나눠 같은 핀으로 두 번 보내면 주소 핀은 8개면 된다.","행 따로 열 따로, 핀은 한 번 더 빌려 쓰자."],
  "cq06-8": ["전원을 꺼도 부팅에 필요한 내용이 남아 있어야 한다.","ROM 계열에서 PROM은 한 번 기록, EPROM은 자외선으로 삭제, EEPROM은 전기적으로 삭제한다.","한 번 PROM, 빛으로 EPROM, 전기로 E 하나 더."],
  "cq06-9": ["사진을 몇 장 바꿔도 저장장치는 더 큰 묶음을 지워야 할 수 있다.","NAND 플래시는 페이지 단위로 읽고 쓰며 블록 단위로 지운다. NOR는 임의 읽기와 코드 실행에 유리하다.","낱장으로 쓰고 한 묶음으로 지우는 낸드."],
  "cq06-10": ["1K×4 칩으로 4K×8 기억장치를 만들자.","폭을 4에서 8로 늘리려면 2개를 나란히 둔다. 깊이를 1K에서 4K로 늘리려면 그런 묶음이 4개라 총 8개다.","폭은 옆으로, 깊이는 아래로, 칩 수는 곱으로."],
  "cq06-11": ["반복문은 같은 명령을 다시 읽고 배열은 옆 값을 차례로 읽는다.","다시 쓰면 시간 지역성, 근처를 쓰면 공간 지역성이다. 캐시는 이 성질로 느린 메모리 접근을 줄인다.","또 오면 시간, 옆집 오면 공간."],
  "cq06-12": ["캐시 조회가 2ns, 실패하면 추가로 50ns, 적중률은 90%다.","2는 항상 쓰고 50은 10%만 쓴다. 평균은 2+0.1×50=7ns다. 실패 시간이 전체인지 추가인지 먼저 읽는다.","입장료는 늘 내고 실패할 때만 추가 요금."],
  "cq06-13": ["64바이트씩 가져오는 4 KiB 캐시에 데이터 블록은 몇 개 들어갈까?","4,096÷64=64개다. 블록을 키우면 이웃 값을 미리 가져오지만 같은 용량에서 보관할 블록 수는 줄어든다.","캐시 창고 크기 나누기 상자 크기는 상자 수."],
  "cq06-14": ["메모리 블록 13번이 4칸짜리 직접 사상 캐시에 들어간다.","13을 4로 나눈 나머지 1이 자리다. 주소 하위부터 블록 내 위치, 세트 번호, 태그 순으로 나눈다. 완전 연관은 세트 번호가 없다. 집합 연관은 정해진 세트 안에서 아무 칸이나 쓴다.","블록 번호를 자리 수로 나눠 나머지 자리에 쏙."],
  "cq06-15": ["A와 B를 차례로 넣고 A를 한 번 더 읽었다. 새 C를 넣으려면?","먼저 들어온 것을 내보내는 FIFO는 A, 가장 오래 안 쓴 것을 내보내는 LRU는 B를 고른다.","FIFO는 입장 순, LRU는 마지막 출석이 먼 순."],
  "cq06-16": ["캐시에서 값을 고친 직후 주기억장치에도 새 값이 있을까?","즉시 쓰기는 매번 아래에도 기록한다. 나중 쓰기는 수정 표시를 해 두고 교체될 때 반영한다.","바로 쓰면 동시 보고, 미루면 수정 딱지."],
  "cq06-17": ["1차 실패율이 10%, 거기서 2차도 실패할 확률이 20%다.","메모리까지 가는 비율은 0.1×0.2=2%다. 추가 시간이 각각 1, 5, 100이면 평균은 1+0.1×5+0.02×100=3.5다.","두 문 모두 못 지나갈 확률은 실패율끼리 곱!"],
  "cq06-18": ["명령을 읽는 동시에 데이터도 읽고 싶다.","명령 캐시와 데이터 캐시를 나누면 경합이 줄어든다. 통합 캐시는 필요에 따라 두 용도가 공간을 나눠 쓸 수 있다.","명령과 값, 나누면 두 길 합치면 공간 공유."],
  "cq06-19": ["두 코어가 같은 값을 복사해 뒀는데 한쪽만 고쳤다.","다른 사본을 무효화하거나 새 값으로 갱신해 일관성을 지킨다. 스누핑은 공유 버스를 감시하고 디렉터리는 사본 위치를 기록한다.","버스에서 엿들어 스누핑, 명부로 찾아 디렉터리."],
  "cq07-1": ["전원을 껐다 켜도 운영체제 파일이 남아 있는 곳은 보조기억장치다.","전원을 넣으면 펌웨어가 장치를 점검하고 부트로더가 운영체제 핵심을 주기억장치에 올린다.","펌웨어가 시동, 부트로더가 운영체제를 태운다."],
  "cq07-2": ["디스크 두 장에 자료를 나누면 속도를, 똑같이 복사하면 장애 대비를 기대한다.","RAID 0은 분산 저장이라 한 장만 고장 나도 위험하다. RAID 1은 미러링이라 같은 크기 두 장 중 한 장 분량을 쓴다.","0은 여벌 0장, 1은 거울 한 쌍."],
  "cq07-3": ["데이터 101과 011의 XOR은 110이다. 이 값을 검사 정보로 남긴다.","101을 잃어도 011과 110을 XOR하면 101이 복원된다. 패리티는 원본을 한 벌 더 저장하지 않고 복구를 돕는다.","XOR로 남겨 둔 흔적, 남은 값과 XOR로 복구."],
  "cq07-4": ["각 1TB인 디스크 5장으로 RAID 5를 꾸리면 실제 용량은 얼마일까?","패리티를 여러 디스크에 분산하되 총 한 장 분량이라 4TB다. RAID 6은 두 장 분량을 빼 3TB다.","5는 하나 빼고 6은 둘 빼니 다섯 장이면 넷과 셋."],
  "cq07-5": ["디스크 네 장을 두 장씩 복제한 다음 두 묶음에 데이터를 나눈다.","복제 후 분산은 RAID 10, 분산 후 복제는 RAID 01이다. 1TB 네 장이라면 둘 다 유효 용량은 2TB다.","10은 1부터 거울 세우고 0으로 나눈다."],
  "cq07-6": ["SSD는 같은 자리에 계속 쓰면 특정 셀이 먼저 닳는다.","웨어 레벨링은 쓰기를 분산한다. TRIM은 더 쓰지 않는 영역을 알려 주고 가비지 컬렉션은 유효 자료를 모아 빈 블록을 확보한다.","닳지 않게 골고루, 안 쓰는 건 표시, 빈칸은 모아서."],
  "cq07-7": ["빠른 처리기가 느린 프린터에 맞춰 계속 기다리면 낭비가 크다.","입출력 모듈이 중간에서 데이터를 임시 보관하고 장치 상태를 전달하며 속도 차이를 조절한다.","빠른 손과 느린 손 사이 완충 바구니."],
  "cq07-8": ["장치의 제어 값을 메모리를 읽듯 같은 명령으로 읽을 수 있다.","메모리 사상 방식은 주소 공간을 함께 쓴다. 분리형 입출력은 전용 주소 공간과 별도 명령을 사용한다.","주소도 명령도 같이 쓰면 메모리 사상."],
  "cq07-9": ["공통 시계가 없다면 보내는 쪽과 받는 쪽이 준비 상태를 알려야 한다.","스트로브는 한쪽의 신호로 시점을 알린다. 핸드셰이킹은 상대의 응답까지 주고받는다.","스트로브는 손짓 한 번, 악수는 응답까지."],
  "cq07-10": ["완료됐는지 계속 물을까, 끝났을 때 알려 달라고 할까?","반복 확인은 폴링, 장치가 알려 주면 인터럽트다. 데이터까지 CPU를 거치지 않고 옮기면 DMA다.","물어보면 폴링, 알려 주면 인터럽트, 직접 나르면 DMA."],
  "cq07-11": ["키보드 입력이 오자 하던 계산을 잠깐 멈추고 입력을 처리한다.","복귀할 상태를 저장하고 처리 루틴을 실행한 뒤 복원한다. 장치 요청은 외부, 명령 실행 중의 예외는 내부 요인이다.","책갈피 꽂고 급한 일 보고 돌아오기."],
  "cq07-12": ["여러 장치가 한꺼번에 알리면 누가 요청했는지 찾아야 한다.","소프트웨어가 차례로 물으면 폴링, 승인 신호가 장치를 따라 전달되면 데이지 체인이다. 뒤쪽 장치일수록 불리하다.","직접 물어 폴링, 줄 따라 승인 데이지 체인."],
  "cq07-13": ["큰 파일을 옮길 때 CPU는 시작 위치와 크기만 알려 주고 다른 일을 한다.","DMA 제어기가 버스 사용권을 얻어 장치와 메모리 사이를 전송한다. 한 번씩 사용권을 빌리면 사이클 스틸링이다.","DMA는 직접 배달, 버스 한 박자씩 빌린다."],
  "cq07-14": ["장치 제어 명령을 묶어 전담 처리기에게 맡긴다.","입출력 채널은 채널 프로그램을 실행한다. 선택 채널은 한 번에 한 장치, 다중화 채널은 여러 장치를 번갈아 처리한다.","선택은 한 분씩, 다중화는 돌아가며."],
  "cq07-15": ["어디로, 무엇을, 어떤 동작으로 보낼지 세 갈래로 나누자.","주소 버스는 위치, 데이터 버스는 값, 제어 버스는 읽기, 쓰기 신호를 나른다. 데이터 폭 32비트면 한 번에 4바이트다.","주소는 어디, 데이터는 무엇, 제어는 읽어 써!"],
  "cq07-16": ["한 번에 8바이트씩 초당 1억 번 전송한다.","이론 대역폭은 8억 바이트/초다. 실제로는 버스 요청, 승인과 대기 시간이 든다. 확장 버스는 주변 장치를 연결한다.","한 번에 몇 바이트 곱하기 초당 몇 번."],
  "cq07-17": ["세탁기의 제어 컴퓨터는 물 높이를 읽고 정해진 때 모터를 멈춘다.","기기 안에서 특정 기능을 담당하면 임베디드 시스템이다. 결과를 내는 시한까지 중요하면 실시간 요구가 있다.","기기 속에 박혀 한 가지 일, 시한까지 지키면 실시간."],
  "cq17-1": ["웹 요청은 응용에서 시작해 실제 전선의 신호가 될 때까지 내려간다.","OSI를 아래부터 물리, 데이터 링크, 네트워크, 전송, 세션, 표현, 응용 순으로 센다. 전송은 4계층이다.","물데네전세표응! 물리에서 응용까지 네 번째가 전송."],
  "cq17-2": ["편지가 여러 겹의 봉투에 들어갔다가 도착지에서 역순으로 열린다.","송신 측의 캡슐화는 계층별 제어 정보를 붙인다. 데이터 링크는 뒤에도 트레일러를 붙인다. 수신 측은 역캡슐화한다.","내려가며 포장, 올라오며 개봉."],
  "cq17-3": ["경로를 정하는 일과 대화 순서를 관리하는 일은 다른 계층이다.","3계층은 경로, 4계층은 종단 간 전달, 5계층은 대화와 동기점, 6계층은 형식 변환과 압축을 맡는다.","삼 길, 사 전달, 오 대화, 육 번역."],
  "cq17-4": ["두 장비가 메시지 모양만 맞춰도 언제 어떻게 답할지 모르면 통신이 어렵다.","프로토콜의 구문은 형식, 의미는 각 값과 동작의 뜻, 타이밍은 속도와 순서에 관한 약속이다.","무슨 모양, 무슨 뜻, 언제? 구문, 의미, 타이밍."],
  "cq17-5": ["웹 요청을 TCP에 담고 다시 IP에 담아 이더넷으로 보낸다.","HTTP는 응용, TCP는 전송, IP는 네트워크, 이더넷 프레임은 데이터 링크에 대응한다.","웹을 TCP에, TCP를 IP에, IP를 프레임에."],
  "cq17-6": ["신호만 살릴까, 프레임의 주소를 볼까, 다른 망까지 길을 찾을까?","리피터와 허브는 1계층, 브리지와 일반 스위치는 2계층, 라우터는 3계층 장비다.","허브는 신호, 스위치는 문패, 라우터는 지도."],
  "cq17-7": ["TCP/IP 4계층에는 OSI의 세션과 표현이라는 이름이 따로 없다.","맨 위 세 계층은 응용으로, 맨 아래 둘은 네트워크 접근으로 묶는다. 가운데 전송과 인터넷은 각각 4, 3계층에 대응한다.","칠 층집 위 셋과 아래 둘을 묶으면 네 층집."],
  "cq17-8": ["IP는 목적지로 패킷을 보낸다. 주소 대응과 오류 보고는 누가 할까?","IPv4에서 ARP는 IP에서 MAC, RARP는 반대 방향이다. ICMP는 오류 통지, IGMP는 멀티캐스트 그룹 관리다.","ARP는 문패 찾기, ICMP는 문제 알림, IGMP는 모임 관리."],
  "cq17-9": ["같은 자료도 어느 층에서 보는지에 따라 부르는 이름이 달라진다.","TCP 세그먼트 또는 UDP 데이터그램이 IP 패킷에 들어가고, 패킷은 프레임에 담겨 비트로 전송된다.","세그먼트를 패킷에, 패킷을 프레임에, 전선엔 비트."],
  "cq17-10": ["라우터를 지나 다음 구간으로 넘어가면 겉봉투의 주소가 바뀐다.","보통 MAC 주소는 구간마다 바뀌고 IP 주소는 양 끝을 가리킨다. 포트는 도착한 장치 안의 서비스를 구분한다.","구간마다 문패 교체, 목적지는 그대로, 도착하면 포트."],
  "cq17-11": ["경로가 여러 개면 적은 홉, 낮은 비용, 정책 중 무엇을 기준으로 삼을까?","RIP는 홉 수를 쓰는 거리 벡터, OSPF는 링크 상태, BGP는 자율 시스템 사이의 경로 벡터 방식이다.","립은 몇 홉, 오에스피에프는 길 상태, BGP는 망 사이."],
  "cq18-1": ["웹과 메일, 이름 조회에서 어떤 전송 서비스를 쓰는지 보자.","전통적인 HTTP와 SMTP는 TCP, DHCP는 UDP다. DNS는 보통 UDP로 질의하지만 TCP도 쓴다.","메일은 꼼꼼한 TCP, 주소 임대는 가벼운 UDP, DNS는 둘 다."],
  "cq18-2": ["누락된 조각을 다시 받아 순서를 맞출까, 늦은 조각은 넘길까?","TCP는 연결과 순서, 신뢰성을 제공한다. UDP는 연결 설정 없이 개별 메시지를 보내고 자체 재전송은 하지 않는다.","TCP는 줄 세워 확인, UDP는 일단 전달."],
  "cq18-3": ["UDP 헤더는 16비트짜리 칸이 네 개라 8바이트다.","출발지 포트, 목적지 포트, 길이, 체크섬이다. TCP 헤더에는 순서 번호와 확인응답 번호도 있으며 최소 20바이트다.","유디피 네 칸 팔 바이트, 출발, 도착, 길이, 검사."],
  "cq18-4": ["TCP에서 연결을 정상적으로 끝내자는 신호와 즉시 초기화하는 신호를 가르자.","FIN은 송신 종료, RST는 연결 초기화다. SYN은 순서 번호 동기화, ACK는 확인응답 번호가 유효하다는 표시다.","SYN은 시작, FIN은 끝인사, RST는 뚝!"],
  "cq18-5": ["보낼 길이 한산한지 몰라 적게 시작해서 점차 전송량을 키운다.","혼잡 제어에서 슬로 스타트는 이상적으로 왕복마다 창이 두 배로 늘고 혼잡 회피에서는 대체로 선형 증가한다. 임계값에 닿으면 두 배에서 하나씩으로 바꾼다.","슬로는 작게 출발해 두 배씩, 회피는 한 걸음씩."],
  "cq18-6": ["받는 쪽에 빈 공간이 3KB뿐이고 망은 8KB를 감당한다.","두 창 중 작은 3KB가 한도다. 수신 창이 0인 채 갱신 소식이 끊기면 지속 타이머로 다시 확인한다.","받는 창과 망의 창 중 작은 창만큼만."],
  "cq18-7": ["처음과 마지막으로 틀린 비트 사이에 맞는 비트가 있어도 된다.","버스트 오류 길이는 양 끝을 포함한 구간이다. 2번과 6번만 틀려도 길이는 6−2+1=5다.","처음부터 끝까지 양 끝도 세니 빼고 하나 더!"],
  "cq18-8": ["1011에는 1이 세 개다. 짝수 패리티를 맞추려면 1을 덧붙인다.","한 비트가 바뀌면 홀짝이 달라져 검출한다. 두 비트가 바뀌면 홀짝이 그대로라 놓칠 수 있다.","한 번 뒤집히면 들키고 두 번이면 홀짝 제자리."],
  "cq18-9": ["4비트 조각 1111과 0010을 더하면 10001이다.","체크섬은 넘친 1을 아래로 돌려 0010을 만든 뒤 뒤집어 1101을 보낸다. 수신 합은 모두 1이어야 한다.","넘친 1은 꼬리로, 마지막엔 몽땅 뒤집기."],
  "cq18-10": ["CRC에서 생성식이 1011이면 왜 0을 세 개 붙일까?","최고차수가 3이라 나머지 자리가 셋이다. 0을 붙인 뒤 뺄셈 대신 XOR로 나누고 그 나머지를 원문 뒤에 붙인다.","생성식 자릿수보다 하나 덜, 그만큼 0을 뒤에."],
  "cq18-11": ["멀리 있는 송신자에게 다시 보내 달라고 하기 어렵다면 처음부터 복구 정보를 넣는다.","수신자가 스스로 고치면 FEC, 재전송을 요청하면 ARQ다. 최소 해밍 거리가 3이면 한 비트 오류를 고칠 수 있다.","FEC는 혼자 수선, ARQ는 다시 요청."],
  "cq18-12": ["데이터 4비트에 검사 비트 r개를 더한다. 정상인 경우도 표시할 번호가 필요하다.","2ʳ≥4+r+1을 만족하는 최소 r은 3이다. 7자리 중 1, 2, 4번이 검사 자리다. 틀린 검사 자리 번호를 더하면 오류 자리다.","검사 자리는 1, 2, 4, 8, 정상 자리 하나도 세자."],
  "cq18-13": ["공유 회선에서 누가 보낼지, 얼마나 보낼지, 틀리면 어떻게 할지 나눈다.","각각 회선, 흐름, 오류 제어다. 주국이 보낼 자료가 있는지 종국에 물으면 폴링, 받을 준비를 확인하면 셀렉션이다.","차례는 회선, 양은 흐름, 틀리면 오류."],
  "cq18-14": ["한 장 보내고 답을 기다리는 동안 긴 회선은 비어 있다.","정지 대기는 미확인 프레임이 하나다. 슬라이딩 윈도우는 창 크기만큼 미리 보내고 확인받은 만큼 창을 옮긴다.","한 장씩 기다릴까 창만큼 밀어둘까?"],
  "cq18-15": ["프레임 끝의 검사값이 맞지 않으면 수신자는 손상을 알 수 있다.","FCS는 오류 검출용이다. 누락과 중복은 순서 번호로, 응답이 오지 않는 상황은 타이머로 다룬다.","끝의 FCS는 흠집, 번호는 빠짐, 시계는 기다림."],
  "cq18-16": ["수신자는 받았지만 응답만 사라졌다. 같은 프레임이 또 도착하면?","정지 대기 ARQ는 0과 1을 번갈아 붙인다. 같은 번호가 다시 오면 중복 전달을 막고 확인응답만 다시 보낸다.","0과 1 번갈아, 또 온 번호는 답만 한 번 더."],
  "cq18-17": ["1~5번 중 3번만 사라지고 4, 5번도 이미 전송했다.","Go-Back-N은 3번부터 다시 보낸다. 선택적 재전송은 정상 도착분을 보관하고 3번만 다시 받는다.","고백엔(Go-Back-N) 그때부터 다시, 선택은 빠진 것만!"],
  "cq18-18": ["프레임의 경계를 특별한 문자로 알릴 수도 있고 비트 무늬로 알릴 수도 있다.","BSC는 문자 중심, HDLC는 비트 중심이다. HDLC는 내용에 1이 다섯 번 연속 나오면 0을 끼워 경계와 구분한다.","HDLC는 일이 다섯이면 영 하나 끼워!"],
  "cq19-1": ["같은 기기도 네트워크에서 쓰는 이름표가 여러 개다.","일반 이더넷 MAC 주소는 48비트, IPv4는 32비트, IPv6는 128비트다. 포트 번호는 16비트다.","맥은 48, IP는 넷에 32 여섯에 128, 포트 16."],
  "cq19-2": ["IPv4 주소 뒤의 /26은 왼쪽 26비트가 망 부분이라는 뜻이다.","마스크는 1이 26개다. 마지막 바이트 11000000은 192이므로 255.255.255.192가 된다.","슬래시 뒤 숫자만큼 왼쪽에 1 세우기."],
  "cq19-3": ["기존 /24를 /26으로 나누면 망 번호에 두 자리를 더 쓴다.","서브넷은 2²=4개다. 각각 남은 6비트로 주소 64개를 만들며 일반적인 호스트용은 양 끝을 뺀 62개다.","빌린 비트로 망을 세고 남은 비트로 집 세고 양 끝 빼기."],
  "cq19-4": ["192.168.1.77/26이 속한 구간을 찾자. 한 묶음은 64개다.","마지막 수가 64~127에 속한다. 망 주소 끝은 64, 방송 주소는 127, 일반 호스트는 65~126이다.","64칸씩 줄 세워 77은 64부터 127반."],
  "cq19-5": ["192.168.2.0/24와 192.168.3.0/24는 셋째 바이트 끝 한 자리만 다르다.","공통 앞자리 23비트를 남기면 192.168.2.0/23이다. 같은 크기라도 경계가 맞지 않으면 정확히 묶이지 않는다.","앞이 같고 경계 맞은 두 묶음은 접두사 한 칸 줄이기."],
  "cq19-6": ["IPv4 헤더의 IHL 값이 5이고 전체 길이가 100이다.","IHL 단위는 4바이트라 헤더는 20바이트, 데이터는 80바이트다. 헤더 체크섬은 데이터까지 검사하지 않는다.","IHL의 한 걸음은 4바이트."],
  "cq19-7": ["첫 조각의 데이터가 1,480바이트다. 다음 조각은 몇 번부터 시작할까?","오프셋 단위는 8바이트라 1,480÷8=185다. 헤더는 빼고 센다. 마지막 조각의 MF는 0이다.","조각 시작은 앞 데이터 나누기 팔, 마지막 MF는 영."],
  "cq19-8": ["같은 곳에 연달아 보낸 두 IP 패킷도 다른 길로 갈 수 있다.","IP는 비연결형 최선형 전달이다. 도착과 순서를 보장하지 않아 필요한 경우 상위 계층에서 처리한다.","IP는 최선만, 도착 순번 보증은 안 해."],
  "cq19-9": ["예전 클래스 방식에서 첫 바이트가 172라면 무엇일까?","128~191은 B라 기본 /16이다. 일반적인 A는 1~126에 /8, C는 192~223에 /24다. 명시한 접두사가 있으면 그것을 따른다.","A는 8, B는 16, C는 24. 여덟 칸씩 넓어진다."],
  "cq19-10": ["주소가 길어진 IPv6는 기본 헤더의 크기를 고정했다.","주소는 128비트, 기본 헤더는 40바이트다. 옵션은 확장 헤더로 분리하고 중간 라우터는 단편화하지 않는다.","IPv6는 128비트 주소에 40바이트 기본 모자."],
  "cq19-11": ["2001:0db8:0:0:0:0:0:1을 짧게 쓰면 2001:db8::1이다.","각 묶음의 앞쪽 0은 생략한다. 연속된 0 묶음을 줄이는 이중 콜론은 한 주소에서 한 번만 쓴다.","앞 영은 쏙, 연속 영은 쌍점 딱 한 번!"],
  "cq19-12": ["새 규격의 패킷을 옛 망 안에서 옮기기 위해 옛 봉투에 넣었다.","감싸서 통과시키면 터널링, 두 규격을 함께 지원하면 이중 스택, 주소와 형식을 바꾸면 변환이다.","감싸면 터널, 둘 다 쓰면 이중, 갈아입히면 변환."],
  "cq19-13": ["같은 주소를 가진 여러 서버 중 경로상 가까운 하나에만 전달한다.","하나를 골라 보내면 애니캐스트, 그룹 전체는 멀티캐스트, 특정 하나는 유니캐스트다. IPv6에는 브로드캐스트가 없다.","유니는 너 하나, 애니는 가까운 하나, 멀티는 모임 전부."],
  "cq20-1": ["두 장비가 선 하나를 전용으로 쓸까, 여러 장비가 함께 쓸까?","둘을 바로 이으면 점대점, 한 회선을 공유하면 다중점이다. 교환망은 중간 장비가 통신할 길을 연결한다.","둘만 만나면 점대점, 한 선 돌려 쓰면 다중점."],
  "cq20-2": ["장비 5대를 모두 서로 직접 연결하려 한다.","각자 4개씩 세면 선마다 두 번 겹친다. 완전 연결은 5×4÷2=10개, 일반식은 n(n−1)/2다.","모두 모두 악수하면 n명 곱하기 이웃 수의 절반."],
  "cq20-3": ["컴퓨터 한 대의 선이 끊길 때와 중앙 장치가 고장 날 때를 비교하자.","성형은 개별 선 고장을 격리하지만 중앙에 의존한다. 버스형은 공통 선, 단순 링형은 고리의 단절에 취약하다.","별은 중심, 버스는 큰길, 링은 끊어진 고리 조심."],
  "cq20-4": ["방송, 무전기, 전화는 상대에게 말할 수 있는 시점이 다르다.","방송은 단방향, 번갈아 말하는 무전기는 반이중, 동시에 말하고 듣는 전화는 전이중이다.","라디오 일방, 무전기 교대, 전화는 동시."],
  "cq20-5": ["이어폰과 휴대폰에서 시작해 사무실, 도시, 국가 사이로 범위를 넓혀 보자.","개인 주변은 PAN, 근거리는 LAN, 도시권은 MAN, 광역은 WAN이다. 인터넷은 여러 망을 연결한 망이다.","내 주변 팬, 동네 랜, 도시 맨, 멀리 완."],
  "cq20-6": ["이더넷은 같은 링크 안에서 어떤 장치에 프레임을 줄지 판단한다.","IEEE 802.3이 이더넷 표준이다. 데이터 링크의 아래쪽 MAC은 매체 접근과 주소, 위쪽 LLC는 논리 링크 제어를 담당한다.","이더넷은 802.3, 아래 맥이 길목을 잡는다."],
  "cq20-7": ["공유 선이 비어 있어 둘이 동시에 보내면 충돌할 수 있다.","반이중 이더넷의 CSMA/CD는 충돌을 감지하면 전송을 멈추고 임의 시간 뒤 재시도한다. 전이중 링크에는 필요 없다.","CD는 충돌 듣고 멈춰, 전이중은 길이 두 개."],
  "cq20-8": ["태그 없는 기본 이더넷 프레임에 최소 데이터 46바이트를 담는다.","헤더 14와 검사값 4를 더하면 최소 64바이트다. 최대 데이터 1,500이면 1,518바이트다. 프리앰블은 제외한다.","앞 14 뒤 4, 속 46이면 합 64."],
  "cq20-9": ["허브를 스위치로 바꾸면 동시에 통신하기 쉬워진다.","허브는 충돌 영역 하나를 공유한다. 스위치는 포트별로 분리하며 전이중이면 충돌이 없다. 방송 영역은 별도로 나눠야 한다.","허브는 한 무대, 스위치는 포트마다 다른 무대."],
  "cq20-10": ["통화 중 아무 말도 하지 않아도 연결 자리가 예약돼 있다.","회선 교환은 설정, 전송, 해제 순이다. 통화 중 자원을 전용으로 쓰므로 조용한 시간에도 다른 사람이 쓰기 어렵다.","통화 중 침묵도 예약된 길."],
  "cq20-11": ["자료를 작은 패킷으로 나눠 그때그때 보낼 수도, 미리 경로를 정할 수도 있다.","데이터그램은 패킷별로 독립 경로를 고른다. 가상회선은 먼저 논리 경로를 설정하고 그 길로 보낸다.","낱개는 제각각, 가상회선은 같은 길."],
  "cq20-12": ["스위치가 프레임 끝까지 기다려야 오류 검사값을 볼 수 있다.","저장 후 전달은 전체를 받아 확인한다. 컷스루는 목적지를 읽고 일찍 보내므로 지연이 짧지만 오류도 전달할 수 있다.","끝 보고 검사, 앞만 보고 컷스루."],
  "cq20-13": ["두 노트북이 서로는 못 듣고 같은 AP에는 닿는다.","숨은 단말 문제다. 무선랜은 CSMA/CA로 충돌을 피하려 하며 RTS와 CTS를 이용해 주변에 사용 예정임을 알릴 수 있다.","무선은 CA, 충돌 전에 피해 가자."],
  "cq20-14": ["같은 최고 속도 54 Mbps인 802.11a와 g를 주파수로 가르자.","a는 5 GHz, g는 2.4 GHz다. b도 2.4 GHz지만 최고 11 Mbps다. n은 두 대역을 지원한다.","a는 5층, b와 g는 2.4층, n은 두 집 다."],
  "cq20-15": ["기지국이 없는 현장에서 단말끼리 망을 만들고 서로의 데이터를 넘겨준다.","애드혹 망에서는 단말이 라우터 역할도 한다. 이동으로 연결 구조가 바뀌는 형태가 MANET이다.","기지국이 없으면 이웃이 길잡이."],
  "cq20-16": ["이동 단말의 경로를 평소 갱신할까, 보낼 일이 생겼을 때 찾을까?","먼저 관리하는 방식은 DSDV, 필요할 때 탐색하는 방식은 AODV와 DSR이다. DSR은 패킷에 경로를 싣는다.","미리 길 그리는 DSDV, 불러야 찾는 AODV와 DSR."],
  "cq20-17": ["이어폰, 저전력 센서, 가까이 대는 교통카드의 통신을 구별하자.","기기 연결은 블루투스, 저전력 센서망은 지그비, 수 cm 거리의 비접촉 통신은 NFC가 대표적이다.","귀엔 블루투스, 센서엔 지그비, 코앞엔 NFC."],
  "cq20-18": ["비트를 여러 선으로 함께 보낼지 한 줄로 차례로 보낼지 정한다.","동시에 여러 비트를 보내면 병렬, 순서대로 보내면 직렬이다. 문자마다 시작, 정지 비트를 두면 비동기 전송이다.","한 줄 서면 직렬, 나란히 병렬, 문자 앞뒤에 출퇴근 표시."],
  "cq20-19": ["스위치가 목적지를 정할 때 어느 정보까지 들여다볼까?","L2는 MAC 주소, L3는 IP 주소, L4는 포트, L7은 웹 요청의 경로 같은 응용 내용까지 본다.","2층 맥, 3층 IP, 4층 포트, 7층 내용."],
  "cq08-1": ["월급 계산은 모아 두었다가 처리해도 되지만 자동차 제어는 제때 끝내야 한다.","모아서 실행하면 일괄 처리, 사용자마다 짧게 번갈면 시분할, 마감 시점 준수가 핵심이면 실시간 처리다.","모아 일괄, 나눠 시분할, 늦으면 안 돼 실시간."],
  "cq08-2": ["같은 편집기 파일을 두 번 실행하면 실행 상태를 따로 가질 수 있다.","저장된 명령은 프로그램, 실행 중인 단위는 프로세스다. 계산이 많으면 CPU 중심, 장치 대기가 많으면 입출력 중심이다.","악보는 프로그램, 연주 중이면 프로세스."],
  "cq08-3": ["함수를 호출할 때 잠시 생기는 변수와 실행 중 직접 확보한 공간을 구분하자.","함수의 자동 변수는 보통 스택, 동적 할당은 힙이다. 명령은 코드, 전역, 정적 변수는 데이터 영역에 놓인다.","잠깐은 스택, 빌리면 힙, 오래 사는 전역은 데이터."],
  "cq08-4": ["디스크 읽기가 끝난 프로세스가 바로 실행될까?","대기에서 준비로 옮긴다. CPU를 배정받아야 실행이다. 실행 중 시간을 다 써도 준비로 돌아간다.","다 기다렸어도 준비 줄로, CPU 받아야 실행!"],
  "cq08-5": ["다른 작업으로 넘어갔다가 원래 위치에서 계속하려면 책갈피가 필요하다.","운영체제는 PC와 레지스터 등 실행 상태를 PCB에 저장하고 다음 작업의 상태를 복원한다. 이 과정이 문맥 교환이다.","자리 바꾸기 전에 PCB에 책갈피."],
  "cq08-6": ["한 앱이 파일을 받으면서 화면도 그린다. 두 작업은 무엇을 같이 쓸까?","같은 프로세스의 스레드는 코드, 데이터, 힙을 공유한다. 실행 위치와 레지스터, 호출 스택은 각자 갖는다.","팀의 책상은 같이, 내 진도와 스택은 따로."],
  "cq08-7": ["화면이 계속 반응하도록 오래 걸리는 계산을 별도 스레드에 맡긴다.","스레드마다 실행 상태를 TCB에 기록한다. 공유 데이터는 동시에 바뀔 수 있어 접근 순서를 조정해야 한다.","스레드 한 명마다 TCB 하나, 공용 장부는 차례로."],
  "cq08-8": ["자식이 끝났는데도 부모가 종료 결과를 아직 읽지 않았다.","종료 기록이 남은 자식은 좀비다. 살아 있는 자식보다 부모가 먼저 끝나면 고아 프로세스가 된다.","죽고도 기록 남으면 좀비, 부모 먼저 떠나면 고아."],
  "cq08-9": ["실행할 준비가 됐지만 잠시 중단된 작업이 있다.","중단 해제와 CPU 배정은 다른 일이다. 준비 상태로 돌아온 뒤에도 스케줄러가 우선순위 등을 보고 실행할 작업을 고른다.","중단 해제는 출전 자격, 선발은 스케줄러."],
  "cq08-10": ["유닉스에서 fork가 한 번 성공하면 같은 지점에서 부모와 자식이 각각 이어 간다.","자식이 받은 반환값은 0, 부모가 받은 값은 자식의 번호다. 둘 다 다시 fork에 성공하면 총 4개가 된다.","포크 갈림길, 자식은 빵점 부모는 자식 번호."],
  "cq08-11": ["두 프로세스가 쪽지를 주고받거나 같은 칠판을 바라본다.","쪽지를 보내면 메시지 전달, 같은 영역을 읽고 쓰면 공유 메모리다. 공유 메모리에서는 동시 수정에 주의한다.","편지 주면 메시지, 칠판 나누면 공유 메모리."],
  "cq08-12": ["명령창에 파일 복사를 입력하면 누가 실제 장치를 움직일까?","셸이 명령을 해석하고 커널이 시스템 호출을 통해 파일과 장치를 관리한다. 유닉스는 다중 사용자와 다중 작업을 지원한다.","껍질 셸은 주문 접수, 알맹이 커널은 실제 처리."],
  "cq08-13": ["이름이 다른 두 경로가 같은 아이노드를 가리킨다.","하드 링크는 같은 파일의 다른 이름이다. 아이노드에는 소유자, 권한, 크기, 블록 위치가 있고 이름은 디렉터리에 있다.","이름은 문패, 아이노드는 집 한 채."],
  "cq08-14": ["안드로이드 앱이 카메라를 쓸 때 하드웨어를 직접 제어하지 않아도 된다.","아래에는 리눅스 커널, 위에는 런타임과 앱 프레임워크가 있다. 앱은 제공된 기능과 권한 체계를 통해 자원을 쓴다.","리눅스가 바닥을 받치고 앱은 위에서 권한 요청."],
  "cq09-1": ["A는 프린터를 잡고 스캐너를 기다린다. B는 스캐너를 잡고 프린터를 기다린다.","서로가 쥔 자원을 기다려 모두 진행하지 못하면 교착 상태다. 한 작업만 계속 밀리는 기아와 구별한다.","네 것 내놔, 네가 먼저! 둘 다 멈추면 교착."],
  "cq09-2": ["교착 상태가 가능한 상황인지 네 가지를 확인한다.","한 번에 하나만 사용, 가진 채 추가 요청, 강제로 못 뺏음, 돌고 도는 기다림이다. 상호배제, 점유대기, 비선점, 순환대기가 모두 필요하다.","혼자 쥐고 더 달라, 뺏지 마, 빙 돌아!"],
  "cq09-3": ["막히는 조건을 없앨까, 매번 안전한지 볼까, 막힌 뒤 찾아낼까?","조건을 끊으면 예방, 안전한 요청만 허용하면 회피, 발생 뒤 검사하고 해결하면 탐지와 회복이다.","조건 잘라 예방, 안전 확인 회피, 걸린 뒤엔 회복."],
  "cq09-4": ["모든 작업이 먼저 프린터, 그다음 스캐너 순으로만 요청하게 한다.","순서를 고정하면 순환대기를 끊는다. 필요한 자원을 한꺼번에 요청하게 하면 점유대기를 끊는다.","줄 세우면 못 돌고, 한꺼번에 주면 쥐고 못 기다려."],
  "cq09-5": ["남은 자원이 2개이고 A가 2개, B가 3개를 더 원한다. A는 이미 1개를 쥐고 있다.","A부터 끝내면 가용량이 3개가 돼 B도 끝난다. 은행가 알고리즘은 이런 완료 순서가 하나라도 있으면 안전하다고 본다.","한 명씩 다 갚을 순서가 있으면 은행은 안심."],
  "cq09-6": ["이미 서로 기다리는 작업을 어떻게 다시 움직이게 할까?","일부를 종료하거나 자원을 회수하고 이전 상태로 되돌린다. 희생자를 고를 때 같은 작업만 반복해서 고르면 기아가 생긴다.","멈춘 줄은 풀되 같은 사람만 내보내면 굶는다."],
  "cq09-7": ["긴 계산 도중 더 짧은 작업이 도착했다. 실행을 끊고 넘길 수 있을까?","가능하면 선점형이다. SRT는 남은 시간이 가장 짧은 작업을 고르므로 짧은 작업이 계속 오면 긴 작업이 밀릴 수 있다. FCFS, SJF, HRN은 비선점이고 RR, SRT는 선점이다.","더 짧은 놈이 또 오면 긴 놈은 또 굶는다."],
  "cq09-8": ["8초, 2초, 1초짜리가 이 순서로 시각 0에 도착했다.","FCFS 대기는 0, 8, 10초다. SJF는 1, 2, 8초 순으로 처리해 대기가 0, 1, 3초로 줄어든다.","온 순서 FCFS, 짧은 순서 SJF."],
  "cq09-9": ["급한 작업만 먼저 처리하니 덜 급한 작업이 끝없이 기다린다.","오래 기다릴수록 우선순위를 높이는 에이징으로 기아를 줄인다. 큰 번호가 높은 순위인지는 문제에서 확인한다.","오래 기다려 나이 먹으면 순위도 올라!"],
  "cq09-10": ["5초짜리 작업에 한 번에 2초씩 허용한다.","라운드 로빈에서는 2, 2, 1초로 나눠 실행한다. 시간 할당량이 작으면 문맥 교환 부담이 커지고 매우 크면 FCFS에 가까워진다.","라운드마다 한 조각, 잘게 썰수록 교체는 자주."],
  "cq09-11": ["새 작업은 위쪽 줄에 넣고 시간을 다 쓰면 아래쪽 줄로 옮긴다.","다단계 큐는 보통 줄이 고정된다. 실행 이력에 따라 줄을 옮길 수 있으면 다단계 피드백 큐다.","줄 고정은 다단계, 줄 갈아타면 피드백."],
  "cq09-12": ["4초가 필요한 작업이 8초 기다렸다. 기다림까지 반영한 점수는 얼마일까?","HRN 응답비는 (8+4)÷4=3이다. 큰 값부터 고른다. 마감 시각 자체가 가장 이른 작업을 고르면 EDF다.","기다림까지 얹어 비율은 큰 것, 마감은 이른 것."],
  "cq09-13": ["시각 2에 도착해 5부터 9까지 쉬지 않고 실행했다.","반환 시간은 완료−도착=7, 대기는 반환−실행=3이다. 중간에 입출력 대기가 있다면 그 시간도 준비 큐 대기에서 뺀다.","도착부터 끝까지 반환, 내 일한 시간 빼면 대기."],
  "cq09-14": ["좌석 3개를 세마포어로 관리한다. 세 사람이 입장하면 다음 사람은 기다린다.","P는 사용 가능한 자리를 원자적으로 확보하고 V는 반납해 대기자를 깨울 수 있다. 초기값 1이면 한 번에 하나만 들어간다.","P는 표 한 장 빌려, V는 빈자리 돌려줘."],
  "cq09-15": ["두 작업이 모두 잔액 10을 읽고 각자 1을 더해 11을 기록했다.","기대값 12가 나오지 않는 이유는 읽기와 쓰기가 엇갈렸기 때문이다. 실행 순서에 따라 결과가 변하면 경쟁 상태다.","둘이 더했는데 하나만 남았다, 경쟁하다 갱신 실종!"],
  "cq09-16": ["공유 장부를 고치는 코드 구간에 한 사람씩만 들어가게 한다.","임계구역 해법은 동시 진입 금지인 상호배제, 비었을 때 결정이 진행되는 진행 조건, 끝없이 밀리지 않는 한정 대기를 만족해야 한다.","한 명씩, 비면 들어가고, 무한정 기다리지 않게."],
  "cq10-1": ["4 KiB 페이지에 10 KiB를 넣으려면 세 칸이 필요하다.","마지막 2 KiB가 비는 내부 단편화다. 가상 공간은 페이지, 물리 공간은 같은 크기의 프레임으로 나눈다.","크기 고정 페이지, 자투리는 칸 안에."],
  "cq10-2": ["페이지 크기가 1,024바이트이고 논리 주소가 2,050이다.","나누면 페이지 2, 변위 2다. 페이지 2가 프레임 5에 있다면 물리 주소는 5×1,024+2=5,122다.","나눈 몫은 페이지, 나머지는 그대로 들고 프레임으로."],
  "cq10-3": ["넓은 주소 공간에서 일부만 쓰는데 모든 페이지의 표를 만들면 낭비다.","다단계 페이징은 상위 표에서 필요한 하위 표만 연결한다. 표 공간은 줄일 수 있지만 변환 때 여러 번 읽을 수 있다.","큰 목차는 먼저, 작은 목차는 필요한 것만."],
  "cq10-4": ["주소 변환 메모에서 바로 찾으면 1+100ns, 못 찾으면 1+200ns가 걸린다.","TLB 적중률 90%면 평균은 0.9×101+0.1×201=111ns다. TLB에 없어도 페이지는 메모리에 있을 수 있다.","주소 수첩에 없어도 책장엔 있을 수 있다."],
  "cq10-5": ["두 프로그램이 같은 라이브러리 코드를 각자 복사해 둘 필요는 없다.","서로 다른 페이지 표가 같은 물리 프레임을 가리키면 공유된다. 읽기, 쓰기, 실행 권한 비트로 허용 동작을 정한다.","책은 한 권, 각자 책갈피, 쓰기 권한은 따로."],
  "cq10-6": ["시작 주소가 1,000이고 길이가 200인 세그먼트에서 변위 199를 찾는다.","199는 길이보다 작아 1,199가 된다. 200부터는 범위 밖이다. 가변 길이 구간 사이에는 외부 단편화가 생길 수 있다.","변위는 길이 미만, 통과하면 시작점에 더해!"],
  "cq10-7": ["메모리보다 큰 프로그램도 지금 필요한 일부만 올리면 실행할 수 있다.","가상 메모리는 프로그램이 보는 주소와 실제 메모리를 분리한다. 당장 쓰지 않는 일부 내용은 보조기억장치의 스왑 공간에 둘 수 있다.","주소는 넓게, 지금 쓸 것만 방 안에."],
  "cq10-8": ["처음 쓰려는 페이지가 아직 메모리에 없다.","요구 페이징에서는 페이지 부재가 발생하면 유효한 접근인지 확인한다. 프레임을 확보해 읽고 표를 고친 뒤 명령을 다시 실행한다.","없는 장은 자리 잡고 읽고 표 고치고 다시!"],
  "cq10-9": ["빈 프레임이 없어 한 페이지를 내보낸다. 디스크에 다시 써야 할까?","수정된 페이지는 보존해야 한다. FIFO에서는 프레임을 늘리고도 부재가 더 많아지는 벨라디의 이상 현상이 가능하다.","더러운 장은 적고 버려, FIFO는 방 늘어도 이상 가능."],
  "cq10-10": ["프레임 두 칸에 1, 2, 1, 3, 1 순서로 접근한다.","FIFO는 3을 넣을 때 1을 빼서 총 4회 부재다. LRU는 2를 빼고 마지막 1을 살려 3회다. 최초 적재도 센다.","먼저 온 1 버리면 또 부재, 안 쓴 2 버리면 1 생존."],
  "cq10-11": ["방금 썼는지와 지금까지 몇 번 썼는지는 다른 정보다.","시계 알고리즘은 참조 비트가 1이면 0으로 바꾸고 기회를 준다. LFU는 횟수가 가장 적은 페이지를 고른다.","어제 썼나 시계가 묻고 몇 번 썼나 LFU가 센다."],
  "cq10-12": ["프로그램을 더 켰더니 CPU는 한가한데 디스크만 바빠졌다.","필요한 페이지가 계속 쫓겨나는 스래싱이다. 동시에 실행하는 작업을 줄이거나 최근 자주 쓰는 작업 집합만큼 프레임을 확보한다.","일보다 이삿짐이 많아지면 식구 수를 줄여라."],
  "cq10-13": ["디스크에서 자료를 읽으려면 팔을 옮기고 회전을 기다린 뒤 데이터를 전송한다.","탐색 시간+회전 지연+전송 시간이다. 6,000rpm은 초당 100바퀴라 한 바퀴 10ms, 평균 대기는 5ms다.","팔 옮겨, 반 바퀴 기다려, 그다음 읽어!"],
  "cq10-14": ["헤드가 50에 있고 요청이 10, 55, 80 순으로 왔다.","FCFS는 10부터, SSTF는 가장 가까운 55부터다. SCAN은 진행 방향대로 끝까지 가고 LOOK은 마지막 요청에서 돌아선다.","스캔은 종점까지, 룩은 손님 없으면 뒤돌아 룩!"],
  "cq10-15": ["헤드가 가까워도 원하는 섹터가 막 지나갔다면 한 바퀴 가까이 기다린다.","트랙 이동 거리만 따지는 방식과 회전 대기까지 합산하는 방식을 나눈다. 같은 트랙이라면 먼저 도착하는 섹터가 유리하다.","가까운 트랙도 눈앞에서 놓치면 한 바퀴."],
  "cq10-16": ["처음부터 훑을까, 위치를 계산할까, 색인을 찾아갈까?","순차 파일은 차례로 읽고 직접 파일은 키로 위치를 구한다. 색인 순차 파일은 순차 처리와 색인을 이용한 접근을 함께 지원한다.","줄 따라 순차, 번지로 직접, 목차로 색인."],
  "cq11-1": ["C 파일 여러 개를 실행 파일 하나로 합치는 과정을 따라가자.","전처리 후 컴파일하고 어셈블해 목적 파일을 얻는다. 링커가 외부 이름을 연결하고 로더가 실행할 메모리에 올린다.","미리 펼치고 번역해 조립한 뒤 링크로 잇고 로더로 올려."],
  "cq11-2": ["여러 프로그램이 같은 라이브러리 코드를 쓴다. 실행 파일마다 넣어야 할까?","정적 링킹은 필요한 코드를 포함한다. 동적 링킹은 실행 시 라이브러리와 연결하므로 실행 파일 크기를 줄일 수 있다.","정적은 싸 들고, 동적은 가서 빌려."],
  "cq11-3": ["자바는 소스를 미리 번역하는데도 실행할 때 가상 머신이 필요하다.","바이트코드로 컴파일한 뒤 가상 머신이 해석하거나 실행 중 기계어로 번역한다. 두 방식을 섞은 예다.","자바는 중간에 바이트코드 정류장이 있다."],
  "cq11-4": ["int n = 3에서 이름, 자료형, 처음 넣은 값을 구분하자.","n은 변수명, int는 정수형, 3은 초깃값이다. 선언할 때 처음 값을 주는 초기화와 나중의 대입은 다르다.","태어날 때 첫 값은 초기화, 나중에 주면 대입."],
  "cq11-5": ["C에서 count2는 되지만 2count는 이름으로 쓸 수 없다.","이름 첫머리에 숫자를 둘 수 없고 대소문자를 구분한다. sizeof(char)는 1이다. int 크기는 문제의 환경을 확인한다.","숫자는 이름 맨 앞자리 금지, char는 한 칸."],
  "cq11-6": ["함수 밖 x는 10인데 함수 안에서 int x = 3을 선언했다.","그 블록에서는 가까운 지역 x가 전역 x를 가린다. 지역 x를 바꿔도 별개인 전역 x는 10으로 남는다.","같은 이름은 가까운 블록부터 부른다."],
  "cq11-7": ["함수를 호출할 때마다 1씩 세려면 호출이 끝나도 값이 남아야 한다.","static 지역 변수는 한 번 초기화해 값을 유지한다. 자동 변수는 블록에 들어올 때마다 새로 생긴다. 보이는 범위와 수명은 별개다.","static은 함수가 떠나도 자리를 지킨다."],
  "cq11-8": ["자바에서 try 중간에 예외가 발생하면 바로 다음 줄도 실행될까?","나머지 줄을 건너뛰고 맞는 catch로 간다. 보통 finally를 거쳐 빠져나오므로 자원 정리에 쓴다.","시도는 try, 잡으면 catch, 마무리 finally."],
  "cq11-9": ["같은 합계도 반복 절차를 적거나 함수를 조합하거나 원하는 관계를 선언할 수 있다.","C는 절차형, 자바는 클래스 기반 객체지향, 리스프는 함수형, 프롤로그는 논리형의 대표 예다.","절차는 C, 객체는 자바, 함수는 리스프, 논리는 프롤로그."],
  "cq11-10": ["괄호가 몇 겹 열렸는지 제한 없이 기억하려면 스택이 유용하다.","정규 언어는 유한 오토마타, 문맥자유 언어는 푸시다운 오토마타, 문맥민감 언어는 선형 한정 기계, 0형은 튜링 기계와 짝짓는다.","유한은 정규, 스택은 괄호, 튜링은 0형."],
  "cq11-11": ["프로그램을 화살표 없이 사각형 안에 중첩해 그렸다.","나씨–슈나이더만 도표는 순차, 선택, 반복을 블록의 배치로 표현한다. 의사코드는 같은 절차를 글로 적는다.","화살표 없는 상자 속에 순서, 갈림, 반복."],
  "cq12-1": ["C에서 7/2+1은 4.5가 아닌 4가 된다.","정수끼리 먼저 나눠 소수 부분을 버린 뒤 1을 더한다. 7%2는 나머지 1이다. 7.0/2라면 3.5다.","정수 나눗셈은 몫만, %는 남은 것만."],
  "cq12-2": ["x가 3일 때 y=x++를 실행하면 두 변수는 달라진다.","후위는 3을 y에 주고 x가 4가 된다. 같은 초기값에서 y=++x라면 먼저 올려 둘 다 4다.","앞뿔(++x)은 먼저 키워 쓰고, 뒷뿔(x++)은 쓰고 키워!"],
  "cq12-3": ["6과 3을 조건으로 보면 둘 다 참이지만 비트 모양은 다르다.","6 && 3은 참인 1이다. 6 & 3은 110과 011에서 겹치는 010만 남겨 2다.","두 개면 참거짓, 한 개면 비트끼리."],
  "cq12-4": ["중괄호 없이 if가 두 번 나오고 else가 하나만 보인다.","else는 아직 짝이 없는 가장 가까운 if에 붙는다. C의 조건은 0이면 거짓이고 음수도 0이 아니면 참이다.","떠도는 else는 가까운 홀로 된 if에게."],
  "cq12-5": ["i=0부터 i<5인 동안 2씩 늘리며 i를 더한다.","본문에 들어오는 값은 0, 2, 4라 3회이고 합은 6이다. 마지막 6은 조건 검사만 하고 더하지 않는다.","마지막 문지기는 물어만 보고 안 들여보낸다."],
  "cq12-6": ["바깥 반복이 3번, 안쪽 반복이 4번이면 최대 12번이다.","안쪽에서 break를 만나면 안쪽 반복만 끝낸다. continue면 이번 회차의 남은 문장만 건너뛰고 다음 조건으로 간다.","브레이크는 한 겹 탈출, 컨티뉴는 이번만 건너!"],
  "cq12-7": ["int a[5]={2,4}에서 a[2]는 세 번째 칸이다.","일부만 초기화한 나머지 칸은 0이다. 마지막 칸은 a[4]다. a[5]를 읽으면 범위를 벗어난다.","다섯 칸은 0부터 4, 일부만 채우면 나머진 0."],
  "cq12-8": ["한 공간을 정수로도 실수로도 쓰려면 멤버가 겹치게 둔다.","union의 크기는 가장 큰 멤버와 정렬 조건으로 결정된다. enum은 정수에 이름을 붙이며 지정이 없으면 0에서 시작한다.","union은 한 방 같이, enum은 이름마다 번호."],
  "cq12-9": ["문자 'A' 하나와 문자열 \"A\"는 저장할 칸 수가 다르다.","C 문자열은 끝에 널 문자 한 칸이 필요하다. char s[]=\"ABC\"의 배열 크기는 4, 문자열 길이는 3이다.","문자열 맨 뒤엔 말 없는 널 한 자리."],
  "cq12-10": ["printf에서 %5d로 42를 출력하면 앞에 공백 세 칸이 생긴다.","5는 최소 출력 폭이다. %05d는 00042가 되고 %.2f는 소수점 아래 두 자리까지 표시한다.","폭은 앞을 채우고, 점 뒤 숫자는 소수를 다듬는다."],
  "cq13-1": ["x에 7이 들어 있고 p가 x의 주소를 기억한다.","p는 위치, *p는 그 위치의 값 7이다. &x는 x의 주소다. *p에 9를 대입하면 x도 9가 된다.","앤드는 주소를 묻고 별은 그 집 문을 연다."],
  "cq13-2": ["정수 하나가 4바이트이고 p가 첫 원소 주소 1000을 가리킨다.","p+1은 다음 원소 주소 1004다. a[i]는 *(a+i)와 같다. (*p)++는 값, p++는 가리키는 위치를 바꾼다.","포인터 한 걸음은 원소 하나 길이."],
  "cq13-3": ["함수에 숫자를 복사해 주는 경우와 그 숫자가 있는 주소를 복사해 주는 경우를 비교하자.","C는 인수 값을 복사한다. 주소를 넘기면 복사된 포인터로 원래 변수에 접근해 값을 바꿀 수 있다.","주소도 복사본이지만 찾아가는 집은 같다."],
  "cq13-4": ["f(0)=1이고 f(n)=n×f(n−1)이다. f(3)은 어디서 멈출까?","3→2→1→0까지 내려간다. 기저값 1을 받아 1×1, 2×1, 3×2 순서로 돌아와 6이 된다.","내려갈 땐 호출, 바닥 찍고 올라오며 계산."],
  "cq13-5": ["하노이 탑에서 가장 큰 원판을 옮기려면 위의 n−1개를 치웠다가 다시 올린다.","이동 횟수는 이전 횟수의 두 배에 1을 더한다. 원판 3개면 1→3→7회다. 일반식은 2ⁿ−1이다.","위의 탑 치우고 큰 것 한 번, 다시 위의 탑!"],
  "cq13-6": ["실행 전에는 원소 개수를 몰라 실행 중에 공간을 확보한다.","malloc은 공간을 확보하고 calloc은 모든 바이트를 0으로 채운다. realloc으로 크기를 바꾸고 다 쓴 공간은 free로 돌려준다.","말록은 방, 칼록은 영, 리얼록은 크기, 프리는 반납."],
  "cq14-1": ["프린터마다 내부 구조가 달라도 인쇄 기능을 같은 이름으로 호출하고 싶다.","인터페이스에 약속을 선언하고 클래스가 implements로 구현한다. 한 클래스가 여러 인터페이스를 구현할 수 있다.","인터페이스가 약속하면 implements가 실천한다."],
  "cq14-2": ["옆 클래스가 내 필드를 읽을 수 있을까? 같은 패키지인지부터 본다.","private은 선언한 클래스 내부가 기본이다. 지정자가 없으면 같은 패키지, protected는 다른 패키지의 하위 클래스에도 제한적으로 열리고 public은 공개된다.","나만, 동네, 동네와 자손, 모두에게 공개."],
  "cq14-3": ["학생마다 이름은 다르지만 전체 학생 수는 함께 관리한다.","static은 클래스가 공유한다. final은 한 번 정한 변수의 재대입을 막는다. 참조가 고정돼도 객체 내부 값은 바뀔 수 있다.","static은 같이 써, final은 다시 못 정해."],
  "cq14-4": ["부모 타입 변수에 자식 객체를 담아 재정의한 메소드를 호출한다.","오버라이딩된 인스턴스 메소드는 실제 객체인 자식 쪽이 실행된다. 오버로딩은 컴파일할 때 인수의 선언 타입 등으로 결정된다.","로딩은 번역할 때 고르고 라이딩은 실제 탄 객체 따라."],
  "cq14-5": ["자식 객체 하나를 만들었는데 부모 생성자의 출력이 먼저 보인다.","부모 부분을 초기화한 뒤 자식 생성자 본문이 이어진다. 부모 생성자를 명시적으로 고르는 호출이 super(...)다.","부모 집터 먼저, 그 위에 자식 집."],
  "cq14-6": ["도형이라는 공통 틀에는 넓이 계산을 선언하고 구체적인 식은 원과 사각형에 맡긴다.","추상 클래스는 직접 객체로 만들 수 없다. 추상 메소드와 구현이 있는 메소드를 함께 가질 수 있다.","추상은 빈 설계칸, 자식이 채워야 완성."],
  "cq14-7": ["붕어빵 틀이 하나라도 만들어진 빵마다 속은 다를 수 있다.","클래스는 상태와 행동의 설계다. 객체는 그 설계로 만든 개별 실체이고 각 인스턴스의 필드 값은 따로 유지된다.","클래스는 틀 하나, 객체는 찍어 낸 빵 여럿."],
  "cq14-8": ["전기차는 자동차의 한 종류이고 배터리를 가지고 있다.","종류 관계는 상속, 포함 관계는 집합, 합성이다. 같은 호출이 객체별로 다르게 동작하면 다형성이다.","자동차다, 그러면 상속. 배터리가 있다, 그러면 포함."],
  "cq15-1": ["첫 원소가 주소 100에 있고 한 칸이 4바이트다. 인덱스는 0부터 시작한다.","a[3]의 주소는 100+3×4=112다. 행 우선 2차원 배열에서는 앞선 행 수에 열 개수를 곱해 건너뛴다.","첫 주소에 몇 칸 곱하기 한 칸 길이를 더해."],
  "cq15-2": ["중간에 새 학생을 넣을 때 뒤 학생을 모두 옮길까, 연결만 바꿀까?","배열은 번호로 바로 찾지만 중간 삽입에 이동이 든다. 연결 리스트는 위치를 찾은 뒤 링크만 바꿀 수 있다.","배열은 바로 찾아 밀고, 연결은 따라 찾아 잇는다."],
  "cq15-3": ["A 다음이 B인 목록에 X를 끼워 넣는다.","먼저 X가 B를 가리키고 그다음 A가 X를 가리키게 한다. 삭제할 때는 A가 다시 B로 건너뛰면 된다.","새 손이 뒷손 먼저 잡고 앞손이 새 손 잡기!"],
  "cq15-4": ["마지막 노드에서도 첫 노드로 이어 갈지, 앞 노드로도 돌아갈지 구별하자.","원형은 끝이 처음을 가리킨다. 이중 연결은 앞뒤 링크를 모두 갖는다. 두 조건을 함께 만족할 수도 있다.","꼬리가 머리 물면 원형, 양손 잡으면 이중."],
  "cq15-5": ["접시 A, B, C를 차례로 쌓았다. 맨 위부터 꺼내면 C가 먼저 나온다.","마지막에 넣은 것이 먼저 나오는 스택이다. 삽입은 push, 제거는 pop이며 함수 복귀와 실행 취소에 쓰인다.","접시 맨 위, 늦게 온 게 먼저 나간다."],
  "cq15-6": ["배열 스택에서 top이 마지막 원소 번호이고 빈 상태를 −1로 정했다.","넣을 때 top을 올린 뒤 쓰고 꺼낼 때 읽은 뒤 내린다. 연결 스택은 첫 노드를 꼭대기로 삼아 링크를 바꾼다.","넣을 땐 올려 쓰고, 뺄 땐 읽고 내려."],
  "cq15-7": ["후위식 8 3 − 2 ×를 왼쪽부터 읽는다.","숫자는 쌓고 연산자가 나오면 두 개를 꺼낸다. 먼저 꺼낸 3이 오른쪽이다. 8−3=5를 넣고 2를 곱해 10이다.","먼저 나온 수는 오른쪽! 빼기와 나누기 조심."],
  "cq15-8": ["A+B×C에서 마지막에 실행되는 덧셈을 기준으로 둘로 나눈다.","전위는 + A × B C, 후위는 A B C × +다. 같은 식 트리에서 연산자를 자식들보다 먼저 적을지 나중에 적을지의 차이다.","전위는 대장 먼저, 후위는 대장 맨 뒤."],
  "cq15-9": ["먼저 도착한 인쇄 요청부터 처리한다.","뒤쪽 rear로 넣고 앞쪽 front에서 꺼내는 큐다. 선입선출이라 대기열과 너비 우선 탐색에 어울린다.","뒤에 서고 앞에서 타는 버스 줄."],
  "cq15-10": ["크기 5인 원형 큐에서 4번 다음은 (4+1)%5=0번이다.","한 칸 비우는 방식에서 front와 rear가 같으면 비었다. rear의 다음이 front면 가득 찼으므로 최대 4개가 들어간다.","두 끝 같으면 텅, 한 칸 더 가서 만나면 꽉."],
  "cq15-11": ["양 끝에서 넣고 뺄 수 있는 줄을 생각하자.","덱은 양쪽 삽입과 삭제를 허용한다. 일반 연결 큐는 앞에서 빼고 뒤에 넣으며 마지막 항목을 빼면 두 끝을 모두 비운다.","덱은 앞문 뒷문 모두 승하차."],
  "cq16-1": ["처음 듣는 사람도 각 단계를 수행해 유한한 시간 안에 답을 얻어야 한다.","알고리즘은 입력이 없을 수 있지만 출력은 있어야 한다. 명확성, 유한성, 수행 가능성을 점검하고 글이나 순서도로 표현한다.","입력 없어도 답은 있어야, 똑 부러지게 끝나야!"],
  "cq16-2": ["자료가 두 배일 때 작업량이 두 배인지 네 배인지 비교하자.","3n²+5n+2는 큰 n에서 제곱항이 지배해 O(n²)이다. 매번 절반씩 줄이는 탐색은 O(log n)이다.","큰 n 앞에 제일 높은 차수만 남는다."],
  "cq16-3": ["이진 트리에 자식 하나인 노드가 있어도 될까?","일반 이진 트리는 자식이 최대 둘이다. 정이진은 책에 따라 노드마다 자식이 0개나 2개인 트리 또는 모든 층이 꽉 찬 포화 이진 트리를 뜻한다. 완전 이진 트리는 마지막 층을 왼쪽부터 채운다.","정이진은 책마다 확인! 자식 수가 0개나 2개일까, 포화일까?"],
  "cq16-4": ["루트를 배열 1번에 저장했다. 5번 노드의 가족을 찾아보자.","왼쪽 자식은 10, 오른쪽은 11, 부모는 5÷2의 몫 2다. 링크 표현에서는 번호 대신 두 자식의 주소를 저장한다.","1번 루트면 왼쪽은 두 배, 오른쪽은 하나 더."],
  "cq16-5": ["루트 A, 왼쪽 B, 오른쪽 C인 트리를 읽는다.","루트를 먼저 적으면 전위 ABC, 사이에 적으면 중위 BAC, 끝에 적으면 후위 BCA다. 각 하위 트리에도 같은 규칙을 쓴다.","루트를 먼저, 중간, 나중에. 전, 중, 후!"],
  "cq16-6": ["루트 8에서 6을 찾는다. 왼쪽의 4를 만났다면 다음은 어디일까?","6은 8보다 작고 4보다 크므로 왼쪽 뒤 오른쪽이다. 이진 탐색 트리는 같은 비교를 반복해 빈자리에서 삽입한다.","작으면 왼쪽, 크면 오른쪽, 빈자리엔 새 식구."],
  "cq16-7": ["자식이 둘인 탐색 트리 노드를 지워도 값의 순서는 지켜야 한다.","오른쪽 서브트리의 최솟값이나 왼쪽 서브트리의 최댓값으로 대신한다. 탐색 비용은 높이에 달려 한쪽으로 쏠리면 선형까지 늘어난다.","왼쪽에서 제일 큰 놈, 오른쪽에서 제일 작은 놈!"],
  "cq16-8": ["최대 힙의 꼭대기는 가장 크다. 두 번째로 큰 값은 항상 왼쪽일까?","부모와 자식 사이만 대소 관계가 있다. 완전 이진 트리로 담고 최댓값을 끝으로 보내며 범위를 줄이면 오름차순 힙 정렬이 된다.","힙은 부모만 이기면 돼, 형제는 자유!"],
  "cq16-9": ["최대 힙에 새 최댓값을 넣으면 맨 아래에서 시작해 올라간다.","삽입은 부모와 바꾸며 올린다. 루트 삭제는 마지막 원소로 빈자리를 채우고 더 큰 자식과 바꾸며 내려간다.","새 손님은 올라가고 빈 왕좌는 끝에서 와 내려간다."],
  "cq16-10": ["한 번 훑고 무엇이 달라졌는지 보면 정렬 방식을 찾기 쉽다.","최솟값을 찾아 앞에 두면 선택, 정렬된 앞부분에 끼우면 삽입, 이웃 교환은 버블, 간격을 줄이며 삽입하면 셸이다.","선택은 골라, 삽입은 끼워, 버블은 옆끼리, 셸은 멀리."],
  "cq16-11": ["자료를 절반으로 나누는 것과 기준값을 중심으로 작은 쪽과 큰 쪽을 가르는 것을 구분하자.","나눠 정렬한 결과를 합치면 합병, 피벗으로 분할하면 퀵, 자릿수별로 분류해 모으면 기수 정렬이다.","합병은 합쳐, 퀵은 피벗, 기수는 자릿수."],
  "cq16-12": ["같은 80점인 두 학생이 정렬 후에도 처음 순서를 유지할까?","동점 순서를 보존하면 안정 정렬이다. 보통 삽입, 버블, 합병이 안정적이다. 합병은 최악에도 O(n log n), 퀵은 최악 O(n²)이다.","동점자 줄 안 바뀌면 안정, 합병은 최악에도 반씩."],
  "cq16-13": ["친구 관계를 점과 선으로 그렸다. 선 하나는 두 사람에게 한 번씩 잡힌다.","무방향 그래프의 차수 합은 간선 수의 두 배다. 방향이 있으면 들어오는 차수 합과 나가는 차수 합이 각각 간선 수다.","악수 한 번에 두 손, 차수 합은 선의 두 배."],
  "cq16-14": ["도시 100곳 사이에 길이 10개뿐이다. 모든 쌍을 표로 만들면 빈칸이 많다.","인접 행렬은 100×100칸으로 연결 여부를 바로 확인한다. 인접 리스트는 실제 이웃만 기록해 희소 그래프에 유리하다.","행렬은 빈칸까지, 목록은 이웃만."],
  "cq16-15": ["미로에서 한 길을 끝까지 파고들까, 출발점과 가까운 칸부터 넓혀 갈까?","DFS는 스택이나 재귀, BFS는 큐를 쓴다. 간선 비용이 같을 때 최소 이동 횟수는 BFS로 구한다.","깊이 쌓아 스택, 넓게 줄 서 큐!"],
  "cq16-16": ["마을 6개를 모두 잇되 고리 없이 연결하면 길이 5개다.","전체 비용을 최소화할 때 싼 간선부터 고르며 고리를 피하면 크루스칼, 현재 트리에서 가장 싸게 뻗으면 프림이다.","크루스칼은 싼 길 쇼핑, 프림은 우리 땅부터 넓혀."],
  "cq16-17": ["사물함 10개에 키 37을 넣을 때 37을 10으로 나눈 나머지를 쓴다.","해시 함수가 정한 위치는 7이다. 47도 같은 위치를 얻는다. 서로 다른 키가 같은 위치에 모이면 충돌이다.","끝자리 7번 방에 37과 47이 쾅!"],
  "cq16-18": ["7번 칸이 이미 차 있다. 그 칸에 목록을 달까, 다른 칸을 찾을까?","목록에 이어 붙이면 체이닝이다. 다른 칸을 찾으면 개방 주소법이고 8, 9처럼 한 칸씩 이동하면 선형 조사다.","붙여서 체인, 빈집 찾아 이사하면 개방 주소."],
  "cq16-19": ["30, 20, 10을 순서대로 넣으니 왼쪽으로만 길어졌다.","AVL은 양쪽 높이 차를 1 이하로 유지한다. 이 경우 오른쪽으로 한 번 돌려 20을 루트로 만든다. 꺾인 경우는 두 번 돌린다. 균형 인수는 왼쪽 높이 − 오른쪽 높이다.","왼왼은 오른쪽 한 번, 꺾였으면 두 번!"],
  "cq16-20": ["정렬되지 않은 다섯 칸에서 앞부터 하나씩 찾는다.","어느 위치든 같은 확률로 성공하면 평균 비교는 (1+2+3+4+5)÷5=3회다. 없으면 끝까지 5회 비교한다.","있으면 평균 중간쯤, 없으면 끝까지."],
  "cq21-1": ["고객 주소를 부서마다 파일에 복사했다. 한 곳만 고치면 서로 다른 주소가 남는다.","DBMS는 중복과 불일치를 줄이고 공동 이용을 돕는다. 대신 운영 비용과 장애가 미치는 범위가 커질 수 있다.","장부 따로면 주소 여럿, 한데 모으면 관리 책임도 한데."],
  "cq21-2": ["부모와 자식으로만 연결하던 데이터를 행과 열로 다루게 됐다.","계층형은 트리, 네트워크형은 복잡한 연결, 관계형은 표가 중심이다. Oracle Database와 기기에 내장하기 좋은 SQLite를 구별한다.","나무에서 그물로, 그물에서 표로."],
  "cq21-3": ["학생은 자기 성적만 보지만 학교는 전체 성적 구조를 관리한다.","개인별 관점은 외부 스키마, 전체 논리 구조는 개념 스키마, 실제 저장 방식은 내부 스키마다.","외부는 내 화면, 개념은 전체 지도, 내부는 창고."],
  "cq21-4": ["색인을 새로 만들어도 학생 성적 조회 프로그램은 그대로 동작한다.","내부 구조 변경을 위에서 의식하지 않으면 물리적 독립성이다. 단계 사이 대응은 사상, 구조 설명을 저장하는 곳은 데이터 사전이다.","창고 고쳐도 화면 그대로면 물리적 독립."],
  "cq21-5": ["표를 만들고, 행을 넣고, 동료에게 읽을 권한을 준다.","CREATE는 구조 정의 DDL, INSERT는 데이터 조작 DML, GRANT는 권한 제어 DCL이다.","DDL은 정의, DML은 만지고, DCL은 출입 통제."],
  "cq21-6": ["학생과 강의를 찾고 수강 관계를 그린 다음 실제 표로 바꾼다.","현실을 개체와 관계로 표현하면 개념 모델링이다. 관계형을 선택해 테이블과 키로 변환하면 논리 모델링이다.","현실을 그림으로, 그림을 표로."],
  "cq21-7": ["학생 여러 명이 강의 여러 개를 듣는다. 수강은 두 대상을 잇는 관계다.","전통적인 E-R 표기에서 개체는 사각형, 관계는 마름모, 속성은 타원이다. 이 수강 관계는 다대다다.","네모 주인공, 마름모 사이, 동그란 특징."],
  "cq21-8": ["학생 20명의 학번, 이름, 학과를 표로 만들었다.","가로 한 줄은 튜플, 세로 한 열은 속성이다. 차수는 열 3개, 카디널리티는 행 20개다. 속성이 가질 값의 범위는 도메인이다.","차수는 세로 칸 수, 카디널리티는 가입자 명단 몇 줄?"],
  "cq21-9": ["학번만으로 한 명을 찾을 수 있다. 이름까지 붙인 조합도 후보키일까?","식별은 되지만 이름을 빼도 되므로 최소성이 없다. 유일성과 최소성을 모두 갖추면 후보키, 그중 선택한 것이 기본키다.","슈퍼에서 군더더기 빼면 후보, 후보 중 뽑으면 기본."],
  "cq21-10": ["존재하지 않는 학과 번호를 학생 표에 넣으려 한다.","외래키가 참조할 값이 없으면 참조 무결성에 어긋난다. 기본키가 비거나 중복되면 개체 무결성 문제다.","기본키엔 빈자리 금지, 외래키엔 없는 집 주소 금지."],
  "cq21-11": ["두 반의 명단에서 양쪽 모두에 있는 학생과 한쪽에만 있는 학생을 찾는다.","공통은 교집합, 첫 명단에서 둘째를 빼면 차집합이다. 합, 교, 차는 열의 수와 대응 도메인이 맞아야 한다.","둘 다면 교집합, 앞에서 뒤를 빼면 차집합."],
  "cq21-12": ["성적표에서 90점 이상인 학생의 이름만 남기고 싶다.","셀렉트 σ는 조건에 맞는 행, 프로젝트 π는 필요한 열을 고른다. 순수 관계 대수의 프로젝트는 중복 결과를 없앤다.","셀렉트는 사람 고르고 프로젝트는 항목 고른다."],
  "cq21-13": ["이수 과목과 필수 과목을 비교해 필수를 전부 들은 학생을 찾는다.","같은 학번으로 표를 이어 붙이면 조인이다. 지정한 집합의 모든 값과 짝을 이룬 대상을 찾으면 디비전이다.","잇고 싶으면 조인, 모두 했니 물으면 디비전."],
  "cq21-14": ["학생 표를 만들면서 학번은 중복 없이, 점수는 0~100으로 정한다.","CREATE TABLE에서 학번은 PRIMARY KEY, 범위는 CHECK로 제한한다. 빈 점수까지 막으려면 NOT NULL도 지정한다.","키로 구분, 체크로 범위, 널 금지로 빈칸 봉쇄."],
  "cq21-15": ["성적을 높은 순으로 보되 동점자는 학번이 작은 순으로 보고 싶다.","SELECT로 열을 고르고 FROM으로 표를 지정한다. ORDER BY 점수 DESC, 학번 ASC처럼 앞 기준부터 적용한다.","첫 정렬 동점이면 다음 기준 출동."],
  "cq21-16": ["이름이 김으로 시작하고 전화번호가 없는 행을 찾는다.","LIKE '김%'는 뒤에 몇 글자가 와도 된다. 밑줄은 한 글자다. 빈 전화번호가 NULL이면 등호 대신 IS NULL을 쓴다.","퍼센트는 몇 글자든, 밑줄은 한 칸, 널은 IS!"],
  "cq21-17": ["학과별 평균을 내기 전 결시자를 빼고 평균 80점 이상인 학과만 남긴다.","WHERE로 행을 거르고 GROUP BY로 묶은 뒤 HAVING으로 그룹을 거른다. COUNT(*)는 전체 행, COUNT(점수)는 NULL을 제외하고 센다.","모이기 전엔 WHERE, 모인 뒤엔 HAVING."],
  "cq21-18": ["신입생을 넣고 주소를 고친 뒤 졸업생 행을 지운다.","INSERT, UPDATE, DELETE 순이다. 수정, 삭제에서 WHERE를 생략하면 모든 행이 대상이다. 테이블 정의는 남는다.","조건 잊고 바꾸면 전원 변경, 행을 지워도 표는 남아."],
  "cq21-19": ["상담 선생님에게 학생 표에서 연락처만 뺀 화면을 제공한다.","CREATE VIEW로 조회 정의를 저장한다. 일반 뷰는 원본을 조회하며 DROP VIEW로 없애도 기반 테이블은 남는다.","뷰는 창문, 창을 떼도 집은 남는다."],
  "cq21-20": ["도서관 대출 시스템을 만든다. 어떤 책을 누가 빌렸는지부터 조사한다.","요구 분석 뒤 개념 설계에서 개체 관계도, 논리 설계에서 테이블과 키, 물리 설계에서 색인과 저장 방식을 정한다.","물어보고 그려 표 짜고 창고 정해, 요구, 개념, 논리, 물리."],
  "cq22-1": ["수강생 한 명의 행을 지웠더니 강좌 정보까지 사라졌다.","삭제 이상이다. 수강생 없이는 강좌 등록이 어렵다면 삽입 이상, 강사명을 일부만 바꿨다면 갱신 이상이다. 정규화로 원인을 줄인다.","넣기 어렵고 고치면 어긋나고 지우면 덩달아 사라져!"],
  "cq22-2": ["학번이 같으면 반드시 학과가 같다. 같은 학과에 학생은 여럿이다.","학번→학과는 성립해도 역방향은 성립하지 않는다. 왼쪽 값 하나에 오른쪽 값이 둘이면 함수 종속이 깨진다.","화살표 왼쪽 하나에 오른쪽 둘이면 탈락."],
  "cq22-3": ["수강 표의 키가 학번과 과목인데 학생 이름은 학번만으로 정해진다.","한 칸에 한 값은 1정규형, 이런 부분 종속을 없애면 2정규형, 일반 속성 사이의 이행 종속까지 없애면 3정규형이다. 모든 결정자가 후보키면 BCNF다.","한 칸 한 값, 부분 떼고 이행 떼고!"],
  "cq22-4": ["계좌에서 돈을 빼고 상대 계좌에 넣는 과정은 하나로 끝나야 한다.","전부 반영하거나 전부 취소하면 원자성이다. 규칙 유지는 일관성, 동시 실행 간 간섭 제한은 격리성, 확정 결과 보존은 지속성이다.","원래 일은 격식 있게 지속! 원자, 일관, 격리, 지속."],
  "cq22-5": ["잔액을 읽어 새 값을 썼지만 아직 거래 확정 전이다.","마지막 명령 실행 직후는 부분 완료 상태다. COMMIT이 성공하면 완료된다. 중간에 실패하면 ROLLBACK으로 변경을 취소한다.","마지막 줄은 부분 완료, 확정 도장은 커밋."],
  "cq22-6": ["잔액이 100에서 80으로 바뀌기 전후의 값을 기록해 둔다.","로그의 변경 전 값은 취소, 변경 후 값은 재실행에 쓴다. 선행 기록은 변경된 데이터보다 관련 로그를 먼저 안전하게 저장하는 원칙이다.","장부보다 일지를 먼저, 전 값은 취소 후 값은 재실행."],
  "cq22-7": ["장애 당시 확정한 거래는 디스크에 안 남았고 미확정 변경은 이미 남아 있다.","확정분을 다시 쓰면 REDO, 미확정분을 되돌리면 UNDO다. 지연 갱신은 확정 전 변경을 데이터베이스에 쓰지 않는다.","끝낸 건 다시 해, 못 끝낸 건 되감아."],
  "cq22-8": ["두 거래가 같은 잔액을 읽어 수정한 뒤 나중 기록이 앞선 계산을 덮었다.","갱신 손실이다. 확정 전 남의 값을 읽으면 더티 리드, 같은 행을 재조회해 값이 달라지면 반복 불가능 읽기다.","덮어써서 손실, 덜 익은 값 읽으면 더티."],
  "cq22-9": ["두 거래의 연산이 섞여 있어도 한 거래씩 끝낸 것과 같은 효과를 낼 수 있다.","같은 항목을 쓰거나 읽고 적어도 한쪽이 쓰기라면 순서에 따라 간선을 긋는다. 선행 그래프에 고리가 없으면 충돌 직렬 가능하다.","같은 곳에 한쪽은 쓰기, 순서 화살표 고리 검사!"],
  "cq22-10": ["여러 명이 한 장부를 읽을 수 있지만 누군가 쓰는 동안에는 배타적으로 써야 한다.","공유 로크끼리는 양립한다. 배타 로크는 다른 거래의 공유, 배타 로크와 모두 충돌한다.","읽는 손은 여럿, 쓰는 손은 혼자."],
  "cq22-11": ["처음에는 잠금을 늘리다가 하나라도 풀면 새 잠금을 얻지 않는다.","2단계 로킹은 확장과 축소로 나뉜다. 충돌 직렬 가능성을 보장해도 교착은 생길 수 있다. 낙관적 제어는 확정 전에 충돌을 검증한다.","모을 땐 모으기만, 풀기 시작하면 더 못 잡아."],
  "cq23-1": ["요구를 확정한 뒤 설계, 구현, 시험 순으로 한 단계씩 마친다.","폭포수 모델은 단계와 산출물이 분명하지만 뒤늦게 요구가 바뀌면 되돌아갈 비용이 크다. V 모델은 개발 단계와 시험 단계를 대응시킨다.","폭포는 한쪽으로, V는 건너편 시험과 짝."],
  "cq23-2": ["사용자가 원하는 화면이 모호해 일단 작동하는 모형부터 보여 줬다.","요구 확인이 목적이면 프로토타입, 매 회전마다 위험을 먼저 분석하면 나선형, 기능을 나눠 인도하면 점증적 모델이다.","모르면 모형, 위험하면 나선, 조금씩 주면 점증."],
  "cq23-3": ["도서 대출을 처리 절차로 쪼갤 수도 있고 책과 회원의 협력으로 볼 수도 있다.","기능 중심은 구조적 방법, 객체 중심은 객체지향이다. 통합 프로세스는 유스케이스와 아키텍처를 중심으로 반복한다.","절차로 자르고 객체로 묶고 유스케이스로 반복."],
  "cq23-4": ["짧은 주기로 동작하는 기능을 보여 주고 다음 계획에 피드백을 반영한다.","애자일은 고객 협력과 변화 대응을 중시한다. 스크럼은 스프린트, XP는 짝 프로그래밍과 테스트 우선 개발이 단서다.","스크럼은 짧게 뛰고 XP는 짝지어 먼저 시험."],
  "cq23-5": ["회원 등록, 명단 출력, 단순 조회를 세어 소프트웨어 규모를 추정한다.","기능 점수는 외부 입력, 출력, 조회와 내부 논리 파일, 외부 연계 파일을 구분한다. 각 개수에 복잡도 가중치를 곱해 더한다.","입출조회 셋에 안팎 파일 둘, 다섯 기능에 가중치."],
  "cq23-6": ["결제 때마다 본인 확인을 하고 조건이 맞을 때만 쿠폰을 적용한다.","항상 사용하는 공통 기능은 include, 조건부 추가는 extend다. 확장 화살표는 쿠폰 적용에서 기본 유스케이스인 결제로 향한다.","늘 포함하면 include, 가끔 덧대면 extend."],
  "cq23-7": ["반복되는 설계 고민에 이미 검토된 해결 구조를 붙여 쓴다.","객체를 어떻게 만들지는 생성 패턴, 어떻게 조립할지는 구조 패턴, 어떻게 협력할지는 행위 패턴이다.","낳고 엮고 행동해, 생성, 구조, 행위."],
  "cq23-8": ["설정 객체는 한 개만 두고 복잡한 주문 객체는 단계별로 만들고 싶다.","인스턴스 하나를 관리하면 싱글턴, 단계별 조립은 빌더다. 어떤 클래스를 만들지 하위 클래스가 고르면 팩토리 메소드다.","하나만 싱글, 차근차근 빌더, 자식에게 팩토리."],
  "cq23-9": ["기존 부품의 연결 규격이 달라 중간에 변환기를 끼웠다.","인터페이스를 맞추면 어댑터, 감싸서 기능을 더하면 데코레이터, 접근을 대신 관리하면 프록시다.","규격은 어댑터, 장식은 데코레이터, 대리는 프록시."],
  "cq23-10": ["한 모듈에 결제 계산과 화면 색상 변경이 섞이면 함께 묶인 이유가 약하다.","한 기능에 집중할수록 응집도가 높다. 낮은 쪽부터 우연적, 논리적, 시간적, 절차적, 통신적, 순차적, 기능적 순이다.","우연히 논 시간, 절차대로 통화하고 순서대로 기능 완성!"],
  "cq23-11": ["다른 모듈의 내부 변수를 직접 고치는 것보다 필요한 숫자만 건네는 편이 고치기 쉽다.","결합도는 낮을수록 좋다. 강한 쪽부터 내용, 공통, 외부, 제어, 스탬프, 자료 순이다. 구조체 전체를 넘기면 스탬프다.","내용부터 공통, 외부, 제어, 스탬프, 자료로 갈수록 느슨!"],
  "cq23-12": ["클래스끼리 어떻게 연결됐는지와 실제 호출이 어떤 순서인지 따로 그린다.","UML 클래스 다이어그램은 구조, 시퀀스는 시간순 메시지, 활동은 업무 흐름, 상태 머신은 사건에 따른 상태 변화를 그린다.","뼈대는 클래스, 시간은 시퀀스, 일은 활동, 변화는 상태."],
  "cq23-13": ["점수 허용 범위가 0~100이라 −1, 0, 1과 99, 100, 101을 넣었다.","명세의 경곗값을 이용한 블랙박스 테스트다. 내부 조건이나 경로를 보고 입력을 고르면 화이트박스다.","검은 상자는 경계 밖에서, 흰 상자는 길을 따라."],
  "cq23-14": ["if 본문을 한 번 실행했다고 거짓일 때의 흐름도 검사했을까?","문장 커버리지와 분기 커버리지는 다르다. 연결된 제어 흐름 그래프의 순환 복잡도는 간선 수−노드 수+2다.","문장 한 번과 갈림길 양쪽은 다르다. 선 빼기 점 더하기 둘!"],
  "cq23-15": ["함수 하나를 확인하고 서로 붙인 뒤 전체를 시험하고 사용자가 인수 여부를 판단한다.","단위, 통합, 시스템, 인수 테스트 순이다. 수정한 뒤 기존 기능이 깨지지 않았는지 다시 확인하면 회귀 테스트다.","작게, 붙여, 전체, 인수, 고치고 뒤돌아보면 회귀."],
  "cq23-16": ["상위 화면은 완성됐지만 아래 계산 모듈이 아직 없다.","하향식은 빠진 아래 모듈을 스텁으로 대신한다. 상향식은 아래 모듈을 불러 줄 위쪽 드라이버가 필요하다.","위에서 아래 빈자린 스텁, 아래에서 위 빈자린 드라이버."],
  "cq23-17": ["개인이 겨우 맞추던 일정이 조직 표준이 되고 수치로 관리되기 시작한다.","CMMI 성숙도는 초기, 관리, 정의, 정량적 관리, 최적화 순이다. 조직 표준은 3단계, 수치 관리는 4단계다.","처음 관리해 기준을 정해 숫자로 재고 최적화!"],
  "cq23-18": ["확정된 요구사항을 바꾸자는 요청이 들어왔다. 승인과 실제 반영 확인은 다른 일이다.","변경을 검토, 승인하면 형상 통제, 진행 내역을 기록하면 상태 보고, 승인 내용과 결과를 대조하면 형상 감사다.","바꿔도 돼? 통제. 어디까지? 보고. 맞게 했어? 감사."],
  "cq23-19": ["개발 중 그림을 그리는 도구와 코드를 생성하고 시험하는 도구가 있다.","상위 CASE는 분석, 설계, 하위 CASE는 구현, 시험을 돕는다. 개발 전반의 정보를 이어 주면 통합 CASE다.","위에서 설계하고 아래에서 만들고 시험해."],
  "cq23-20": ["청구서 계산과 인쇄를 한 클래스가 맡으면 수정 이유가 두 가지다.","SOLID의 단일 책임은 변경 이유를 하나로 모은다. 기존 코드를 덜 고치면서 기능을 추가하도록 설계하면 개방 폐쇄 원칙이다.","한 가지 책임, 확장은 열고 수정은 닫고!"],
  "cq24-1": ["공지가 올라오면 구독자에게 새 글을 알리고 같은 그림은 다시 내려받지 않게 한다.","새 글 배급은 RSS, 웹 서버와 외부 프로그램의 연동은 CGI, 이미 받은 자료의 재사용은 캐시다.","새 글은 배달, CGI는 다리, 캐시는 재탕."],
  "cq24-2": ["제목이라는 의미는 유지한 채 크기와 색만 바꾸고 싶다.","HTML은 문서 구조, CSS는 표시 모양을 담당한다. XML은 데이터에 맞춰 태그를 정의할 수 있다.","뼈대는 HTML, 옷은 CSS, 내 태그는 XML."],
  "cq24-3": ["안내문에 찍힌 네모 무늬를 읽으니 웹페이지 주소가 나왔다.","QR 코드는 정보를 담는 2차원 부호, URL은 자원의 위치다. 메일에 그림 같은 다양한 형식을 실을 때는 MIME을 쓴다.","QR에 주소 URL, 메일에 첨부는 MIME."],
  "cq24-4": ["초당 8,000번, 한 번에 16비트로 모노 음성을 10초 녹음했다.","무압축 크기는 8,000×16×1채널×10÷8=160,000바이트다. 표본화는 시간, 양자화는 진폭을 단계로 나눈다.","초당 몇 번 × 몇 비트 × 몇 채널 × 몇 초, 바이트는 팔로 나눠!"],
  "cq24-5": ["정규식 ab*에서 별표는 바로 앞의 b에만 붙는다.","a도 되고 abb도 된다. *는 0회 이상, +는 1회 이상, ?는 0회 또는 1회다. 괄호를 쓰면 묶음 전체에 적용한다.","별은 없어도 돼, 더하기는 하나부터, 물음표는 있어도 하나."],
  "cq24-6": ["100×50 그림을 픽셀마다 24비트로 저장한다.","픽셀 5,000개에 각 3바이트라 부가 정보와 압축을 빼면 15,000바이트다. 가로와 세로를 두 배로 하면 용량은 네 배다.","가로 세로 색 깊이 곱하고 팔로 나눠 바이트."],
  "cq24-7": ["로고를 크게 확대하자 한쪽은 네모난 점이 보이고 다른 쪽은 여전히 매끈하다.","점의 색을 줄지어 저장하면 비트맵, 선과 곡선의 수학적 정보를 저장해 다시 그리면 벡터다.","점은 키우면 네모, 식은 키워도 매끈."],
  "cq24-8": ["폭 3픽셀인 24비트 BMP는 한 줄에 색 데이터가 9바이트다.","한 줄을 4바이트 배수에 맞추려면 3바이트를 보태 12바이트다. 순수 화소량과 달리 파일에는 헤더도 있다.","비엠피 한 줄 끝엔 네 칸씩 줄 맞춰!"],
  "cq24-9": ["사진을 JPEG로 줄였다. 다시 풀어도 사라진 세부 무늬는 돌아오지 않는다.","대표적인 손실 방식은 8×8 블록을 DCT로 변환하고 계수를 양자화한다. 정밀도를 버리는 핵심 단계가 양자화다.","여덟씩 잘라 변환하고 양자화에서 버린다."],
  "cq24-10": ["글자가 또렷한 투명 로고와 풍경 사진은 어울리는 형식이 다르다.","PNG는 무손실 압축과 알파 투명도, GIF는 최대 256색 팔레트와 애니메이션, 일반 JPEG는 사진의 손실 압축이 특징이다.","투명 로고 PNG, 움직임 GIF, 사진 JPEG."],
  "cq24-11": ["모니터에서 빨강, 초록, 파랑 빛을 모두 최대로 켜면 흰색이 된다.","빛을 더하는 RGB는 화면에, 잉크가 빛을 흡수하는 CMYK는 인쇄에 쓴다. HSV는 색상, 채도, 명도로 표현한다.","빛은 더해 흰색, 잉크는 빛을 빼고, HSV는 색채명."],
  "cq24-12": ["영상 파일을 다 받기 전에 앞부분부터 재생한다.","전송과 재생을 겹치면 스트리밍이다. 코덱은 압축과 복원을, 컨테이너는 영상, 음성, 자막 등을 한데 담는 일을 맡는다.","흐르면 스트리밍, 줄이면 코덱, 담으면 컨테이너."],
  "cq25-1": ["집에 들어오면 조명이 주변 밝기와 사람의 위치에 맞춰 켜진다.","생활 공간 곳곳에 컴퓨팅이 스며들면 유비쿼터스, 주변 정보를 읽고 행동을 달리하면 상황 인식이다.","어디에나 있으면 유비쿼터스, 눈치까지 보면 상황 인식."],
  "cq25-2": ["접수 첫날만 서버를 늘리고 다음 날 반납한다.","수요에 따라 자원을 조절하는 탄력성이다. 여러 고객에게 제공하면 퍼블릭, 한 조직 전용이면 프라이빗, 둘을 연계하면 하이브리드 클라우드다.","몰리면 늘리고 빠지면 줄이는 구름 고무줄."],
  "cq25-3": ["가상 서버를 빌릴까, 코드를 올릴 환경을 빌릴까, 완성된 앱을 쓸까?","서버부터 관리하면 IaaS, 실행 환경 위에 앱을 배포하면 PaaS, 완성된 서비스를 이용하면 SaaS다.","인프라는 땅, 플랫폼은 주방, 소프트웨어는 완성 요리."],
  "cq25-4": ["주문 표와 센서 기록, 동영상이 매초 쏟아진다.","빅데이터의 3V는 규모, 속도, 다양성이다. 고정된 표는 정형, 태그나 키가 있는 문서는 반정형, 자유로운 영상은 비정형이다.","많고 빠르고 다양해, 빅데이터 세 가지 V!"],
  "cq25-5": ["여러 컴퓨터에 흩어진 문서에서 단어별 등장 횟수를 센다.","HDFS가 나눠 저장하고 Map이 단어마다 1을 만든다. 같은 단어끼리 모아 Reduce가 더한다. Spark는 메모리 활용에 강점이 있다.","맵은 흩어 세고 리듀스는 모아 더해."],
  "cq25-6": ["온도계가 측정값을 보내면 냉방기가 알아서 동작한다.","사물이 감지, 통신, 제어를 연결하면 IoT다. 5G 문제는 큰 전송량, 짧은 지연과 높은 신뢰성, 대규모 기기 연결을 구분한다.","사물이 말하고 5G는 많이, 빨리, 촘촘히!"],
  "cq25-7": ["안경을 쓰니 실제 길 위에 화살표가 겹쳐 보인다.","몸에 착용하니 웨어러블, 실제 풍경에 정보를 더하니 AR이다. 주변 시야를 가상 공간으로 대체하면 VR이다.","입으면 웨어러블, 얹으면 증강, 통째 바꾸면 가상."],
  "cq25-8": ["창고 문을 지날 때 상자를 하나씩 겨누지 않아도 태그가 읽힌다.","RFID는 전파로 대상을 식별한다. 수동형 태그는 리더의 전파에서 에너지를 얻는다. 환경 변화를 측정해 모으면 센서망이다.","전파로 이름을 읽고 센서로 상태를 읽는다."],
  "cq25-9": ["재고가 떨어지면 구매 부서가 알고 회계에도 함께 반영된다.","전사 자원 통합은 ERP, 공급업체부터 고객까지의 흐름은 SCM, 고객 관계는 CRM, 업무 절차를 근본부터 다시 짜면 BPR이다.","집안은 ERP, 납품길 SCM, 고객 CRM, 뜯어고쳐 BPR."],
  "cq25-10": ["서버 한 대에서 운영체제 여러 개가 각자 컴퓨터를 가진 듯 동작한다.","가상 머신을 관리하는 하이퍼바이저가 하드웨어에서 바로 돌면 1형, 기존 운영체제 위에서 돌면 2형이다. 컨테이너는 호스트 커널을 공유한다.","1층은 하드웨어 바로 위, 2층은 운영체제 위."],
  "cq25-11": ["같은 거래 장부의 사본을 여러 참여자가 보관한다. 한 사본을 고치면 다른 기록과 어긋난다.","거래를 블록에 모으고 이전 블록 해시로 연결한다. 어떤 기록을 함께 받아들일지는 합의 절차로 정한다.","앞 지문으로 잇고 여럿의 합의로 적는다."],
  "cq25-12": ["내 위치를 바탕으로 근처 약국을 찾는 서비스와 지역별 약국 분포를 분석하는 도구를 구분하자.","위치를 이용한 맞춤 서비스는 LBS, 공간 자료의 저장, 분석은 GIS, 사람 사이 관계와 공유는 SNS다.","내 위치는 LBS, 지도 분석 GIS, 사람 연결 SNS."],
  "cq25-13": ["답을 찾는 데 오래 걸려도 누가 준 답이 맞는지는 빨리 검사할 수 있다.","결정 문제에서 다항 시간에 풀면 P, 답의 증거를 다항 시간에 확인하면 NP다. 양자 중첩이 모든 어려운 문제의 빠른 풀이를 보장하지는 않는다.","P는 빨리 풀고, NP는 주어진 증거를 빨리 검사!"],
  "cq25-14": ["스팸의 규칙을 사람이 전부 쓰는 대신 분류된 메일을 많이 보여 준다.","데이터에서 판단 규칙을 학습하면 기계 학습이다. 학습에 쓰지 않은 자료로 평가해야 새 사례에 대한 성능을 볼 수 있다.","기출로 배우고 처음 본 문제로 실력 확인!"],
  "cq25-15": ["정답이 붙은 사진으로 연습할까, 비슷한 사진끼리 모을까, 행동의 보상을 받을까?","정답을 주면 지도 학습, 정답 없이 구조를 찾으면 비지도 학습, 행동 결과의 보상으로 전략을 익히면 강화 학습이다.","답 있으면 지도, 답 없으면 비지도, 잘했다고 상 주면 강화!"],
  "cq25-16": ["입력마다 중요도를 곱해 더하고 기준을 넘는지 판정하면 단순 퍼셉트론이 된다.","한 직선으로 가를 수 없는 XOR은 단층 퍼셉트론으로 해결하기 어렵다. 은닉층과 비선형 활성화로 더 복잡한 경계를 만든다.","한 줄로 못 가르는 XOR, 숨은 층을 더하자."],
  "cq26-1": ["브라우저가 접속한 사이트의 공개키를 믿기 전에 인증서를 확인한다.","인증서의 도메인 이름과 서명 경로, 유효성을 확인한다. HTTPS에서는 TLS로 브라우저와 서버 사이의 전송을 보호한다.","인증서는 상대 확인, TLS는 가는 길 보호."],
  "cq26-2": ["전자책의 복사를 막는 기능과 유출된 파일에서 구매자를 알아내는 기능을 구분하자.","사용 범위 제한은 DRM, 저작권 표시를 심으면 워터마킹, 사본마다 다른 표식을 넣으면 핑거프린팅이다.","읽을 권리 DRM, 주인 도장 워터마크, 산 사람 지문!"],
  "cq26-3": ["문자로 온 가짜 결제 안내와 지문 인식 오류는 각각 무엇을 묻는 걸까?","문자로 속이면 스미싱, 전화로 속이면 보이스피싱이다. 지문 판정에서 타인을 통과시키면 오인식, 본인을 막으면 오거부다.","문자는 스미싱, 목소리는 보이스피싱, 지문은 누구 손인지!"]
};

// 영문 약어는 파트별 첫 화면과 보충 설명에서 함께 사용한다.
const PART_NAMES = {
  "3DES": "Triple Data Encryption Standard",
  "3V": "Volume, Velocity, Variety",
  "5G": "Fifth Generation",
  "ABAC": "Attribute-Based Access Control",
  "ACID": "Atomicity, Consistency, Isolation, Durability",
  "ACK": "Acknowledgment",
  "ACL": "Access Control List",
  "AES": "Advanced Encryption Standard",
  "AES-256": "Advanced Encryption Standard (256-bit key)",
  "AH": "Authentication Header",
  "AI": "Artificial Intelligence",
  "ALE": "Annualized Loss Expectancy",
  "ALU": "Arithmetic Logic Unit",
  "ANSI": "American National Standards Institute",
  "AODV": "Ad hoc On-Demand Distance Vector",
  "AP": "Access Point",
  "API": "Application Programming Interface",
  "APT": "Advanced Persistent Threat",
  "AR": "Augmented Reality",
  "ARIA": "Academy, Research Institute, Agency",
  "ARO": "Annualized Rate of Occurrence",
  "ARP": "Address Resolution Protocol",
  "ARQ": "Automatic Repeat reQuest",
  "AS": "Authentication Server",
  "ASC": "Ascending",
  "ASCII": "American Standard Code for Information Interchange",
  "ASLR": "Address Space Layout Randomization",
  "ASP": "Active Server Pages",
  "ATE": "Tests (Assurance Class)",
  "AVL": "Adelson-Velsky and Landis",
  "BCD": "Binary-Coded Decimal",
  "BCNF": "Boyce–Codd Normal Form",
  "BCP": "Business Continuity Plan",
  "BDR": "Backup Designated Router",
  "BFS": "Breadth-First Search",
  "BGP": "Border Gateway Protocol",
  "BIA": "Business Impact Analysis",
  "BIOS": "Basic Input/Output System",
  "BLP": "Bell–LaPadula",
  "BMP": "Bitmap",
  "BPR": "Business Process Reengineering",
  "BSC": "Binary Synchronous Communication",
  "BSS": "Basic Service Set",
  "BYOD": "Bring Your Own Device",
  "CA": "Certification Authority",
  "CAPTCHA": "Completely Automated Public Turing test to tell Computers and Humans Apart",
  "CAR": "Control Address Register",
  "CASE": "Computer-Aided Software Engineering",
  "CBC": "Cipher Block Chaining",
  "CC": "Common Criteria",
  "CCMP": "Counter Mode with Cipher Block Chaining Message Authentication Code Protocol",
  "CCRA": "Common Criteria Recognition Arrangement",
  "CCTV": "Closed-Circuit Television",
  "CERT": "Computer Emergency Response Team",
  "CFB": "Cipher Feedback",
  "CGI": "Common Gateway Interface",
  "CIDR": "Classless Inter-Domain Routing",
  "CISC": "Complex Instruction Set Computer",
  "CISO": "Chief Information Security Officer",
  "CMAC": "Cipher-based Message Authentication Code",
  "CMMI": "Capability Maturity Model Integration",
  "CMYK": "Cyan, Magenta, Yellow, Key (Black)",
  "COBOL": "Common Business-Oriented Language",
  "CPO": "Chief Privacy Officer",
  "CPU": "Central Processing Unit",
  "CRC": "Cyclic Redundancy Check",
  "CRL": "Certificate Revocation List",
  "CRM": "Customer Relationship Management",
  "CSMA": "Carrier Sense Multiple Access",
  "CSMA/CA": "Carrier Sense Multiple Access with Collision Avoidance",
  "CSMA/CD": "Carrier Sense Multiple Access with Collision Detection",
  "CSP": "Content Security Policy",
  "CSRF": "Cross-Site Request Forgery",
  "CSS": "Cascading Style Sheets",
  "CTR": "Counter",
  "CTS": "Clear to Send",
  "CWE": "Common Weakness Enumeration",
  "DAC": "Discretionary Access Control",
  "DBMS": "Database Management System",
  "DCL": "Data Control Language",
  "DCT": "Discrete Cosine Transform",
  "DDL": "Data Definition Language",
  "DDoS": "Distributed Denial of Service",
  "DEMUX": "Demultiplexer",
  "DEP": "Data Execution Prevention",
  "DES": "Data Encryption Standard",
  "AVG": "Average",
  "UTF-8": "Unicode Transformation Format, 8-bit",
  "DESC": "Descending",
  "DF": "Don't Fragment",
  "DFS": "Depth-First Search",
  "DHCP": "Dynamic Host Configuration Protocol",
  "DLP": "Data Loss Prevention",
  "DMA": "Direct Memory Access",
  "DML": "Data Manipulation Language",
  "DMZ": "Demilitarized Zone",
  "DNS": "Domain Name System",
  "DRAM": "Dynamic Random Access Memory",
  "DRM": "Digital Rights Management",
  "DRP": "Disaster Recovery Plan",
  "DSA": "Digital Signature Algorithm",
  "DSDV": "Destination-Sequenced Distance-Vector",
  "DSR": "Dynamic Source Routing",
  "DSS": "Digital Signature Standard",
  "DVD": "Digital Versatile Disc",
  "DoS": "Denial of Service",
  "E-R": "Entity–Relationship",
  "EAL": "Evaluation Assurance Level",
  "EAM": "Extranet Access Management",
  "EAP": "Extensible Authentication Protocol",
  "EBCDIC": "Extended Binary Coded Decimal Interchange Code",
  "ECB": "Electronic Codebook",
  "ECC": "Elliptic Curve Cryptography",
  "ECDSA": "Elliptic Curve Digital Signature Algorithm",
  "EDE": "Encrypt–Decrypt–Encrypt",
  "EDF": "Earliest Deadline First",
  "EEPROM": "Electrically Erasable Programmable Read-Only Memory",
  "EER": "Equal Error Rate",
  "ELF": "Executable and Linkable Format",
  "EPROM": "Erasable Programmable Read-Only Memory",
  "ERP": "Enterprise Resource Planning",
  "ESP": "Encapsulating Security Payload",
  "FAR": "False Acceptance Rate",
  "FAT": "File Allocation Table",
  "FCFS": "First Come, First Served",
  "FCS": "Frame Check Sequence",
  "FDDI": "Fiber Distributed Data Interface",
  "FDMA": "Frequency Division Multiple Access",
  "FEC": "Forward Error Correction",
  "FIA": "Identification and Authentication (Functional Class)",
  "FIFO": "First In, First Out",
  "FIN": "Finish",
  "FIPS": "Federal Information Processing Standards",
  "FRR": "False Rejection Rate",
  "FTP": "File Transfer Protocol",
  "GB": "Gigabyte",
  "GDPR": "General Data Protection Regulation",
  "GHz": "Gigahertz",
  "GID": "Group Identifier",
  "GIF": "Graphics Interchange Format",
  "GIS": "Geographic Information System",
  "GPU": "Graphics Processing Unit",
  "GSM": "Global System for Mobile Communications",
  "HDD": "Hard Disk Drive",
  "HDFS": "Hadoop Distributed File System",
  "HDLC": "High-Level Data Link Control",
  "HIDS": "Host-Based Intrusion Detection System",
  "HKCU": "HKEY_CURRENT_USER",
  "HKLM": "HKEY_LOCAL_MACHINE",
  "HMAC": "Keyed-Hash Message Authentication Code",
  "HRN": "Highest Response Ratio Next",
  "HSV": "Hue, Saturation, Value",
  "HTML": "HyperText Markup Language",
  "HTTP": "Hypertext Transfer Protocol",
  "HTTPS": "Hypertext Transfer Protocol Secure",
  "IAM": "Identity and Access Management",
  "IBM": "International Business Machines",
  "IC": "Integrated Circuit",
  "ICMP": "Internet Control Message Protocol",
  "ID": "Identifier",
  "IDEA": "International Data Encryption Algorithm",
  "IDS": "Intrusion Detection System",
  "IEC": "International Electrotechnical Commission",
  "IEEE": "Institute of Electrical and Electronics Engineers",
  "IETF": "Internet Engineering Task Force",
  "IGMP": "Internet Group Management Protocol",
  "IHL": "Internet Header Length",
  "IKE": "Internet Key Exchange",
  "IKEv2": "Internet Key Exchange version 2",
  "IMAP": "Internet Message Access Protocol",
  "IOP": "Input/Output Processor",
  "IP": "Internet Protocol",
  "IPS": "Intrusion Prevention System",
  "IPTV": "Internet Protocol Television",
  "IPsec": "Internet Protocol Security",
  "IPv4": "Internet Protocol version 4",
  "IPv6": "Internet Protocol version 6",
  "IR": "Instruction Register",
  "ISDN": "Integrated Services Digital Network",
  "ISMS": "Information Security Management System",
  "ISMS-P": "Personal Information & Information Security Management System",
  "ISO": "International Organization for Standardization",
  "ISO/IEC": "International Organization for Standardization / International Electrotechnical Commission",
  "ISR": "Interrupt Service Routine",
  "IT": "Information Technology",
  "ITSEC": "Information Technology Security Evaluation Criteria",
  "ITU": "International Telecommunication Union",
  "IV": "Initialization Vector",
  "IaaS": "Infrastructure as a Service",
  "IoT": "Internet of Things",
  "JPEG": "Joint Photographic Experts Group",
  "JSP": "JavaServer Pages",
  "JVM": "Java Virtual Machine",
  "KB": "Kilobyte",
  "KCDSA": "Korean Certificate-based Digital Signature Algorithm",
  "KCMVP": "Korea Cryptographic Module Validation Program",
  "KDC": "Key Distribution Center",
  "KISA": "Korea Internet & Security Agency",
  "KiB": "Kibibyte",
  "L2": "Layer 2 (Data Link)",
  "L2F": "Layer 2 Forwarding",
  "L2TP": "Layer 2 Tunneling Protocol",
  "L3": "Layer 3 (Network)",
  "L4": "Layer 4 (Transport)",
  "L7": "Layer 7 (Application)",
  "LAN": "Local Area Network",
  "LAND": "Local Area Network Denial",
  "LBS": "Location-Based Service",
  "LDAP": "Lightweight Directory Access Protocol",
  "LEA": "Lightweight Encryption Algorithm",
  "LFU": "Least Frequently Used",
  "LIFO": "Last In, First Out",
  "LLC": "Logical Link Control",
  "LOC": "Lines of Code",
  "LRC": "Longitudinal Redundancy Check",
  "LRU": "Least Recently Used",
  "LSA": "Local Security Authority",
  "LSB": "Least Significant Bit",
  "LTE": "Long-Term Evolution",
  "MAC": "Media Access Control",
  "MAN": "Metropolitan Area Network",
  "MANET": "Mobile Ad hoc Network",
  "MAR": "Memory Address Register",
  "MB": "Megabyte",
  "MBR": "Memory Buffer Register",
  "MD5": "Message Digest Algorithm 5",
  "MF": "More Fragments",
  "MHz": "Megahertz",
  "MIC": "Message Integrity Code",
  "MIMD": "Multiple Instruction, Multiple Data",
  "MIME": "Multipurpose Internet Mail Extensions",
  "MIPS": "Million Instructions Per Second",
  "MITB": "Man-in-the-Browser",
  "MITM": "Man-in-the-Middle",
  "MMU": "Memory Management Unit",
  "MPEG": "Moving Picture Experts Group",
  "MSB": "Most Significant Bit",
  "MSP": "Membership Service Provider",
  "MTD": "Maximum Tolerable Downtime",
  "MTU": "Maximum Transmission Unit",
  "MUX": "Multiplexer",
  "Mbps": "Megabits per second",
  "MiB": "Mebibyte",
  "NAC": "Network Access Control",
  "NAK": "Negative Acknowledgment",
  "NAND": "NOT AND",
  "NAT": "Network Address Translation",
  "NFC": "Near Field Communication",
  "NIC": "Network Interface Card",
  "NIDS": "Network-Based Intrusion Detection System",
  "NIST": "National Institute of Standards and Technology",
  "NOR": "NOT OR",
  "NP": "Nondeterministic Polynomial Time",
  "NTFS": "New Technology File System",
  "NUMA": "Non-Uniform Memory Access",
  "Nmap": "Network Mapper",
  "NoSQL": "Not Only SQL",
  "O": "Big O Notation",
  "OCB": "Offset Codebook",
  "OCSP": "Online Certificate Status Protocol",
  "OECD": "Organisation for Economic Co-operation and Development",
  "OFB": "Output Feedback",
  "OPT": "Optimal Page Replacement",
  "OS": "Operating System",
  "OSI": "Open Systems Interconnection",
  "OSPF": "Open Shortest Path First",
  "OTP": "One-Time Password",
  "OWASP": "Open Worldwide Application Security Project",
  "PAN": "Personal Area Network",
  "PBFT": "Practical Byzantine Fault Tolerance",
  "PC": "Program Counter",
  "PCB": "Process Control Block",
  "PDCA": "Plan–Do–Check–Act",
  "PEM": "Privacy Enhanced Mail",
  "PGP": "Pretty Good Privacy",
  "PHP": "PHP: Hypertext Preprocessor",
  "PID": "Process Identifier",
  "PIMS": "Personal Information Management System",
  "PIN": "Personal Identification Number",
  "PKI": "Public Key Infrastructure",
  "PMK": "Pairwise Master Key",
  "PNG": "Portable Network Graphics",
  "POP3": "Post Office Protocol version 3",
  "POSIX": "Portable Operating System Interface",
  "PP": "Protection Profile",
  "PPP": "Point-to-Point Protocol",
  "PPTP": "Point-to-Point Tunneling Protocol",
  "PRNG": "Pseudorandom Number Generator",
  "PROM": "Programmable Read-Only Memory",
  "PSH": "Push",
  "PSK": "Pre-Shared Key",
  "PSW": "Program Status Word",
  "PTBR": "Page Table Base Register",
  "PTK": "Pairwise Transient Key",
  "PVC": "Permanent Virtual Circuit",
  "PaaS": "Platform as a Service",
  "PoS": "Proof of Stake",
  "PoW": "Proof of Work",
  "QR": "Quick Response",
  "R-S": "Reset–Set",
  "RA": "Registration Authority",
  "RADIUS": "Remote Authentication Dial-In User Service",
  "RAID": "Redundant Array of Independent Disks",
  "RAM": "Random Access Memory",
  "RARP": "Reverse Address Resolution Protocol",
  "RBAC": "Role-Based Access Control",
  "RC4": "Rivest Cipher 4",
  "RC5": "Rivest Cipher 5",
  "RCPT": "Recipient",
  "RFC": "Request for Comments",
  "RFID": "Radio-Frequency Identification",
  "RGB": "Red, Green, Blue",
  "RIP": "Routing Information Protocol",
  "RISC": "Reduced Instruction Set Computer",
  "RLE": "Run-Length Encoding",
  "ROM": "Read-Only Memory",
  "RPO": "Recovery Point Objective",
  "RR": "Round Robin",
  "RS": "Reset–Set",
  "RSA": "Rivest–Shamir–Adleman",
  "RSS": "Really Simple Syndication",
  "RST": "Reset",
  "RTO": "Recovery Time Objective",
  "RTP": "Real-time Transport Protocol",
  "RTS": "Request to Send",
  "RTT": "Round-Trip Time",
  "S/MIME": "Secure/Multipurpose Internet Mail Extensions",
  "SA": "Security Association",
  "SAD": "Security Association Database",
  "SAE": "Simultaneous Authentication of Equals",
  "SAM": "Security Accounts Manager",
  "SATA": "Serial Advanced Technology Attachment",
  "SCM": "Supply Chain Management",
  "SCTP": "Stream Control Transmission Protocol",
  "SDLC": "Synchronous Data Link Control",
  "SDN": "Software-Defined Networking",
  "SET": "Secure Electronic Transaction",
  "SFTP": "SSH File Transfer Protocol",
  "SHA": "Secure Hash Algorithm",
  "SHA-256": "Secure Hash Algorithm (256-bit digest)",
  "SHA-3": "Secure Hash Algorithm 3",
  "SHA3": "Secure Hash Algorithm 3",
  "SHA3-256": "Secure Hash Algorithm 3 (256-bit digest)",
  "SHAKE": "Secure Hash Algorithm Keccak (extendable-output function)",
  "SID": "Security Identifier",
  "SIEM": "Security Information and Event Management",
  "SIMD": "Single Instruction, Multiple Data",
  "SJF": "Shortest Job First",
  "SLE": "Single Loss Expectancy",
  "SLIP": "Serial Line Internet Protocol",
  "SMP": "Symmetric Multiprocessing",
  "SMTP": "Simple Mail Transfer Protocol",
  "SNMP": "Simple Network Management Protocol",
  "SNS": "Social Networking Service",
  "SOLID": "Single Responsibility, Open/Closed, Liskov Substitution, Interface Segregation, Dependency Inversion",
  "SPARC": "Scalable Processor Architecture",
  "SPD": "Security Policy Database",
  "SPF": "Shortest Path First",
  "SPI": "Security Parameters Index",
  "SPN": "Substitution–Permutation Network",
  "SQL": "Structured Query Language",
  "SRAM": "Static Random Access Memory",
  "SRM": "Security Reference Monitor",
  "SRT": "Shortest Remaining Time",
  "SRTF": "Shortest Remaining Time First",
  "SSD": "Solid-State Drive",
  "SSH": "Secure Shell",
  "SSID": "Service Set Identifier",
  "SSL": "Secure Sockets Layer",
  "SSO": "Single Sign-On",
  "SSTF": "Shortest Seek Time First",
  "ST": "Security Target",
  "SVC": "Switched Virtual Circuit",
  "SYN": "Synchronize",
  "SaaS": "Software as a Service",
  "SetGID": "Set Group ID",
  "SetUID": "Set User ID",
  "TB": "Terabyte",
  "TCB": "Thread Control Block",
  "TCG": "Trusted Computing Group",
  "TCP": "Transmission Control Protocol",
  "TCP/IP": "Transmission Control Protocol / Internet Protocol",
  "TCSEC": "Trusted Computer System Evaluation Criteria",
  "TDM": "Time Division Multiplexing",
  "TFTP": "Trivial File Transfer Protocol",
  "TGS": "Ticket-Granting Server",
  "TGT": "Ticket-Granting Ticket",
  "TIFF": "Tagged Image File Format",
  "TK": "Temporal Key",
  "TKIP": "Temporal Key Integrity Protocol",
  "TLB": "Translation Lookaside Buffer",
  "TLS": "Transport Layer Security",
  "TOCTOU": "Time of Check to Time of Use",
  "TOE": "Target of Evaluation",
  "TPM": "Trusted Platform Module",
  "TTL": "Time to Live",
  "TTP": "Trusted Third Party",
  "UDP": "User Datagram Protocol",
  "UID": "User Identifier",
  "UMA": "Uniform Memory Access",
  "UML": "Unified Modeling Language",
  "URG": "Urgent",
  "URL": "Uniform Resource Locator",
  "USB": "Universal Serial Bus",
  "USN": "Ubiquitous Sensor Network",
  "UTP": "Unshielded Twisted Pair",
  "VLAN": "Virtual Local Area Network",
  "VLIW": "Very Long Instruction Word",
  "VPN": "Virtual Private Network",
  "VR": "Virtual Reality",
  "VRC": "Vertical Redundancy Check",
  "VoIP": "Voice over Internet Protocol",
  "WAN": "Wide Area Network",
  "WBS": "Work Breakdown Structure",
  "WEP": "Wired Equivalent Privacy",
  "WPA": "Wi-Fi Protected Access",
  "WPA2": "Wi-Fi Protected Access 2",
  "WPA3": "Wi-Fi Protected Access 3",
  "XHTML": "Extensible HyperText Markup Language",
  "XML": "Extensible Markup Language",
  "XNOR": "Exclusive NOR",
  "XOR": "Exclusive OR",
  "XP": "Extreme Programming",
  "XSS": "Cross-Site Scripting",
  "cm": "Centimeter",
  "iOS": "iPhone Operating System (original name)",
  "iSCSI": "Internet Small Computer Systems Interface",
  "kB": "Kilobyte",
  "ms": "Millisecond",
  "ns": "Nanosecond",
  "rpm": "Revolutions per Minute"
};

const SECURITY_NAMES={
 "CIA": "Confidentiality, Integrity, Availability",
 "CCITT": "International Telegraph and Telephone Consultative Committee",
 "ITU-T": "International Telecommunication Union – Telecommunication Standardization Sector",
 "RC": "Rivest Cipher",
 "DH": "Diffie–Hellman",
 "TRNG": "True Random Number Generator",
 "ECDH": "Elliptic Curve Diffie–Hellman",
 "HIGHT": "High Security and Light Weight",
 "NSA": "National Security Agency",
 "GCM": "Galois/Counter Mode",
 "CCM": "Counter with Cipher Block Chaining Message Authentication Code",
 "CBC-MAC": "Cipher Block Chaining Message Authentication Code",
 "GFN": "Generalized Feistel Network",
 "ARX": "Addition, Rotation, Exclusive OR",
 "SW": "Software",
 "PFS": "Perfect Forward Secrecy",
 "EC": "Elliptic Curve",
 "PBKDF2": "Password-Based Key Derivation Function 2",
 "MD": "Message Digest",
 "MD4": "Message Digest 4",
 "SHA1": "Secure Hash Algorithm 1",
 "SHA256": "Secure Hash Algorithm 256",
 "SHAKE128": "Secure Hash Algorithm Keccak (128-bit security)",
 "SHAKE256": "Secure Hash Algorithm Keccak (256-bit security)",
 "XOF": "Extendable-Output Function",
 "TDEA": "Triple Data Encryption Algorithm",
 "EdDSA": "Edwards-Curve Digital Signature Algorithm",
 "PKCS": "Public-Key Cryptography Standards",
 "PAA": "Policy Approving Authority",
 "PCA": "Policy Certification Authority",
 "PKIX": "Public Key Infrastructure X.509",
 "MFA": "Multi-Factor Authentication",
 "TOTP": "Time-Based One-Time Password",
 "FMR": "False Match Rate",
 "FNMR": "False Non-Match Rate",
 "CER": "Crossover Error Rate",
 "FTE": "Failure to Enroll",
 "MIT": "Massachusetts Institute of Technology",
 "DB": "Database",
 "SESAME": "Secure European System for Applications in a Multi-vendor Environment",
 "PAC": "Privilege Attribute Certificate",
 "NISTIR": "National Institute of Standards and Technology Interagency Report",
 "INCITS": "InterNational Committee for Information Technology Standards",
 "CDI": "Constrained Data Item",
 "IVP": "Integrity Verification Procedure",
 "MPLS": "Multiprotocol Label Switching",
 "MPPE": "Microsoft Point-to-Point Encryption",
 "CCS": "Change Cipher Spec",
 "ISAKMP": "Internet Security Association and Key Management Protocol",
 "DTLS": "Datagram Transport Layer Security",
 "AEAD": "Authenticated Encryption with Associated Data",
 "HKDF": "HMAC-based Extract-and-Expand Key Derivation Function",
 "PRF": "Pseudorandom Function",
 "ECH": "Encrypted Client Hello",
 "IKEv1": "Internet Key Exchange Version 1",
 "IPSec": "Internet Protocol Security",
 "MTA": "Mail Transfer Agent",
 "MUA": "Mail User Agent",
 "MSA": "Mail Submission Agent",
 "MDA": "Mail Delivery Agent",
 "POP": "Post Office Protocol",
 "EHLO": "Extended Hello",
 "VRFY": "Verify",
 "HELO": "Hello",
 "RSET": "Reset",
 "EXPN": "Expand",
 "RIPEMD": "RACE Integrity Primitives Evaluation Message Digest",
 "TripleDES": "Triple Data Encryption Standard",
 "DS": "Distribution System",
 "ESS": "Extended Service Set",
 "WAP": "Wireless Application Protocol",
 "RSN": "Robust Security Network",
 "PMF": "Protected Management Frames",
 "EAPOL": "Extensible Authentication Protocol over LAN",
 "KCK": "Key Confirmation Key",
 "KEK": "Key Encryption Key",
 "WPAN": "Wireless Personal Area Network",
 "ISM": "Industrial, Scientific and Medical",
 "OPP": "Object Push Profile",
 "SDP": "Service Discovery Protocol",
 "OBEX": "Object Exchange",
 "DNSSEC": "Domain Name System Security Extensions",
 "PTR": "Pointer",
 "MX": "Mail Exchange",
 "CNAME": "Canonical Name",
 "NS": "Name Server",
 "SOA": "Start of Authority",
 "CRLF": "Carriage Return, Line Feed",
 "DRDoS": "Distributed Reflection Denial of Service",
 "MIB": "Management Information Base",
 "FP": "False Positive",
 "FN": "False Negative",
 "TP": "True Positive",
 "TN": "True Negative",
 "UTM": "Unified Threat Management",
 "ESM": "Enterprise Security Management",
 "PASV": "Passive",
 "FIRST": "Forum of Incident Response and Security Teams",
 "SCADA": "Supervisory Control and Data Acquisition",
 "PLC": "Programmable Logic Controller",
 "SMS": "Short Message Service",
 "FBI": "Federal Bureau of Investigation",
 "CISA": "Cybersecurity and Infrastructure Security Agency",
 "IDA": "Interactive Disassembler",
 "NX": "No Execute",
 "RTL": "Return to libc",
 "VDSO": "Virtual Dynamic Shared Object",
 "FAT32": "File Allocation Table 32",
 "NTLM": "NT LAN Manager",
 "RID": "Relative Identifier",
 "HKCR": "HKEY_CLASSES_ROOT",
 "HKCC": "HKEY_CURRENT_CONFIG",
 "IE": "Internet Explorer",
 "IIS": "Internet Information Services",
 "IDOR": "Insecure Direct Object Reference",
 "WAF": "Web Application Firewall",
 "SSS": "Server-Side Script",
 "SSRF": "Server-Side Request Forgery",
 "DOM": "Document Object Model",
 "COOP": "Continuity of Operations Plan",
 "ISCP": "Information System Contingency Plan",
 "OEP": "Occupant Emergency Plan",
 "CIP": "Critical Infrastructure Protection",
 "CPPG": "Certified Privacy Protection Generalist",
 "FISMA": "Federal Information Security Management Act",
 "PIPL": "Personal Information Protection Level",
 "BS": "British Standard",
 "BS7799": "British Standard 7799",
 "ICT": "Information and Communication Technology",
 "ISP": "Internet Service Provider",
 "IDC": "Internet Data Center",
 "TNI": "Trusted Network Interpretation",
 "TDI": "Trusted Database Interpretation",
 "DoD": "Department of Defense",
 "JTC": "Joint Technical Committee",
 "CTCPEC": "Canadian Trusted Computer Product Evaluation Criteria",
 "FC": "Federal Criteria",
 "CAP": "Certificate Authorizing Participant",
 "CCP": "Certificate Consuming Participant",
 "ITSEM": "Information Technology Security Evaluation Manual",
 "CEM": "Common Methodology for Information Technology Security Evaluation",
 "TSF": "Target of Evaluation Security Functionality",
 "SFR": "Security Functional Requirements",
 "FAU": "Security Audit",
 "FCO": "Communication",
 "FDP": "User Data Protection",
 "FMT": "Security Management",
 "FPR": "Privacy",
 "FPT": "Protection of the TSF",
 "FRU": "Resource Utilisation",
 "FTA": "TOE Access",
 "SAR": "Security Assurance Requirements",
 "APE": "Protection Profile Evaluation",
 "ASE": "Security Target Evaluation",
 "ADV": "Development",
 "AGD": "Guidance Documents",
 "ALC": "Life-Cycle Support",
 "AVA": "Vulnerability Assessment",
 "ACO": "Composition",
 "ACE": "Protection Profile Configuration Evaluation",
 "CMVP": "Cryptographic Module Validation Program",
 "CSE": "Communications Security Establishment",
 "COBIT": "Control Objectives for Information and Related Technologies",
 "ITIL": "Information Technology Infrastructure Library",
 "CMM": "Capability Maturity Model",
 "SPV": "Simplified Payment Verification",
 "BFT": "Byzantine Fault Tolerance",
 "RNG": "Random Number Generator",
 "EU": "European Union",
 "PoA": "Proof of Authority"
};

// 같은 철자라도 파트에 따라 뜻이 다른 약어는 여기서 구분한다.
// 같은 약어라도 본문에 적힌 풀네임과 바로 옆 단서를 단원 기본값보다 우선한다.
function securityMacName(id,before,after){
 const definition=after.replace(/^\s*[은는이가]?\s*[(=:]?\s*/,'');
 if(/^(?:주소|명부|필터|매체 접근|Media Access)/i.test(definition))return 'Media Access Control';
 if(/^(?:강제적? 접근|Mandatory Access)/i.test(definition))return 'Mandatory Access Control';
 if(/^(?:Protocol|(?:암호 블록 연결 기반 )?메시지 인증|Message Auth)/i.test(definition))return 'Message Authentication Code';
 if(/(?:CBC(?:\([^)]*\))?\s*[-–]?|Cipher Block Chaining|메시지 인증 코드|암호의)\s*$/i.test(before))return 'Message Authentication Code';
 if(id.startsWith('sq08-'))return 'Mandatory Access Control';
 if(/^sq(?:10-(?:5|7|8)$|11-|12-)/.test(id))return 'Media Access Control';
 return 'Message Authentication Code';
}
function partNames(id,text){
 const security=/^(sq\d|rest:secq-)/.test(id);
 const names=new Map(),dict=PART_NAMES;
 const local={
  MAC:dict.MAC,
  PC:/^cq(04|08)-/.test(id)?dict.PC:'Personal Computer',
  CA:id.startsWith('cq20-')?'Collision Avoidance':dict.CA,
  CD:id.startsWith('cq20-')?'Collision Detection':'Compact Disc',
  AR:id.startsWith('cq04-')?'Address Register':dict.AR,
  CC:id.startsWith('cq')?'Condition Code':dict.CC,
  RA:id.startsWith('sq18-')?'Recognition Arrangement':dict.RA,
  RS:id.startsWith('cq03-')?dict.RS:null,
  RR:id.startsWith('cq09-')?dict.RR:id.startsWith('cq18-')?'Receive Ready':null,
  SP:id.startsWith('cq04-')?'Stack Pointer':text.includes('NIST')?'Special Publication':null,
  SDLC:id.startsWith('cq23-')?'Software Development Life Cycle':dict.SDLC,
  TCB:id.startsWith('sq14-')?'Trusted Computing Base':dict.TCB,
  P:id==='cq25-13'?'Polynomial Time':null,
  V:id==='cq04-3'?'Overflow Flag':null,
  Z:id==='cq04-3'?'Zero Flag':null,
  C:id==='cq04-3'?'Carry Flag':null,
  O:id==='cq16-2'||id==='cq16-12'?dict.O:null,
  AS:id.startsWith('sq07-')?dict.AS:null,
  SET:id.startsWith('sq15-')?dict.SET:null,
  XP:id.startsWith('cq23-')?dict.XP:null,
  MBR:/^sq(13|19)-|^cq07-/.test(id)?'Master Boot Record':dict.MBR,
  RTO:id.startsWith('cq18-')?'Retransmission Timeout':dict.RTO,
  ECC:id.startsWith('cq')?'Error-Correcting Code':dict.ECC
 };
 if(security){
  if(id.startsWith('sq08-'))Object.assign(local,{SSD:'Static Separation of Duty',DSD:'Dynamic Separation of Duty'});
  const first=text.search(/\bMAC\b/);
  if(first>=0)local.MAC=securityMacName(id,text.slice(0,first),text.slice(first+3));
  if(id.startsWith('sq03-'))local.IP='Initial Permutation';
  if(id==='sq19-6')local.MAC='Modification, Access, Creation';
  if(id==='sq19-4')local.BCP='Best Current Practice';
  if(id==='sq02-9')local.IR='Interagency Report';
  if(id==='sq18-4')Object.assign(local,{FCS:'Cryptographic Support',FTP:'Trusted Path/Channels'});
  if(id==='sq08-7')local.TP='Transformation Procedure';
  if(id==='sq04-3')local.CA=null;
  if(/^sq10-[12]$/.test(id))local.SET=dict.SET;
  if(id.startsWith('sq14-'))local.XP='eXPerience';
  local.MS=id==='sq10-2'?'Message Store':'Microsoft';
  local.KS=id==='sq02-3'?'Session Key':id.startsWith('sq06-')?'Private Key':'Korean Industrial Standards';
 }
 function add(word){
  const full=Object.hasOwn(local,word)?local[word]:security&&Object.hasOwn(SECURITY_NAMES,word)?SECURITY_NAMES[word]:/^EAL[1-7]$/.test(word)?dict.EAL+' '+word.slice(-1):dict[word];
  if(typeof full==='string')names.set(word,full);
  else if(/[-/]/.test(word))word.split(/[-/]/).forEach(add);
 }
 for(const word of text.match(/3DES|3V|5G|[A-Za-z][A-Za-z0-9]*(?:[-/][A-Za-z0-9]+)*/g)||[])add(word);
 return names;
}
function partNameList(names){
 const list=elem('div',undefined,'part-names');
 for(const [short,full] of names){
  const row=elem('div');
  row.append(elem('b',short),elem('span',full));
  list.append(row);
 }
 return list;
}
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
  if(winner)index.get(winner).facts.push({text:line.text,hook:line.hook,src:hits.get(winner)});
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
const KERBEROS_STORIES={
 'sq07-6':[
  ['놀이공원에서 신분증을 한 번만 꺼내는 이유','입구에서 본인 확인을 마쳤는데 롤러코스터, 회전목마를 탈 때마다 다시 신분증을 꺼내야 한다면 번거롭겠죠? 커버로스는 처음에 확인한 신원을 여러 서비스에서 쓸 수 있게 해 줍니다.'],
  ['매표소와 발권소를 구분하세요','놀이공원 매표소 **AS**는 본인을 확인하고 여러 번 쓸 수 있는 **교환권(TGT)**을 줍니다. 발권소 **TGS**는 이 교환권을 확인한 뒤 원하는 기구의 **탑승권(서비스 티켓)**을 발급합니다. 이 두 역할을 맡는 곳이 **키 분배 센터(KDC)**입니다.'],
  ['왜 표를 두 종류로 나눌까요?','롤러코스터 직원에게는 롤러코스터 탑승권만 보여 주면 돼요. 다른 기구의 표까지 받을 수 있는 교환권은 발권소에만 보여 줍니다. 실제로도 파일 서버에는 파일 서버용 티켓을 보냅니다. 이용자가 어떤 파일까지 읽을 수 있는지는 서버가 따로 확인해요.']
 ],
 'sq07-7':[
  ['① 입구 매표소 AS에서 교환권 받기','민지가 놀이공원에 왔어요. 매표소에서 본인 확인을 마치고 손목에 **교환권 역할을 하는 팔찌(TGT)**를 찹니다. 이 팔찌를 차고 곧장 롤러코스터를 탈 수는 없어요.'],
  ['② 발권소 TGS에서 탑승권 받기','“롤러코스터 타고 싶어요.” 민지는 발권소에 팔찌와 지금 시각이 찍힌 확인 도장(인증자)을 보여 줍니다. 직원은 **롤러코스터 전용 탑승권**을 내줍니다. 이게 서비스 티켓이에요. 팔찌는 그대로 손목에 남습니다.'],
  ['③ 놀이기구 입구에서 탑승권 보여 주기','롤러코스터 입구가 **응용 서버**입니다. 여기에는 롤러코스터 탑승권과 이 기구용으로 새로 만든 인증자를 냅니다. 회전목마도 타고 싶다면 처음 매표소까지 돌아갈 필요가 없어요. 발권소에 같은 팔찌를 보여 주고 회전목마 표를 받으면 됩니다.'],
  ['롤러코스터를 한 번 더 탄다면?','이 공원의 탑승권은 유효기간 안에 다시 쓸 수 있어요. 아직 유효한 롤러코스터 표가 있으면 발권소도 건너뜁니다. 도장을 찍는 도구가 **세션키**라고 생각하세요. 팔찌를 받을 때는 발권소와 쓸 도구를, 탑승권을 받을 때는 해당 기구와 쓸 도구를 함께 받습니다. 이걸로 매번 **지금 시각을 담은 인증자**를 만듭니다. 표는 다시 써도 지난번 인증자는 다시 쓰지 않아요.']
 ],
};
const COURSE_NOTES={
 'sq07-5':[
  ['SSO와 신원 연합','OTP는 한 번 쓰는 비밀번호다. SSO는 한 번 인증한 뒤 연결된 서비스에서 다시 로그인하는 수고를 줄인다. 조직 사이에서 한쪽이 확인한 신원을 다른 쪽이 신뢰하는 약속을 **신원 연합(Federation)**이라고 한다.'],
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
const BINARY_ARITHMETIC_STEPS={
 "부호 없는 곱셈":["세로셈에서 13 × 11을 계산할 때는 13 × 1과 13 × 10을 따로 적고 더해요. 이렇게 자리별로 계산한 중간값 하나가 부분곱입니다.","이진수에서는 왼쪽으로 한 자리 갈 때마다 자릿값이 두 배가 돼요. 1101(13) 뒤에 0을 붙이면 11010(26), 0을 세 개 붙이면 1101000(104)이에요.","1011을 오른쪽부터 읽으면 1, 2, 8의 자리만 1이에요. 그래서 13 + 26 + 0 + 104 = 143, 이진수로 10001111이에요.","N비트 두 수의 곱은 최대 2N비트에 담을 수 있어요. 15 × 15 = 225는 8비트가 필요하지만 1 × 1 = 1은 한 자리면 충분해요."],
 "부호 있는 곱셈":["4비트 2의 보수에서 0010은 2이고 1001은 −7이에요. 1001을 뒤집고 1을 더하면 0110 + 1 = 0111이므로 크기는 7이에요.","크기부터 곱하면 2 × 7 = 14, 여덟 칸에 쓰면 00001110이에요. 두 수의 부호가 다르므로 뒤집고 1을 더해 11110010(−14)을 얻어요. 부호 있는 곱셈을 구현하는 방법으로 부스 알고리즘도 있어요."],
 "부호 없는 나눗셈":["11011(27) ÷ 101(5)을 해 볼게요. 앞의 110에서 101을 빼면 1이 남아요. 몫에 1을 써요.","다음 1을 내리면 11이에요. 101보다 작아서 못 빼니 몫에 0을 붙여 10이 돼요. 마지막 1을 내리면 111이에요. 101을 빼고 몫에 1을 붙여요.","몫은 101(5), 나머지는 10(2)예요. 십진수로 확인하면 5 × 5 + 2 = 27이에요."],
 "부호 있는 나눗셈":["1110 ÷ 0010을 4비트 2의 보수로 읽으면 −2 ÷ 2예요. 크기끼리 나누면 1이고 부호가 다르니 몫은 1111(−1)이에요. 부호 없는 수를 오른쪽으로 한 칸 옮기고 왼쪽을 0으로 채우면 2로 나눈 몫이 돼요."]
};
const LATCH_STEPS={
 '플립플롭이 하는 일':['플립플롭(Flip-Flop) 하나는 1비트를 저장해요. 4개면 각각 0과 1 중 하나를 고를 수 있어 2 × 2 × 2 × 2 = 16가지예요. 레지스터에 이렇게 값을 저장해요. 래치와 플립플롭 모두 전원이 끊기면 값이 사라져요.'],
 '래치':['전등을 켠 뒤 두 버튼에서 손을 뗀 순간을 따라가 볼까요? 두 버튼은 0이지만 회로 안에는 전등이 켜졌다는 값 Q = 1이 남아 있어요.'],
 'NOR 게이트 R-S 래치':['NOR는 입력에 1이 하나라도 있으면 0을 내요. 두 입력이 모두 0일 때만 1을 내죠.',
 '① S 쪽 게이트는 손을 뗀 S = 0과 켜진 전등의 Q = 1을 받아 Q′ = 0을 내요.',
 '② R 쪽 게이트는 R = 0과 방금 나온 Q′ = 0을 받아 Q = 1을 내요. 이 1이 다시 ①로 돌아가니까 계속 켜져 있어요.'],
 'NAND 게이트 R-S 래치':['NAND형은 버튼을 누르면 0, 놓으면 1로 읽어요. S′만 0이면 켜고 R′만 0이면 꺼요. 두 버튼을 놓은 **11은 유지**, 둘 다 누른 **00은 금지**예요.'],
 '래치에서 플립플롭으로':['S와 R을 각각 클록과 AND하면 클록이 0일 때는 두 결과가 모두 0이에요. 뒤의 NOR 래치는 이전 값을 유지해요. 클록이 1인 동안은 S와 R이 그대로 통과해요. 이 동작은 **레벨**에 반응해요.',
 '반면 **상승 에지** 방식의 플립플롭은 클록이 0에서 1로 바뀌는 순간에만 입력을 받아요. 하강 에지 방식이면 1에서 0으로 바뀌는 순간이에요.']
};
const SHIFT_STEPS={
 "순환 시프트":["줄 맨 끝에 선 사람이 맨 앞으로 돌아오는 모습을 떠올려 보세요. 오른쪽 순환에서는 0001의 끝자리 1이 앞으로 돌아와 1000이 돼요. 왼쪽 순환에서는 맨 앞 숫자가 맨 뒤로 가요. 4비트라면 같은 방향으로 네 번 돌리면 처음 값으로 돌아와요."],
 "산술 시프트":["4비트 2의 보수에서 맨 왼쪽은 부호 비트예요. 0001은 양수 1이고, 1100은 음수 −4예요."],
 "산술 우측":["0001의 끝자리 1을 버리면 000이 남아요. 원래 맨 왼쪽의 0을 앞에 붙이면 0000이에요.","1100의 끝자리 0을 버리면 110이 남아요. 원래 맨 왼쪽의 1을 앞에 붙이면 1110이에요.","값을 2로 나누고 소수점 아래는 내림해요. 1은 0이 되고, −3은 −2가 돼요."],
 "산술 좌측":["왼쪽으로 한 칸 밀고 오른쪽에 0을 붙여요. 0001(1)은 0010(2)이 돼요. 0100(4)은 두 배인 8이 4비트 부호 있는 수의 범위를 넘어 1000(−8)이 돼요. 이때 오버플로가 발생해요."],
 "견주기":["논리 이동은 왼쪽으로 밀어도 오른쪽으로 밀어도 빈자리를 0으로 채워요."]
};
function courseReview(x,box,plan){
 const root=elem('section',undefined,'course-review');
 const heading=text=>root.append(elem('h3',text));
 heading('시험에서 가르는 기준');
 const notes=COURSE_NOTES[x.id]||[];
 const groups=[...notes.map(([h,t])=>({h,lines:[t]})),...(x.id==='sq07-5'?[]:plan.groups)];
 const steps={'cq02-15':BINARY_ARITHMETIC_STEPS,'cq02-19':SHIFT_STEPS,'cq03-1':GATE_STEPS,'cq03-2':GATE_STEPS,'cq03-8':LATCH_STEPS}[x.id];
 for(const g of groups){
  root.append(basicsLines(g.h,'course-key','h4'));
  const lines=steps?.[g.h]||g.lines;
  for(const line of lines)root.append(basicsLines(line,'course-line'));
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
   if(l.hook)li.append(elem('small','암기고리  '+l.hook,'b-must-hook'));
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
  if(x.unit.subject==='정보보호론'){
   const glossary=securityGlossary(x.id,evidence);
   if(glossary)evidence.append(glossary);
   linkSecurityWords(evidence,x.id);
  }
  if(x.unit.subject==='컴퓨터일반')linkComputerWords(evidence,x.id);
 };
 root.append(evidence);
 return root;
}
const ACCESS_STORIES={
 "sq08-1":{
  title:"로그인했는데 왜 저장이 안 될까?",
  sections:[
   ["지훈이가 동아리 장부를 열었어요","지훈이가 회비 장부에서 자기 이름 옆의 5천 원을 1만 원으로 고치려 합니다. 파일은 잘 열리는데 저장을 누르니 “수정 권한이 없습니다”라고 떠요. 로그인이 풀린 걸까요?"],
   ["도서관에서도 같은 일이 일어나요","회원증을 확인한 사서가 책을 읽게 해 줬다고 해서 책 내용을 펜으로 고쳐도 되는 건 아니죠. **본인인지 확인하는 일**과 **무엇을 해도 되는지 정하는 일**은 따로입니다."],
   ["문제에 나오는 말로 바꿔 볼게요","“지훈이가 장부를 읽는다”에서 행동하는 지훈이는 **주체**, 행동의 대상인 장부는 **객체**, 읽기는 **접근 방식**입니다. 장부를 고치려면 쓰기 권한이 따로 필요해요."]
  ],
  check:["다시 로그인하면 수정할 수 있을까요?","권한이 그대로라면 여전히 읽기만 됩니다. 로그인으로 본인을 확인해도 쓰기 권한이 새로 생기지는 않아요."]
 },
 "sq08-2":{
  title:"왜 장부 주인이 권한을 정할까?",
  sections:[
   ["지훈이가 장부를 보고 싶대요","민지가 동아리 회비 장부를 맡고 있어요. 지훈이가 “내가 회비를 냈는지 볼게” 해서 민지가 장부를 펼쳐 보여 줬습니다. 그럼 지훈이가 다른 친구에게도 장부를 보여 줄 권한까지 받은 걸까요?"],
   ["파일의 공유 버튼을 떠올려 보세요","파일 소유자인 민지가 회비 장부 파일을 공유하면서 지훈이에게는 **보기만**, 총무 수아에게는 **보기와 수정**을 허용했어요. 다음 날 지훈이도 영수증을 입력해야 한다면 민지가 지훈이의 설정만 ‘수정 가능’으로 바꿀 수 있습니다."],
   ["왜 이름이 ‘임의적’일까요?","동아리 사정을 가장 잘 아는 사람은 누구일까요? 학교 전산실보다 장부를 관리하는 민지가 누가 영수증을 입력해야 하는지 더 잘 알겠죠. 그래서 **누구에게 어떤 권한을 줄지 정할 재량**을 장부 소유자에게 맡긴 겁니다. 이게 임의적 접근제어(DAC)예요. Discretionary는 ‘재량에 맡긴’이라는 뜻입니다."],
   ["소유자가 매번 문을 열어 줄까요?","민지가 한 번 설정하면 다음부터는 **시스템이** 지훈이의 계정이나 소속 그룹을 명단과 대조합니다. 파일에 붙은 권한 명단이 접근제어 목록(ACL)이에요. 반대로 지훈이가 가진 출입증을 모아 ‘나는 어떤 파일에서 뭘 할 수 있나’를 보면 능력 리스트입니다."]
  ],
  check:["지훈이가 수정도 할 수 있게 됐어요. 친구에게도 권한을 줄 수 있을까요?","수정 권한만으로는 알 수 없어요. 장부의 금액을 바꾸는 권한과 공유 명단을 바꾸는 권한은 별개입니다. 공유 권한까지 받았는지 확인해야 해요."]
 },
 "sq08-3":{
  title:"주인이 허락해도 못 여는 장부",
  sections:[
   ["이번에는 장부에 장학금 내역도 있어요","누가 얼마를 지원받았는지 적혀 있어 학교가 이 장부에 ‘기밀’ 표시를 붙였어요. 장부 소유자인 민지는 지훈이에게 회비를 확인시켜 주고 싶습니다. 지훈이의 허가 등급은 ‘일반’이에요."],
   ["열쇠를 줘도 경비원이 막는 이유","학교 기록실 입구에서 경비원이 장부의 기밀 표시와 지훈이의 출입증을 대조합니다. 민지가 옆에서 “제가 보여 주라고 했어요”라고 해도 경비원은 학교 규정에 따라 거절해요. 이게 강제적 접근제어(MAC)입니다."],
   ["임의적일 때와 무엇이 달라졌을까요?","소유자가 공유 명단을 바꿔 지훈이에게 열람을 허용할 수 있다면 DAC입니다. 학교가 정한 등급 규칙이 강제되면 민지의 허락만으로는 열리지 않아요. **누가 만든 파일인지보다 누가 허용 기준을 바꿀 수 있는지** 보세요."]
  ],
  check:["학교가 모든 요청을 직접 보고 승인해야 MAC일까요?","학교가 미리 규칙을 정하고 시스템이 요청 때마다 적용해도 됩니다. 소유자 혼자 그 규칙을 무시할 수 없다는 점이 핵심이에요."]
 },
 "sq08-4":{
  title:"총무가 바뀌면 열쇠는 누가 받을까?",
  sections:[
   ["수아가 그만두고 지훈이가 총무가 됐어요","장부, 영수증, 정산표마다 수아를 지우고 지훈이를 넣다 보면 한 군데쯤 빠뜨리기 쉽습니다. 그래서 세 파일의 권한을 **총무 열쇠 꾸러미** 하나로 묶어 뒀어요."],
   ["열쇠 꾸러미를 넘겨주는 방식","수아의 총무 역할을 해제하고 지훈이에게 그 역할을 배정합니다. 권한을 역할에 묶어 두면 담당자가 바뀔 때마다 파일별 명단을 고칠 수고가 줄어요. 이게 역할 기반 접근제어(RBAC)입니다."],
   ["같은 총무인데 밤에는 왜 안 될까요?","학교가 ‘회계 담당자가 회계 장부를 교내에서 오후 6시 전에 수정할 때만 허용’으로 정했어요. 지훈이가 오후 5시에 교내에서 수정하면 통과하지만 오후 7시에는 거절됩니다. 사람, 자료, 행동, 환경의 속성을 조합해 판단하는 **속성 기반 접근제어(ABAC)**예요."]
  ],
  check:["오후 7시에 거절됐으니 총무에서 해임된 걸까요?","총무 역할은 그대로여도 시간 조건을 충족하지 못할 수 있어요. 역할도 속성의 하나로 쓰일 수 있습니다."]
 },
 "sq08-5":{
  title:"비밀이 아래층으로 새는 두 갈래 길",
  sections:[
   ["2층은 장학금 명단, 1층은 공개 게시판","명단에는 누가 지원을 받았는지 적혀 있어요. 이 건물에서 층수는 **비밀 등급**입니다. 벨–라파둘라(BLP) 모델에서는 이 정보가 아래층으로 흘러가지 않도록 막습니다."],
   ["아래층에서 가져오는 길","1층 회원이 2층 명단을 읽어 버리면 이미 비밀을 알게 되죠. 그래서 **위로 읽기 금지**입니다."],
   ["위층에서 내려보내는 길","2층 담당자가 명단을 1층 게시판에 옮겨 적어도 똑같이 비밀이 샙니다. 그래서 **아래로 쓰기 금지**예요. 두 규칙 모두 비밀이 내려가는 길을 막습니다."]
  ],
  check:["2층 담당자가 1층 공지사항을 읽으면 비밀이 샐까요?","공지 내용이 2층으로 올라옵니다. 이 두 기밀성 규칙만 보면 허용되는 방향입니다. 실제 열람에는 별도 권한도 필요해요."]
 },
 "sq08-6":{
  title:"장부에 틀린 숫자가 들어가는 두 길",
  sections:[
   ["이번에는 층수의 뜻이 달라져요","1층에는 회원이 적어 낸 미확인 메모가, 2층에는 영수증 대조까지 끝난 공식 장부가 있어요. 층수가 높을수록 **믿을 수 있는 자료**입니다. 엄격한 비바 모델은 공식 장부의 무결성을 지킵니다."],
   ["확인하지 않은 5만 원짜리 메모","실제로 낸 돈은 5천 원인데 메모에 0을 하나 더 썼어요. 2층 정산 프로그램이 이 메모를 그대로 읽어 합계에 넣으면 장부도 틀립니다. 미검증 자료를 읽는 단계부터 막는 게 **아래로 읽기 금지**예요."],
   ["회원이 공식 장부를 직접 수정한다면?","이번에는 1층 회원이 2층 장부에 직접 5만 원을 적으려 해요. 이 길도 막아야 합니다. 그래서 **위로 쓰기 금지**예요. 비밀이 내려갈까 걱정한 벨–라파둘라와 달리 여기서는 오류가 올라갈까 걱정합니다."]
  ],
  check:["영수증을 검토하는 일까지 영원히 못 하는 걸까요?","공식 장부에 바로 반영하지 않고 별도의 검증 절차를 거칠 수 있어요. 문제에서는 자료가 아직 검증 전인지 살피세요."]
 },
 "sq08-7":{
  title:"상대 팀 작전표는 왜 잠겼을까요?",
  sections:[
   ["승부차기 방향을 아는 분석관","축구 결승전 직전, 외부 분석관이 청팀 작전표에서 ‘첫 키커는 골키퍼 왼쪽으로 찬다’를 읽었어요. 이 사람이 홍팀 골키퍼에게도 조언한다면 “왼쪽으로 뛰세요” 한마디에 작전이 새겠죠."],
   ["왜 만리장성이라고 부를까요?","성벽이 길을 막듯 두 팀 사이에서 **비밀이 넘어가는 길**을 막아요. 처음엔 어느 팀 자료든 열 수 있지만 청팀을 먼저 열면 홍팀 자료가 잠겨요. 청팀 자료는 계속 볼 수 있고, 이 경기에 관계없는 농구팀 자료도 이 규칙으로는 막히지 않아요."],
   // Bolkiah v KPMG [1998] UKHL 52. https://www.commonlii.org/uk/cases/UKHL/1998/52.html
   ["1998년 영국 판결, 볼키아 대 KPMG","회계법인 KPMG는 브루나이 왕자의 소송을 도우며 그의 재산 정보를 알게 됐어요. 이후 다른 의뢰인을 위해 왕자에게 흘러간 돈을 조사하게 됐죠. 영국 상원은 담당 팀을 나눠도 왕자의 비밀이 조사팀에 전해질 위험이 남는다고 봤어요."],
   ["그럼 청팀 회비를 환불할 때는?","총무가 장부에서 5천 원을 직접 빼지 못하고, 환불을 신청해 다른 담당자의 승인을 받아야 해요. 이렇게 **정해진 처리 절차와 직무 분리**로 장부를 지키는 모델은 클라크–윌슨이에요."]
  ],
  check:["환불을 신청한 사람이 자기 신청을 승인하지 못했어요. 무엇을 막은 걸까요?","한 사람이 돈을 쓰고 확인까지 끝내는 일을 막았어요. 누가 어떤 업무를 겸할 수 있는지 나눈 직무 분리입니다."]
 }
};
const SECURITY_ANALOGIES={
 "sq01-1": "택배 상자를 떠올려 보세요. 남이 열어 보지 못하도록 가리는 포장이 기밀성, 내용물이 바뀌었는지 확인하는 봉인이 무결성, 필요할 때 찾아갈 수 있는 무인 보관함이 가용성입니다.",
 "sq01-2": "도서관에서 회원증을 대조하면 인증, 누가 어떤 책을 빌렸는지 기록을 남기면 책임추적성입니다. 본인이 서명한 대출증은 나중에 빌린 적이 없다고 할 때 제시할 근거가 돼요.",
 "sq01-3": "성적표가 종이로 인쇄돼도 보호해야 합니다. 열람 규정을 정하는 일은 관리적 대책, 서류함을 잠그는 일은 물리적 대책, 원본 파일을 암호화하는 일은 기술적 대책이에요.",
 "sq01-4": "우체국 앞에서 편지가 몇 통 오가는지 지켜보기만 하면 소극적입니다. 어제 배달된 주문서를 오늘 한 번 더 넣으면 내용은 같아도 주문이 하나 늘 수 있어요. 이런 재전송은 적극적입니다.",
 "sq01-5": "호텔에서 손님을 확인하고 객실 출입을 제한합니다. 봉투로 편지를 가리고 봉인으로 변경을 확인하며 수령 서명도 받죠. 인증, 접근통제, 기밀성, 무결성, 부인방지를 장면 순서대로 짚어 보세요.",
 "sq01-6": "‘비를 안 맞고 싶다’는 목적이고 우산과 지붕은 방법입니다. 내용을 감춰 주는 기밀성은 목적에 해당하고 실제로 내용을 바꾸는 암호화는 그 목적을 이루는 수단이에요.",
 "sq02-1": "같은 모델의 자물쇠를 여러 집이 써도 각 집의 열쇠는 달라요. 자물쇠의 설계가 알고리즘, 우리 집만 열 수 있게 따로 관리하는 값이 키입니다.",
 "sq02-2": "친구와 같은 사물함 열쇠를 하나씩 가지면 대칭키입니다. 누구나 편지를 넣을 수 있지만 주인만 열 수 있는 우편함은 공개키 암호화의 두 역할을 보여 줍니다.",
 "sq02-3": "이삿짐은 튼튼한 상자에 한꺼번에 잠그고, 그 작은 열쇠만 받는 사람의 전용 우편함에 넣습니다. 짐을 잠근 대칭키와 열쇠를 전달하는 공개키가 맡은 일이 달라요.",
 "sq02-4": "사진 속에 편지가 있다는 사실부터 숨기면 정보 은닉입니다. 사진마다 같은 작가 표시를 넣으면 워터마크, 구입자마다 다른 일련번호를 넣으면 유출 경로를 가릴 수 있는 핑거프린트예요.",
 "sq02-5": "기차 승객이 자리에 앉은 채 이름표를 바꿔 달면 치환입니다. 이름표는 그대로 두고 자리만 옮기면 전치예요. 전치 뒤에도 탑승자 명단은 그대로겠죠?",
 "sq02-6": "한 명씩 들어가는 문과 두 명씩 짝지어 들어가는 문을 생각하세요. 플레이페어는 두 글자씩 묶습니다. 회전자 기계는 한 번 지나갈 때마다 안내판이 돌아가 다음 대응이 바뀌어요.",
 "sq02-7": "빨강과 파랑이 번갈아 나오는 전광판은 두 색의 횟수가 같습니다. 그래도 다음 색을 쉽게 맞힐 수 있죠. 고르게 나오는 성질과 다음 값을 예측하기 어려운 성질은 별개입니다.",
 "sq02-8": "시험에서 자료를 미리 받은 학생과 원하는 자료를 요청할 수 있는 학생은 조건이 달라요. 보기의 용어를 분류할 때도 처음부터 주어진 정보와 직접 선택할 수 있는 정보를 구분합니다.",
 "sq02-9": "금고의 설계와 실제로 제작된 금고는 점검 대상이 다릅니다. 이론을 다룬 설명인지, 장비가 실제로 동작할 때의 구현을 다룬 설명인지 먼저 나눠 보세요.",
 "sq03-1": "네 사람이 서로 한 번씩 악수하면 첫 사람은 세 번, 다음은 이미 한 사람을 빼고 두 번, 마지막 한 쌍은 한 번입니다. 합계 여섯 번이 두 사람씩 따로 공유할 열쇠 수예요.",
 "sq03-2": "64칸짜리 신청서에서 8칸을 기입 오류 확인용으로 남겼다고 보세요. 실제 내용은 56칸입니다. DES의 키를 셀 때도 패리티 8비트를 빼요. 처리하는 데이터 한 묶음은 여전히 64비트입니다.",
 "sq03-3": "작업 지시서에 포장, 풀기, 다시 포장이 차례로 적혀 있습니다. EDE의 가운데 D는 복호화예요. 세 단계에 쓰는 키가 다를 수 있으니 둘째 동작으로 맨 처음 상태가 된다고 볼 수 없어요.",
 "sq03-4": "같은 크기의 상자에 잠금장치만 세 종류라고 생각하세요. AES는 한 상자가 늘 128비트입니다. 키가 128, 192, 256비트로 길어지면 작업 횟수는 10, 12, 14회로 늘어요.",
 "sq03-5": "바둑판에서 돌의 색을 바꾸고, 줄을 옆으로 밀고, 세로 칸을 섞고, 열쇠 값을 반영합니다. AES의 마지막 라운드에서도 열쇠 값은 반영해요. 빠지는 건 세로 열을 섞는 단계입니다.",
 "sq03-6": "각자 문제지를 받자마자 풀 수 있는 교실이 ECB입니다. 앞사람의 답을 받아 내 문제에 반영해야 하는 교실은 CBC 암호화예요. 맨 앞사람에게는 선생님이 초기값을 줘야 합니다.",
 "sq03-7": "다음 장을 만들 때 어디를 보는지 생각하세요. CFB는 앞서 보낸 암호문, OFB는 기계 안에서 나온 출력, CTR은 장마다 정해 놓은 번호를 봅니다. 번호는 앞 장을 기다릴 필요가 없어요.",
 "sq03-8": "앞 장을 참고하는 장부와 각 장이 독립된 장부를 비교하세요. 전송 중 한 비트가 바뀌면 CBC 복호화는 다음 장에도 영향을 줍니다. CTR에서는 해당 자리만 달라집니다.",
 "sq03-9": "각설탕은 정해진 덩어리로 담고 시럽은 필요한 양만큼 흘려 넣습니다. 블록과 스트림의 차이예요. 각설탕을 만드는 기계도 쓰는 방식에 따라 연속된 흐름을 만드는 데 활용할 수 있습니다.",
 "sq03-10": "선수 명단에서 종목과 소속 국가를 따로 보세요. SEED, ARIA, LEA는 같은 국내 팀입니다. Camellia도 블록 암호라는 종목은 같지만 일본에서 개발됐어요.",
 "sq04-1": "직원마다 다른 모든 직원과 열쇠를 맞추는 대신 관리실과 하나씩만 공유합니다. 둘이 함께 일할 때 관리실이 임시 열쇠를 나눠 줍니다. 상시 관리하는 열쇠 수가 줄어드는 이유예요.",
 "sq04-2": "둘이 각자 비밀 재료를 가지고 공개 재료를 주고받아 같은 색을 얻는 장면입니다. 완성한 색이 같다고 상대의 이름까지 확인된 건 아니에요. 키 합의와 신원 인증을 구별하세요.",
 "sq04-3": "집 앞 우편함의 투입구는 누구에게나 알려도 됩니다. 안에 든 편지를 꺼내는 열쇠만 주인이 보관하죠. 공개키 암호화에서 다른 사람에게 나눠 주는 것과 지켜야 하는 것을 이렇게 구별하세요.",
 "sq04-4": "비밀 편지를 보낼 때는 받는 사람만 열 수 있게 상대의 우편함을 씁니다. 보낸 사람의 서명을 검사할 때는 그 사람의 공개된 서명 견본을 참조하죠. 무엇을 확인하려는지에 따라 키 주인이 달라져요.",
 "sq04-5": "무대의 배역표처럼 공개할 값과 주인만 보관할 값을 먼저 나누세요. 문제에서 주인공 이름이 바뀌어도 암호문을 받을 사람의 공개키와 그에 대응하는 개인키는 한 쌍입니다.",
 "sq04-6": "시곗바늘은 한 바퀴를 더 돌아도 같은 숫자를 가리킵니다. 나머지 계산에서는 도착한 칸을 봐요. 곱셈 역원은 두 수를 곱했을 때 1번 칸으로 돌아오게 하는 짝입니다.",
 "sq04-7": "도서관에서 같은 주제의 책도 서로 다른 서가에 놓입니다. 공개키라는 큰 분류 아래에 암호화, 전자서명, 키 합의라는 용도별 칸을 만들고, 각 방식이 어떤 일을 하는지 먼저 연결하세요.",
 "sq04-8": "택배로 잠긴 가방과 별도로 봉한 열쇠가 왔습니다. 내 개인키로 열쇠부터 꺼내고 그 열쇠로 큰 가방을 엽니다. 가방을 열 수 있다는 사실만으로 발송인까지 확인되지는 않아요.",
 "sq05-1": "긴 책을 받아도 짧은 쪽지를 받아도 같은 크기의 확인표를 찍어 주는 기계가 해시 함수입니다. 원본과 대조하려면 비교할 확인표도 믿을 수 있는 곳에서 받아야 합니다.",
 "sq05-2": "도서관의 책과 확인표를 떠올리세요. 책 한 권을 지정한 상황과 어떤 책인지 정하지 않은 상황은 물어보는 조건이 달라요. 해시값과 원문 중 무엇이 이미 주어졌는지 먼저 표시하세요.",
 "sq05-3": "기계가 한 번에 먹는 종이 너비와 출력하는 영수증 너비는 달라도 됩니다. SHA-256은 한 번에 처리하는 블록이 512비트이고 최종 요약은 256비트, 즉 32바이트예요.",
 "sq05-4": "스펀지가 물을 흡수하고 짜낼 때 물이 나오듯 먼저 입력을 받아들이고 나중에 결과를 냅니다. SHA3-256은 출력 컵이 정해져 있고 SHAKE는 필요한 출력 길이를 선택할 수 있습니다.",
 "sq05-5": "두 직원에게 똑같은 도장이 있습니다. 도장이 맞으면 둘이 공유하는 도구로 찍었다는 점은 확인되지만, 외부인은 둘 중 누가 찍었는지 알기 어렵습니다. MAC과 전자서명이 갈리는 이유예요.",
 "sq05-6": "마지막 상자가 꽉 찼다면 첫 번째 마감 도장을 찍습니다. 비었다면 빈 곳을 채우고 두 번째 도장을 찍습니다. CMAC의 마지막 블록에서 두 보조키를 고르는 기준이에요.",
 "sq06-1": "졸업장에 학교가 직인을 찍고 회사는 학교가 공개한 확인 자료로 대조합니다. 서명할 때와 검증할 때 모두 학교가 주인인 키를 쓰지만, 찍을 때는 개인키, 확인할 때는 공개키예요.",
 "sq06-2": "공개 게시판에 붙인 공문에도 기관의 서명이 필요합니다. 누구나 읽어도 되지만 누가 발행했는지, 중간에 내용이 바뀌었는지는 확인해야 하니까요. 서명만으로 내용이 가려지지는 않습니다.",
 "sq06-3": "경기 규정집과 종목 이름을 구분하세요. DSS는 디지털 서명에 관한 표준이고, DSA와 ECDSA는 서명을 만드는 구체적인 방식의 이름입니다.",
 "sq06-4": "봉투 안 글을 읽지 않고 확인 도장을 찍으면 은닉 서명, 위임장을 받아 대신 서명하면 대리 서명, 여러 담당자가 함께 승인하면 다중 서명입니다. 누가 무엇을 보는지 생각하세요.",
 "sq06-5": "학생증을 보면 학생 이름과 발급 학교가 다릅니다. 인증서의 주체는 학생, 발급자는 학교에 해당해요. 인증서가 알려 주는 것은 주체의 공개키이고 개인키는 본인이 보관합니다.",
 "sq06-6": "민원 창구가 본인을 확인하고 담당 기관이 증명서를 발급하며 발급 기록은 조회 시스템에 남습니다. 신원 확인은 RA, 발급은 CA, 공개된 자료를 찾는 곳은 저장소입니다.",
 "sq06-7": "출입증을 검사할 때 정지된 번호 전체를 인쇄해 대조하면 CRL입니다. 안내실에 지금 이 번호 하나가 유효한지 물으면 OCSP예요. 조회하는 범위를 비교하세요.",
 "sq06-8": "처음 보는 지점장의 소개장을 본점까지 거슬러 확인합니다. 내가 이미 신뢰하는 곳까지 연결돼야 해요. 연결이 맞아도 중간 증명서가 만료되거나 폐지됐다면 그대로 믿을 수 없습니다.",
 "sq06-9": "종이 신청서와 전자 신청서는 담는 그릇이 다릅니다. 문제를 읽을 때 그릇이 전자적이라는 사실과 서명자가 누구이고 어떤 의사를 표시했는지 확인하는 일을 분리하세요.",
 "sq06-10": "운전면허 시험을 보는 사람, 실력을 점검하는 사람, 결과를 인정하는 기관을 구별하듯 읽어 보세요. 인증 서비스를 제공하는 사업자는 이 비유에서 심사를 받는 쪽입니다.",
 "sq07-1": "호텔에서 이름을 말하면 예약 명단의 어느 사람인지 찾습니다. 신분증으로 본인인지 확인하면 인증이에요. 비밀번호 두 개는 아는 것을 두 번 물은 셈이라 요소의 종류는 하나입니다.",
 "sq07-2": "같은 재료에 사람마다 다른 양념을 더하면 완성된 맛이 달라집니다. 사용자마다 다른 솔트를 더하면 같은 비밀번호라도 저장되는 해시값이 달라져요. 솔트 자체를 외워야 하는 것은 아닙니다.",
 "sq07-3": "극장 입장 때 한 번 확인한 번호는 다음 입장에 다시 못 쓰게 합니다. OTP가 한 번 쓰는 번호라면, 질의응답은 안내원이 매번 새 질문을 내 이전 답을 그대로 쓸 수 없게 하는 방식입니다.",
 "sq07-4": "문지기가 모르는 사람을 손님으로 착각해 들이면 오수락, 예약한 손님을 못 알아보고 돌려보내면 오거부입니다. 문턱을 높이면 낯선 사람도 덜 들어오지만 진짜 손님도 더 자주 막히겠죠?",
 "sq07-5": "호텔에서 체크인을 한 번 하면 객실과 헬스장에서 같은 회원증을 씁니다. 그래도 직원 전용 창고는 열리지 않아요. SSO는 인증을 다시 하는 수고를 줄이고, 어디까지 들어갈지는 별도로 정합니다.",
 "sq09-1": "공용 도로 위에 우리 회사 전용 통로를 만든 모양이 VPN입니다. 같은 통로라도 무엇을 감싸는지 보세요. L2TP는 프레임을, IPsec은 IP 패킷을 다룹니다. TLS는 보통 TCP가 전달할 데이터를 보호해요.",
 "sq09-2": "투명 봉투에 확인 도장을 찍으면 글은 보여도 조작 여부를 살필 수 있습니다. AH가 이런 역할입니다. 본문까지 가려야 한다면 암호화를 적용한 ESP를 떠올리세요.",
 "sq09-3": "택배에 적힌 계약 번호는 적용할 배송 규칙을 찾는 단서이고, 일련번호는 이미 처리한 짐인지 확인하는 단서입니다. SPI는 전자, 순서 번호는 후자에 해당합니다.",
 "sq09-4": "원래 봉투의 주소를 그대로 쓰고 안쪽 편지를 보호하면 전송 모드입니다. 주소까지 적힌 봉투를 더 큰 봉투에 넣고 새 겉주소를 쓰면 터널 모드예요.",
 "sq09-5": "왕복 도로를 두 개의 일방통행 차선으로 그려 보세요. SA 하나는 한 방향을 맡습니다. 차선마다 어떤 보호 규칙과 키를 쓸지 서로 맞추는 과정에 IKE가 쓰여요.",
 "sq09-6": "국제우편을 보내기 전 포장 방법을 합의하는 창구가 Handshake, 실제로 나눠 포장하는 작업대가 Record, 문제가 생겼을 때 알리는 방송이 Alert입니다.",
 "sq09-7": "편지를 안 보이게 싸도 몰래 바꿔치기했는지 알 수 있어야 하죠. 가림막과 훼손 확인 봉인을 한꺼번에 적용하듯 인증 암호는 기밀성과 무결성을 함께 제공합니다.",
 "sq09-8": "새로 바꾼 택배 규칙에서 특정 열쇠 전달법을 빼도 서명 확인 절차는 남을 수 있습니다. TLS 1.3에서 RSA가 나왔다면 뒤에 붙은 말이 키 전송인지 서명인지 보세요.",
 "sq09-9": "호텔 주소와 안전한 통로를 확인하고, 투숙객 신분을 확인한 뒤, 한 건물의 여러 방을 이용합니다. SSH도 서버와 안전한 통로, 사용자 신원, 그 안의 여러 채널을 구분해요.",
 "sq10-1": "메일을 보낼 때 밀봉과 서명을 따로 생각하세요. 수신자만 읽게 하는 것은 밀봉이고 보낸 사람이 누구이며 글이 바뀌었는지 확인하는 것은 서명입니다. 둘을 같이 쓸 수 있어요.",
 "sq10-2": "우편 창구에 발신인과 수신인을 알려 주고 편지를 맡기는 과정이 SMTP입니다. 도착한 편지를 내 우편함에서 확인하는 역할은 POP3나 IMAP에 해당해요.",
 "sq10-3": "편지에 서명하고, 작게 접고, 봉투를 잠근 다음 우편 규격에 맞춰 포장합니다. PGP의 마지막 문자 변환은 전송 규격을 맞추는 단계라 잠금장치가 하나 더 생기지는 않아요.",
 "sq10-4": "서명 확인 자료를 담은 서류철이 SignedData입니다. 잠긴 가방과 수신자용으로 따로 싼 열쇠를 함께 넣은 꾸러미가 EnvelopedData예요. 내용물이 무엇인지 보세요.",
 "sq10-5": "가게 간판이 같다고 실제로 같은 가게라는 보장은 없습니다. SSID는 보이는 간판, AP는 단말이 실제로 연결되는 접속점입니다. 이름을 안 보이게 해도 신원 확인은 따로 필요해요.",
 "sq10-6": "휴대전화의 출시 세대와 내장 부품을 구분하듯 보세요. WPA2는 세대 이름이고 CCMP는 그 세대의 대표 보호 방식입니다. WPA3 개인용에서 SAE는 접속할 때 서로 확인하는 방식입니다.",
 "sq10-7": "사원증을 내는 직원은 단말, 문 앞 경비원은 AP, 명단을 확인해 주는 본부는 인증 서버입니다. 입장을 승인한 뒤 실제 통신에 쓸 열쇠를 맞추는 단계가 이어집니다.",
 "sq10-8": "모르는 쪽지가 도착한 일, 주소록이 유출된 일, 기기가 남의 지시에 움직인 일을 따로 떠올리세요. 블루재킹은 메시지, 블루스나핑은 정보 유출, 블루버깅은 기기 조종이 단서입니다.",
 "sq11-1": "회의 내용을 엿듣는 것과 회의가 열리는 시간과 참석자 수만 지켜보는 것은 다릅니다. 본문을 가려도 누가 언제 얼마나 통신했는지 같은 흔적은 남을 수 있어요.",
 "sq11-2": "편지에 적힌 보낸 사람 이름은 누구나 적을 수 있어요. 봉투의 주소처럼 통신에 적힌 출발지 정보도 그 자체만으로 발신자 신원을 보증하지 않습니다.",
 "sq11-3": "전화번호부에서 엉뚱한 번호를 찾은 경우와 번호는 맞는데 배달 경로가 잘못된 경우를 나누세요. 앞은 이름과 주소의 대응, 뒤는 길을 정하는 문제입니다.",
 "sq11-4": "가게에 물건이 충분해도 손님이 입장하지 못하면 영업이 멈춥니다. 서비스 거부에서 손상되는 것은 가용성이에요. 여러 곳에서 동시에 몰려오는 경우에는 분산이라는 말이 붙습니다.",
 "sq11-5": "매장 앞 도로가 막힌 경우와 가게 안의 예약 대기표가 다 떨어진 경우는 겉으로는 같은 지연입니다. 어느 자원이 부족한지 보세요. 통신 용량과 연결을 기억할 공간은 서로 다릅니다.",
 "sq11-6": "물류센터가 조각난 짐을 받을 때 전체 크기, 조각의 위치, 송수신 주소를 각각 검사합니다. 보기에서도 어떤 항목이 비정상인지 표시하면 서로 다른 이상 징후를 구분하기 쉬워요.",
 "sq11-7": "긴 줄이 없어도 모든 상담 창구에서 한 사람씩 오래 머물면 새 손님을 받기 어렵습니다. 트래픽 양만 보지 말고 연결이 차지하는 시간과 남은 처리 여력도 봐야 하는 이유예요.",
 "sq11-8": "이미 발급된 대기표를 다른 사람이 쓰면 세션 가로채기에 해당합니다. 두 사람 사이에서 각자에게 상대인 것처럼 말하는 상황은 중간자 문제입니다.",
 "sq11-9": "초인종에 답이 없다고 집이 비었다고 확정할 수는 없죠. 소리가 닿지 않았을 수도 있습니다. 서비스 자체의 상태와 관찰하는 쪽에서 확인할 수 있는 범위를 구별하세요.",
 "sq11-10": "한 건물에 여러 부서가 있으면 건물 주소만으로 어느 부서에 보낼지 알기 어렵습니다. 포트 번호는 담당 창구 번호에 가깝습니다. 대표 번호만으로 실제 서비스의 정체까지 보장하지는 않아요.",
 "sq12-1": "다른 도시로 소포를 보냅니다. 최종 목적지 주소가 IP, 구간마다 바로 다음에 넘겨줄 장비의 주소가 MAC, 도착지에서 담당 창구를 찾는 번호가 포트입니다.",
 "sq12-2": "배달원이 바뀔 때마다 한 칸씩 지워지는 이용권을 붙여 둡니다. 남은 횟수가 끝나면 배달을 중단해 길을 잘못 든 짐이 계속 돌지 않게 해요. IPv4의 TTL과 IPv6의 Hop Limit 역할입니다.",
 "sq12-3": "책을 100쪽까지 빠짐없이 받았다면 다음에는 101쪽부터 보내 달라고 말하겠죠. TCP의 확인 응답 번호는 이렇게 다음에 기대하는 바이트를 가리킵니다.",
 "sq12-4": "같은 건물에서 담당자를 찾는 안내 데스크는 ARP, 배송 문제를 알려 주는 통지서는 ICMP, 단체 수신 명단 관리는 IGMP, 여러 장비를 살피는 관리실은 SNMP에 비길 수 있어요.",
 "sq12-5": "택배 문의도 도착할 수 있는지, 어디를 거치는지, 상호의 실제 주소가 무엇인지에 따라 창구가 다릅니다. 통신 상태, 경유지, 이름 조회는 각각 다른 질문입니다.",
 "sq12-6": "정문에서 등록된 차량만 통과시켜도 트렁크의 물건이 모두 안전하다는 보장은 없습니다. 방화벽은 자신을 지나는 통신에 설정된 규칙을 적용하므로 별도의 내용 점검도 필요해요.",
 "sq12-7": "경비원이 출입증만 보면 패킷 필터링, 아까 들어간 사람의 기록까지 대조하면 상태 기반 검사입니다. 방문객 대신 안쪽 담당자에게 새로 연락하는 접수원은 프록시예요.",
 "sq12-8": "청사 로비에는 민원인이 들어오지만 내부 사무실은 한 번 더 확인합니다. 공개 서버를 두는 DMZ가 로비예요. 로비에서 안쪽으로 들어가는 문도 따로 관리해야 합니다.",
 "sq12-9": "한 방 안의 서류 변경을 살피는 담당자는 HIDS, 복도에서 오가는 물건을 보는 담당자는 NIDS입니다. 복도에서는 밀봉된 물건의 안쪽까지 보기 어렵겠죠.",
 "sq12-10": "수배 사진과 얼굴을 대조하면 알려진 패턴을 찾는 방식입니다. 매일 낮에만 오던 사람이 새벽에 와서 경보가 울리면 평소와 비교한 방식이에요. 정상 야근이라면 오탐입니다.",
 "sq12-11": "전시용 금고를 실제 금고와 분리해 놓고 누가 관심을 보이는지 관찰합니다. 업무와 무관한 유인용 시스템 하나가 허니팟이고 여러 시스템을 연결한 환경은 허니넷입니다.",
 "sq12-12": "화재경보기는 이상을 알리고 방화문은 통로까지 막습니다. 경보 중심의 IDS와 직접 차단할 수 있는 IPS의 차이입니다. 방화문을 잘못 닫으면 정상 이용자도 지나갈 수 없어요.",
 "sq12-13": "출입 자격을 보는 정문은 NAC, 반출 서류를 살피는 출구는 DLP, 여러 곳의 기록을 시간순으로 모아 사건을 연결하는 상황실은 SIEM입니다.",
 "sq12-14": "전화로 주문을 받는 통로와 물건을 옮기는 통로가 따로 있습니다. FTP의 능동과 수동은 두 번째 통로를 누가 먼저 여느냐로 나뉩니다. 명령을 내리는 사람은 두 경우 모두 클라이언트예요.",
 "sq13-1": "경기장 관중석에서 점수를 관찰하는 데 그치면 소극적입니다. 점수판을 바꾸거나 경기를 멈추게 하면 적극적입니다. 피해 규모보다 실제 흐름에 개입했는지를 봅니다.",
 "sq13-2": "건물 안내도를 본 일과 문을 열고 들어온 일, 입주자가 관리실 권한까지 얻은 일은 다릅니다. 사고 기록에서도 정보 노출, 접근, 권한 변화 중 어디까지 확인됐는지 구분하세요.",
 "sq13-3": "장기 잠복을 다룬 기사와 사고가 났을 때 수리책이 없었다는 기사는 서로 다른 질문에 답합니다. APT는 표적과 지속성, 제로데이는 대응할 수 있었던 시점을 봅니다.",
 "sq13-4": "급한 사장님 부탁이라는 전화가 와도 내 주소록에 있는 번호로 다시 확인합니다. 익숙한 직함과 조급한 마음 때문에 원래 확인 절차를 생략하는 것이 사회공학의 핵심입니다.",
 "sq13-5": "가짜 초대장에 속은 일은 피싱, 주소록이 잘못돼 다른 곳에 도착한 일은 파밍, 진짜 매장과 간판을 똑같이 단 무선 접속점은 이블 트윈에 비유할 수 있습니다.",
 "sq13-6": "다른 책에 붙어 이동하는 스티커는 바이러스, 스스로 옮겨 다니는 벌레는 웜, 선물처럼 보이는 수상한 상자는 트로이 목마입니다. 숙주가 필요한지와 겉모습을 따로 봅니다.",
 "sq13-7": "질병을 분류할 때 어느 부위에 생겼는지와 어떤 증상이 있는지는 별개예요. 악성코드 문제에서도 감염된 위치를 묻는지 관찰된 특징을 묻는지 먼저 표시하세요.",
 "sq13-8": "금고를 못 열게 하고 돈을 요구하면 랜섬웨어, 업무 내용을 몰래 기록하면 스파이웨어입니다. 특히 키보드에 입력한 글자를 기록하는 기능을 가리키는 말이 키로거예요.",
 "sq13-9": "건물에서 정상 출입 절차를 거치지 않는 통로가 백도어입니다. 외부 지시에 움직이는 기기 하나는 봇이고 그런 기기들이 무리를 이루면 봇넷이에요. 통로와 기기 집단을 구분하세요.",
 "sq13-10": "예약 시각을 기다리는 알람, 상자에 이미 담겨 온 물건, 밖에서 따로 배달되는 물건을 떠올려 보세요. 조건부 동작인지, 파일을 처음부터 포함했는지, 나중에 받아 왔는지를 가릅니다.",
 "sq13-11": "자동차 설계도와 부품을 살펴보는 일은 정적 분석, 시험 운전 중 계기판을 관찰하는 일은 동적 분석입니다. 대상이 실제로 작동하는 동안 얻은 정보인지 확인하세요.",
 "sq14-1": "신청서에 이름을 쓸 칸이 열 칸뿐인데 열한 번째 글자를 옆 주소 칸에 적었다고 보세요. 칸을 넘어 다른 자료까지 손상시키는 상황입니다. 입력 길이와 담을 공간을 함께 확인해야 해요.",
 "sq14-2": "봉인 스티커가 달라졌는지 보는 것이 카나리입니다. 창고에서는 작업하지 못하게 용도를 나누면 DEP, 물건의 배치가 매번 달라지게 하면 ASLR에 가깝습니다. 세 장치는 확인하는 대상이 달라요.",
 "sq14-3": "검사한 택배와 실제로 실은 택배가 달라질 수 있는 문제는 시간 차이에서 생겨요. 반면 손님이 쓴 메모를 직원용 작업 지시로 읽는 문제는 자료와 지시를 혼동한 것입니다.",
 "sq14-4": "각 앱은 아파트의 한 세대입니다. 벽은 앱 사이를 나누는 샌드박스, 입주 서류의 도장은 코드 서명, 공동 시설 이용증은 카메라나 위치 정보에 대한 권한에 해당해요.",
 "sq14-5": "청소하는 층의 열쇠만 주면 최소 권한, 명단에 없으면 입장을 거절하면 기본 거부입니다. 아침에 확인했어도 출입할 때마다 다시 확인하면 완전한 중재예요.",
 "sq14-6": "건물의 출입문마다 같은 원칙을 지키는 경비원이 있어야 합니다. 아무도 옆문으로 빠질 수 없고, 규칙을 함부로 고칠 수 없으며, 제대로 검사하는지 점검할 수 있어야 합니다.",
 "sq14-7": "학교에 동명이인이 있어도 학번으로 구별하듯 윈도는 SID로 계정을 구별합니다. 계정 정보를 보관한 학적부가 SAM, 신원과 정책을 확인하는 교무실이 LSA에 해당합니다.",
 "sq14-8": "공용 컴퓨터 책상에 개인 서랍과 공용 서랍이 있다고 생각하세요. 현재 로그인한 사람의 설정은 HKCU, 컴퓨터 자체에 적용할 설정은 HKLM에서 찾습니다.",
 "sq14-9": "도서관 목록에서 책 이름 옆의 번호를 찾아 서가로 갑니다. 디렉터리는 이름과 번호를 연결하는 목록이고 아이노드는 파일의 속성과 데이터 위치 정보를 담은 관리 기록이에요.",
 "sq14-10": "숙박부를 네 권으로 나누세요. 지금 묵는 사람은 utmp, 입실과 퇴실 이력은 wtmp, 입실에 실패한 기록은 btmp, 손님별 최근 방문 한 번은 lastlog예요.",
 "sq14-11": "사내 주소록과 잠금장치가 있는 인사 기록을 구분하세요. 계정명과 홈 디렉터리는 일반 계정 정보이고 비밀번호 검증에 쓰는 값은 별도 보호된 곳에 둡니다.",
 "sq14-12": "권한은 스위치 세 개예요. 읽기 4, 쓰기 2, 실행 1입니다. 5라면 4와 1만 켰어요. umask는 켜질 수 있는 스위치 중 일부를 막는 가림판입니다. 꺼진 스위치는 또 뺄 필요가 없어요.",
 "sq14-13": "공동 게시판에 누구나 글을 올려도 다른 사람의 글은 함부로 지우지 못하게 합니다. 공유 디렉터리의 스티키 비트가 이와 비슷해요. 실행할 때 적용할 사용자나 그룹을 정하는 특수 권한과 구분하세요.",
 "sq15-1": "짐을 맡기면 보관소에서 번호표를 줍니다. 응답의 Set-Cookie예요. 다음에 같은 보관소에 올 때 손님이 번호표를 내밀면 요청의 Cookie입니다. 어느 방향으로 건너가는지 보세요.",
 "sq15-2": "자료실의 서류 목록이 통째로 보이는 것과 허가받은 자료실 밖의 문서까지 열리는 것은 다른 문제입니다. 목록 공개 범위와 실제 문서에 대한 접근 권한을 따로 점검합니다.",
 "sq15-3": "같은 대회라도 작년 순위표와 올해 순위표는 다를 수 있어요. 위험 목록을 볼 때도 먼저 발표 연도를 동그라미 치고 그 판의 분류와 순위를 확인하세요.",
 "sq15-4": "식당 주문서의 양식은 주방이 정하고 손님은 수량 칸만 채웁니다. 손님이 쓴 내용은 자료로만 다뤄야 하죠. 매개변수로 값을 넘기는 이유도 입력이 명령의 구조를 바꾸지 못하게 하기 위해서예요.",
 "sq15-5": "게시판에 계속 남아 있는 안내문과 내 질문을 바로 되풀이한 답변을 비교하세요. 브라우저가 받은 내용이 저장된 글에서 왔는지, 방금 보낸 요청에서 돌아왔는지에 따라 구별합니다.",
 "sq15-6": "회원증이 있는 사람의 이름으로 신청서가 왔다고 본인이 그 신청을 원했다고 단정할 수는 없습니다. 로그인 상태와 별도로 해당 요청이 정상적인 절차를 거쳤는지 확인하는 이유예요.",
 "sq15-7": "학교 건물의 도면을 심사하면 정적 점검, 완공 뒤 실제로 대피 훈련을 해 보면 동적 점검입니다. CWE는 여기서 발견할 수 있는 설계나 구현상의 약점을 종류별로 정리한 목록이에요.",
 "sq15-8": "가게는 주문 내역을, 결제 기관은 결제 정보를 알아야 해요. 두 서류의 요약을 한데 묶어 서명하면 서로 다른 서류가 같은 거래의 것임을 확인할 수 있습니다. 서명하는 사람이 두 명이라는 뜻은 아니에요.",
 "sq15-9": "인사 장부에서 부서와 이름만 보이는 작은 창이 뷰입니다. 그 창을 볼 자격을 주거나 거둘 수 있어요. 내가 열어 볼 권리와 다른 사람에게 열람권을 줄 권리는 구분합니다.",
 "sq16-1": "지하 창고의 재고는 자산, 폭우는 위협, 낮은 문턱은 취약점입니다. 비가 얼마나 자주 오고 재고가 얼마나 손상될지까지 따져야 위험을 비교할 수 있어요.",
 "sq16-2": "집을 점검하듯 지킬 물건을 정하고 어디로 물이 샐지 살핍니다. 피해가 큰 곳부터 고치고 다음 비에 또 샐 가능성이 얼마나 남았는지 확인합니다. 마지막에 남는 부분이 잔여 위험입니다.",
 "sq16-3": "비가 새면 수리비가 500만 원이고 평균 5년에 한 번이라면 연간 예상 손실은 100만 원입니다. 매년 정확히 그만큼 지출한다는 뜻은 아니에요. ‘위험이 높다’처럼 등급만 매기면 정성 평가입니다.",
 "sq16-4": "모든 교실은 기본 체크리스트로 살피고 실험실만 자세히 조사합니다. 공통 기준과 상세 분석을 섞은 방식이에요. 정해진 표보다 숙련자의 판단에 의존하면 비정형 접근에 가깝습니다.",
 "sq16-5": "위험한 행사를 취소하면 회피, 안전요원을 늘리면 감소, 보험으로 금전 부담을 옮기면 전가입니다. 작은 손실을 감당하기로 결정하면 수용이에요. 보험에 들어도 사고는 날 수 있습니다.",
 "sq16-6": "대체 식당을 구한다고 보세요. 빈 공간만 있으면 콜드, 일부 설비가 있으면 웜, 바로 조리할 준비가 됐다면 핫, 본점과 같은 주문을 실시간으로 맞춰 두면 미러에 가깝습니다.",
 "sq16-7": "정오에 주문 시스템이 멈췄어요. 오후 두 시까지 영업을 재개해야 한다면 RTO는 2시간입니다. 오전 11시 45분 이후 주문만 잃어도 된다는 목표라면 RPO는 15분이에요. 정오에서 앞뒤로 세어 보세요.",
 "sq16-8": "누수가 생기면 먼저 밸브를 잠가 번지지 않게 합니다. 파손된 배관을 교체하고 물을 다시 틀어 정상인지 봅니다. 봉쇄와 원인 제거, 복구는 각각 다른 단계예요. 처리 기록은 다음 사고를 줄이는 자료가 됩니다.",
 "sq17-1": "급식실 위생 관리에는 지켜야 할 기준과 그 기준을 실천하는 안내서가 모두 필요합니다. 27001은 갖춰야 할 요구사항, 27002는 대책을 구체적으로 적용할 때 참고할 지침입니다.",
 "sq17-2": "한 달 운동 계획을 세우고 실제로 운동합니다. 기록을 보고 목표와 비교하면 Check, 다음 달 계획에 휴식일을 늘리는 식으로 고치면 Act입니다. 측정과 개선의 경계를 기억하세요.",
 "sq17-3": "도서관이 책을 다시 분류하면 서가 수와 항목 수가 함께 바뀝니다. 표준의 개정 전후 숫자도 한 세트로 보세요. 옛 판의 영역 수와 새 판의 통제 수를 한 줄에 섞으면 안 됩니다.",
 "sq17-4": "회의에서 책임자를 정하면 조직, 직원을 교육하면 사람, 출입문을 잠그면 물리적 공간, 계정을 제한하면 기술을 다룬 겁니다. 같은 자료를 지켜도 무엇을 바꿨는지에 따라 분류가 달라요.",
 "sq17-5": "기존 정보보호 점검표 옆에 개인정보를 받을 때부터 버릴 때까지의 점검표를 이어 붙이는 모습입니다. ISMS-P 맨 끝의 P를 보면 개인정보 처리 과정까지 확인한다는 점을 떠올리세요.",
 "sq17-6": "학교에서 시험을 채점하는 사람과 졸업장을 발급하는 기관의 역할은 다릅니다. 인증 문제에서도 현장을 심사하는 일과 그 결과에 따라 인증서를 내주는 일을 분리해서 보세요.",
 "sq17-7": "처음 회원 자격을 얻을 때, 회원인 동안 기준을 잘 지키는지 확인할 때, 만료를 앞두고 다시 신청할 때를 떠올리세요. 최초, 사후, 갱신 심사는 언제 받는지로 갈립니다.",
 "sq17-8": "식당 운영 원칙을 정하는 일, 식재료를 안전하게 지키는 일, 재료가 들어와 나갈 때까지 기록하는 일을 나눠 보세요. 관리체계 운영, 보호대책, 개인정보 처리 단계가 각각 어디에 대응하는지 보입니다.",
 "sq17-9": "사원증을 발급하거나 퇴사한 사람의 사원증을 없애는 일은 자격 관리입니다. 이미 발급된 사원증으로 어느 문을 열 수 있게 할지 제한하는 일은 접근통제에 가깝습니다.",
 "sq17-10": "운전자의 면허 등급과 자동차의 검사 결과는 다른 기록입니다. 심사원보, 심사원, 선임심사원은 사람에 붙는 명칭이에요. 개인 경력과 실제 심사 참여 횟수도 따로 봅니다.",
 "sq17-11": "자동차 등록증의 유효기간과 중간 점검 날짜, 검사소가 영업할 수 있는 기간은 서로 다른 달력입니다. 인증이 언제까지인지, 중간 점검은 언제인지, 기관을 언제까지 지정했는지 주어를 표시하세요.",
 "sq18-1": "건물 층수와 호실을 나눠 읽어 보세요. TCSEC은 큰 등급이 D에서 C, B, A 순으로 올라갑니다. 같은 B층 안에서는 B1에서 B3으로 숫자가 커질수록 높은 등급이에요.",
 "sq18-2": "청소기가 무엇을 할 수 있는지 적은 기능표와 성능을 얼마나 꼼꼼하게 확인했는지 적은 검사표를 비교하세요. 유럽 ITSEC은 기능과 보증을 별도의 기준으로 살핍니다.",
 "sq18-3": "여러 나라가 같은 채점표를 만들면 공통평가기준 CC입니다. 한 나라에서 받은 평가 결과를 약속된 범위 안에서 다른 나라도 받아들이기로 한 약정이 CCRA예요.",
 "sq18-4": "‘문이 방문자의 신원을 확인해야 한다’는 제품이 할 일이라 기능 요구입니다. ‘그 기능을 시험한 결과를 보여 달라’는 믿을 근거를 요구하므로 보증 요구입니다.",
 "sq18-5": "학교가 주문할 모든 금고의 공통 조건을 적은 문서가 PP입니다. 납품할 특정 금고의 보안 명세가 ST, 실제 검사대에 올린 평가 대상이 TOE예요.",
 "sq18-6": "기능이 똑같은 두 제품도 한쪽은 기본 시험만 하고 다른 쪽은 설계와 구현까지 자세히 검토할 수 있습니다. EAL의 숫자는 검사한 깊이와 엄격함에 관한 정보예요.",
 "sq18-7": "자동차 전체의 정해진 부분을 평가하는 일과 엔진 하나를 따로 검증하는 일을 구분하세요. KCMVP는 암호모듈이 대상입니다. 제품 평가 결과를 제품의 모든 기능으로 넓혀 읽지 마세요.",
 "sq19-1": "장부 한 쪽의 영수증들을 둘씩 묶어 요약하고 그 요약을 다시 묶으면 맨 위에 대표값 하나가 남습니다. 이것이 머클 루트예요. 장부의 쪽과 쪽은 이전 블록의 해시로 연결합니다.",
 "sq19-2": "다음 기록자를 뽑는 규칙과 회의실에 들어올 자격은 다른 질문입니다. 계산 작업을 기준으로 삼는지 지분을 반영하는지 살핀 뒤, 애초에 참여하려면 승인이 필요한지 따로 보세요.",
 "sq19-3": "접수된 안건에 순번을 붙이고 묶어서 회람하는 담당자가 오더러입니다. 각자 검토해 장부에 반영하는 담당자는 피어예요. 안건을 처리할 업무 규칙이 체인코드에 해당합니다.",
 "sq19-4": "봉인한 증거 상자가 바뀌지 않았는지 확인하는 일과 누가 언제 누구에게 넘겼는지 적는 일은 다릅니다. 해시값 대조는 내용의 무결성, 인수인계표는 보관의 연속성을 뒷받침합니다.",
 "sq19-5": "실험 보고서에서 시료를 정당하게 얻었는지, 보관 중 변하지 않았는지, 같은 방법으로 결과가 다시 나오는지 확인합니다. 각 질문은 적법성, 무결성, 재현성을 향합니다.",
 "sq19-6": "마지막 이삿짐 상자에 물건을 다 담고도 남는 공간이 슬랙입니다. 반면 라벨이 떨어진 물건을 고유한 모양으로 알아보듯 파일의 특징을 이용해 복원하는 작업은 카빙입니다.",
 "sq19-7": "전자책 대여 기간을 제한하면 DRM, 모든 책에 출판사 표시를 남기면 워터마킹입니다. 내려받은 사람마다 다른 식별 표시를 남겨 어느 사본인지 구분하면 핑거프린팅이에요.",
 "sq20-1": "참가 신청서에 행사 안내용이라고 적는 일은 목적 명확화입니다. 필요한 연락처만 받으면 수집 제한, 모은 연락처를 엉뚱한 홍보에 돌려 쓰지 않으면 이용 제한이에요.",
 "sq20-2": "이름 대신 좌석 번호를 썼지만 별도 명단을 보면 누군지 알 수 있다면 가명에 가깝습니다. 번호표를 붙였다는 사실만으로 개인을 알아볼 방법이 사라지는 것은 아니에요.",
 "sq20-3": "주소 칸을 통째로 빼면 삭제, 상세 주소를 시 단위로만 남기면 일반화, 사람별 금액을 지역별 합계로 바꾸면 총계처리입니다. 자료에 최종적으로 남은 것을 보세요.",
 "sq20-4": "명단의 값을 잠가 읽지 못하게 하면 암호화입니다. 서로 다른 사람의 값이 적힌 쪽지를 섞어 다시 나눠 주면 순열이에요. 쪽지 전체의 값은 같아도 사람과 값의 연결은 바뀝니다.",
 "sq20-5": "사진 한 장에 이름이 없어도 옆에 놓인 참석자 명단과 쉽게 맞출 수 있다면 누군지 알아볼 수 있어요. 문제에 제시된 정보들을 따로 볼 때와 함께 볼 때를 비교해 보세요.",
 "sq20-6": "행사 담당자가 신청서에서 불필요한 칸을 빼면 수집하는 쪽의 일입니다. 참가자가 잘못 적힌 자기 주소를 고쳐 달라고 하면 정보의 주인이 행사하는 권리예요.",
 "sq20-7": "학교 전체의 연간 교육 방향과 각 반이 짜는 구체적인 활동표를 구분하세요. 기본계획은 큰 방향, 시행계획은 그 방향을 각 기관에서 어떻게 실행할지 담은 계획입니다.",
 "sq20-8": "배송 신청서를 쓸 때의 목적, 그 주소를 실제로 쓰는 목적, 다른 회사가 받는 목적을 세 줄로 나눠 보세요. 첫 줄의 설명만 보고 나머지 두 줄까지 판단하면 근거를 놓치기 쉽습니다.",
 "sq20-9": "건강 기록은 어떤 사적인 내용이 담겼는지, 주민등록번호는 누구인지 특정하는 번호인지에 주목합니다. 모두 주의해서 다룰 자료여도 시험에서 묻는 분류와 별도 조건은 다릅니다.",
 "sq20-10": "가게를 닫을 때 버릴 장부와 다음 주인에게 넘길 장부를 구분하는 장면입니다. 파기 문제에서는 보관할 이유가 남았는지, 이전 문제에서는 누가 누구에게 알리는지부터 살핍니다.",
 "sq20-11": "건물 천장에 달린 카메라와 이동하며 촬영하는 장비를 비교하세요. 앞은 설치한 장소와 안내판, 뒤는 어디를 움직이며 어떤 상황에서 촬영 사실을 알렸는지에 초점을 맞춥니다.",
 "sq20-12": "꽃집이 주문한 꽃을 배달만 해 주는 곳과 고객 명단을 받아 자기 가게 광고를 하는 곳은 다릅니다. 같은 주소가 건너가도 누구의 목적을 위해 쓰는지가 위탁과 제삼자 제공을 가르는 단서입니다.",
 "sq20-13": "연구 보고서가 묻는 것은 ‘어느 연령대에서 이용이 늘었나’입니다. ‘이 줄의 주인공이 누구인가’로 질문이 바뀌면 목적부터 달라져요. 자료의 가명처리와 이용 목적을 함께 살펴보세요.",
 "sq20-14": "출입 규정을 문서로 정하면 관리적 조치, 계정마다 허용 범위를 설정하면 기술적 조치, 서버실 문을 잠그면 물리적 조치입니다. 출입 기록은 나중에 실제로 누가 들어왔는지 보여 줍니다.",
 "sq20-15": "학교 안내 책자, 업무 총괄 담당자, 국내 연락 사무소의 역할은 달라요. 처리방침은 읽어 볼 문서이고 보호책임자와 국내대리인은 각각 책임을 맡는 주체입니다.",
 "sq20-16": "건물을 짓기 전 위험을 따지는 일과 사고 후 주민에게 알리고 담당 기관에 보고하는 일을 나눠 보세요. 먼저 시점을, 다음에는 소식을 받는 쪽을 확인하면 영향평가, 통지, 신고가 갈립니다.",
 "sq20-17": "내 장부를 보여 달라고 하면 열람이고, 서로 의견이 달라 중간에서 합의를 돕는 절차는 조정입니다. 자료가 국경을 넘는 문제라면 어디에 저장하고 어디에서 처리하는지도 확인하세요.",
 "sq20-18": "여행을 왜 가고 어떤 방법으로 갈지 결정한 쪽이 컨트롤러, 그 지시에 따라 예약을 맡은 쪽이 프로세서에 가깝습니다. 계약서에 적힌 이름보다 실제로 목적과 수단을 정한 쪽을 찾아보세요.",
 "sq21-1": "도로 자체의 안전을 다루는 문제와 차에 실은 승객 명단의 처리 문제를 나누세요. 정보통신망을 보호하는 이야기인지 개인을 알아볼 수 있는 정보의 처리 이야기인지 먼저 읽습니다.",
 "sq21-2": "행사장이 신분 확인을 전문 창구에 맡기고 결과를 받는 장면입니다. 확인을 요청한 사이트, 확인을 수행한 기관, 확인에 쓴 수단을 서로 다른 칸에 적으세요.",
 "sq21-3": "청사 전체의 보안 운영을 이끄는 역할과 시민의 개인정보 처리 업무를 총괄하는 역할을 비교하세요. CISO와 CPO는 한 사람이 맡을 수 있는지를 따지기 전에 맡은 업무부터 구분합니다.",
 "sq21-4": "지원 자격표를 읽을 때 먼저 내 직종의 줄을 찾고 그 줄의 숫자를 읽듯이 하세요. ISMS 대상 문제도 사업 유형을 먼저 고른 다음 그 유형의 규모 조건을 대조해야 합니다.",
 "sq21-5": "화재를 알아차린 때와 조사관이 원인을 밝혀낸 때는 다릅니다. 신고 시점을 묻는 문제에서 발견, 조사 시작, 원인 확정 중 어느 사건을 기준으로 삼았는지 표시하세요.",
 "sq21-6": "중요 문화재를 지정하는 기관과 현장에서 시설을 돌보는 관리자가 따로 있는 모습입니다. 문제의 동사를 ‘지정한다’와 ‘분석하고 대책을 세운다’로 가르면 각 역할을 찾기 쉽습니다.",
 "sq21-7": "책장에 법률 이름만 꽂아 두면 헷갈립니다. 지키는 대상이 전력망 같은 기반시설인지, 서명에 대한 신뢰인지, 개인의 정보인지 색인표를 먼저 붙인 뒤 담당 주체를 연결하세요.",
 "sq21-8": "컴퓨터 자원을 필요할 때 빌려 쓰는 장면, 상황실에서 경보를 지켜보는 장면, 새 기술로 행정 서비스가 달라지는 장면을 구분하세요. 차례로 클라우드, 보안관제, 지능정보화입니다.",
 "rest:secq-is02": "건물 관리실에서 청소 담당자에게 필요한 방의 열쇠만 주면 최소 권한입니다. 비상 열쇠를 별도의 관리인에게 맡겨 정해진 조건에서 찾을 수 있게 하면 키 위탁이에요.",
 "rest:secq-is13": "화재 예방은 소화기 하나로 끝나지 않아요. 수칙을 정하고, 교육하고, 전기 배선을 점검하고, 감지기와 방화문도 둡니다. 악성코드 예방도 사람과 장비, 피해 확산 방지 대책을 함께 봅니다.",
 "rest:secq-is19": "교통카드에 충전한 잔액과 여러 참여자가 장부를 함께 관리하는 가상자산을 비교하세요. 누가 발행하고 거래 내역을 어디에 적는지 먼저 따져 보세요. 과거 문제의 제도 설명은 출제 시점과 함께 읽습니다.",
 "rest:secq-is20": "새 학칙이 공지된 날과 적용이 시작되는 날이 다를 수 있습니다. 개정 문제에서도 공포일과 시행일을 나눠 적고, 문제에서 정한 날짜에 적용되는 문장을 확인하세요.",
 "rest:secq-is21": "‘제출해야 한다’는 필수 과제이고 ‘제출할 수 있다’는 선택권이 있는 과제입니다. 보기의 앞부분이 같아도 마지막 서술어를 바꾸면 의무와 재량이 달라집니다."
};
const SECURITY_DIAGRAMS={
 "sq01-1": ["가림막|기밀성|누가 읽었나","봉인|무결성|내용이 바뀌었나","보관함|가용성|제때 꺼냈나"],
 "sq02-3": ["큰 짐|본문|대칭키로 잠금","작은 열쇠|대칭키|수신자 공개키로 보호"],
 "sq03-4": ["키 128비트|10회|블록 128비트","키 192비트|12회|블록 128비트","키 256비트|14회|블록 128비트"],
 "sq04-4": ["비밀 편지|받는 사람 공개키|암호화","서명|보낸 사람 개인키|서명 생성","서명 대조|보낸 사람 공개키|검증"],
 "sq05-3": ["한 번에 처리|512비트|입력 블록","최종 요약|256비트|32바이트"],
 "sq06-6": ["신청 창구|RA|신원 확인","발급 기관|CA|서명해 발급","공개 자료실|저장소|인증서 조회"],
 "sq07-4": ["다른 사람|통과시킴|FAR 오수락률","본인|거절함|FRR 오거부율"],
 "sq07-6": ["입구 매표소|AS|본인 확인","기구별 발권소|TGS|탑승권 발급"],
 "sq07-7": ["입구 매표소|AS|교환권 TGT 받기","기구별 발권소|TGS|교환권과 인증자 제시 → 탑승권 받기","롤러코스터 입구|응용 서버|탑승권과 새 인증자 제시"],
 "sq08-1": ["회원 번호 제시|식별|누구라고 하나","회원증 대조|인증|정말 본인인가","열람만 허용|인가|어디까지 되나"],
 "sq08-2": ["장부 기준|ACL|누가 뭘 할 수 있나","지훈 기준|능력 리스트|어느 파일에서 뭘 할 수 있나"],
 "sq08-3": ["소유자 재량|DAC|민지가 공유 허용","기밀 규칙 적용|MAC|허가 등급 부족으로 거절"],
 "sq08-4": ["총무 교체|RBAC|역할 배정을 변경","장소와 시간도 확인|ABAC|요청 때 조건을 대조"],
 "sq08-5": ["1층 회원|위로 읽기 금지|2층 명단 열람 차단","2층 담당자|아래로 쓰기 금지|1층에 명단 게시 차단"],
 "sq08-6": ["2층 프로그램|아래로 읽기 금지|미확인 메모 차단","1층 회원|위로 쓰기 금지|공식 장부 수정 차단"],
 "sq08-7": ["경쟁사 자료|만리장성|이전 열람 이력 확인","장부 잔액|클라크–윌슨|정해진 절차로만 변경"],
 "sq09-6": ["포장 합의|Handshake|조건 협상","포장 작업|Record|데이터 보호","경고 방송|Alert|상태와 오류 통지"],
 "sq10-2": ["발신인|MAIL FROM|보낼 주소","수신인|RCPT TO|받을 주소","편지|DATA|내용 전송"],
 "sq10-7": ["사원증 제시|단말|요청자","출입 관리|AP|인증자","본부 확인|인증 서버|자격 확인"],
 "sq12-8": ["거리|외부망|방문객","공개 로비|DMZ|공개 서버","직원 사무실|내부망|별도 출입 통제"],
 "sq12-12": ["경보기|IDS|발견과 경보","방화문|IPS|경로에서 직접 차단"],
 "sq14-8": ["개인 서랍|HKCU|현재 사용자","공용 서랍|HKLM|컴퓨터 전체"],
 "sq15-1": ["번호표 발급|Set-Cookie|서버 → 브라우저","번호표 제시|Cookie|브라우저 → 서버"],
 "sq16-7": ["오전 11시 45분|복구할 자료 시점|RPO 15분","정오|장애 발생|시간 측정 기준","오후 2시|업무 재개 목표|RTO 2시간"],
 "sq16-8": ["밸브 잠그기|봉쇄|확산 차단","배관 교체|제거|원인 없애기","다시 물 틀기|복구|정상 동작 확인"],
 "sq17-2": ["계획 세우기|Plan|목표 설정","운동하기|Do|실행","기록 비교|Check|점검","계획 수정|Act|개선"],
 "sq18-5": ["발주 조건|PP|제품군 요구","납품 명세|ST|특정 대상의 명세","검사할 금고|TOE|실제 평가 대상"],
 "sq19-4": ["봉인 확인|무결성|내용이 변했나","인수인계표|보관 연속성|누가 보관했나"],
 "sq20-3": ["주소 칸 빼기|삭제|항목 제거","시 단위로 표시|일반화|정밀도 낮추기","지역별 합계|총계처리|여럿을 한 값으로"],
 "sq20-16": ["도입 전 검토|영향평가|위험 검토","유출 후 통지|정보주체|당사자에게 알림","유출 후 신고|관계 기관|기관에 보고"],
 "sq21-6": ["대상 지정|중앙행정기관의 장|어느 시설인가","점검과 대책|관리기관의 장|어떻게 보호하나"]
};

// 표의 양옆 셀에 있는 영문이 하나의 단어로 합쳐지지 않게 한다.
function lessonText(node){
 if(node.classList?.contains?.('part-names')||node.tagName==='OPTION')return '';
 return node.childNodes?.length?Array.from(node.childNodes,lessonText).join(' '):node.textContent||'';
}
// [강의, 표제어, 비유, 별칭, 원문 항목 번호]. 도입글과 질문은 해당 강의의 비유를 쓴다.
// 이 목록의 짧은 별칭은 해당 단원 안에서만 자동으로 연결한다.
const SECURITY_CHAPTER_WORDS=[
 ["sq02-7","무작위성","공정한 동전을 여러 번 던져 봐요. 앞뒤가 나올 기회가 같고, 방금 앞면이 나왔어도 다음 결과는 정해지지 않아요."],
 ["sq06-10","운영기준 준수 표시","검사를 통과한 제품의 인증 마크를 떠올리세요. 운영기준을 지킨다고 인정받은 상태를 밖에서 알 수 있게 하는 표시예요."],
 ["sq10-2","메일링 리스트","동아리 대표 주소 하나로 보낸 소식이 회원들 각자의 편지함으로 전달돼요. 그때 쓰는 수신자 명단이에요."],
 ["sq10-2","메일 작성과 수신","MUA는 편지를 쓰고 읽는 메일 앱이에요. 우체국 창구처럼 보낼 메일을 접수하는 쪽은 MSA예요.","MUA/MSA"],
 ["sq10-2","메일 전달과 배달","우체국 사이로 편지를 운반하는 역할은 MTA, 마지막에 받는 사람의 편지함에 넣는 역할은 MDA예요.","MTA/MDA"],
 ["sq10-8","블루버그","누군가 내 휴대전화의 리모컨을 쥔 것처럼, 블루투스를 통해 허락 없이 기기를 조종하는 위협이에요."],
 ["sq12-6","디폴트 거부","초대 명단에 이름이 있어야 입장할 수 있어요. 허용한다고 정한 경우만 통과시켜요.","기본 거부"],
 ["sq12-6","디폴트 허용","입장 금지 명단에 있는 사람만 돌려보내요. 따로 막지 않은 경우는 통과해요.","기본 허용"],
 ["sq12-9","오탐","고양이가 지나갔는데 도둑 경보가 울렸어요. 정상 상황을 위험으로 잘못 판단한 거예요.","False Positive"],
 ["sq12-9","미탐","도둑이 들어왔는데도 경보가 울리지 않았어요. 실제 위험을 놓친 거예요.","False Negative"],
 ["sq14-2","카나리 값","봉투가 열렸는지 알려 주는 봉인 스티커처럼, 정해 둔 값이 바뀌었는지 확인해 메모리 손상을 알아채요.","카나리 방식"],
 ["sq14-2","안전한 함수 사용","정원이 열 명인 승강기라면 타기 전에 인원을 확인해요. 프로그램도 담을 공간의 크기를 확인하고 그 범위 안에서만 처리해요."],
 ["sq14-5","개방형 설계","자물쇠의 구조를 알아도 열쇠가 없으면 열 수 없도록 만들어요. 설계가 알려져도 안전해야 한다는 원칙이에요."],
 ["sq14-5","심리적 수용성","출입증을 한 번 대면 통과할 수 있으면 사람들이 절차를 잘 지켜요. 보안 기능을 이해하고 쓰기 쉽게 만들자는 원칙이에요."],
 ["sq14-9","작은따옴표와 큰따옴표","셸에서 글자를 그대로 전달할 때 쓰는 포장지예요. 큰따옴표 안에서는 일부 기호가 특별한 기능을 유지해요.","작은따옴표/큰따옴표"],
 ["sq14-9","세미콜론과 파이프","셸에서 앞일을 마친 뒤 다음 일을 시작하도록 명령을 나눠요. 파이프는 앞의 결과를 다음 일의 재료로 넘겨요.","세미콜론/파이프 기호"],
 ["sq14-9","장치 파일","운영체제가 장치와 소통하도록 만든 창구예요. 리눅스의 /dev는 이런 창구를 모아 둔 곳이에요."],
 ["sq14-13","iptables","건물의 출입 규칙을 관리하듯 리눅스에서 네트워크 통신을 어떤 기준으로 처리할지 관리하는 도구예요."],
 ["sq15-1","301 Moved Permanently","가게가 새 주소로 완전히 이전했어요. 다음부터 새 주소를 쓰라는 응답이에요. 302는 임시로 다른 곳을 안내해요."],
 ["sq15-2","Content-Type","상자에 붙인 ‘책’이라는 라벨처럼 전송하는 내용의 형식을 알려 줘요. 라벨과 실제 내용이 일치하는지는 따로 확인해요."],
 ["sq17-9","백업","원본을 잃어도 되살릴 수 있도록 별도로 보관하는 사본이에요. 그 사본으로 원래 상태를 되찾는 일이 복구예요."],
 ["sq17-9","주요 직무자","금고 열쇠를 관리하는 직원처럼 중요한 정보나 시스템을 다뤄 특별한 관리가 필요한 사람이에요."],
 ["sq17-7","정보통신서비스 부문","같은 회사가 매장과 온라인 서비스를 함께 운영한다면 전체 매출과 해당 서비스에서 나온 매출을 구별해야 해요."],
 ["sq17-7","전기통신회선설비","멀리 떨어진 두 곳에서 신호를 주고받도록 이어 주는 통신선과 관련 장비예요.","회선설비"],
 ["sq17-8","관리체계 기반 마련","동아리를 시작할 때 책임자, 활동 범위, 회칙, 예산을 먼저 정하듯 보안 관리에 필요한 틀을 세우는 단계예요."],
 ["sq17-10","인증심사원","인증 기준을 충족하는지 확인하는 사람이에요. 심사에 참여하는 일과 본인의 자격을 유지하기 위해 교육받는 일을 구별해요."],
 ["sq17-10","보수교육","이미 자격을 갖춘 사람이 바뀐 기준과 실무를 계속 익히는 교육이에요.","보수 교육시간"],
 ["sq18-4","사용자 데이터 보호","금고가 문서를 지키는 기능에 해당해요. 그 기능을 얼마나 꼼꼼히 검증했는지를 따지는 쪽은 보증이에요."],
 ["sq19-4","연계 보관성","증거가 누구 손에서 누구 손으로 넘어갔는지 적은 인수인계 장부를 떠올리세요. 수집부터 제출까지 흐름을 추적할 수 있어야 해요.","연계성의 원칙"],
 ["sq19-4","정당성의 원칙","증거를 얻은 과정이 적법했는지 확인해요. 증거의 내용이 그대로인지 확인하는 무결성과 구별해요.","정당성"],
 ["sq19-5","증거파일","문서철에서 필요한 서류만 골라 복사하듯 파일이나 폴더 단위로 복사해 둔 증거예요."],
 ["sq20-1","개인 참여의 원칙","내 기록에 잘못된 주소가 있다면 확인하고 고쳐 달라고 요청할 수 있어요. 정보의 당사자가 직접 참여하는 원칙이에요."],
 ["sq20-3","로컬 일반화","마을에서 99세가 한 명뿐이라면 그 값만 ‘90세 이상’으로 넓혀요. 식별될 위험이 큰 부분만 묶는 방식이에요."],
 ["sq20-3","제어 라운딩","표의 개별 숫자를 반올림한 뒤에도 행과 열의 합계가 맞도록 조정해요. 영수증의 항목별 금액과 총액을 맞추는 것과 비슷해요."],
 ["sq20-3","랜덤 라운딩","어느 자리에서 수를 올리거나 내릴지 무작위로 정해요. 표의 합계를 맞추는 제어 라운딩과 구별하세요."],
 ["sq20-3","상하단코딩","아주 작거나 큰 값이 눈에 띄지 않도록 양 끝을 묶어요. 예를 들어 나이를 ‘10세 이하’, ‘90세 이상’으로 적어요."],
 ["sq20-7","제청과 추천","제청은 임명할 사람에게 ‘이 후보를 임명해 주세요’라고 공식적으로 요청하는 일이에요. 추천은 ‘이 후보가 적합합니다’라고 알리는 일이에요. 둘 다 최종 임명과는 달라요.","제청"],
 ["sq20-7","기본계획과 시행계획","여러 해에 걸쳐 갈 방향을 정한 것이 기본계획이고, 올해 할 일을 구체화한 것이 시행계획이에요.","기본계획/시행계획"],
 ["sq20-8","수집 동의와 제공 동의","신청서에 어떤 정보를 왜 적는지 확인하는 장면이에요. 다른 곳에 정보를 제공할 때는 누가 받는지도 구별해야 해요.","수집 동의/제공 동의"],
 ["sq20-11","고정형 영상정보처리기기","건물 출입구 벽에 설치한 카메라처럼 일정한 공간에 고정해 영상을 촬영하는 장치예요."],
 ["sq20-11","이동형 영상정보처리기기","몸에 착용한 카메라처럼 사람이나 물체와 함께 이동하며 영상을 촬영할 수 있는 장치예요."],
 ["sq20-16","개인정보 영향평가","시청에서 새 민원 시스템을 만든다고 해 봐요. 주민의 개인정보가 새거나 잘못 쓰일 위험을 미리 찾아 대책을 세워요."],
 ["sq20-16","대상기관","시청의 민원 시스템을 평가한다면, 그 시스템을 운영하려는 시청이 대상기관이에요."],
 ["sq20-16","대상시스템","시청의 민원 시스템을 평가할 때 검사 대상인 민원 시스템을 말해요. 검사에 쓰는 도구와 구별해요."],
 ["sq20-16","평가기관","시청의 민원 시스템에 개인정보 유출 위험이 있는지 전문적으로 검사하는 곳이에요. 시청은 평가를 받는 대상기관이에요."],
 ["sq21-1","게재자","게시판에 글을 올린 사람이 게재자예요. 게시된 정보를 이용하는 사람과 구분해요."],
 ["sq21-6","주요정보통신기반시설","전력 공급을 관리하는 시스템처럼 멈추면 사회에 큰 영향을 줄 수 있어 특별히 보호하도록 지정한 시설이에요."],
 ["sq21-6","관계 중앙행정기관","해당 업무를 맡은 정부 부처를 가리켜요. 예를 들어 교육 관련 업무라면 교육부를 떠올리면 돼요."],
 ["sq21-6","정보보호책임관","여러 시설의 보호대책을 모아 계획을 세우는 부처 쪽 담당자예요. 관계 중앙행정기관의 장이 지정해요."],
 ["sq21-6","정보보호책임자","주요정보통신기반시설을 직접 관리하는 기관 쪽 담당자예요. 관리기관의 장이 지정해요."],
];
const SECURITY_WORDS=[
 ...SECURITY_CHAPTER_WORDS.map(([part,title,scene,extra])=>[part,title,scene,extra,null,part.slice(0,4)]),
 ["sq01-1","처음부터 읽기: 정보보호",null,null,"tbt1"],
 ["sq01-5","처음부터 읽기: 서비스와 메커니즘",null,null,"tbt2"],
 ["sq01-4","처음부터 읽기: 공격의 두 갈래",null,null,"tbt3"],
 ["sq01-1","처음부터 읽기: 정보를 숨기고 지키고 계속 쓰기",null,null,"tw1"],
 ["sq01-1","궁금한 점: 서버에 백업이 있는데 왜 이중화도 필요할까?",null,null,"twq1"],
 ["sq01-1","기밀성","급여 명세서를 불투명 봉투에 넣어요. 옆 사람이 금액을 읽지 못하게 하는 게 기밀성입니다.",null,"t1"],
 ["sq01-1","무결성","청구서의 1만 원이 배달 중 10만 원으로 바뀌었는지 원본과 대조하는 일입니다.",null,"t2"],
 ["sq01-1","가용성","금고가 튼튼해도 진료 시간에 잠겨 의사가 차트를 못 보면 가용성은 지키지 못했어요.",null,"t3"],
 ["sq01-2","처음부터 읽기: 누가 보냈고 누가 무엇을 했는가",null,null,"tw2"],
 ["sq01-2","궁금한 점: 내가 계약서에 서명하면 상대가 받았다는 사실도 증명될까?",null,null,"twq2"],
 ["sq01-2","인증성","학교 이름으로 온 공지가 정말 학교에서 왔는지 확인하는 일입니다.",null,"t4"],
 ["sq01-2","부인방지","등기 수령증에 서명을 받아 두면 나중에 “받은 적 없다”는 말을 반박할 근거가 생겨요.",null,"t5"],
 ["sq01-2","책임추적성","각자 자기 이름으로 출입 기록을 남겨야 나중에 누가 창고를 열었는지 추적할 수 있어요.",null,"t6"],
 ["sq01-1","접근통제","도서관 회원은 대출할 수 있고 사서는 등록까지 할 수 있어요. 사람마다 허용할 행동을 정합니다.",null,"t7"],
 ["sq01-3","처음부터 읽기: 무엇을 어디까지 보호할 것인가",null,null,"tw3"],
 ["sq01-3","궁금한 점: 보안 패치를 하면 위협도 없어진 것일까?",null,null,"twq3"],
 ["sq01-3","위협, 취약점, 위험","창고에 불이 날 수 있다는 게 위협, 고장 난 감지기가 취약점, 그 때문에 입을 수 있는 손실과 가능성을 함께 본 게 위험입니다.",null,"t8"],
 ["sq01-2","로그, 세션","호텔에 묵는 기간이 세션이라면 그동안 카드 키로 문을 연 시각을 적은 기록이 로그예요.",null,"t9"],
 ["sq01-4","소극적 공격, 적극적 공격","남의 편지를 몰래 읽으면 소극적, 편지를 바꾸거나 배달을 막으면 적극적입니다.",null,"t10"],
 ["sq01-5","X.800 보안 구조","학교 안전 계획표처럼 어떤 일이 생길지, 무엇을 지킬지, 어떤 수단을 쓸지 나눠 정리합니다.",null,"nat1"],
 ["sq01-6","처음부터 읽기: 지키려는 일과 해내는 방법",null,null,"tw6"],
 ["sq01-6","궁금한 점: 암호문 옆에 해시값을 보내면 공격자의 변경도 모두 잡힐까?",null,null,"twq6"],
 ["sq01-6","보안 서비스, 보안 메커니즘","“내용을 감춰 주세요”는 원하는 서비스, 봉투에 봉인을 붙이는 건 그 일을 해내는 수단입니다.",null,"nat2"],
 ["sq01-4","신분 위장","남의 명찰을 달고 그 사람 행세를 하는 상황이에요.",null,"nat3"],
 ["sq01-4","재전송","어제 쓴 입장권을 오늘 다시 내민 장면입니다. 이미 처리한 요청인지 확인할 이유예요.",null,"nat4"],
 ["sq01-4","부인","물건을 받고도 “받지 않았다”고 주장하는 상황입니다. 수령 기록이 왜 필요한지 떠올리세요.",null,"nat5"],
 ["sq01-4","서비스 거부","전화선이 모두 차서 도움이 필요한 사람이 상담원과 연결되지 못합니다. 가용성이 문제예요.",null,"nat6"],
 ["sq01-4","트래픽 분석","봉투 안은 못 봐도 어느 회사와 우편이 부쩍 늘었는지 보면 거래 관계를 짐작할 수 있어요.",null,"nat7"],
 ["sq01-6","트래픽 패딩","평소에도 빈 운송차를 섞어 보내면 차 대수만 보고 실제 주문량을 짐작하기 어려워요.",null,"nat8"],
 ["sq01-6","라우팅 제어","귀중품 차량을 관리자가 정한 도로로만 다니게 하는 것처럼 자료가 거쳐 갈 경로를 정합니다.",null,"nat9"],
 ["sq01-6","공증","계약한 두 사람 밖에 믿을 만한 입회인이 날짜와 사실을 확인해 줍니다.",null,"nat10"],
 ["sq01-5","인증 교환","안내원이 확인 질문을 하고 방문자가 답하는 것처럼 증거를 주고받으며 신원을 확인해요.",null,"nat11"],
 ["sq01-5","대등 개체 인증, 데이터 출처 인증","지금 통화 중인 상대가 맞는지와 어제 받은 편지의 발신인이 맞는지는 따로 확인해야 해요.",null,"nat12"],
 ["sq01-2","사용자 인증, 메시지 인증","창구에서 신분증을 대조하면 사람을, 전달된 주문서의 출처와 변경 여부를 대조하면 메시지를 확인합니다.",null,"nat13"],
 ["sq01-6","디지털 서명 메커니즘","매 문서의 내용에 맞는 전용 봉인을 찍어요. 다른 문서에 그대로 옮기면 확인 결과가 맞지 않습니다.",null,"nat14"],
 ["sq01-6","데이터 무결성 메커니즘","발송 전에 적어 둔 검수표와 도착한 물품을 비교해 빠지거나 바뀐 것이 있는지 살핍니다.",null,"nat15"],
 ["sq01-4","스누핑과 스니핑","남의 책상을 기웃거리는 상황과 통신선을 지나는 대화를 엿듣는 상황을 비교해 보세요.",null,"tct1"],
 ["sq01-2","책임추적성이 받쳐 주는 일","장부에 담당자 이름이 있어야 잘못된 거래를 되짚고 누구에게 물을지 알 수 있습니다.",null,"tct2"],
 ["sq01-5","데이터 무결성 서비스의 다섯 꼴(X.800)","한 통만 확인할지, 여러 통의 순서까지 볼지, 일부 항목만 볼지, 잘못되면 복구할지로 나눠요.",null,"tct3"],
 ["sq02-1","처음부터 읽기: 암호",null,null,"tbt1"],
 ["sq02-2","처음부터 읽기: 대칭키와 공개키",null,null,"tbt2"],
 ["sq02-5","처음부터 읽기: 고전 암호의 두 갈래",null,null,"tbt3"],
 ["sq02-8","처음부터 읽기: 암호 분석가가 가진 것",null,null,"tbt4"],
 ["sq02-4","처음부터 읽기: 난수와 정보 은닉",null,null,"tbt5"],
 ["sq02-1","평문, 암호문","편지 원문은 평문, 정해진 열쇠로 잠가 읽을 수 없게 바꾼 결과는 암호문입니다.",null,"t1"],
 ["sq02-1","대칭키 암호","한 자물쇠의 같은 열쇠를 두 사람이 나눠 가지고 한쪽이 잠그면 다른 쪽이 엽니다.",null,"t2"],
 ["sq02-1","공개키 암호(비대칭키)","누구에게나 배포한 열린 자물쇠로 상자를 잠그면 주인만 가진 열쇠로 열 수 있어요.",null,"t3"],
 ["sq02-3","처음부터 읽기: 본문과 임시 키를 따로 잠그기",null,null,"tw3"],
 ["sq02-3","궁금한 점: 세션키를 평문으로 보내지 않는데 수신자는 어떻게 같은 키를 알까?",null,null,"twq3"],
 ["sq02-3","하이브리드 암호","큰 짐은 운송용 열쇠로 잠그고, 작은 열쇠만 받는 사람의 전용 자물쇠로 보호합니다.",null,"t4"],
 ["sq02-5","치환, 전치","좌석마다 배우를 바꾸면 치환, 배우는 그대로 두고 자리만 옮기면 전치입니다.",null,"t5"],
 ["sq02-6","처음부터 읽기: 같은 글자를 다르게 바꾸기",null,null,"tw6"],
 ["sq02-6","궁금한 점: 플레이페어에서 LL을 그냥 한 쌍으로 바꾸면 왜 안 될까?",null,null,"twq6"],
 ["sq02-6","단일문자, 다중문자 치환","같은 글자에 늘 같은 별명을 붙이는 방식과 차례에 따라 별명을 바꾸는 방식입니다.",null,"t6"],
 ["sq02-1","케르크호프스의 원리","모두가 금고 설계도를 알아도 내 열쇠는 나만 가지고 있어야 합니다.",null,"t7"],
 ["sq02-7","처음부터 읽기: 난수처럼 보임과 예측할 수 없음",null,null,"tw7"],
 ["sq02-7","궁금한 점: 8가지 시드로 아주 긴 키를 만들면 비밀도 길어진 만큼 강해질까?",null,null,"twq7"],
 ["sq02-7","의사 난수 생성기","씨앗 번호를 넣으면 정해진 순서로 번호표가 나오는 기계예요. 같은 씨앗이면 같은 줄이 나옵니다.",null,"t8"],
 ["sq02-5","곱셈 역원","시계판 계산에서 서로 곱한 결과가 1 자리로 돌아오는 두 수를 짝으로 생각하세요.",null,"t9"],
 ["sq02-4","스테가노그래피","비밀 편지가 있다는 사실부터 눈에 띄지 않게 하는 숨은그림찾기와 닮았습니다.",null,"t10"],
 ["sq02-4","워터마킹, 핑거프린팅","모든 사진에 같은 작가 도장을 찍으면 워터마킹, 구매자마다 다른 일련번호를 넣으면 핑거프린팅입니다.",null,"t11"],
 ["rest:secq-is02","최소권한, 키 위탁","청소할 방 열쇠만 주는 건 최소 권한, 비상용 열쇠를 믿을 만한 관리인에게 맡기는 건 키 위탁입니다.",null,"t12"],
 ["sq02-1","해독","잠긴 편지의 내용이 무엇인지 알아내는 일을 가리킵니다. 열쇠를 가진 수신자의 정상적인 열람과 구분해요.",null,"nat1"],
 ["sq02-4","최하위 비트","금액의 일의 자리처럼 전체 값에 가장 작은 무게로 반영되는 맨 끝 비트입니다.",null,"nat2"],
 ["sq02-5","곱 암호","한 공정에서 재료를 바꾸고 다음 공정에서 위치를 섞듯 서로 다른 변환을 이어 붙여요.",null,"nbt1"],
 ["sq02-5","스키테일","막대에 감은 리본을 펼치면 글자 위치가 흩어집니다. 글자 자체보다 배치에 주목하세요.",null,"nbt2"],
 ["sq02-7","비표","오늘 방문 한 번에만 쓰는 접수 번호예요. 어제 번호를 그대로 쓰지 않도록 합니다.",null,"nbt3"],
 ["sq02-7","솔트","같은 반죽에도 집집마다 다른 양념을 넣듯 사용자별로 다른 값을 더해 저장 결과를 구분합니다.",null,"nbt4"],
 ["sq02-7","진성 난수 생성기","계산표가 아니라 실제 주사위를 굴리는 것처럼 물리적 현상에서 무작위성을 얻습니다.",null,"nbt5"],
 ["sq02-7","엔트로피","어떤 선물이 나올지 이미 정해진 상자와 열기 전엔 알 수 없는 상자를 비교하세요. 불확실성을 수로 표현해요.",null,"nbt6"],
 ["sq02-8","전수 공격","잠긴 금고를 지키는 담당자 입장에서 열쇠 관리의 중요성을 떠올리세요.",null,"nbt7"],
 ["sq02-9","처음부터 읽기: 암호 계산을 깨는 공격과 통신을 속이는 공격",null,null,"tw9"],
 ["sq02-9","궁금한 점: 순서 번호를 붙이기만 하면 재전송을 막을 수 있을까?",null,null,"twq9"],
 ["sq02-9","선형 공격","설계 검토표에서 암호 분석에 해당하는 항목입니다. 일상적인 데이터 처리 기능과 구분하세요.",null,"nbt8"],
 ["sq02-9","컷 앤 페이스트 공격","계약서 일부를 다른 계약서에 붙여 놓은 상황입니다. 문서 전체의 무결성을 확인할 이유예요.",null,"nbt9"],
 ["sq02-9","중간자 공격","통화 양쪽이 상대를 제대로 확인해야 합니다. 중간에 다른 사람이 대신 응답할 수 있기 때문이에요.",null,"nbt10"],
 ["sq02-9","재전송 공격","이미 결제한 주문서가 또 도착했어요. 새 주문인지 확인한 뒤 처리해야 합니다.",null,"nbt11"],
 ["sq02-9","차분 공격의 입력 쌍","실험 기록의 두 표본을 한 묶음으로 표시한 말입니다. 암호 분석 분야의 용어예요.",null,"nbt12"],
 ["sq02-1","암호 식 읽는 법","함수는 기계, 괄호 안은 재료, 아래 붙은 기호는 어느 열쇠를 쓸지 표시한 꼬리표입니다.",null,"tct1"],
 ["sq02-8","키 공간과 전수 공격에 드는 시간","금고 관리대장에서 발급 가능한 열쇠의 전체 범위를 따로 적어 둔 칸을 생각하세요.",null,"tct2"],
 ["sq02-7","엔트로피를 비트로 세기","저울이 무게를 그램으로 나타내듯 불확실성도 비트라는 단위로 표현할 수 있어요.",null,"tct3"],
 ["sq02-1","케르크호프스의 원리가 옳은 까닭","금고의 사용 설명서는 공개해도 개인 열쇠는 따로 관리해야 한다는 원칙이에요.",null,"tct4"],
 ["sq02-6","플레이페어로 한 쌍씩 바꿔 보기","두 글자가 한 조로 움직이는 짝꿍 활동처럼 처리 단위를 두 글자로 묶습니다.",null,"tct5"],
 ["sq03-2","처음부터 읽기: 블록 암호",null,null,"tbt1"],
 ["sq03-2","처음부터 읽기: 페이스텔 구조와 SPN 구조",null,null,"tbt2"],
 ["sq03-6","처음부터 읽기: 운용 모드가 필요한 까닭",null,null,"tbt3"],
 ["sq03-1","처음부터 읽기: XOR",null,null,"tbt4"],
 ["sq03-9","처음부터 읽기: 블록 암호와 스트림 암호",null,null,"tbt5"],
 ["sq03-4","처음부터 읽기: AES의 세 숫자를 나누어 읽기",null,null,"tw2"],
 ["sq03-4","궁금한 점: AES-256은 AES-128보다 라운드도 두 배일까?",null,null,"twq4"],
 ["sq03-4","블록 암호, 스트림 암호","택배를 같은 크기의 상자에 나눠 담는 방식과 물을 흐르는 대로 처리하는 수도관을 비교하세요.",null,"t1"],
 ["sq03-2","라운드","한 번에 끝내지 않고 공장의 같은 가공 단계를 여러 차례 지납니다. 그 한 차례가 라운드예요.",null,"t2"],
 ["sq03-2","페이스텔 구조","두 팀이 맡은 부분을 번갈아 처리하며 다음 차례에 서로 자리를 바꾸는 방식이에요.",null,"t3"],
 ["sq03-2","SPN 구조","배우의 가면을 바꾸는 단계와 서 있는 자리를 섞는 단계를 반복하는 공연으로 생각하세요.",null,"t4"],
 ["sq03-6","운용 모드","상자 하나를 잠그는 도구가 있을 때 상자가 열 개라면 어떤 순서로 연결해 처리할지 정합니다.",null,"t5"],
 ["sq03-6","초기화 벡터","릴레이 첫 주자는 앞 주자가 없으니 출발할 때 쥘 바통을 미리 준비합니다. 그 출발값이 초기화 벡터예요.",null,"t6"],
 ["sq03-1","XOR(배타적 논리합)","두 스위치가 서로 다른 상태일 때만 불이 켜집니다. 둘 다 켜거나 모두 끄면 불이 꺼져요.",null,"t7"],
 ["sq03-3","처음부터 읽기: 두 번 잠그면 두 배로 어려울까",null,null,"tw1"],
 ["sq03-3","궁금한 점: 중간값이 한 번 같으면 바로 진짜 키 쌍일까?",null,null,"twq3"],
 ["sq03-3","중간일치 공격","이름이 비슷한 중간자와 구별하세요. 통신 상대의 신원을 확인하는 상황과는 다른 암호 분석 용어입니다.",null,"t8"],
 ["sq03-1","대칭키 암호","두 사람이 같은 모양의 열쇠를 나눠 들고 상자를 잠그고 엽니다.",null,"nat1"],
 ["sq03-1","케르크호프스의 원리","사용법을 공개한 금고라도 열쇠는 소유자만 안전하게 보관합니다.",null,"nat2"],
 ["sq03-2","패리티 비트","출석 인원이 짝수인지 홀수인지 표시하는 보조 칸처럼 비트 하나를 덧붙입니다.",null,"nat3"],
 ["sq03-3","중간자 공격","전화 상대의 신원을 확인하지 못하면 서로 다른 사람과 통화하면서도 모를 수 있어요.",null,"nat4"],
 ["sq03-4","Rijndael","표준 선발대회에 참가한 설계의 이름입니다. 그 설계에서 정해진 규격을 뽑아 AES로 채택했어요.",null,"nat5"],
 ["sq03-6","패딩","마지막 상자에 물건이 조금 남으면 빈칸을 정해진 방식으로 채워 상자 크기를 맞춥니다.",null,"nbt1"],
 ["sq03-7","처음부터 읽기: 암호기를 가리개 만드는 데 쓰기",null,null,"tw4"],
 ["sq03-7","궁금한 점: 같은 가리개를 두 메시지에 쓰면 키를 몰라도 무엇이 샐까?",null,null,"twq7"],
 ["sq03-7","키 스트림","자료가 한 칸씩 지나갈 때 옆에서 나란히 공급되는 열쇠 값의 행렬입니다.",null,"nbt2"],
 ["sq03-7","비표","매번 새로 뽑는 방문 번호표처럼 같은 절차를 다시 시작할 때 구분해 주는 값입니다.",null,"nbt3"],
 ["sq03-9","RC4","큰 상자가 차기를 기다리지 않고 한 줄로 지나가는 자료를 처리하는 옛 스트림 암호의 예입니다.",null,"nbt4"],
 ["sq03-1","일회용 패드","메모 한 장에 같은 길이의 무작위 열쇠 띠를 딱 한 번만 배정합니다.",null,"tct1"],
 ["sq03-2","DES 라운드 함수 안을 따라가기","공장 안의 여러 작업대를 거쳐 한 바퀴를 돌면 한 라운드가 끝난다고 보세요.",null,"tct2"],
 ["sq03-2","DES 취약키","품질 검사에서 일반 재료와 구분해 표시해 둔 예외 재료처럼 분류하는 용어입니다.",null,"tct3"],
 ["sq03-3","2중 DES가 약한 까닭(중간일치 계산)","포장 횟수와 제품의 설계 검토 결과를 따로 기록하는 것처럼 두 개념을 구분해요.",null,"tct4"],
 ["sq03-5","처음부터 읽기: AES 한 블록을 바꾸는 순서",null,null,"tw3"],
 ["sq03-5","궁금한 점: 행을 옮기기만 하는 ShiftRows가 왜 값을 섞는 데 도움이 될까?",null,null,"twq5"],
 ["sq03-5","AES의 상태와 한 라운드","작업대에 바이트를 4행 4열로 놓고 각 칸, 행, 열 단위로 가공하는 장면을 떠올리세요.",null,"tct5"],
 ["sq03-9","스트림 암호의 두 갈래: 동기식과 비동기식","두 연주자가 각자 박자를 맞추는 방식과 앞에서 들은 소리를 참고해 박자를 맞추는 방식입니다.",null,"tct6"],
 ["sq03-6","운용 모드가 해 주지 않는 것: 무결성","봉투가 불투명해도 내용물이 바뀌었는지를 확인하려면 별도의 봉인이 필요합니다.",null,"tct7"],
 ["sq03-6","패딩 없이 길이 맞추기: 암호문 훔치기","마지막 짧은 상자와 바로 앞 상자에 짐을 나눠 담아 전체 길이가 늘어나지 않게 합니다.",null,"tct8"],
 ["sq03-8","처음부터 읽기: 깨진 값과 기다리는 값을 추적하기",null,null,"tw5"],
 ["sq03-8","궁금한 점: 한 비트 오류가 안 번지면 비트 하나가 빠져도 괜찮을까?",null,null,"twq8"],
 ["sq03-10","처음부터 읽기: 국산이라는 말만으로 구조를 정할 수 없는 까닭",null,null,"tw6"],
 ["sq03-10","궁금한 점: 블록이 128비트면 128비트짜리 파일만 암호화할까?",null,null,"twq10"],
 ["sq04-1","처음부터 읽기: 공개키 암호가 생긴 까닭",null,null,"tbt1"],
 ["sq04-5","처음부터 읽기: 나머지 계산(mod)",null,null,"tbt2"],
 ["sq04-5","처음부터 읽기: RSA 한 바퀴",null,null,"tbt3"],
 ["sq04-2","처음부터 읽기: 디피-헬만 키 교환",null,null,"tbt4"],
 ["sq04-7","처음부터 읽기: 어려운 문제 세 갈래",null,null,"tbt5"],
 ["sq04-3","처음부터 읽기: 비밀키를 보내지 않고 통신을 시작하기",null,null,"tw1"],
 ["sq04-3","궁금한 점: 둘씩 쓰는 대칭키 수에서 왜 2로 나눌까?",null,null,"twq3"],
 ["sq04-3","공개키, 개인키","편지를 보낼 사람들에게는 자물쇠를 나눠 주고 여는 열쇠는 받는 사람 혼자 간직합니다.",null,"t1"],
 ["sq04-5","RSA","서로 짝을 이루는 공개키와 개인키를 쓰는 대표적인 공개키 방식이에요. 편지를 받는 일과 서명하는 일에 쓰이는 키의 역할을 구분하세요.",null,"t2"],
 ["sq04-7","이산대수 문제","수학 교과서에서 연산의 결과와 입력을 구분해 부르는 문제 이름입니다.",null,"t3"],
 ["sq04-7","타원곡선 암호(ECC)","좌표판 위의 점을 이용하는 공개키 방식입니다. 좌표판의 점과 일반 숫자를 구분하세요.",null,"t4"],
 ["sq04-2","디피-헬만 키 교환","두 사람이 각자 준비한 재료를 가지고 양쪽에서 같은 물감을 완성하듯 공통 비밀을 합의합니다.",null,"t5"],
 ["sq04-5","곱셈 역원이 있는 조건","시계판의 숫자와 한 바퀴 길이가 1보다 큰 공약수를 갖지 않아야 곱해서 1이 되는 짝을 정할 수 있어요.",null,"t6"],
 ["sq04-5","곱셈 준동형","두 계산대에서 정해진 곱셈 관계가 유지되는 성질입니다.",null,"t7"],
 ["sq04-1","키 배송 문제","비밀 편지를 보내려고 금고를 샀는데 먼저 금고 열쇠를 어떻게 안전하게 건넬지 정해야 합니다.",null,"nat1"],
 ["sq04-1","KDC(키 배포 센터)","호텔 프런트처럼 서로 신뢰하는 센터가 두 사람이 이번 대화에 쓸 열쇠를 마련합니다.",null,"nat2"],
 ["sq04-1","Needham-Schroeder 프로토콜","처음 만나는 두 사람이 믿을 수 있는 안내소를 거쳐 서로 대화할 준비를 합니다.",null,"nat3"],
 ["sq04-2","원시근","시계판의 정해진 자리를 한 바퀴 돌며 빠짐없이 방문할 수 있게 해 주는 출발 수라고 생각하세요.",null,"nat4"],
 ["sq04-2","완전 순방향 비밀성(PFS)","매번 회의실 열쇠를 따로 쓰고 폐기하면 오늘 장기 출입증이 유출돼도 지난 회의 내용은 지켜집니다.",null,"nat5"],
 ["sq04-2","Diffie-Hellman 중간자 공격","통화하기 전에 상대방이 맞는지 확인하는 절차와 함께 쓰는 이유를 생각하세요.",null,"nat6"],
 ["sq04-8","처음부터 읽기: 긴 본문과 짧은 키를 따로 잠그는 이유",null,null,"tw4"],
 ["sq04-8","궁금한 점: 같은 보고서를 두 사람에게 보내면 본문도 두 번 암호화해야 할까?",null,null,"twq8"],
 ["sq04-8","세션키","호텔에 한 번 묵는 동안만 쓰는 객실 열쇠처럼 이번 통신에 한정해 쓰는 키입니다.",null,"nat7"],
 ["sq04-8","하이브리드 암호 시스템","본문은 빠른 운송편으로, 본문을 열 작은 열쇠는 받는 사람 전용 운송편으로 보냅니다.",null,"nat8"],
 ["sq04-8","전자 봉투","잠긴 편지와 수신자만 풀 수 있게 포장한 편지 열쇠를 한 봉투에 담습니다.",null,"nat9"],
 ["sq04-7","Rabin 암호","서로 짝인 두 열쇠의 용도를 나누는 공개키 암호의 한 종류입니다.",null,"nat10"],
 ["sq04-7","ElGamal 암호의 특징","같은 사람에게 같은 편지를 보낼 때도 포장할 때마다 새로운 무작위 재료를 사용합니다.",null,"nat11"],
 ["sq04-7","타원곡선 위의 점 더하기","일반 숫자 두 개 대신 좌표판 위의 두 점을 재료로 받아 다른 점을 내놓는 연산입니다.",null,"tct1"],
 ["sq04-5","RSA 복호화가 평문을 되돌리는 까닭","수신자의 열쇠가 발신자가 쓴 자물쇠와 짝이 맞아서 원래 편지를 읽을 수 있습니다.",null,"tct2"],
 ["sq04-5","큰 거듭제곱의 나머지를 빨리 구하기","시계가 한 바퀴 돌 때마다 같은 숫자판으로 돌아오는 상황에서 최종 위치를 묻는 계산이에요.",null,"tct3"],
 ["sq04-6","처음부터 읽기: 나머지 세계에서 곱셈을 되돌리는 짝",null,null,"tw3"],
 ["sq04-6","궁금한 점: 4와 10이 서로소가 아니면 역원이 왜 없을까?",null,null,"twq6"],
 ["sq04-6","서로소 확인과 짝 찾기(유클리드 호제법)","두 묶음을 모두 남김없이 나눌 수 있는 공통 단위가 1뿐이면 서로소예요.",null,"tct4"],
 ["sq04-7","ElGamal 암호의 움직임(배경)","받는 사람이 배포한 자물쇠에 매번 새로 준비한 포장 재료를 더해 편지를 보냅니다.",null,"tct5"],
 ["sq04-4","처음부터 읽기: 누가 혼자 해야 하는 일인지부터 고르기",null,null,"tw2"],
 ["sq04-4","궁금한 점: 진짜 서명을 다른 계약서에 붙여도 서명자는 같은 사람일까?",null,null,"twq4"],
 ["sq05-1","처음부터 읽기: 해시 함수",null,null,"tbt1"],
 ["sq05-2","처음부터 읽기: 세 가지 저항성",null,null,"tbt2"],
 ["sq05-2","처음부터 읽기: 생일 공격",null,null,"tbt3"],
 ["sq05-5","처음부터 읽기: 메시지 인증 코드(MAC)",null,null,"tbt4"],
 ["sq05-5","궁금한 점: 해시만 붙이면 속는데 MAC은 왜 속지 않을까?",null,null,"twq5m"],
 ["sq05-6","처음부터 읽기: HMAC 계산 한 바퀴",null,null,"tbt5"],
 ["sq05-1","해시 함수","길이가 다른 책들을 같은 길이의 검수 번호로 바꿔 주는 기계입니다. 나중에 책이 달라졌는지 대조할 때 씁니다.",null,"t1"],
 ["sq05-2","일방향성(역상 저항성)","과일을 갈아 주스를 만들 수 있지만 주스만 보고 원래 과일 조각을 되살리는 일은 다릅니다.",null,"t2"],
 ["sq05-2","제2 역상 저항성(약한 충돌 저항성)","이미 지정된 계약서 한 장의 검수 번호가 기준이에요. 그 번호를 유지한 채 다른 계약서로 바뀌지 않도록 지키는 성질입니다.",null,"t3"],
 ["sq05-2","충돌 저항성(강한 충돌 저항성)","검수 번호만 같은 서로 다른 문서 두 장이 생기는 일을 억제하는 성질입니다.",null,"t4"],
 ["sq05-5","MAC(메시지 인증 코드)","두 사람만 가진 도장으로 편지 내용에 맞는 확인표를 만듭니다. 이 단원의 MAC은 메시지 인증 코드예요.",null,"t5"],
 ["sq05-6","HMAC","둘만 아는 열쇠와 해시 기계를 함께 써서 편지에 붙일 확인표를 만듭니다.",null,"t6"],
 ["sq05-2","솔트","같은 비밀번호라도 사람마다 다른 양념을 넣어 저장되는 요약값을 구분합니다.",null,"t7"],
 ["sq05-2","생일 공격","여러 손님이 모인 방의 생일 달력에서 같은 날짜가 겹치는 상황을 가리키는 이름입니다.",null,"t8"],
 ["sq05-4","처음부터 읽기: 빨아들인 뒤 짜내는 해시",null,null,"tw4"],
 ["sq05-4","궁금한 점: 용량 부분은 직접 출력하지 않는데 왜 계속 계산할까?",null,null,"twq4"],
 ["sq05-4","스펀지 구조","스펀지에 물을 먹인 뒤 짜내듯 입력을 흡수한 다음 출력을 뽑습니다.",null,"nat1"],
 ["sq05-4","확장 가능 출력 함수(XOF)","영수증을 필요한 만큼 인쇄해 달라고 하듯 원하는 출력 길이를 정할 수 있어요.",null,"nat2"],
 ["sq05-4","레이트와 용량","스펀지 기계에서 바깥과 자료를 주고받는 칸과 내부에 남겨 두는 칸을 나눠 놓았습니다.",null,"nat3"],
 ["sq05-5","재전송 공격","진짜 도장이 찍힌 주문서라도 지난 주문을 다시 가져온 것인지 확인해야 합니다.",null,"nat4"],
 ["sq05-5","부인방지","등기 수령증처럼 나중에 거래를 부인할 때 제시할 근거가 필요합니다.",null,"nat5"],
 ["sq05-6","CMAC","블록 암호 기계를 이용해 두 사람이 확인할 수 있는 메시지용 봉인을 만듭니다.",null,"nat6"],
 ["sq05-6","ipad와 opad","안쪽 포장지와 바깥 포장지에 서로 다른 무늬를 쓰듯 HMAC의 두 단계에 다른 값을 씁니다.",null,"nat7"],
 ["sq05-2","사전 공격","흔한 암호 대신 나만의 긴 비밀번호를 써야 하는 이유를 떠올리세요.",null,"nat8"],
 ["sq05-2","비둘기집 원리와 충돌","물건 수가 보관 칸보다 많으면 언젠가 같은 칸에 두 물건이 들어갑니다.",null,"tct1"],
 ["sq05-2","생일 문제를 직접 셈해 보기","생일 달력에 이름을 적다 보면 같은 날짜에 두 이름이 놓일 수 있어요.",null,"tct2"],
 ["sq05-3","처음부터 읽기: SHA의 입력 묶음과 마지막 출력",null,null,"tw3"],
 ["sq05-3","궁금한 점: SHA-512의 길이 칸이 128비트면 원문도 128비트까지만 넣을까?",null,null,"twq3"],
 ["sq05-3","압축 함수를 이어 가는 짜임(SHA-1, SHA-2)","첫 장의 검수 결과를 둘째 장에 넘기듯 앞 단계 결과와 새 묶음을 함께 처리합니다.",null,"tct3"],
 ["sq05-4","스펀지 구조 따라가기(SHA-3)","마른 스펀지에 물을 조금씩 먹이는 단계와 나중에 짜내는 단계를 가릅니다.",null,"tct4"],
 ["sq05-5","메시지 인증이 확인하는 것","봉투의 확인표는 발신 측과 내용 변경 여부를 확인하는 데 씁니다. 봉투 안의 글을 가리는 일은 따로 필요해요.",null,"tct5"],
 ["sq06-1","처음부터 읽기: 전자서명",null,null,"tbt1"],
 ["sq06-5","처음부터 읽기: 인증서와 PKI",null,null,"tbt2"],
 ["sq06-7","처음부터 읽기: 인증서를 믿기 전에 확인할 것",null,null,"tbt3"],
 ["sq06-9","처음부터 읽기: 지금의 전자서명법",null,null,"tbt4"],
 ["sq06-2","전자서명","문서의 내용에 맞춰 찍은 전용 인감입니다. 누가 서명했는지, 그 뒤 글이 바뀌었는지 확인합니다.",null,"t1"],
 ["sq06-1","해시에 서명하는 까닭","두꺼운 계약서 전체를 도장 기계에 넣는 대신 계약서를 대표하는 짧은 검수 번호에 서명합니다.",null,"t2"],
 ["sq06-6","처음부터 읽기: 공개키를 믿게 하는 기관들",null,null,"tw3"],
 ["sq06-6","궁금한 점: 인증서를 누구나 복사할 수 있으면 주인 행세도 할 수 있을까?",null,null,"twq6"],
 ["sq06-6","PKI(공개키 기반 구조)","신분증 발급소와 확인 창구, 분실 신고 명단을 한데 묶은 운영 체계입니다.",null,"t3"],
 ["sq06-5","인증서, X.509","“이 공개키는 민지의 것”이라고 발급 기관이 확인한 신분증이 인증서예요. X.509는 그 신분증의 양식입니다.",null,"t4"],
 ["sq06-7","인증서 폐지 목록, OCSP","분실 카드 명단을 통째로 받아 보면 CRL, 카드 한 장의 상태를 창구에 물어보면 OCSP예요.",null,"t5"],
 ["sq06-9","전자서명생성정보, 검증정보","인감을 찍는 도구와 찍힌 인감이 맞는지 대조하는 자료를 구분하세요.",null,"t6"],
 ["sq06-4","처음부터 읽기: 목적에 따라 달라지는 서명",null,null,"tw2"],
 ["sq06-4","궁금한 점: 은닉 서명은 내용을 모르면서 어떻게 서명을 확인할까?",null,null,"twq4"],
 ["sq06-4","은닉 서명","내용을 가린 봉투 위로 도장을 찍어 안쪽 종이에 흔적이 남게 합니다. 서명자는 내용을 보지 않아요.",null,"t7"],
 ["sq06-2","재사용 불가","계약서 내용에 맞게 찍힌 도장이라 다른 계약서로 옮기면 확인이 맞지 않아요.",null,"nat1"],
 ["sq06-3","처음부터 읽기: 서명 알고리즘과 표준",null,null,"tw1"],
 ["sq06-3","궁금한 점: 같은 문서에 DSA로 다시 서명하면 값도 반드시 같을까?",null,null,"twq3"],
 ["sq06-3","DSS와 DSA","대회 공식 규정집이 DSS라면 그 안에 실린 경기 방법 중 하나가 DSA예요.",null,"nat2"],
 ["sq06-4","지정 검증자 서명","누구나 확인하는 공개 게시판과 달리 지정한 심사원만 서명을 검증할 수 있게 합니다.",null,"nat3"],
 ["sq06-5","키 용도","출입증에 ‘도서관 전용’이라고 적듯 해당 키를 서명에 쓸지 다른 일에 쓸지 표시합니다.",null,"nbt1"],
 ["sq06-8","처음부터 읽기: 인증서의 믿음을 잇는 길",null,null,"tw4"],
 ["sq06-8","궁금한 점: 인증서 서명이 맞는데도 폐지 여부를 따로 보는 까닭은?",null,null,"twq8"],
 ["sq06-8","인증 경로와 신뢰 앵커","담임 확인을 교장이 보증하고 그 교장을 내가 믿고 있다면 신뢰의 출발점은 교장입니다.",null,"nbt2"],
 ["sq06-8","자체 서명 인증서","발급인과 소유자가 같은 신분증이에요. 믿을 근거가 따로 있는지 확인해야 합니다.",null,"nbt3"],
 ["sq06-8","교차 인증","두 대학이 서로의 학생증을 인정해 상대 학교 도서관도 사용하게 해 주는 것과 비슷합니다.",null,"nbt4"],
 ["sq06-1","서명과 암호화를 함께 쓰는 순서와 표기","서명한 편지를 봉투에 넣었다면 받는 쪽은 봉투를 먼저 열고 서명을 확인합니다.",null,"tct1"],
 ["sq06-5","X.509 인증서의 서명 칸이 하는 일","신분증 사진과 이름이 바뀌지 않았는지 발급 기관의 도장으로 확인하는 칸입니다.",null,"tct2"],
 ["sq06-9","전자서명법이 정한 보호와 책임","내 인감을 관리할 사람과 인감 확인 업무를 맡는 기관의 할 일을 나눠 읽어 보세요.",null,"tct3"],
 ["sq06-9","전부개정 법의 시행일과 옛 공인인증서의 뒤처리","옛 학생증 제도가 바뀌었을 때 새 제도 시작일과 이미 받은 학생증의 처리 규칙을 나눠 보는 것과 같습니다.",null,"tct4"],
 ["sq06-10","처음부터 읽기: 인증사업자의 평가와 인정",null,null,"tw5"],
 ["sq06-10","궁금한 점: 사업자의 인정 증명서와 가입자의 인증서는 같은 것일까?",null,null,"twq10"],
 ["sq07-1","처음부터 읽기: 사용자 인증",null,null,"tbt1"],
 ["sq07-2","처음부터 읽기: 비밀번호 지키기",null,null,"tbt2"],
 ["sq07-3","처음부터 읽기: 일회용 비밀번호(OTP)",null,null,"tbt3"],
 ["sq07-6","처음부터 읽기: 커버로스",null,null,"tbt4"],
 ["sq07-4","처음부터 읽기: 생체 인증의 두 오류",null,null,"tbt5"],
 ["sq07-1","인증 요소 세 갈래","비밀번호는 아는 것, 출입 카드는 가진 것, 지문은 몸의 특징입니다.",null,"t1"],
 ["sq07-2","솔트","같은 반죽에 사람마다 다른 양념을 넣어 같은 비밀번호도 저장 결과가 다르게 합니다.",null,"t2"],
 ["sq07-2","패스워드 공격","현관 번호만으로 집을 지키기보다 별도 확인 수단을 함께 두는 이유를 떠올리세요.",null,"t3"],
 ["sq07-3","OTP(일회용 비밀번호)","한 번 입장 처리한 극장 표는 같은 공연에 다시 쓸 수 없어요. 한 번만 유효한 비밀번호입니다.",null,"t4"],
 ["sq07-3","시도-응답 인증","경비원이 매번 다른 질문을 내면 방문자도 그 질문에 맞는 새 답을 해야 합니다.",null,"t5"],
 ["sq07-5","처음부터 읽기: 로그인 통합과 사람 판별",null,null,"tw1"],
 ["sq07-5","궁금한 점: SSO로 로그인했으면 연결된 모든 업무를 할 수 있을까?",null,null,"twq5"],
 ["sq07-5","SSO(통합 인증)","호텔에서 한 번 체크인하고 여러 시설을 이용하지만 각 시설의 이용 권한은 따로 확인해요.",null,"t6"],
 ["sq07-5","CAPTCHA","사람이라면 풀기 쉬운 작은 과제를 내서 자동 프로그램과 구별하는 입구 검사입니다.",null,"t7"],
 ["sq07-4","생체 인증","지문이나 얼굴에서 뽑은 특징을 미리 등록한 견본과 대조합니다.",null,"t8"],
 ["sq07-4","FAR, FRR, EER","남을 통과시키면 FAR, 본인을 막으면 FRR에 해당해요. 두 오류율이 같아지는 지점의 값이 EER입니다.",null,"t9"],
 ["sq07-6","커버로스","놀이공원 매표소에서 팔찌를 받고 기구별 탑승권을 발급받아요. 매번 신분증을 보여 주지 않아도 됩니다.",null,"t10"],
 ["sq07-1","계정 관리","입사 때 사원증을 만들고 부서 이동 때 권한을 바꾸고 퇴사 때 회수하는 전 과정을 말합니다.",null,"t11"],
 ["sq07-1","식별과 인증","예약자 이름을 대면 식별, 신분증과 대조하면 인증입니다.",null,"nat1"],
 ["sq07-1","다중 요소 인증","카드와 지문처럼 종류가 다른 두 증거를 냅니다. 비밀번호 두 개는 모두 아는 것 한 종류예요.",null,"nat2"],
 ["sq07-3","S/KEY 방식","일련번호를 거꾸로 따라가며 매번 다른 쪽지를 한 장씩 쓰는 일회용 비밀번호 방식입니다.",null,"nat3"],
 ["sq07-3","비표","접수할 때마다 새로 뽑는 번호표처럼 이전 대화와 이번 대화를 구별합니다.",null,"nat4"],
 ["sq07-3","영지식 증명","비밀 번호를 말하지 않고도 금고를 열 수 있다는 사실만 확인시켜 주는 장면을 떠올리세요.",null,"nat5"],
 ["sq07-4","임계값","지문이 몇 점 이상 닮아야 통과시킬지 정한 합격선입니다. 높이면 본인도 탈락하기 쉬워집니다.",null,"nat6"],
 ["sq07-7","처음부터 읽기: 티켓을 받아 서버에 내기",null,null,"tw2"],
 ["sq07-7","궁금한 점: 티켓을 받은 뒤에도 인증자를 새로 만드는 까닭은?",null,null,"twq7"],
 ["sq07-7","인증자","놀이공원 표와 함께 보여 주는 시간 도장입니다. 유효한 표를 다시 써도 도장은 매번 새로 만듭니다.",null,"nat7"],
 ["sq07-7","영역","같은 발권 본부를 신뢰하는 놀이공원 안의 구역을 떠올리세요.",null,"nat8"],
 ["sq07-2","비밀번호를 저장하는 세 방식","메모 원문을 두는지, 금고에 보관하는지, 대조용 확인값만 두는지 구분하세요.",null,"tct1"],
 ["sq07-2","사전 공격과 레인보우 테이블 공격","같은 비밀번호를 여러 곳에서 돌려 쓰지 않고 계정마다 다른 비밀번호를 정할 이유를 생각하세요.",null,"tct2"],
 ["sq07-4","생체 인증의 등록과 비교","회원 가입 때 지문 견본을 남기는 게 등록, 다음 방문 때 그 견본과 대조하는 게 비교예요.",null,"tct3"],
 ["sq07-3","인증 프로토콜의 두 꼴과 재전송 막기","매번 다른 질문이나 오늘 날짜가 찍힌 도장이 있으면 어제 받은 답을 구분할 수 있습니다.",null,"tct4"],
 ["sq07-7","커버로스 티켓 속을 들여다보기","탑승권에 손님과 놀이기구, 유효시간을 표시하듯 티켓에도 누구를 위한 어느 서비스의 표인지 담깁니다.",null,"tct5"],
 ["sq07-5","통합 인증 관리: SSO, EAM, IAM","체크인 한 번은 SSO, 어느 방에 들어갈지 관리하는 일은 EAM, 사원 정보와 권한의 생애 전체는 IAM입니다.",null,"tct6"],
 ["sq08-1","처음부터 읽기: 접근통제",null,null,"tbt1"],
 ["sq08-2","처음부터 읽기: 세 가지 정책",null,null,"tbt2"],
 ["sq08-5","처음부터 읽기: 보안 모델 넷",null,null,"tbt3"],
 ["sq08-4","처음부터 읽기: 최소 권한, 직무 분리, 속성 기반",null,null,"tbt4"],
 ["sq03-2","초기 치환","번호표 순서에 맞춰 좌석을 다시 정하는 것처럼, 처음에 각 비트의 자리를 정해진 순서로 바꿔요.","IP/초기 자리 바꾸기"],
 ["sq19-4","인터넷 모범 실무 지침","현장에서 따르기 좋은 절차를 정리한 안내서예요. BCP 55는 디지털 증거를 수집하고 보관할 때 참고하는 지침이에요.","BCP"],
 ["sq10-7","무선망 인증자","학교 무선망의 출입구 역할이에요. 무선 접속점(AP)이 학생의 인증 요청을 인증 서버에 전달하고, 결과에 따라 통신을 허용해요.","인증자"],
 ["sq10-7","네트워크 인증 서버","출입구에서 확인 요청을 받는 학생처처럼, 접속 자격을 확인해 그 결과를 알려 주는 서버예요.","인증 서버"],
 ["sq10-8","객체 푸시 프로파일","블루투스로 전자 명함 같은 파일을 주고받을 때 두 기기가 따르는 약속이에요.","OPP"],
 ["sq07-5","단말 상태 검사","건물에 들어가기 전 안전 장비를 확인하듯, 네트워크 접속 전에 기기의 보안 업데이트나 백신 상태를 점검해요."],
 ["sq13-1","기술적 공격","시스템이나 통신을 노려요. 예를 들어 두 사람이 주고받는 메시지를 중간에서 바꾸는 경우예요."],
 ["","대응 단계","사고가 번지지 않게 피해를 줄이는 때예요. 누수가 생기면 먼저 수도 밸브부터 잠그는 것과 같아요.","사고 대응"],
 ["","입력값 검증","신청서를 접수할 때 날짜와 금액이 허용 범위에 드는지 확인하듯, 서버가 받은 데이터를 사용하기 전에 검사해요.","입력 검증"],
 ["","논리 폭탄","특정 조건이 맞을 때 동작하는 악성 코드예요. 정해 둔 시각이 되어야 울리는 알람을 떠올리세요."],
 ["","Base64","바이너리 데이터를 정해진 문자로 옮겨 쓰는 표현 방식이에요. 같은 표로 누구나 되돌릴 수 있어 비밀을 지켜 주지는 않아요."],
 ["","항포렌식","현장에 남은 발자국을 알아보기 어렵게 만드는 것처럼 디지털 증거의 수집이나 분석을 방해하는 행위예요.","안티포렌식"],
 ["","웹 서버","브라우저가 페이지를 요청하면 웹 서버가 내용을 보내 줘요. IIS는 이런 웹 서버 소프트웨어예요.","IIS"],
 ["","사용자 계정","학교가 학생마다 학번을 주듯, 시스템에서 사람마다 따로 쓰는 신원과 이용 설정의 묶음이에요."],
 ["","인젝션","신청서에 쓴 글을 직원이 업무 지시로 착각하는 상황이에요. 프로그램이 사용자가 입력한 자료를 명령으로 해석할 때 생겨요."],
 ["","본인확인업무","신청한 사람이 실제 본인인지 확인하는 일이에요. 본인확인기관은 그 업무를 맡는 곳이에요."],
 ["","인증심사","심사원이 요구 기준을 충족했는지 증거를 확인해요. 예를 들어 출입 관리 규정과 실제 출입 기록을 대조해요."],
 ["","지능정보사회 종합계획","나라가 지능정보 기술을 어디에 어떻게 활용할지 정리한 계획이에요. 기출에서는 계획 이름, 담당자, 수립 주기를 짝지어 읽어요."],
 ["","국가정보화 기본계획","과거 정보화 정책의 큰 방향을 정하던 계획이에요. 옛 기출을 풀 때는 문제에 인용된 당시 조문을 기준으로 읽어요."],
 ["","보안 인식","비상구가 어디 있고 언제 써야 하는지 알듯, 보안이 왜 필요하고 내가 무엇을 해야 하는지 아는 거예요.","인식(Awareness)"],
 ["","익명처리","다른 단서까지 합쳐도 합리적인 수단으로 특정인을 알아볼 수 없게 만드는 일이에요. 예를 들어 충분히 큰 집단의 전체 인원수만 남겨요."],
 ["","로그인","도서관 회원증을 보여 주고 내 이름으로 이용을 시작하는 것과 같아요. 이용 중 남는 기록을 로그라고 해요."],
 ["","로그아웃","공용 컴퓨터에서 내 이름으로 하던 작업을 끝내고 접속을 종료하는 거예요."],
 ["","TCP/IP","택배를 보낼 때 목적지에 맞춰 배달 경로를 찾는 일과, 빠진 상자가 없는지 확인해 순서대로 받는 일을 나눠 생각해 보세요. 앞은 IP, 뒤는 TCP가 맡아요."],
 ["","CBC-MAC","여러 장의 문서에 앞장의 확인 결과를 이어받아 마지막에 확인 도장 하나를 찍는다고 생각해 보세요. 받는 쪽은 같은 비밀키로 확인값을 대조해요."],
 ["sq08-4","역할 계층","장부를 읽는 ‘조회 담당’ 위에 ‘정산 담당’을 두었어요. 정산 담당은 읽기 권한을 **물려받고** 금액 수정도 할 수 있어요. 조회 담당은 수정할 수 없어요.","역할 상속/계층 RBAC"],
 ["sq08-4","정적 직무 분리","**역할을 맡길 때** 막아요. 민지가 지출 요청을 맡았다면 승인 담당으로도 등록할 수 없어요. 두 역할 중 하나만 맡길 수 있어요.","SSD/정적 임무 분리/정적"],
 ["sq08-4","동적 직무 분리","**역할을 사용할 때** 막아요. 민지는 지출 요청과 승인 역할을 모두 받을 수 있어요. 한 세션에서 요청 역할을 켜면 승인 역할은 동시에 켤 수 없어요.","DSD/동적 임무 분리/동적"],
 ["sq08-4","세션","로그인해서 로그아웃할 때까지를 한 번의 근무로 생각해 보세요. 배정받은 역할 중 이번에 켠 역할의 권한만 쓸 수 있어요.",null],
 ["sq08-4","역할","‘총무’라는 명찰에 장부 읽기와 영수증 등록 권한을 묶어 둬요. 명찰을 누구에게 줄지 정하는 게 **배정**, 지금 쓸 명찰을 고르는 게 **활성화**예요.","역할 배정/역할 활성화"],
 ["sq08-4","연산","장부를 읽거나 금액을 수정하는 **동작**이에요. ‘장부 읽기’에서 장부는 대상이고 읽기가 연산이에요.",null],
 ["sq08-4","배타적인 두 역할","지출 요청과 승인처럼 한 사람이 함께 처리하면 서로 견제하기 어려운 두 일이에요. 정적 분리는 **함께 맡는 것**을, 동적 분리는 **한 세션에서 동시에 쓰는 것**을 막아요.","상호 배타적 역할"],
 ["sq08-1","식별, 인증, 인가","호텔 예약자 이름을 말하면 식별, 신분증을 확인하면 인증, 객실 문만 열리게 정하면 인가예요.",null,"t1"],
 ["sq08-1","감사 추적, 책임 추적성","출입 기록을 시간순으로 따라가는 일이 감사 추적, 그 기록으로 누가 했는지 밝힐 수 있는 성질이 책임추적성입니다.",null,"t2"],
 ["sq08-1","주체, 객체","지훈이가 장부를 읽을 때 행동하는 지훈이가 주체, 읽히는 장부가 객체입니다.",null,"t3"],
 ["sq08-7","처음부터 읽기: 업무 절차와 이해 충돌 막기",null,null,"tw3"],
 ["sq08-7","궁금한 점: 참조 모니터는 왜 작고 우회할 수 없어야 할까?",null,null,"twq7"],
 ["sq08-7","참조 모니터","건물의 모든 출입구에서 매번 출입증과 허용 명단을 대조하는 경비원입니다.",null,"t4"],
 ["sq08-1","비임의적 접근 제어","방 주인이 임의로 열쇠를 복사해 줄 수 없고 조직이 정한 절차로만 출입 권한을 바꿉니다.",null,"nat1"],
 ["sq08-2","임의적","회계 담당자가 누군지 아는 장부 주인에게 공유 버튼을 맡깁니다. 지훈이는 보기만, 수아는 수정도 되게 정하는 재량이에요.",null,"nat2"],
 ["sq08-1","감사 추적의 정의","금고가 열린 날의 출입 기록과 근무표를 맞춰 누가 언제 들어갔는지 되짚습니다.",null,"nat3"],
 ["sq08-3","처음부터 읽기: 등급과 범주로 접근 가르기",null,null,"tw1"],
 ["sq08-3","궁금한 점: 비밀 등급이 충분히 높으면 다른 업무 범주도 모두 읽을까?",null,null,"twq3"],
 ["sq08-3","민감도 레이블","봉투에 ‘기밀, 인사팀’이라고 적힌 스티커처럼 등급과 업무 범주를 함께 표시합니다.",null,"nat4"],
 ["sq08-5","지배","내 출입증 등급이 충분히 높고 문서에 적힌 업무 구역도 전부 포함할 때 지배 관계가 성립합니다.",null,"nat5"],
 ["sq08-7","정형화된 트랜잭션","잔액을 직접 고치지 않고 입금이나 환불 양식에 따라 처리해야 장부 앞뒤가 맞습니다.",null,"nat6"],
 ["sq08-7","격자","높이만 다른 계단에 부서별 출입구까지 붙어 있어요. 어떤 두 구역은 높이만으로 우열을 가릴 수 없습니다.",null,"nat7"],
 ["sq08-1","속성 기반 접근 제어","총무인 지훈이도 교내에서 근무 시간에 회계 장부를 수정할 때만 허용하는 식으로 조건을 조합합니다.",null,"nat8"],
 ["sq08-6","처음부터 읽기: 비밀의 누출과 자료의 오염",null,null,"tw2"],
 ["sq08-6","궁금한 점: BLP가 높은 사람이 낮은 자료를 읽게 해도 비밀이 새지 않을까?",null,null,"twq6"],
 ["sq09-1","처음부터 읽기: 어느 층에서 지키나",null,null,"tbt1"],
 ["sq09-2","처음부터 읽기: IPsec 한 바퀴",null,null,"tbt2"],
 ["sq09-6","처음부터 읽기: TLS 한 바퀴",null,null,"tbt3"],
 ["sq09-9","처음부터 읽기: SSH",null,null,"tbt4"],
 ["sq09-1","OSI 계층","국제 택배를 포장, 운송, 전달 부서로 나누듯 통신의 일을 일곱 층으로 나눕니다.",null,"t1"],
 ["sq09-1","터널링, VPN","공용도로 위에 우리 회사 차량만 다니는 가상의 전용 통로를 마련한다고 생각하세요.",null,"t2"],
 ["sq09-5","처음부터 읽기: 보호하기 전에 약속부터",null,null,"tw5"],
 ["sq09-5","궁금한 점: 두 장비가 서로 주고받으면서 AH와 ESP를 모두 쓰면 SA는 몇 개가 필요할까?",null,null,"twq5a"],
 ["sq09-5","궁금한 점: SPD와 SAD는 각각 언제 들여다볼까?",null,null,"twq5b"],
 ["sq09-5","SA(보안 연관)","두 지점이 정한 한 방향 운송 계약서예요. 돌아오는 길에는 별도 계약이 필요합니다.",null,"t3"],
 ["sq09-4","처음부터 읽기: 내용만 감쌀까, 패킷째 감쌀까",null,null,"tw4"],
 ["sq09-4","궁금한 점: 터널 모드에서 인터넷 중간의 도청자에게는 어떤 주소가 보일까?",null,null,"twq4a"],
 ["sq09-4","궁금한 점: AH를 터널 모드로 쓰면 원래 IP 헤더가 숨겨질까?",null,null,"twq4b"],
 ["sq09-4","전송 모드, 터널 모드","편지지만 싸면 전송 모드, 주소가 적힌 봉투 전체를 새 봉투에 넣으면 터널 모드입니다.",null,"t4"],
 ["sq09-8","처음부터 읽기: 약점이 나올 때마다 판을 바꾼 TLS",null,null,"tw8"],
 ["sq09-8","궁금한 점: 정적 RSA를 없애면 왜 지난 대화까지 안전해질까?",null,null,"twq8a"],
 ["sq09-8","궁금한 점: 하트블리드는 어떻게 서버 메모리를 흘렸을까?",null,null,"twq8b"],
 ["sq09-8","하트블리드","민원 창구가 요청한 서류 밖의 내용까지 잘못 내준 정보 노출 사고로 기억하세요.",null,"t5"],
 ["sq09-1","PPTP","두 지점을 잇는 옛 가상 통로 방식 중 하나입니다. 통로와 그 안의 보호 수단을 구분하세요.",null,"nat1"],
 ["sq09-3","처음부터 읽기: IP 패킷에 보호 헤더 붙이기",null,null,"tw3"],
 ["sq09-3","궁금한 점: ESP는 내용을 숨기는데 왜 SPI와 순서 번호는 암호화하지 않을까?",null,null,"twq3a"],
 ["sq09-3","궁금한 점: AH의 페이로드 길이 필드에는 왜 실린 데이터 길이가 아니라 이상한 수가 들어갈까?",null,null,"twq3b"],
 ["sq09-3","SPI(보안 매개변수 색인)","운송 계약이 여러 건일 때 해당 계약서를 찾아낼 수 있게 적어 둔 번호예요.",null,"nat2"],
 ["sq09-3","순서 번호","택배 상자마다 매긴 일련번호 덕분에 이미 받은 물건이 다시 왔는지 확인할 수 있어요.",null,"nat3"],
 ["sq09-2","무결성 검사 값","출발할 때 붙여 둔 봉인과 도착할 때 확인한 봉인을 대조하는 값입니다.",null,"nat4"],
 ["sq09-5","SPD(보안 정책 데이터베이스)","발송물마다 그냥 보낼지, 보호해서 보낼지, 버릴지를 정한 우체국 규정표입니다.",null,"nat5"],
 ["sq09-5","ISAKMP","운송 계약을 어떻게 만들고 갱신하고 끝낼지 정한 공통 절차서입니다.",null,"nat6"],
 ["sq09-4","보안 게이트웨이","회사 출입구에서 안쪽 직원들을 대표해 외부 지점과 안전한 통로를 관리하는 경비실입니다.",null,"nat7"],
 ["sq09-6","경고(warning)와 치명(fatal)","열차 방송처럼 통신 중 생긴 문제나 종료 사실을 상대에게 알립니다.",null,"nbt1"],
 ["sq09-6","세션과 연결","호텔 숙박 계약 한 건에 객실 전화를 여러 번 걸 수 있듯 합의한 조건과 개별 통신을 구분합니다.",null,"nbt2"],
 ["sq09-6","CertificateVerify","신분증을 제시한 뒤 실제로 그 신분증의 주인이라는 증거를 한 번 더 내는 절차예요.",null,"nbt3"],
 ["sq09-6","하트비트","간간이 “잘 들리세요?”라고 묻고 답을 받아 통신 상대가 응답하는지 확인합니다.",null,"nbt4"],
 ["sq09-8","마스터 비밀","여러 용도의 열쇠를 따로 만드는 데 쓰는 공통 재료를 생각하세요.",null,"nbt5"],
 ["sq09-8","키 블록","길게 만든 열쇠 재료를 용도와 통신 방향에 따라 잘라 나눠 쓰는 모습입니다.",null,"nbt6"],
 ["sq09-8","DTLS","낱장 엽서가 순서대로 도착하지 않을 수 있는 배송 환경에 맞춘 통신 보호 방식입니다.",null,"nbt7"],
 ["sq09-8","HTTPS","웹 브라우저와 사이트 사이에서 편지를 보호 봉투에 넣어 보내는 방식입니다.",null,"nbt8"],
 ["sq09-9","전방향 안전성","회의마다 다른 열쇠를 쓰고 버려 장기 열쇠에 문제가 생겨도 과거 회의 내용을 지킵니다.",null,"nbt9"],
 ["sq09-9","SSH","멀리 있는 사무실 컴퓨터를 조작할 때 명령과 응답을 보호하는 전용 통화선입니다.",null,"nbt10"],
 ["sq09-1","VPN이 무엇과 무엇을 잇나","재택 직원 한 명과 본사를 이을 수도, 지사 사무실 전체와 본사를 이을 수도 있어요.",null,"tct1"],
 ["sq09-1","VPN 터널을 만드는 프로토콜과 사용자 인증","전용 통로를 마련하는 일과 그 길을 이용할 사람의 신분증을 확인하는 일은 별개예요.",null,"tct2"],
 ["sq09-1","TLS VPN, MPLS VPN, 그리고 SOCKS","보호된 접속 창구, 통신사가 구분한 전용 경로, 대신 연결해 주는 중계소로 나눠 보세요.",null,"tct3"],
 ["sq09-8","HTTPS가 감추는 것과 감추지 못하는 것","택배 상자 속 내용은 가려져도 상자가 오간 시각과 크기까지 모두 가려지지는 않습니다.",null,"tct4"],
 ["sq09-7","처음부터 읽기: TLS가 데이터를 포장하는 순서",null,null,"tw7"],
 ["sq09-7","궁금한 점: 40,000바이트 파일은 레코드 몇 개로 나뉘어 갈까?",null,null,"twq7a"],
 ["sq09-7","궁금한 점: TLS는 왜 키를 한 개가 아니라 방향마다 따로 만들까?",null,null,"twq7b"],
 ["sq10-1","처음부터 읽기: 전자우편이 위험한 까닭",null,null,"tbt1"],
 ["sq10-3","처음부터 읽기: PGP로 보내고 받기",null,null,"tbt2"],
 ["sq10-6","처음부터 읽기: 무선랜 보안의 세대",null,null,"tbt3"],
 ["sq10-1","PGP","서로의 도장을 아는 친구들이 편지에 서명하고 잠가 보내는 우편 시스템입니다.",null,"t1"],
 ["sq10-4","처음부터 읽기: 메일 한 통에 도장과 봉투를 붙이기",null,null,"tw4"],
 ["sq10-4","궁금한 점: 암호화한 메일을 보내려면 왜 상대의 인증서부터 있어야 할까?",null,null,"twq4a"],
 ["sq10-4","궁금한 점: Enveloped-Data로 온 메일은 누가 보냈는지 증명될까?",null,null,"twq4b"],
 ["sq10-4","S/MIME","발급 기관이 확인해 준 신분증을 사용해 전자우편에 서명하거나 내용을 보호합니다.",null,"t2"],
 ["sq10-1","전자우편 프로토콜, SMTP 명령","우체국 창구에서 보내는 주소를 대고 받는 주소를 말한 뒤 편지 내용을 맡기는 순서입니다.",null,"t3"],
 ["sq10-5","처음부터 읽기: 벽을 넘어가는 전파를 지키기",null,null,"tw5"],
 ["sq10-5","궁금한 점: SSID를 숨겼는데 공격자는 어떻게 이름을 알아낼까?",null,null,"twq5a"],
 ["sq10-5","궁금한 점: MAC 주소 필터링은 왜 혼자서는 뚫릴까?",null,null,"twq5b"],
 ["sq10-5","WEP","초기 무선랜에 설치하던 옛 자물쇠 이름입니다. 무선 보안의 세대 순서에서 앞에 둡니다.",null,"t4"],
 ["sq10-6","WPA, WPA2, WPA3","같은 아파트의 출입 장치가 1세대, 2세대, 3세대로 교체된 것처럼 발전 순서를 봅니다.",null,"t5"],
 ["sq10-5","IEEE 802.11i(RSN)","무선랜 보안 장치가 함께 작동하려면 무엇을 갖춰야 하는지 적은 표준 규격서입니다.",null,"t6"],
 ["sq10-7","처음부터 읽기: 사람마다 확인하고 연결마다 새 키 만들기",null,null,"tw7"],
 ["sq10-7","궁금한 점: 4-way 핸드셰이크에서 PMK를 주고받지 않는데 어떻게 두 쪽이 같은 PTK를 갖게 될까?",null,null,"twq7a"],
 ["sq10-7","궁금한 점: PTK를 왜 KCK, KEK, TK 세 조각으로 나눌까?",null,null,"twq7b"],
 ["sq10-7","CCMP, EAP, 802.1X","짐의 포장을 담당하는 CCMP, 신원 확인 대화를 담는 EAP, 정문 출입을 통제하는 802.1X로 구분하세요.",null,"t7"],
 ["sq10-1","PEM","인터넷 편지를 보호하려고 마련된 초기 보안 우편 규격입니다.",null,"nat1"],
 ["sq10-3","Radix-64 변환","문자만 받을 수 있는 창구에 사진을 보내려고 사진 데이터를 문자로 바꿔 적어요. 암호화와 목적이 달라요.",null,"nat2"],
 ["sq10-3","키 ID","열쇠가 많은 보관함에서 어떤 열쇠인지 찾아내는 번호표입니다.",null,"nat3"],
 ["sq10-1","세션키","메일 한 통을 잠그려고 이번에만 마련한 임시 열쇠입니다.",null,"nat4"],
 ["sq10-5","인프라스트럭처 방식과 애드혹 방식","모두 중앙 안내소를 거쳐 이야기하는 방식과 가까운 사람끼리 직접 이야기하는 방식입니다.",null,"nbt1"],
 ["sq10-5","BSS, DS, ESS","교실 한 곳은 BSS, 교실을 연결하는 복도는 DS, 연결된 여러 교실이 하나의 학교처럼 보이면 ESS예요.",null,"nbt2"],
 ["sq10-5","SSID","카페에서 와이파이를 고를 때 화면에 보이는 네트워크 이름입니다. 이름표만으로 주인의 신원을 증명하진 못해요.",null,"nbt3"],
 ["sq10-5","WAP","작은 화면과 제한된 통신 환경의 휴대전화에서 웹 서비스를 쓰도록 만든 옛 통신 규격입니다.",null,"nbt4"],
 ["sq10-6","TKIP","옛 무선 장비를 한꺼번에 교체하기 어려워 기존 장비에 덧댄 과도기 보호 장치입니다.",null,"nbt5"],
 ["sq10-6","SAE","같은 비밀번호를 알고 있는 두 쪽이 서로 확인하며 통신용 열쇠를 마련하는 절차입니다.",null,"nbt6"],
 ["sq10-7","EAPOL","건물 안에서 인증 서류를 나르는 사내 봉투처럼 근거리망에서 인증 메시지를 전달합니다.",null,"nbt7"],
 ["sq10-7","4-way 핸드셰이크","단말과 접속 장치가 네 차례 메시지를 주고받으며 이번 연결의 열쇠를 준비하고 확인합니다.",null,"nbt8"],
 ["sq10-8","처음부터 읽기: 가까이서 몰래 붙는 블루투스 공격",null,null,"tw8"],
 ["sq10-8","궁금한 점: 블루스나프와 블루버그는 같은 \"몰래 접근\"인데 어떻게 가를까?",null,null,"twq8a"],
 ["sq10-8","궁금한 점: 블루재킹은 메시지를 마음대로 보내는데 왜 해가 없다고 할까?",null,null,"twq8b"],
 ["sq10-8","블루투스","휴대전화와 이어폰처럼 가까운 기기끼리 짧은 무선 연결로 자료를 주고받아요.",null,"nbt9"],
 ["sq10-2","처음부터 읽기: 메일이 여러 손을 거쳐 가는 까닭과 위험",null,null,"tw2"],
 ["sq10-2","궁금한 점: POP3와 IMAP은 둘 다 메일을 받는 데 쓰는데 무엇이 다를까?",null,null,"twq2a"],
 ["sq10-2","궁금한 점: VRFY 명령 하나로 무엇이 새어 나갈까?",null,null,"twq2b"],
 ["sq10-2","메일 한 통이 지나는 길","편지 작성자에서 발송 창구와 중계 우체국을 거쳐 수신자 우편함까지 간 뒤 수신자가 찾아갑니다.",null,"tct1"],
 ["sq10-4","배경: SMTP만으로는 실을 수 없는 것과 MIME","글만 받던 우체국에서 사진이나 음성도 보낼 수 있게 포장 규칙을 마련했습니다.",null,"tct2"],
 ["sq10-3","PGP 전자서명을 만들고 확인하는 다섯 단계","보낸 사람이 편지의 검수 번호에 서명하고 받는 사람이 새로 계산한 번호와 대조합니다.",null,"tct3"],
 ["sq10-3","PGP로 받은 메일을 푸는 순서","먼저 편지 열쇠를 꺼내고 그 열쇠로 본문을 연 뒤 서명이 있으면 확인합니다.",null,"tct4"],
 ["sq10-1","PGP 신뢰의 그물이 넓어지는 장면","내가 신뢰하는 지인이 다른 사람의 공개키를 확인해 주면 신뢰 관계가 그물처럼 연결됩니다.",null,"tct5"],
 ["sq10-4","S/MIME이 인증서를 다루는 법","회사 신분증을 볼 때 발급 기관부터 확인하듯 인증서의 발급 경로를 따라갑니다.",null,"tct6"],
 ["sq10-6","WEP가 패킷을 암호화하는 순서와 초기 벡터가 되풀이될 때","무선 편지에 붙는 출발 번호와 편지를 잠그는 열쇠는 역할이 다릅니다.",null,"tct7"],
 ["sq10-6","WEP 공유키 인증의 질문과 답","경비원이 이번 질문을 내고 방문자가 약속한 방식으로 응답하는 장면입니다.",null,"tct8"],
 ["sq10-6","TKIP가 WEP의 약점을 메운 자리","기존 건물에 새 출입 관리 장치를 덧붙인 과도기 기술로 기억하세요.",null,"tct9"],
 ["sq10-7","회사 무선랜에 802.1X로 붙는 순서","직원이 사원증을 내고 입구 단말이 본부에 확인을 맡긴 다음 출입문을 엽니다.",null,"tct10"],
 ["sq10-7","4-way 핸드셰이크의 네 프레임과 개인 모드의 약점","서로 네 번 확인 신호를 보내고 받으며 같은 연결을 위한 열쇠를 준비합니다.",null,"tct11"],
 ["sq11-1","처음부터 읽기: 네트워크 공격의 다섯 갈래",null,null,"tbt1"],
 ["sq11-5","처음부터 읽기: TCP 연결과 SYN 플러딩",null,null,"tbt2"],
 ["sq11-2","처음부터 읽기: ARP 스푸핑으로 엿듣기",null,null,"tbt3"],
 ["sq11-4","처음부터 읽기: 읽지 않아도 서비스를 못 쓰게 할 수 있다",null,null,"tw4"],
 ["sq11-4","궁금한 점: SYN만 보내는데 반쯤 열린 연결은 어떻게 쌓일까?",null,null,"twq4a"],
 ["sq11-4","궁금한 점: HTTPS를 쓰는데도 왜 서비스 거부를 당할까?",null,null,"twq4b"],
 ["sq11-4","서비스 거부 공격","상담 창구가 꽉 막혀 정작 민원인이 서비스를 받지 못합니다.",null,"t1"],
 ["sq11-7","처음부터 읽기: 정상 연결도 붙잡고 정상 서버도 반사판으로 쓴다",null,null,"tw7"],
 ["sq11-7","궁금한 점: Slowloris는 조금씩 보내는데 어떻게 서버 전체를 막을까?",null,null,"twq7a"],
 ["sq11-7","궁금한 점: Smurf에서는 요청 하나가 어떻게 여러 응답이 될까?",null,null,"twq7b"],
 ["sq11-7","궁금한 점: DDoS에서 데몬은 공격당하는 프로그램일까, 공격하는 프로그램일까?",null,null,"twq7c"],
 ["sq11-7","분산 서비스 거부","여러 지역에서 동시에 문의가 몰려 한 콜센터가 마비된 상황입니다.",null,"t2"],
 ["sq11-2","스푸핑","택배의 발신인 칸에 다른 사람 이름이 적혀 있어요. 표시된 신원을 그대로 믿기 어렵습니다.",null,"t3"],
 ["sq11-1","처음부터 읽기: 남의 패킷은 어떻게 내 컴퓨터까지 올까",null,null,"tw1"],
 ["sq11-1","궁금한 점: 무차별 모드와 스위치 재밍은 왜 둘 다 필요할까?",null,null,"twq1a"],
 ["sq11-1","궁금한 점: 아무것도 보내지 않는 도청자를 미끼 계정이나 DNS로 어떻게 찾을까?",null,null,"twq1b"],
 ["sq11-1","스니핑","다른 사람의 대화를 옆에서 몰래 듣는 상황입니다. 대화의 기밀성이 문제예요.",null,"t4"],
 ["sq11-8","처음부터 읽기: 로그인 뒤 연결과 공개키의 주인을 속이기",null,null,"tw8"],
 ["sq11-8","궁금한 점: TCP 순서 번호는 패킷마다 1씩 올라갈까?",null,null,"twq8a"],
 ["sq11-8","궁금한 점: 암호를 깨지 못하는 중간자는 어떻게 암호문을 읽을까?",null,null,"twq8b"],
 ["sq11-8","세션 하이재킹","호텔 체크인을 마친 사람의 객실 이용 자격을 다른 사람이 가로챈 상황입니다.",null,"t5"],
 ["sq11-8","중간자 공격","서로 직접 통화한다고 생각했는데 중간에 제삼자가 끼어 있는 상황입니다.",null,"t6"],
 ["sq11-10","처음부터 읽기: 주소 뒤의 서비스 번호를 조사하기",null,null,"tw10"],
 ["sq11-10","궁금한 점: 16비트면 65,536개인데 왜 마지막 포트는 65,535번일까?",null,null,"twq10a"],
 ["sq11-10","궁금한 점: Nmap의 옵션만 바꾸면 같은 포트의 답도 달라질까?",null,null,"twq10b"],
 ["sq11-10","포트, 포트 스캔","한 건물의 업무별 창구가 포트입니다. 관리자는 어떤 창구가 외부에 열려 있는지 점검합니다.",null,"t7"],
 ["sq11-1","무차별 모드","우편실에 도착한 편지 중 내 이름이 적힌 것만 가려내던 수신 필터를 떠올리세요.",null,"nat1"],
 ["sq11-1","모니터링 포트","경비실이 통행을 살피도록 출입 기록의 사본이 따로 모이는 관찰 창구입니다.",null,"nat2"],
 ["sq11-2","ARP","같은 동네에서 집 주소를 보고 실제 배달할 우편함 번호를 찾는 일입니다.",null,"nat3"],
 ["sq11-3","처음부터 읽기: 이름의 답과 길 안내를 바꿔치기",null,null,"tw3"],
 ["sq11-3","궁금한 점: 주소를 맞게 입력했는데 왜 가짜 사이트가 열리고 피해가 계속될까?",null,null,"twq3a"],
 ["sq11-3","궁금한 점: DNSSEC으로 안전해지면 DNS 내용도 안 보이고 서버 마비도 막힐까?",null,null,"twq3b"],
 ["sq11-3","ICMP 리다이렉트","교차로 안내원이 목적지까지 다른 길을 이용하라고 알려 주는 안내문입니다.",null,"nat4"],
 ["sq11-3","DNSSEC","전화번호부에 발행 기관의 서명을 붙여 조회한 번호가 바뀌지 않았는지 확인합니다.",null,"nat5"],
 ["sq11-3","파밍","정확한 상호를 찾았는데도 잘못된 길 안내 때문에 가짜 가게에 도착한 상황입니다.",null,"nat6"],
 ["sq11-6","처음부터 읽기: 주소와 조각 위치와 전체 길이를 비틀기",null,null,"tw6"],
 ["sq11-6","궁금한 점: 오프셋이 6인데 왜 여섯째 조각이 아니라 48옥텟 자리일까?",null,null,"twq6a"],
 ["sq11-6","궁금한 점: 큰 파일을 조각내면 모두 Ping of Death일까?",null,null,"twq6b"],
 ["sq11-6","궁금한 점: Land를 막을 때 왜 내부 주소가 적힌 외부 패킷을 버릴까?",null,null,"twq6c"],
 ["sq11-6","단편 오프셋","잘린 퍼즐 조각이 원래 그림의 어디서 시작하는지 표시한 눈금입니다.",null,"nbt1"],
 ["sq11-7","반사 공격","내가 문의한 적이 없는 여러 곳에서 답장이 우리 우편함으로 몰려오는 상황입니다.",null,"nbt2"],
 ["sq11-10","Nmap","네트워크 관리자가 허가된 장비와 서비스 현황을 확인할 때 쓰는 자산 조사 도구입니다.",null,"nbt3"],
 ["sq11-5","SYN 플러딩이 자리를 채우는 모습","예약을 확정하지 않은 접수 건이 대기석만 차지해 새 손님이 기다리는 상황입니다.",null,"tct1"],
 ["sq11-5","Smurf가 응답 수를 불리는 길","갑자기 여러 사람의 대답이 한 수신인에게 몰려 정상적인 연락을 받지 못하는 상황입니다.",null,"tct2"],
 ["sq11-6","Land와 Teardrop이 패킷을 비트는 자리","택배 겉면의 주소 오류와 나뉜 짐의 조립 위치 오류를 구분하세요.",null,"tct3"],
 ["sq11-9","처음부터 읽기: 보낸 신호와 돌아온 답을 한 쌍으로 읽기",null,null,"tw9"],
 ["sq11-9","궁금한 점: TCP와 UDP의 닫힌 포트는 왜 서로 다른 답을 할까?",null,null,"twq9a"],
 ["sq11-9","궁금한 점: NULL 스캔에서 답이 없으면 왜 열렸다고 배우는데 확정은 못 할까?",null,null,"twq9b"],
 ["sq11-9","궁금한 점: ACK 스캔의 RST와 Half Open의 RST는 누가 보내는 것일까?",null,null,"twq9c"],
 ["sq11-9","포트 스캔이 열림과 닫힘을 가려내는 까닭","관리자가 건물의 업무 창구별 운영 여부를 파악해 불필요한 노출을 줄이는 상황입니다.",null,"tct4"],
 ["sq11-1","스위치 환경에서도 엿듣는 세 길","칸막이가 있어도 대화의 기밀성을 따로 지킬 필요가 있는 사무실을 생각하세요.",null,"tct5"],
 ["sq11-2","IP 스푸핑이 신뢰 관계를 넘는 순서","편지에 적힌 주소와 실제 보낸 사람의 신원은 별도로 확인해야 합니다.",null,"tct7"],
 ["sq11-8","세션 하이재킹이 인증을 건너뛰는 틈","호텔 프런트에서 한 번 확인한 뒤에도 객실 열쇠를 안전히 관리해야 하는 이유입니다.",null,"tct8"],
 ["sq11-7","분산 서비스 거부의 지휘 구조","멀리 떨어진 여러 장치가 한꺼번에 움직여 서비스 창구에 과부하가 생기는 상황입니다.",null,"tct9"],
 ["sq12-6","처음부터 읽기: 방화벽",null,null,"tbt1"],
 ["sq12-9","처음부터 읽기: 침입 탐지와 침입 방지",null,null,"tbt2"],
 ["sq12-6","방화벽(침입차단시스템)","건물 정문에서 출입 규정에 따라 통과시킬 사람과 돌려보낼 사람을 가릅니다.",null,"t1"],
 ["sq12-8","처음부터 읽기: 공개 서버를 내부 업무망과 떼어 두기",null,null,"tw8"],
 ["sq12-8","궁금한 점: DMZ에 외부도 들어오는데 왜 더 안전하다고 할까?",null,null,"twq8a"],
 ["sq12-8","궁금한 점: 인터페이스를 두 개 달고 IP 포워딩은 왜 끌까?",null,null,"twq8b"],
 ["sq12-8","배스천 호스트, 스크린 라우터","외부 손님을 맞도록 단단히 지킨 안내소와 길목에서 통행증을 검사하는 초소입니다.",null,"t2"],
 ["sq12-8","DMZ","거리와 직원 사무실 사이에 손님용 로비를 둡니다. 로비에 와도 사무실까지 들어가지는 못해요.",null,"t3"],
 ["sq12-6","NAT","회사 대표 전화번호와 사내 내선번호를 교환대가 서로 연결해 줍니다.",null,"t4"],
 ["sq12-9","IDS, IPS","연기를 발견해 알리면 IDS라는 경보기, 지나가는 길에서 차단까지 하면 IPS라는 방화문입니다.",null,"t5"],
 ["sq12-11","처음부터 읽기: 업무에 안 쓰는 서버를 일부러 보여 주기",null,null,"tw11"],
 ["sq12-11","궁금한 점: 공격자를 막으려는데 허니팟은 왜 쉽게 보이게 하고 바로 끊지 않을까?",null,null,"twq11a"],
 ["sq12-11","허니팟, 허니넷","관찰용으로 마련한 가게 하나는 허니팟, 여러 가게를 연결한 모의 상가는 허니넷입니다.",null,"t6"],
 ["sq12-13","처음부터 읽기: 단말 입장과 자료 반출과 여러 기록 연결하기",null,null,"tw13"],
 ["sq12-13","궁금한 점: 정상 직원의 노트북도 막는다면 비밀번호 인증을 왜 한 걸까?",null,null,"twq13a"],
 ["sq12-13","궁금한 점: DLP로 막았다는 기록을 SIEM에 모으면 둘은 같은 장비일까?",null,null,"twq13b"],
 ["sq12-13","궁금한 점: DLP와 DRM은 둘 다 자료를 지키는데 무엇이 다를까?",null,null,"twq13c"],
 ["sq12-13","보안 솔루션 이름","정문은 접속 자격, 출구는 자료 반출, 상황실은 여러 곳의 기록을 살펴요.",null,"t7"],
 ["sq12-2","처음부터 읽기: 패킷의 주소와 이동 한도를 함께 읽기",null,null,"tw2"],
 ["sq12-2","궁금한 점: /30이면 왜 네 주소 중 일반 호스트에는 두 개만 줄까?",null,null,"twq2a"],
 ["sq12-2","궁금한 점: 애니캐스트도 여러 장비가 같은 주소인데 멀티캐스트와 왜 다를까?",null,null,"twq2b"],
 ["sq12-2","TTL","환승할 때마다 남은 횟수가 줄어드는 승차권처럼 데이터가 끝없이 돌지 않게 합니다.",null,"nat1"],
 ["sq12-2","CIDR","주소의 앞부분이 같은 집을 한 구역으로 묶고 어디까지가 공통 구역 번호인지 표시합니다.",null,"nat2"],
 ["sq12-4","처음부터 읽기: 주소 찾기와 오류 알림과 장비 관리 나누기",null,null,"tw4"],
 ["sq12-4","궁금한 점: ARP와 RARP와 DNS는 전부 주소를 찾는데 왜 따로 있을까?",null,null,"twq4a"],
 ["sq12-4","궁금한 점: SNMP의 요청과 트랩은 누가 먼저 보내며 MIB는 서버일까?",null,null,"twq4b"],
 ["sq12-4","ICMP","길이 막혔거나 목적지에 닿지 못했다는 소식을 보내는 도로 안내 방송입니다.",null,"nat3"],
 ["sq12-4","ARP와 RARP","주소로 우편함을 찾는 일과 우편함을 기준으로 주소를 되찾는 일처럼 조회 방향이 반대예요.",null,"nat4"],
 ["sq12-4","IGMP","동네 방송을 듣고 싶은 수신자가 어느 방송 모임에 속하는지 관리합니다.",null,"nat5"],
 ["sq12-4","SNMP와 MIB","시설을 점검하는 공통 대화 규칙이 SNMP, 확인할 온도와 전력량 같은 항목을 정리한 장부가 MIB입니다.",null,"nat6"],
 ["sq12-6","디폴트 거부와 디폴트 허용","명단에 있어야 입장하는 초대 행사와 출입 금지 명단만 거르는 공개 행사를 비교하세요.",null,"nbt1"],
 ["sq12-6","ingress 필터링과 egress 필터링","건물 안으로 들어오는 차를 검사하는 입구와 나가는 차를 검사하는 출구로 나뉩니다.",null,"nbt2"],
 ["sq12-6","개인 방화벽","아파트 전체 경비실과 별도로 우리 집 현관에 설치한 출입 검사 장치입니다.",null,"nbt3"],
 ["sq12-7","처음부터 읽기: 패킷을 거르는 기준과 중계하는 기준",null,null,"tw7"],
 ["sq12-7","궁금한 점: 허용과 차단이 둘 다 맞으면 맨 아래 차단이 이길까?",null,null,"twq7a"],
 ["sq12-7","궁금한 점: 상태 검사도 기억하고 프록시도 중계하는데 같은 방식일까?",null,null,"twq7b"],
 ["sq12-7","상태 검사","택배가 도착할 때 보낸 사람뿐 아니라 내가 주문한 물건인지 주문 기록도 확인합니다.",null,"nbt4"],
 ["sq12-7","SOCKS","요청자 대신 목적지와 연결을 맺어 주는 전화 교환원입니다.",null,"nbt5"],
 ["sq12-7","접근 제어 목록(ACL)","정문에 누가 어디로 드나들 수 있는지 적어 둔 통행 규칙 목록입니다.",null,"nbt6"],
 ["sq12-9","오탐과 미탐","고양이에게 경보가 울리면 오탐, 실제 도둑에게 울리지 않으면 미탐입니다.",null,"nbt7"],
 ["sq12-10","처음부터 읽기: 알려진 공격과 평소의 차이로 침입 찾기",null,null,"tw10"],
 ["sq12-10","궁금한 점: False Positive와 False Negative는 무엇이 거짓이라는 뜻일까?",null,null,"twq10a"],
 ["sq12-10","궁금한 점: 민감하게 하면 오탐과 미탐이 함께 줄지 않을까?",null,null,"twq10b"],
 ["sq12-10","궁금한 점: 상태 전이 분석이면 연결 상태를 보는 방화벽과 같은 것일까?",null,null,"twq10c"],
 ["sq12-10","프로파일","평소 출근 시각과 방문 횟수를 기록해 두면 오늘의 행동이 얼마나 다른지 알 수 있어요.",null,"nbt8"],
 ["sq12-9","Snort","네트워크를 지나는 자료를 미리 정한 탐지 규칙과 대조하는 경비원입니다.",null,"nbt9"],
 ["sq12-10","시그니처","알려진 사건의 특징을 적어 둔 수배 전단처럼 일치 여부를 판단하는 기준입니다.",null,"nbt10"],
 ["sq12-12","처음부터 읽기: 탐지한 패킷을 그 자리에서 버리려면",null,null,"tw12"],
 ["sq12-12","궁금한 점: 복사본으로도 공격을 알 수 있는데 IPS는 왜 길목에 설까?",null,null,"twq12a"],
 ["sq12-12","인라인 배치","모든 차가 반드시 지나가는 요금소 자리에 검사 장치를 두는 방식입니다.",null,"nct1"],
 ["sq12-13","UTM","방화벽과 침입 방지 등 여러 경비 업무를 한 종합 경비실에 묶습니다.",null,"nct2"],
 ["sq12-13","제로 트러스트","사내에 들어온 사람도 중요 자료실에 들어가려면 다시 자격을 확인합니다.",null,"nct3"],
 ["sq12-14","처음부터 읽기: FTP는 로그인 길과 파일 길이 따로 있다",null,null,"tw14"],
 ["sq12-14","궁금한 점: 접속은 되는데 파일 목록만 안 보일 수 있을까?",null,null,"twq14a"],
 ["sq12-14","궁금한 점: FTP 바운스와 익명 FTP, TFTP는 같은 약점을 말할까?",null,null,"twq14b"],
 ["sq12-14","FTP 바운스 공격","물건을 대신 보내 주는 창구가 허용된 수신처로만 발송하는지 점검할 이유입니다.",null,"nct4"],
 ["sq12-14","익명 FTP","개인 사원증을 발급받지 않고 방문자 자격으로 들어가는 공개 자료실입니다.",null,"nct5"],
 ["sq12-14","TFTP","복잡한 부가 기능을 줄이고 파일 전달에 집중한 간이 운송편입니다.",null,"nct6"],
 ["sq12-7","패킷 필터링 방화벽이 패킷을 읽는 법","택배 상자 안을 다 열지 않고 겉면에 적힌 주소와 업무 번호를 보고 통행을 정합니다.",null,"tct1"],
 ["sq12-7","상태 검사 방화벽의 상태 표가 움직이는 모습","주문을 넣으면 주문표를 만들고 답장이 오면 대조하며 거래가 끝나면 표를 정리합니다.",null,"tct2"],
 ["sq12-7","응용 계층 게이트웨이(프록시)가 대신 이어 주는 순서","통역사가 주문 내용까지 이해한 뒤 대신 전달하듯 서비스별 메시지를 살펴봅니다.",null,"tct3"],
 ["sq12-7","회선 계층 게이트웨이가 연결을 둘로 잇는 법","교환원이 나와 한 통, 상대와 한 통을 연결해 두 사람의 통화를 이어 줍니다.",null,"tct4"],
 ["sq12-8","방화벽 구축 형태를 한 줄로 그려 보기","입구 초소, 방문자용 안내소, 내부 사무실을 어떤 순서로 배치했는지 그려 보세요.",null,"tct5"],
 ["sq12-8","DMZ 구성을 그림 대신 차례로 읽기","거리에서 공개 로비로 들어오더라도 사무실 앞에서 별도의 출입 검사를 받습니다.",null,"tct6"],
 ["sq12-10","시그니처 분석과 통계적 분석이 판단하는 법","수배 전단과 대조하는 방법과 평소 모습에서 얼마나 벗어났는지 보는 방법입니다.",null,"tct7"],
 ["sq12-9","오탐과 미탐을 저울질하기","화재경보기 감도를 높이면 작은 연기도 잡지만 요리 연기에도 자주 울릴 수 있어요.",null,"tct8"],
 ["sq12-11","허니팟의 꾸밈새와 놓는 자리","실제 금고와 구분된 관찰용 금고를 두고 접근 기록을 확인하는 장면입니다.",null,"tct9"],
 ["sq12-13","네트워크 접근 제어(NAC)가 단말을 들이는 순서","사원증과 업무용 기기 상태를 정문에서 확인하고 사내망 입장을 결정합니다.",null,"tct10"],
 ["sq12-13","정보 유출 방지(DLP)와 보안 정보 이벤트 관리(SIEM)가 보는 곳","회사 문서가 밖으로 나갈 때 반출 가능한 내용인지 확인하는 출구 검사입니다.",null,"tct11"],
 ["sq12-3","처음부터 읽기: 받는 프로그램과 데이터 순서를 함께 정하기",null,null,"tw3"],
 ["sq12-3","궁금한 점: SYN에 데이터도 없는데 확인 응답 번호에 왜 1을 더할까?",null,null,"twq3a"],
 ["sq12-3","궁금한 점: 연결은 세 번인데 종료는 왜 보통 네 번일까?",null,null,"twq3b"],
 ["sq12-3","TCP 연결 설정의 상태와 번호 따라가기","전화 연결 전에 서로 들리는지 대답을 주고받고 다음에 올 번호도 확인합니다.",null,"tct12"],
 ["sq12-4","간이 망 관리 프로토콜(SNMP)의 관리자와 에이전트","관제실이 여러 장비에 상태를 묻고 각 장비가 자신의 관리 항목 값을 알려 줍니다.",null,"tct13"],
 ["sq12-1","처음부터 읽기: 같은 통신에 주소가 여러 개 붙는 이유",null,null,"tw1"],
 ["sq12-1","궁금한 점: IP 주소가 있는데 포트와 MAC 주소도 왜 필요할까?",null,null,"twq1a"],
 ["sq12-1","궁금한 점: SMTP와 SNMP는 이름이 비슷한데 무엇으로 가를까?",null,null,"twq1b"],
 ["sq12-5","처음부터 읽기: 안 되는 통신을 한 단계씩 확인하기",null,null,"tw5"],
 ["sq12-5","궁금한 점: TTL을 일부러 작게 하면 중간 라우터를 어떻게 찾을까?",null,null,"twq5a"],
 ["sq12-5","궁금한 점: ping의 횟수와 크기, netstat의 숫자 옵션은 어떻게 가를까?",null,null,"twq5b"],
 ["sq13-6","처음부터 읽기: 악성코드를 가르는 세 물음",null,null,"tbt1"],
 ["sq13-4","처음부터 읽기: 사회공학",null,null,"tbt2"],
 ["sq13-11","처음부터 읽기: 악성코드 분석",null,null,"tbt3"],
 ["sq13-8","처음부터 읽기: 목적으로 붙는 악성코드 이름",null,null,"tw8"],
 ["sq13-8","궁금한 점: 백업을 해 뒀는데 왜 랜섬웨어에 백업까지 잠길까?",null,null,"twq8a"],
 ["sq13-8","궁금한 점: 혹스는 프로그램도 아닌데 어떻게 피해를 줄까?",null,null,"twq8b"],
 ["sq13-8","악성코드","설치한 적 없는 장치가 몰래 문서를 망가뜨리거나 가져가는 상황입니다. 해를 끼치는 프로그램을 통틀어 불러요.",null,"t1"],
 ["sq13-1","처음부터 읽기: 엿보기만 하는 공격과 손대는 공격",null,null,"tw1"],
 ["sq13-1","궁금한 점: 내용을 하나도 고치지 않았는데 재전송은 왜 적극적 공격일까?",null,null,"twq1a"],
 ["sq13-1","궁금한 점: 소극적 공격은 왜 탐지보다 예방이 중심일까?",null,null,"twq1b"],
 ["sq13-1","소극적, 적극적 공격","편지를 엿보기만 하는 경우와 글을 바꾸거나 전달을 방해하는 경우를 나누세요.",null,"t2"],
 ["sq13-4","사회공학","출입 장치가 멀쩡해도 사람이 속아 문을 열어 줄 수 있어요. 사람의 판단을 노리는 문제입니다.",null,"t3"],
 ["sq13-11","난독화, 패커","검사하는 입장에서 읽기 어려운 글과 포장된 물건은 확인할 대상이 다릅니다.",null,"t4"],
 ["sq13-11","정적, 동적 분석","설계도와 부품을 가만히 살펴보면 정적 분석, 격리된 시험실에서 움직임을 관찰하면 동적 분석입니다.","정적 분석/동적 분석/동적","t5"],
 ["sq13-11","역공학 도구","완성품을 보고 내부 구성을 파악하는 정비사의 검사 도구입니다.",null,"t6"],
 ["sq13-1","트래픽 분석","편지 내용을 몰라도 어느 날 우편물이 부쩍 늘었는지 살펴볼 수 있어요.",null,"nat1"],
 ["sq13-1","재전송","이미 처리한 결제 요청이 또 도착하는 것처럼 이전 기록이 반복되는 상황입니다.",null,"nat2"],
 ["sq13-1","신분 위장","출입구에 다른 사람 명찰을 단 방문자가 온 경우입니다.",null,"nat3"],
 ["sq13-2","처음부터 읽기: 침입자가 밟는 차례",null,null,"tw2"],
 ["sq13-2","궁금한 점: 처음부터 관리자로 들어가면 되지 왜 권한 상승이 따로 있을까?",null,null,"twq2a"],
 ["sq13-2","궁금한 점: 로그 삭제는 왜 맨 끝일까?",null,null,"twq2b"],
 ["sq13-2","해커와 크래커","자물쇠에 관심이 많은 사람과 남의 문을 허락 없이 여는 사람을 구분할 때는 권한과 목적을 봅니다.",null,"nat4"],
 ["sq13-2","CERT와 FIRST","사고 현장에 대응하는 소방대가 CERT라면 여러 대응팀이 정보를 나누는 국제 협력체가 FIRST입니다.",null,"nat5"],
 ["sq13-3","처음부터 읽기: 한 곳을 정해 놓고 노리는 공격",null,null,"tw3"],
 ["sq13-3","궁금한 점: 표적 피싱과 워터링 홀은 둘 다 표적을 노리는데 어떻게 가를까?",null,null,"twq3a"],
 ["sq13-3","궁금한 점: 인터넷과 떨어진 공장 설비에 악성코드가 어떻게 들어갈까?",null,null,"twq3b"],
 ["sq13-3","워터링 홀 공격","같은 약수터를 찾는 사람들이 함께 피해를 입듯 자주 방문하던 장소와 관련된 피해입니다.",null,"nat6"],
 ["sq13-8","혹스","사실을 확인하지 않은 가짜 긴급 경고가 사람들 사이에서 퍼져 혼란을 만듭니다.",null,"nat7"],
 ["sq13-3","스턱스넷","사무실 문서뿐 아니라 공장 기계의 움직임까지 영향을 받을 수 있음을 보여 준 사례입니다.",null,"nat8"],
 ["sq13-5","처음부터 읽기: 통로마다 이름이 다른 속임수",null,null,"tw5"],
 ["sq13-5","궁금한 점: 주소를 정확히 쳤는데 왜 가짜 은행 사이트로 갈까?",null,null,"twq5a"],
 ["sq13-5","궁금한 점: 이블 트윈도 사람을 속이는데 왜 피싱이 아닐까?",null,null,"twq5b"],
 ["sq13-5","이블 트윈","단골 카페와 이름이 같은 가짜 간판처럼 익숙한 무선망 이름도 출처를 확인해야 합니다.",null,"nat9"],
 ["sq13-5","스미싱","택배 안내처럼 보이는 문자에 속아 피해를 보는 경우예요. 문자로 오는 피싱입니다.",null,"nat10"],
 ["sq13-6","멀웨어","해로운 프로그램을 바이러스 하나로만 부르지 않고 한 우산 아래 묶은 말입니다.",null,"nbt1"],
 ["sq13-6","혼합 공격","한 사고에 여러 종류의 피해 원인이 함께 얽힌 종합 사고를 떠올리세요.",null,"nbt2"],
 ["sq13-8","애드웨어","앱을 쓸 때 광고 전단을 계속 끼워 넣는 프로그램입니다.",null,"nbt3"],
 ["sq13-8","크라임웨어","범죄에 쓰기 위해 만든 프로그램들을 한데 묶어 부르는 이름입니다.",null,"nbt4"],
 ["sq13-8","혹스","거짓 비상 방송도 사람들을 실제로 뛰쳐나가게 만들 수 있어요.",null,"nbt5"],
 ["sq13-10","처음부터 읽기: 퍼지지 않아도 해로운 것들",null,null,"tw10"],
 ["sq13-10","궁금한 점: 악성 모바일 코드는 왜 바이러스나 웜으로 부르지 않을까?",null,null,"twq10a"],
 ["sq13-10","궁금한 점: 1원도 안 되는 돈을 떼어 가는 것이 왜 큰 범죄일까?",null,null,"twq10b"],
 ["sq13-10","악성 모바일 코드","외부에서 받은 실행 가능한 내용이 내 기기에서 해를 끼치는 상황입니다.",null,"nbt6"],
 ["sq13-10","살라미 수법","한 건은 눈에 띄지 않을 만큼 작아도 모아 보니 큰 손실이 되는 상황입니다.",null,"nbt7"],
 ["sq13-9","처음부터 읽기: 들어온 뒤 남겨 두는 것들",null,null,"tw9"],
 ["sq13-9","궁금한 점: 한 대의 요청은 작은데 봇넷은 왜 막기 어려울까?",null,null,"twq9a"],
 ["sq13-9","궁금한 점: 백도어와 루트킷은 둘 다 침입 뒤에 쓰는데 어떻게 가를까?",null,null,"twq9b"],
 ["sq13-9","트랩도어","정문 출입 절차에서 관리되지 않는 숨은 통로가 있는 건물처럼 별도 점검이 필요해요.",null,"nbt8"],
 ["sq13-9","봇넷","여러 감염 기기가 한 지시에 따라 움직이는 꼭두각시 무리입니다.",null,"nbt9"],
 ["sq13-7","처음부터 읽기: 바이러스를 가르는 두 물음",null,null,"tw7"],
 ["sq13-7","궁금한 점: 본체를 암호화했는데 백신은 왜 여전히 암호화 바이러스를 잡을까?",null,null,"twq7a"],
 ["sq13-7","궁금한 점: 다형성과 메타모픽은 둘 다 모양을 바꾸는데 무엇이 다를까?",null,null,"twq7b"],
 ["sq13-7","매크로 바이러스가 잘 퍼지는 까닭","문서에 자동 작업 지시도 들어 있을 수 있어 문서와 실행되는 기능을 따로 확인해야 해요.",null,"tct2"],
 ["sq13-2","해킹이 한 바퀴 도는 차례","사건을 시간순으로 되짚어 어느 단계에 어떤 방어가 필요했는지 정리하는 사고 연표입니다.",null,"tct3"],
 ["sq13-7","누가 실행해 주느냐로 가르는 바이러스","움직이려면 다른 프로그램에 붙어야 하는지, 스스로 움직이는지 살펴보세요.",null,"tdt1"],
 ["sq13-7","겉모습을 바꾸는 세 기법","경비원이 겉모습만 보고 같은 대상을 알아보기 어려울 수 있어 행동도 함께 확인합니다.",null,"tdt2"],
 ["rest:secq-is13","악성코드를 미리 막는 다섯 갈래","화재를 막으려면 시설 점검과 교육, 경보 장치와 대피 준비를 함께 해야 합니다.",null,"tdt3"],
 ["rest:secq-is13","악성코드 사고가 났을 때 가두는 길과 찾는 길","아픈 사람을 먼저 분리하고 접촉자를 확인하듯 확산을 줄이면서 영향 범위를 확인합니다.",null,"tdt4"],
 ["sq13-11","백신이 악성코드를 알아보는 두 방법","수배 사진과 대조하는 방식과 이상 행동을 관찰하는 방식으로 구분합니다.",null,"tdt5"],
 ["sq13-8","랜섬웨어에 대비하는 법","가게 문서함을 못 열게 돼도 다시 영업할 수 있도록 따로 보관한 사본과 복구 연습이 필요합니다.",null,"tdt6"],
 ["sq13-3","스피어 피싱(표적 피싱)","불특정 다수에게 뿌린 전단보다 내 이름과 업무를 적은 가짜 요청이 더 그럴듯하게 느껴지는 경우예요.",null,"tdt7"],
 ["sq14-1","처음부터 읽기: 버퍼 오버플로",null,null,"tbt1"],
 ["sq14-12","처음부터 읽기: 유닉스 권한 숫자 읽기",null,null,"tbt2"],
 ["sq14-13","처음부터 읽기: SetUID",null,null,"tbt3"],
 ["sq14-1","버퍼 오버플로","컵보다 많은 물을 부으면 옆으로 넘칩니다. 입력 크기와 담을 공간의 크기를 함께 확인해야 해요.",null,"t1"],
 ["sq14-1","경쟁 조건","마지막 좌석 하나를 두 창구가 동시에 예약하면 처리 순서에 따라 결과가 달라질 수 있어요.",null,"t2"],
 ["sq14-12","umask","새 방에 기본으로 달릴 열쇠 중 처음부터 빼 둘 권한을 표시한 목록입니다.",null,"t3"],
 ["sq14-1","SetUID","특정 작업을 맡은 동안 그 프로그램 소유자의 신분으로 일하도록 허용하는 임시 업무 배지입니다.",null,"t4"],
 ["sq14-5","처음부터 읽기: 보안 설계 원칙은 상식의 다른 이름",null,null,"tw5"],
 ["sq14-5","궁금한 점: 처음 열 때 검사했으면 됐지 왜 매번 다시 검사할까(완전한 중재)?",null,null,"twq5a"],
 ["sq14-5","윈도 인증 구성","신분증을 받는 창구와 명단을 보관하는 곳, 확인 뒤 출입증을 주는 담당자를 구분하세요.",null,"t5"],
 ["sq14-4","처음부터 읽기: 스마트폰이 앱을 서로 떼어 두는 법",null,null,"tw4"],
 ["sq14-4","궁금한 점: 앱마다 사용자 번호가 다르면 왜 서로의 파일을 못 볼까?",null,null,"twq4a"],
 ["sq14-4","샌드박스","아이들이 모래를 파도 주변 도로가 망가지지 않도록 활동 공간에 경계를 둡니다.",null,"t6"],
 ["sq14-6","처음부터 읽기: 믿을 수 있는 바탕을 어디서부터 쌓나",null,null,"tw6"],
 ["sq14-6","궁금한 점: 참조 모니터, 보안 커널, TCB는 서로 어떤 관계일까?",null,null,"twq6a"],
 ["sq14-6","TPM","컴퓨터 안에서 중요한 열쇠를 보관하고 부팅 상태를 확인하는 작은 금고입니다.",null,"t7"],
 ["sq14-4","안드로이드 보안","한 건물에 앱마다 독립된 방을 주고 다른 방의 물건을 쓰려면 별도 허가를 받게 합니다.",null,"t8"],
 ["sq14-1","스택 프레임","어떤 일을 하다 다른 일을 부탁할 때마다 새 작업지 한 장을 맨 위에 얹어 둡니다.",null,"nat1"],
 ["sq14-1","셸 코드","프로그램이 처리할 자료와 실행 명령을 구분해야 하는 이유를 보여 주는 용어입니다.",null,"nat2"],
 ["sq14-2","처음부터 읽기: 공격 단계마다 막는 자리",null,null,"tw2"],
 ["sq14-2","궁금한 점: RTL은 실행 불가 스택(DEP)이 켜져 있어도 왜 통할까?",null,null,"twq2a"],
 ["sq14-2","RTL","프로그램의 정상적인 실행 순서를 지키는 일이 중요한 이유와 연결되는 보안 용어입니다.",null,"nat3"],
 ["sq14-3","처음부터 읽기: 입력을 명령으로 착각하게 만들기와 틈 노리기",null,null,"tw3"],
 ["sq14-3","궁금한 점: printf(입력)에 \"%x %x\"를 넣으면 무엇이 찍힐까?",null,null,"twq3a"],
 ["sq14-3","궁금한 점: 검사를 통과했는데 어떻게 엉뚱한 파일이 열릴까?",null,null,"twq3b"],
 ["sq14-3","포맷 스트링 공격","고객 메모와 인쇄 양식 지시문을 구분하지 못한 인쇄소를 생각하세요.",null,"nat4"],
 ["sq14-3","하드 링크와 심볼릭 링크","같은 집을 가리키는 두 정식 이름은 하드 링크, 집 주소를 적은 안내 쪽지는 심볼릭 링크입니다.",null,"nat5"],
 ["sq14-4","앱 서명 주체","앱 포장에 찍힌 인감을 보고 이전 버전과 같은 서명 주체인지 대조합니다.",null,"nat6"],
 ["sq14-4","앱마다 다른 사용자 ID","기숙사생마다 사물함 번호가 다르듯 앱별로 다른 신분을 주어 자료를 구분합니다.",null,"nat7"],
 ["sq14-6","TPM의 측정과 키 보관","금고가 열쇠를 보관하면서 개점 전 점검표까지 확인하는 장면입니다.",null,"nat8"],
 ["sq14-7","처음부터 읽기: 윈도 로그인 한 번이 지나는 길",null,null,"tw7"],
 ["sq14-7","궁금한 점: 같은 이름으로 계정을 다시 만들었는데 왜 예전 파일을 못 열까?",null,null,"twq7a"],
 ["sq14-7","SID","사원 이름이 같아도 구분할 수 있게 윈도에서 각 보안 주체에 붙이는 고유 사번입니다.",null,"nbt1"],
 ["sq14-8","처음부터 읽기: 윈도가 설정과 기록을 두는 곳",null,null,"tw8"],
 ["sq14-8","궁금한 점: 설정 하나를 보고 어느 루트 키에 있을지 어떻게 짐작할까?",null,null,"twq8a"],
 ["sq14-8","NTFS","파일과 폴더마다 누가 어떤 일을 할 수 있는지 기록하는 윈도의 서류 보관 체계예요.",null,"nbt2"],
 ["sq14-9","처음부터 읽기: 유닉스가 파일을 적어 두는 짜임",null,null,"tw9"],
 ["sq14-9","궁금한 점: 파일 이름은 왜 아이노드에 넣지 않았을까?",null,null,"twq9a"],
 ["sq14-9","궁금한 점: 작은따옴표와 큰따옴표는 echo에서 어떻게 다르게 찍힐까?",null,null,"twq9b"],
 ["sq14-9","아이노드","도서관 책의 위치와 소유자, 크기 같은 정보를 담은 관리 카드입니다.",null,"nbt3"],
 ["sq14-9","슈퍼 블록","도서관 전체 규모와 보관 구조를 알려 주는 총괄 대장입니다.",null,"nbt4"],
 ["sq14-13","Tripwire","어제 검수표와 오늘 파일 상태를 대조해 예상 밖의 변경을 알리는 경비 장치입니다.",null,"nbt5"],
 ["sq14-7","SID 번호표를 읽는 법","학교 코드와 개인 학번을 조합한 번호표처럼 소속과 개별 주체를 구별합니다.",null,"tct2"],
 ["sq14-3","포맷 스트링 공격이 왜 생기나","인쇄 양식은 인쇄소가 정하고 고객의 글은 내용 칸에만 들어가야 해요.",null,"tct3"],
 ["sq14-3","경쟁 조건 공격의 장면","창구가 좌석을 확인한 때와 실제 발권하는 때 사이에 다른 창구에서 팔릴 수 있어요.",null,"tct4"],
 ["sq14-5","운영체제 보안 설계 원칙을 쉬운 말로","최소한의 열쇠만 주고 중요한 문은 들어갈 때마다 확인하는 건물입니다.",null,"tct5"],
 ["sq14-4","안드로이드 보안의 밑바탕","앱별로 사물함을 분리하고 공유해야 할 자료에는 별도의 허가를 받습니다.",null,"tct10"],
 ["sq14-12","소유자 바꾸기(chown)와 그룹 바꾸기(chgrp)","책에 붙은 소유자 명찰을 바꾸는 일입니다. 누가 읽을 수 있게 할지는 별도 설정입니다.",null,"nqt1"],
 ["sq14-10","처음부터 읽기: 무엇을 찾느냐로 고르는 유닉스 로그",null,null,"tw10"],
 ["sq14-10","궁금한 점: 관리자 권한을 노린 흔적은 어느 로그들을 차례로 볼까?",null,null,"twq10a"],
 ["sq14-11","처음부터 읽기: 계정 정보와 비밀번호를 나눠 둔 까닭",null,null,"tw11"],
 ["sq14-11","궁금한 점: shadow 셋째 칸의 숫자 19723은 어느 날일까?",null,null,"twq11a"],
 ["sq15-1","처음부터 읽기: 웹은 어떻게 움직이고 어디가 뚫리나",null,null,"tbt1"],
 ["sq15-4","처음부터 읽기: SQL 삽입",null,null,"tbt2"],
 ["sq15-4","처음부터 읽기: XSS와 CSRF",null,null,"tbt3"],
 ["sq15-4","SQL 삽입","주문서의 손님 메모를 주방 지시로 읽어 버린 식당이에요. 지시문과 손님이 입력하는 값을 구분합니다.",null,"t1"],
 ["sq15-4","XSS(크로스사이트 스크립팅)","게시판에 붙인 글이 독자에게 보여 줄 내용 대신 실행할 지시로 해석되는 문제입니다.",null,"t2"],
 ["sq15-4","CSRF(사이트 간 요청 위조)","자동으로 회원 도장이 찍히는 주문서가 정말 회원의 의도인지 확인하지 못한 상황입니다.",null,"t3"],
 ["sq15-1","처음부터 읽기: 서로 모르는 요청을 쿠키로 잇기",null,null,"tw1"],
 ["sq15-1","궁금한 점: 상태 코드는 왜 첫 자리만 봐도 갈래가 정해질까?",null,null,"twq1a"],
 ["sq15-1","궁금한 점: 쿠키에 비밀번호 대신 세션 ID만 담는 까닭은?",null,null,"twq1b"],
 ["sq15-1","쿠키","가게가 손님에게 번호표를 주고 다음 방문 때 다시 받아 앞선 방문과 연결합니다.",null,"t4"],
 ["sq15-9","처음부터 읽기: 데이터베이스에서 누가 무엇을 보게 할까",null,null,"tw9"],
 ["sq15-9","궁금한 점: CASCADE와 RESTRICT로 거두면 고리가 어떻게 달라질까?",null,null,"twq9a"],
 ["sq15-9","궁금한 점: 평균만 열어 주었는데 어떻게 한 사람의 값이 드러날까?",null,null,"twq9b"],
 ["sq15-9","DCL(데이터 제어어)","도서관에서 누구에게 자료 열람 권한을 주고 누구의 권한을 거둘지 관리하는 명령입니다.",null,"t5"],
 ["sq15-9","추론 방지","한 사람의 성적이 여러 반의 평균표 조합에서 드러나지 않도록 통계 공개 범위를 정합니다.",null,"t6"],
 ["sq15-8","처음부터 읽기: 상점과 은행이 각자 필요한 것만 보게",null,null,"tw8"],
 ["sq15-8","궁금한 점: 상점과 금융기관은 무엇을 받아 서명을 확인할까?",null,null,"twq8a"],
 ["sq15-8","SET(안전한 전자 거래)","상점은 무엇을 샀는지, 결제 기관은 얼마를 결제할지 나눠 보는 전자 결제 방식입니다.",null,"t7"],
 ["sq15-7","처음부터 읽기: 만들 때 막는 약점",null,null,"tw7"],
 ["sq15-7","궁금한 점: 솔트를 섞으면 미리 계산한 표가 왜 쓸모없어질까?",null,null,"twq7a"],
 ["sq15-7","궁금한 점: 검사한 뒤에 쓰는데 왜 경쟁 조건이 생길까?",null,null,"twq7b"],
 ["sq15-7","퍼징","품질 시험실에서 제품이 예상 밖의 입력에도 안전하게 반응하는지 점검하는 일입니다.",null,"t8"],
 ["sq15-1","상태 비보존","매번 처음 만난 손님처럼 요청 하나만으로는 바로 전 방문을 기억하지 못하는 성질입니다.",null,"nat1"],
 ["sq15-2","처음부터 읽기: 서버의 파일과 자료를 노리는 길",null,null,"tw2"],
 ["sq15-2","궁금한 점: ../를 몇 번 넣어야 /etc/passwd에 닿을까?",null,null,"twq2a"],
 ["sq15-2","궁금한 점: 업로드 방어 다섯 가지 가운데 하나만 빠지면 어떻게 뚫릴까?",null,null,"twq2b"],
 ["sq15-2","웹 셸","관리자가 모르는 원격 조작 창구가 웹 서버에 생긴 상황입니다.",null,"nat2"],
 ["sq15-2","경로 조작","택배 창구가 정해진 보관 구역 밖의 물건까지 꺼내지 않도록 경계를 확인해야 합니다.",null,"nat3"],
 ["sq15-2","직접 객체 참조 취약점(IDOR)","사물함 번호를 안다고 그 사물함을 열 자격까지 생기지는 않아요. 소유 권한도 확인합니다.",null,"nat4"],
 ["sq15-2","웹 방화벽(WAF)","웹사이트의 주문서 내용을 살펴 수상한 요청을 가려내는 전용 경비원입니다.",null,"nat5"],
 ["sq15-4","준비된 문장","주문서 양식을 미리 고정해 두고 손님은 빈칸에 값만 채우게 합니다.",null,"nat6"],
 ["sq15-5","처음부터 읽기: 브라우저가 남의 스크립트를 믿는 문제",null,null,"tw5"],
 ["sq15-5","궁금한 점: 저장형, 반사형, DOM 기반은 무엇으로 가를까?",null,null,"twq5a"],
 ["sq15-5","궁금한 점: 출력 인코딩을 하면 스크립트 태그가 왜 실행되지 않을까?",null,null,"twq5b"],
 ["sq15-5","출력 인코딩","안내문에 적힌 기호가 명령으로 작동하지 않고 글자로 보이게 바꿔 적습니다.",null,"nat7"],
 ["sq15-5","HTML 정화","게시물에서 허용한 꾸밈만 남기고 위험한 요소는 걸러 내는 편집 절차입니다.",null,"nat8"],
 ["sq15-5","DOM","페이지의 제목, 단락, 그림을 부모와 자식 관계로 정리한 문서의 가계도입니다.",null,"nat9"],
 ["sq15-6","처음부터 읽기: 서버가 내 브라우저를 너무 믿는 문제",null,null,"tw6"],
 ["sq15-6","궁금한 점: 토큰이 있으면 왜 위조된 요청만 걸러질까?",null,null,"twq6a"],
 ["sq15-6","궁금한 점: CSRF가 아닌 설명은 어떻게 가려낼까?",null,null,"twq6b"],
 ["sq15-6","동기화 토큰","신청 용지를 줄 때 함께 발급한 확인표를 접수할 때 다시 대조합니다.",null,"nbt1"],
 ["sq15-6","SameSite 속성","다른 사이트에서 시작된 요청에 내 회원 번호표를 함께 보낼지 정하는 규칙입니다.",null,"nbt2"],
 ["sq15-7","솔트","같은 재료에 사람마다 다른 양념을 더해 비밀번호의 저장 결과를 다르게 합니다.",null,"nbt3"],
 ["sq15-7","검사 시점과 사용 시점 경쟁 조건","확인한 직후 창고 물건이 바뀌면 실제로 꺼낸 물건이 검수한 것과 다를 수 있습니다.",null,"nbt4"],
 ["sq15-8","이중 서명","주문서와 결제서를 따로 봉하면서 같은 거래라는 증표로 연결합니다.",null,"nbt5"],
 ["sq15-9","WITH GRANT OPTION","도서관 출입권에 다른 사람에게도 출입권을 나눠 줄 수 있는 자격을 덧붙입니다.",null,"nbt6"],
 ["sq15-9","뷰","큰 장부 위에 창을 뚫은 가림막을 올려 필요한 행과 열만 보여 줍니다.",null,"nbt7"],
 ["sq15-1","HTTP 메시지는 어떻게 생겼나","편지의 첫 줄, 겉봉의 부가 정보, 편지 내용처럼 시작 줄과 헤더, 본문으로 나눕니다.",null,"tct1"],
 ["sq15-4","SQL 삽입 질의가 바뀌는 과정","주문 양식과 메모를 분리해야 손님이 쓴 글이 주방 지시의 뜻을 바꾸지 않습니다.",null,"tct2"],
 ["sq15-5","저장형 XSS가 일어나는 순서","게시판에 남은 글도 나중에 다른 독자에게 보여 줄 때 안전하게 표시해야 합니다.",null,"tct3"],
 ["sq15-1","세션과 쿠키로 로그인 상태를 잇는 순서","가게는 보관함에 방문 기록을 두고 손님에게는 그 기록을 찾을 번호표만 줍니다.",null,"tct4"],
 ["sq15-9","뷰로 접근을 좁히는 원리","전 직원 명부에서 전화번호를 가리고 이름과 부서만 볼 수 있는 창을 만듭니다.",null,"tct5"],
 ["sq15-9","추론 공격이 일어나는 장면","전체 합계와 일부 합계가 함께 공개되면 개인의 값이 드러날 수 있는 상황입니다.",null,"tct6"],
 ["sq15-6","CSRF 공격이 일어나는 순서","회원 도장이 자동으로 찍혀도 본인이 주문하려던 것인지 따로 확인해야 해요.",null,"tct7"],
 ["sq15-8","SET에서 상점의 공개키가 왜 검증에 필요 없나","상점용 주문서와 은행용 결제서가 한 쌍임을 서명한 사람의 확인 자료로 대조합니다.",null,"tct8"],
 ["sq15-7","입력값 검증이 빠지면 한꺼번에 생기는 공격들","접수 창구에서 문서 종류와 값의 범위를 확인해야 뒤 부서도 자료를 제대로 처리합니다.",null,"tct9"],
 ["sq15-7","퍼징과 헷갈리는 검사 기법","설계서를 검토하는 일과 시험실에서 실제 반응을 관찰하는 일을 구별해요.",null,"tct10"],
 ["sq15-2","경로 조작과 직접 객체 참조 가르기","창고 구역을 벗어나는 문제인지, 구역 안에서 남의 사물함을 여는 문제인지 보세요.",null,"tct11"],
 ["sq15-3","처음부터 읽기: 웹 보안 위험 목록은 판마다 다르다",null,null,"tw3"],
 ["sq15-3","궁금한 점: 2021년판에서 2025년판으로 순위가 어떻게 움직였을까?",null,null,"twq3a"],
 ["sq16-2","처음부터 읽기: 위험관리",null,null,"tbt1"],
 ["sq16-3","처음부터 읽기: 위험을 숫자로 재기",null,null,"tbt2"],
 ["sq16-5","처음부터 읽기: 위험을 다루는 네 가지 길",null,null,"tbt3"],
 ["sq16-7","처음부터 읽기: 업무 연속성과 재해 복구",null,null,"tbt4"],
 ["sq16-8","처음부터 읽기: 침해사고 대응",null,null,"tbt5"],
 ["sq16-1","처음부터 읽기: 자산, 위협, 취약점, 위험을 한 장면으로",null,null,"tw1"],
 ["sq16-1","궁금한 점: 위협과 취약점은 둘 다 나쁜 것인데 무엇으로 가를까?",null,null,"twq1a"],
 ["sq16-1","궁금한 점: 위험은 왜 위협, 취약점, 자산 가치 셋 모두에 달려 있을까?",null,null,"twq1b"],
 ["sq16-1","자산, 위협, 취약점, 위험","가게가 자산, 화재가 위협, 고장 난 감지기가 취약점, 피해 가능성과 손실을 함께 본 게 위험입니다.",null,"t1"],
 ["sq16-1","위험관리","가게에서 어떤 사고가 얼마나 큰 손실을 낼지 따져 먼저 손볼 곳을 정합니다.",null,"t2"],
 ["sq16-3","ALE, SLE, ARO","침수 한 번에 100만 원 손실이 SLE, 연평균 두 번이면 ARO가 2, 연간 예상 손실 ALE는 200만 원입니다.",null,"t3"],
 ["sq16-7","BCP, BIA, DRP","식당 영업을 이어 갈 계획은 BCP, 문을 닫을 때 손실 분석은 BIA, 고장 난 주문 시스템 복구 계획은 DRP입니다.",null,"t4"],
 ["sq16-8","CERT","화재 때 출동하는 소방대처럼 정보보호 사고를 접수하고 대응하는 조직입니다.",null,"t5"],
 ["sq16-7","최대허용중단시간(MTD)","냉장 창고가 멈춘 뒤 상품이 못 쓰게 되기 전까지 버틸 수 있는 최대 시간입니다.",null,"nat1"],
 ["sq16-7","복구 목표 시간(RTO)","정오에 멈춘 가게를 오후 두 시까지 다시 열려면 업무 재개 목표가 2시간입니다.",null,"nat2"],
 ["sq16-7","복구 목표 시점(RPO)","정오에 고장 나도 11시 45분까지의 주문 기록은 살려야 한다면 허용할 자료 손실은 최대 15분입니다.",null,"nat3"],
 ["sq16-1","위협이 오는 네 곳","가게 안전 점검표에서 날씨, 기계, 사람 등 사고 원인이 어디서 왔는지 구분합니다.",null,"tdt1"],
 ["sq16-1","위험의 크기를 정하는 두 눈금","사고가 얼마나 자주 생길지와 한 번 생기면 얼마나 잃을지를 따로 보세요.",null,"tdt2"],
 ["sq16-7","정보시스템 비상 계획을 세우는 일곱 걸음","비상 대피 계획처럼 담당자를 정하고 중요한 일을 가려 대책을 마련한 뒤 훈련하고 다듬어요.",null,"tdt3"],
 ["sq16-7","업무 영향 분석의 세 걸음","어느 일이 멈추면 곤란한지, 무엇이 필요한지, 무엇부터 되살릴지 순서대로 적습니다.",null,"tdt4"],
 ["sq16-7","비상 계획이 움직이는 세 단계","비상벨을 울리고 대체 매장으로 옮겨 영업한 뒤 본점으로 돌아오는 장면입니다.",null,"tdt5"],
 ["sq16-8","사고의 신호, 전조와 징후","화재 위험을 알리는 건조 경보와 지금 연기가 보이는 상황을 나누세요.",null,"tdt6"],
 ["sq16-8","봉쇄 방법을 고르는 기준과 증거 다루기","물이 새면 밸브를 잠가 피해를 줄이고 고장 지점의 사진과 처리 기록도 보존합니다.",null,"tdt7"],
 ["sq16-4","처음부터 읽기: 위험을 어느 깊이로 분석할지 고르는 네 길",null,null,"tw2"],
 ["sq16-4","궁금한 점: 복합 접근법은 왜 중요 시스템에만 상세 위험 분석을 할까?",null,null,"twq2a"],
 ["sq16-4","궁금한 점: 델파이법과 기준선 접근법은 둘 다 위험 분석인데 같은 갈래일까?",null,null,"twq2b"],
 ["sq16-6","처음부터 읽기: 재해복구센터는 무엇을 미리 갖춰 두느냐로 갈린다",null,null,"tw3"],
 ["sq16-6","궁금한 점: 네 사이트를 비용 순서로 어떻게 줄 세울까?",null,null,"twq3a"],
 ["sq16-6","궁금한 점: 핫 사이트와 미러 사이트는 둘 다 같은 시스템을 갖췄는데 무엇이 다를까?",null,null,"twq3b"],
 ["sq17-1","처음부터 읽기: 관리체계와 그 인증",null,null,"tbt1"],
 ["sq17-7","처음부터 읽기: 인증 한 바퀴",null,null,"tbt2"],
 ["sq17-2","처음부터 읽기: PDCA와 ISO/IEC 27001",null,null,"tbt3"],
 ["sq17-5","처음부터 읽기: 따로 받던 두 인증을 하나로 합친 ISMS-P",null,null,"tw3"],
 ["sq17-5","궁금한 점: 하나로 합친 인증인데 근거 법은 왜 둘일까?",null,null,"twq3a"],
 ["sq17-5","ISMS-P","건물 전체의 안전 관리와 고객 명부가 수집부터 폐기까지 관리되는 과정을 함께 살펴요.",null,"t1"],
 ["sq17-1","ISO/IEC 27001","학교 안전 관리 체계를 심사할 때 갖춰야 할 필수 요구사항을 적은 기준서입니다.",null,"t2"],
 ["sq17-2","PDCA","운동 계획을 짜고 실행한 뒤 기록을 비교해 다음 계획을 고치는 한 바퀴입니다.",null,"t3"],
 ["sq17-1","옛 제도인 PIMS와 PIPL","학교에 옛 인증 마크가 두 종류 있었다고 보고 당시 대상과 평가 방식을 비교해요.",null,"t4"],
 ["sq17-1","관리체계 인증","소화기 한 개만 보는 대신 점검 담당자와 운영 기록까지 갖춘 체계인지 심사합니다.",null,"nat1"],
 ["sq17-1","정보보호 관리체계(ISMS)","가게에 누가 언제 금고를 점검하고 문제가 생기면 어떻게 고칠지 정한 운영 체계입니다.",null,"nat2"],
 ["sq17-1","ISO/IEC 27002","무엇을 갖춰야 하는지 정한 기준을 실제로 어떻게 운영할지 도와주는 안내서입니다.",null,"nat3"],
 ["sq17-3","처음부터 읽기: 통제 목록을 왜 다시 짰나(2013년판에서 2022년판으로)",null,null,"tw1"],
 ["sq17-3","궁금한 점: 통제가 114개에서 93개로 줄었는데 보호가 약해진 것일까?",null,null,"twq1a"],
 ["sq17-3","궁금한 점: 네 묶음을 통제 수가 많은 것부터 늘어놓으면 어떤 순서일까?",null,null,"twq1b"],
 ["sq17-3","적용성 보고서","많은 안전 대책 중 우리 매장에 무엇을 적용하고 무엇을 제외했는지 이유와 함께 적은 표입니다.",null,"nat4"],
 ["sq17-5","EAL","자동차를 평가할 때 얼마나 깊이 자료를 검토하고 시험했는지 나타내는 눈금입니다.",null,"nat5"],
 ["sq17-1","ISO/IEC","서로 다른 나라의 제품도 맞물리도록 공통 규격을 만드는 국제 기구들을 떠올리세요.",null,"nat6"],
 ["sq17-6","처음부터 읽기: 규칙을 정하는 곳, 인증서를 주는 곳, 심사만 하는 곳",null,null,"tw4"],
 ["sq17-6","궁금한 점: 인증위원회와 인증협의회는 어느 층에 있고 무슨 일을 할까?",null,null,"twq4a"],
 ["sq17-6","인증위원회와 인증협의회","인증 여부를 심의하는 자리와 관련 기관이 현안을 논의하는 자리를 구분합니다.",null,"nbt1"],
 ["sq17-7","자율신청자","의무 참가 대상이 아니어도 스스로 신청서를 내고 평가를 받는 경우입니다.",null,"nbt2"],
 ["sq17-7","사후심사","면허를 받은 뒤에도 약속한 대로 운영하는지 중간에 확인합니다.",null,"nbt3"],
 ["sq17-7","갱신심사","유효기간이 끝나 갈 때 다음 기간에도 인증을 이어 갈 수 있는지 다시 심사합니다.",null,"nbt4"],
 ["sq17-3","ISO 27001은 2013년판에서 2022년판으로 어떻게 바뀌었나","개정된 교과서의 목차와 항목 배치를 비교하듯 판과 분류 체계를 함께 확인하세요.",null,"tct4"],
 ["sq17-7","누가 ISMS 인증을 꼭 받아야 하나","대회 참가가 필수인 학교를 가릴 때 학교 종류와 규모를 함께 확인하는 것과 비슷합니다.",null,"tct5"],
 ["sq17-1","조직을 보는 표준과 제품을 보는 기준 가르기","공장 운영 체계를 심사하는 일과 그 공장이 만든 자물쇠 한 제품을 시험하는 일입니다.",null,"tct6"],
 ["sq17-2","PDCA 네 단계를 장면으로","매일 30분 걷기로 정하고 걸어 본 뒤 기록을 확인해 무리한 목표를 수정합니다.",null,"tct7"],
 ["sq17-8","처음부터 읽기: 인증기준 세 영역은 틀, 대책, 개인정보 순서",null,null,"tw5"],
 ["sq17-8","궁금한 점: ISMS는 80개, ISMS-P는 101개라는 수는 어떻게 나올까?",null,null,"twq5a"],
 ["sq17-8","궁금한 점: 보호대책 선정과 보호대책 구현은 왜 다른 분야에 들까?",null,null,"twq5b"],
 ["sq17-8","인증 기준 세 영역과 첫째 영역의 네 분야","큰 서랍 세 칸을 먼저 구분하고 첫 서랍의 작은 칸들을 따로 보는 식으로 정리합니다.",null,"tdt1"],
 ["sq17-4","처음부터 읽기: 2013년판 통제 영역 이름은 \"무엇을 지키나\"로 붙었다",null,null,"tw2"],
 ["sq17-4","궁금한 점: 정보보호 정책과 정보보호 조직은 어떻게 가를까?",null,null,"twq2a"],
 ["sq17-4","궁금한 점: 변경 관리는 시설을 다루는데 왜 물리적 및 환경적 보안이 아닐까?",null,null,"twq2b"],
 ["sq17-9","처음부터 읽기: 비슷한 항목은 \"어느 분야의 일인가\"로 가른다",null,null,"tw6"],
 ["sq17-9","궁금한 점: \"목적 외 이용 및 제공\"에는 제공이라는 말이 있는데 왜 제공 단계가 아닐까?",null,null,"twq6a"],
 ["sq17-9","궁금한 점: 백업 및 복구관리와 재해 복구 시험은 둘 다 복구인데 왜 분야가 다를까?",null,null,"twq6b"],
 ["sq17-10","처음부터 읽기: 인증심사원은 경험을 쌓아 등급이 오른다",null,null,"tw7"],
 ["sq17-10","궁금한 점: 심사원과 선임심사원이 되는 요건의 숫자는 어떻게 안 헷갈릴까?",null,null,"twq7a"],
 ["sq17-11","처음부터 읽기: 인증은 3년, 그 사이 해마다 사후관리, 끝나기 전 갱신",null,null,"tw8"],
 ["sq17-11","궁금한 점: 갱신 신청의 3개월과 재지정 신청의 6개월은 어떻게 가를까?",null,null,"twq8a"],
 ["sq18-1","처음부터 읽기: 보안 평가 기준이 생긴 까닭",null,null,"tbt1"],
 ["sq18-5","처음부터 읽기: CC 평가 한 바퀴",null,null,"tbt2"],
 ["sq18-4","처음부터 읽기: 기능과 보증",null,null,"tbt3"],
 ["sq18-7","처음부터 읽기: 암호모듈 검증",null,null,"tbt4"],
 ["sq18-1","처음부터 읽기: TCSEC은 한 칸씩 요구를 더해 가는 계단",null,null,"tw1"],
 ["sq18-1","궁금한 점: B1, C2, A1, B3를 보안 수준이 낮은 것부터 늘어놓으면?",null,null,"twq1a"],
 ["sq18-1","궁금한 점: 은닉 채널은 B1에서 처음 다룰까?",null,null,"twq1b"],
 ["sq18-1","TCSEC","미국에서 신뢰할 수 있는 컴퓨터 시스템을 등급별로 평가하려고 만든 옛 기준표예요.",null,"t1"],
 ["sq18-2","처음부터 읽기: 유럽의 ITSEC은 기능과 보증을 따로 잰다",null,null,"tw2"],
 ["sq18-2","궁금한 점: F-DI와 F-DC는 어떻게 가를까?",null,null,"twq2a"],
 ["sq18-2","ITSEC","제품이 해내는 기능과 그 기능을 얼마나 믿을 수 있는지 두 칸으로 나눠 평가합니다.",null,"t2"],
 ["sq18-3","처음부터 읽기: 나라별 잣대를 하나로 합친 CC와 서로 인정하는 약속 CCRA",null,null,"tw3"],
 ["sq18-3","궁금한 점: 클래스, 패밀리, 컴포넌트, 엘리먼트는 어떻게 줄 세울까?",null,null,"twq3a"],
 ["sq18-3","CC(공통평가기준)","여러 나라에서 같은 보안 제품을 비교할 수 있게 맞춘 공통 평가 기준입니다.",null,"t3"],
 ["sq18-5","PP, ST, TOE","구매자가 요구한 금고 규격은 PP, 특정 금고가 약속한 명세는 ST, 실제 검사하는 금고는 TOE입니다.",null,"t4"],
 ["sq18-5","EAL(평가보증등급)","검사원이 설명서만 볼지 설계와 시험 기록까지 살필지처럼 평가의 깊이와 엄격함을 나타냅니다.",null,"t5"],
 ["sq18-7","암호모듈 검증","완성차 전체가 아니라 그 안에 장착하는 엔진처럼 암호 기능을 담당하는 모듈을 따로 검사합니다.",null,"t6"],
 ["sq18-1","오렌지북과 레드북","한 컴퓨터의 기준을 담은 책과 그 기준을 연결된 네트워크에 맞게 해석한 책입니다.",null,"nat1"],
 ["sq18-1","참조 모니터 요건","경비원이 모든 출입을 확인하고, 아무나 규칙을 바꾸지 못하며, 점검 가능한 크기여야 합니다.",null,"nat2"],
 ["sq18-3","CCRA","한 나라에서 발급한 성적표를 다른 나라에서도 정해진 범위에서 인정하는 약속입니다.",null,"nat3"],
 ["sq18-4","TSF","검사할 금고에서 잠금과 경보 등 실제로 보안 규칙을 지키는 부분을 모아 부르는 말입니다.",null,"nat4"],
 ["sq18-5","오퍼레이션","공통 계약서의 빈칸을 채우거나 선택지 중 하나를 골라 제품에 맞게 구체화합니다.",null,"nat5"],
 ["sq18-7","FIPS 140","금고 안의 잠금 부품에 적용할 시험 규격처럼 암호모듈에 대한 보안 요구사항을 정합니다.",null,"nat6"],
 ["sq18-2","평가 기준이 하나로 모이기까지","학교마다 달랐던 채점표를 공통 채점표로 맞춰 비교가 쉬워지게 했습니다.",null,"tct1"],
 ["sq18-1","TCSEC 등급이 오를 때 더해지는 것","등급이 올라갈수록 앞 단계에서 요구한 사항에 추가 조건이 붙는 계단입니다.",null,"tct2"],
 ["sq18-1","TCSEC 요구의 네 묶음","출입 규칙, 누가 했는지 남길 기록, 제대로 작동한다는 근거, 설명서를 묶어 생각하세요.",null,"tct3"],
 ["sq18-1","레인보우 시리즈의 해석서","기본 규칙을 네트워크나 데이터베이스라는 특수 환경에 적용하는 분야별 안내서입니다.",null,"tct4"],
 ["sq18-3","CCRA의 인증서 발행국과 수용국","성적표를 직접 발급할 수 있는 학교와 다른 곳의 성적표를 인정하는 학교를 구분합니다.",null,"tct5"],
 ["sq18-5","보안목표명세서의 짜임과 일치성","제품의 약속 목록에 적힌 기능이 처음 내세운 보안 목표와 맞는지 대조합니다.",null,"tct6"],
 ["sq18-3","평가가 지키려는 원칙","누가 채점하더라도 같은 기준으로 납득할 수 있는 결과가 나오도록 하는 원칙입니다.",null,"tct7"],
 ["sq18-6","처음부터 읽기: EAL은 \"얼마나 꼼꼼히 확인했나\"의 일곱 단계",null,null,"tw4"],
 ["sq18-6","궁금한 점: EAL 일곱 이름을 어떻게 차례대로 붙잡을까?",null,null,"twq4a"],
 ["sq19-4","처음부터 읽기: 디지털 포렌식",null,null,"tbt1"],
 ["sq19-6","처음부터 읽기: 지운 파일이 남는 까닭",null,null,"tbt2"],
 ["sq19-1","처음부터 읽기: 블록체인",null,null,"tbt3"],
 ["sq19-7","처음부터 읽기: DRM",null,null,"tbt4"],
 ["sq19-4","디지털 포렌식","사고 현장을 보존하고 단서를 수집해 시간순으로 사건을 설명하는 디지털 감식입니다.",null,"t1"],
 ["sq19-6","슬랙 공간, 카빙","책 마지막 장의 남은 여백이 슬랙 공간, 흩어진 조각의 특징을 보고 파일을 복원하는 일이 카빙입니다.",null,"t2"],
 ["sq19-1","블록체인","각 장에 앞 장의 검수값을 적고 여러 사람이 사본을 함께 관리하는 장부입니다.",null,"t3"],
 ["sq19-1","머클 루트","여러 지점의 검수값을 차례로 합쳐 맨 위에 남긴 대표값 하나입니다.",null,"t4"],
 ["sq19-7","DRM","전자책을 누가 얼마 동안 읽고 복사할 수 있는지 정하는 이용권 관리 장치입니다.",null,"t5"],
 ["sq19-1","난스","작업 기록에 한 번 사용할 구분 번호를 넣어 각각의 시도를 구별합니다.",null,"nat1"],
 ["sq19-1","제네시스 블록","앞 장이 없는 장부의 첫 페이지입니다. 그다음 장부터 앞 장을 참조합니다.",null,"nat2"],
 ["sq19-1","이중 지불","한 장뿐인 상품권이 서로 다른 두 가게에서 동시에 결제된 것으로 처리되는 문제입니다.",null,"nat3"],
 ["sq19-1","머클 트리","여러 영수증의 검수값을 둘씩 모으며 위로 올라가는 나무 구조입니다.",null,"nat4"],
 ["sq19-3","처음부터 읽기: 회사들끼리 쓰는 허가형 원장, 하이퍼레저 패브릭",null,null,"tw2"],
 ["sq19-3","궁금한 점: 월드 스테이트와 블록체인은 같은 원장인데 무엇이 다를까?",null,null,"twq2a"],
 ["sq19-3","스마트 컨트랙트","자판기처럼 미리 약속한 조건이 충족되면 정해진 처리가 실행됩니다.",null,"nat5"],
 ["sq19-3","월드 스테이트","거래 내역을 처음부터 읽지 않고도 지금 각 통장의 잔액을 볼 수 있는 현재 상태표입니다.",null,"nat6"],
 ["sq19-3","MSP","회원제 장부에서 누구의 회원증을 인정하고 어느 조직 소속인지 확인할 기준을 관리합니다.",null,"nat7"],
 ["sq19-6","안티포렌식","현장 단서가 사라지거나 바뀌어 조사에 지장이 생긴 상황입니다. 원본 보존이 중요한 이유예요.",null,"nat8"],
 ["sq19-6","파일 카빙","책의 목차가 없어도 남아 있는 본문 조각의 특징을 보고 문서를 찾아냅니다.",null,"nat9"],
 ["sq19-7","탬퍼 방지","봉인이 뜯기면 표시가 나는 용기처럼 장치의 임의 변경을 막거나 드러냅니다.",null,"nat10"],
 ["sq19-4","포렌식 조사가 밟는 네 단계","단서를 모으고, 필요한 부분을 찾아내고, 의미를 분석해 조사 결과를 보고합니다.",null,"tdt1"],
 ["sq19-4","증거를 모을 때 지킬 것과 피할 것","유리컵의 지문을 보존하듯 자료의 원래 상태와 누가 맡았는지 기록을 함께 지킵니다.",null,"tdt2"],
 ["sq19-4","RFC 3227이 말하는 증거의 성질(시험의 원칙 목록 아님)","사고 사진이 실제 현장과 관련 있고 원래 모습 그대로인지 설명할 수 있어야 해요.",null,"tdt3"],
 ["sq19-5","처음부터 읽기: 수사기관의 디지털 증거는 법정까지 그대로여야 한다",null,null,"tw3"],
 ["sq19-5","궁금한 점: 증거파일, 검증 이미지 파일, 선별 이미지 파일, 추출파일은 어떻게 가를까?",null,null,"twq3a"],
 ["sq19-5","정보저장매체를 압수하는 법의 원칙","창고 전체와 이번 사건에 필요한 서류의 범위를 나눠서 생각하세요.",null,"tdt4"],
 ["sq19-6","비트 단위 복제와 논리 복사","책의 빈 여백까지 통째로 복제하는 일과 목차에 있는 문서만 골라 복사하는 일입니다.",null,"tdt5"],
 ["sq19-6","파일에 붙은 세 가지 시각","문서가 언제 만들어지고, 마지막으로 읽히고, 내용이 바뀌었는지 따로 적은 시간표입니다.",null,"tdt6"],
 ["sq19-1","머클 증명: 거래 하나가 블록에 들었는지 확인하기","영수증 한 장부터 맨 위 대표값까지 이어지는 확인 경로를 보는 방식입니다.",null,"tdt7"],
 ["sq19-2","처음부터 읽기: 서로 모르는 사람들이 다음 장부 한 쪽을 누가 쓸지 정하는 법",null,null,"tw1"],
 ["sq19-2","궁금한 점: 51% 공격은 왜 오래된 블록일수록 되돌리기 어려울까?",null,null,"twq1a"],
 ["sq19-2","작업 증명의 박자","여러 참여자가 다음 장부를 기록할 기회를 정하는 작업의 주기를 생각하세요.",null,"tdt8"],
 ["sq20-1","처음부터 읽기: 개인정보 보호법의 뼈대",null,null,"tbt1"],
 ["sq20-2","처음부터 읽기: 개인정보, 가명정보, 익명정보",null,null,"tbt2"],
 ["sq20-16","처음부터 읽기: 유출이 생겼을 때",null,null,"tbt3"],
 ["sq20-2","개인정보, 정보주체, 개인정보처리자","회원 명부에 적힌 내용이 개인정보, 그 내용의 주인인 회원이 정보주체, 명부를 업무에 쓰는 쪽이 개인정보처리자입니다.",null,"t1"],
 ["sq20-2","가명처리, 가명정보","이름을 참가 번호로 바꾸는 작업은 가명처리, 별도의 대조표 없이는 당사자를 알아보기 어려운 결과가 가명정보예요.",null,"t2"],
 ["sq20-9","처음부터 읽기: 새면 크게 다치는 정보는 따로 더 엄하게",null,null,"tw8"],
 ["sq20-9","궁금한 점: 외국인등록번호는 왜 민감정보가 아니라 고유식별정보일까?",null,null,"twq8a"],
 ["sq20-9","민감정보","같은 회원 기록이라도 건강 상태처럼 알려지면 피해가 클 수 있는 내용은 별도 주의가 필요합니다.",null,"t3"],
 ["sq20-15","처음부터 읽기: 규칙을 공개하는 처리방침, 책임지는 보호책임자, 나라 밖 회사의 국내대리인",null,null,"tw14"],
 ["sq20-15","궁금한 점: 보호책임자의 업무와 보호위원회나 분쟁조정위원회의 업무는 어떻게 가를까?",null,null,"twq14a"],
 ["sq20-15","개인정보 보호책임자, 개인정보취급자","도서관 전체의 관리 책임자와 매일 대출 명부를 다루는 직원을 구별하세요.",null,"t4"],
 ["sq20-1","처음부터 읽기: OECD 여덟 원칙은 개인 데이터가 지나가는 길을 따라 놓였다",null,null,"tw1"],
 ["sq20-1","궁금한 점: 공개의 원칙과 개인 참여의 원칙은 둘 다 \"알게 해 준다\"인데 어떻게 가를까?",null,null,"twq1a"],
 ["sq20-1","OECD 개인정보보호 8원칙","회원 정보를 왜 받고 어떻게 쓰며 어떻게 지킬지 등을 여덟 가지 기준으로 살피는 점검표입니다.",null,"t5"],
 ["sq20-18","처음부터 읽기: 유럽연합의 GDPR은 회원국 모두에 바로 걸리는 규정",null,null,"tw16"],
 ["sq20-18","궁금한 점: GDPR의 삭제권(잊힐 권리)은 언제나 쓸 수 있을까?",null,null,"twq16a"],
 ["sq20-18","GDPR","여러 유럽 국가에 걸쳐 개인정보를 보호하는 공통 규칙집을 떠올리세요.",null,"t6"],
 ["sq20-2","익명정보","이름표를 떼는 데서 그치지 않고 다른 단서를 합쳐도 합리적인 수단으로 누구인지 알아볼 수 없게 한 정보입니다.",null,"nat1"],
 ["sq20-2","추가정보","참가 번호와 실제 이름을 연결해 둔 대조표처럼 가명 자료의 주인을 알아보게 해 주는 별도 정보입니다.",null,"nat2"],
 ["sq20-3","처음부터 읽기: 가명처리 ① 지우거나, 통계로 뭉치거나, 덜 자세하게",null,null,"tw2"],
 ["sq20-3","궁금한 점: 로컬 삭제와 로컬 일반화는 둘 다 \"특이한 곳에만\" 하는데 무엇이 다를까?",null,null,"twq2a"],
 ["sq20-3","마스킹","영수증의 카드 번호 가운데 자리를 별표로 가리는 방식입니다.",null,"nat3"],
 ["sq20-4","처음부터 읽기: 가명처리 ② 암호로 바꾸거나, 값을 흔들거나 뒤섞기",null,null,"tw3"],
 ["sq20-4","궁금한 점: 잡음 추가와 순열은 둘 다 무작위화인데 무엇이 다를까?",null,null,"twq3a"],
 ["sq20-4","토큰화","귀중품 대신 보관소 번호표를 사용하듯 실제 값을 대신할 표식을 발급해 씁니다.",null,"nat4"],
 ["sq20-4","(의사)난수생성기","시작 번호를 넣으면 정해진 순서로 숫자를 뽑아 주는 기계를 떠올리세요.",null,"nat5"],
 ["sq20-5","처음부터 읽기: 개인정보 보호법이 누구에게, 어떤 정보에 걸리나",null,null,"tw4"],
 ["sq20-5","궁금한 점: 다른 정보와 결합해야만 알아볼 수 있는 정보도 왜 개인정보일까?",null,null,"twq4a"],
 ["sq20-5","과학적 연구(현행 제2조제8호)","막연한 호기심과 달리 연구 질문을 세우고 정해진 방법으로 자료를 살핍니다.",null,"nbt1"],
 ["sq20-7","처음부터 읽기: 개인정보 정책을 한곳에서 맡는 보호위원회",null,null,"tw6"],
 ["sq20-7","궁금한 점: 기본계획과 시행계획은 누가, 얼마마다 세울까?",null,null,"twq6a"],
 ["sq20-7","개인정보 침해요인 평가(현행 제8조의2)","새 서식을 도입하기 전에 불필요한 개인정보를 받도록 만들지는 않았는지 점검하는 일입니다.",null,"nbt2"],
 ["sq20-13","처음부터 읽기: 가명정보는 동의 없이 쓰는 대신 더 엄한 울타리를 친다",null,null,"tw12"],
 ["sq20-13","궁금한 점: 분석하다가 우연히 한 사람을 알아볼 수 있게 되면 어떻게 해야 할까?",null,null,"twq12a"],
 ["sq20-13","결합전문기관(현행 제28조의3)","두 기관의 자료를 각각 맡아 연결하는 중립적인 작업실을 떠올리세요.",null,"nct1"],
 ["sq20-16","유출등(현행 제23조제2항에서 정하고 제34조에서 씀)","회원 명부를 잃어버렸는지, 도난당했는지, 외부에 알려졌는지 사고 상황을 나눠 살펴보세요.",null,"ndt1"],
 ["sq20-6","처음부터 읽기: 처리자가 지킬 원칙과 정보주체가 가진 권리는 짝을 이룬다",null,null,"tw5"],
 ["sq20-6","궁금한 점: 구청이 동네별 도서관 이용 통계를 낼 때 왜 익명처리가 먼저일까?",null,null,"twq5a"],
 ["sq20-8","처음부터 읽기: 모으고, 쓰고, 남에게 줄 때마다 근거가 있어야 한다",null,null,"tw7"],
 ["sq20-8","궁금한 점: \"최소한만 모았다\"는 점은 왜 처리자가 증명해야 할까?",null,null,"twq7a"],
 ["sq20-10","처음부터 읽기: 다 쓴 정보는 되살릴 수 없게 버리고, 회사가 바뀌면 알린다",null,null,"tw9"],
 ["sq20-10","궁금한 점: 다른 법령 때문에 보존해야 하는 개인정보는 어떻게 다룰까?",null,null,"twq9a"],
 ["sq20-11","처음부터 읽기: 고정된 카메라와 움직이는 카메라",null,null,"tw10"],
 ["sq20-11","궁금한 점: 가게 계산대 CCTV로 손님과의 대화를 녹음해도 될까?",null,null,"twq10a"],
 ["sq20-12","처음부터 읽기: 남에게 일을 맡겨도 책임은 맡긴 쪽에 남는다",null,null,"tw11"],
 ["sq20-12","궁금한 점: 택배 회사 직원의 잘못으로 고객이 손해를 입으면 왜 쇼핑몰이 책임을 질까?",null,null,"twq11a"],
 ["sq20-14","처음부터 읽기: 안전조치는 들어오는 문, 저장한 것, 남은 흔적을 지킨다",null,null,"tw13"],
 ["sq20-14","궁금한 점: 비밀번호는 왜 되돌릴 수 있는 암호화로 저장하면 안 될까?",null,null,"twq13a"],
 ["sq20-17","처음부터 읽기: 내 정보를 보고, 고치고, 나라 밖으로 나갈 때를 정하는 권리",null,null,"tw15"],
 ["sq20-17","궁금한 점: 자동화된 결정은 언제나 거부할 수 있을까?",null,null,"twq15a"],
 ["sq21-1","처음부터 읽기: 법이 여럿인 까닭",null,null,"tbt1"],
 ["sq21-5","처음부터 읽기: 침해사고와 정보통신망법",null,null,"tbt2"],
 ["sq21-6","처음부터 읽기: 주요정보통신기반시설을 지키는 차례",null,null,"tbt3"],
 ["sq21-1","처음부터 읽기: 정보통신망법은 망과 서비스를, 개인정보 보호법은 개인정보를",null,null,"tw1"],
 ["sq21-1","궁금한 점: 침해사고는 \"공격하는 행위\"가 아니라 \"생긴 사태\"라는 게 왜 중요할까?",null,null,"twq1a"],
 ["sq21-1","정보통신망법","통신망이라는 도로를 사람들이 안전하게 이용할 수 있도록 정한 규칙집입니다.",null,"t1"],
 ["sq21-1","정보통신망법 용어","도로를 관리하는 곳과 그 도로에서 서비스를 제공하는 곳, 이용하는 사람을 나눠 읽습니다.",null,"t2"],
 ["sq21-7","처음부터 읽기: 법마다 맡은 부처가 다르다, 하는 일로 짝짓기",null,null,"tw5"],
 ["sq21-7","궁금한 점: 전자서명법과 소관 기관이 같은 법은 무엇일까?",null,null,"twq5a"],
 ["sq21-7","정보통신기반 보호법","전력이나 교통처럼 멈추면 사회 전체가 흔들리는 핵심 시설을 지키기 위한 관리 체계입니다.",null,"t3"],
 ["sq21-1","정보통신망법의 목적(현행 제1조)","도로를 안전하게 이용하고 이용자가 피해를 입지 않도록 관리하는 목적을 떠올리세요.",null,"nat1"],
 ["sq21-3","처음부터 읽기: 망을 지키는 보호조치와 그것을 책임지는 정보보호 최고책임자",null,null,"tw3"],
 ["sq21-3","궁금한 점: 정보보호 공시 업무는 왜 CISO가 \"총괄하는\" 업무가 아닐까?",null,null,"twq3a"],
 ["sq21-3","주요정보통신서비스 제공자","많은 사람이 의존하는 통신 서비스의 운영 주체에 주목하세요. 시설 자체와 운영자를 구분합니다.",null,"nat2"],
 ["sq21-7","정보통신산업 진흥법의 목적(현행 제1조)","산업이 자랄 수 있도록 인력과 기반을 키우고 지원하는 육성 계획을 생각하세요.",null,"nbt1"],
 ["sq21-2","처음부터 읽기: 웹사이트는 주민등록번호를 받지 말고, 본인 확인은 지정받은 곳이 한다",null,null,"tw2"],
 ["sq21-2","궁금한 점: 본인확인기관의 지정 취소 사유 가운데 왜 둘만 \"반드시\" 취소일까?",null,null,"twq2a"],
 ["sq21-4","처음부터 읽기: 정보보호 관리체계 인증은 누가 해 주고, 누가 꼭 받아야 하나",null,null,"tw4"],
 ["sq21-4","궁금한 점: 인증기준에 미달하게 되면 인증을 반드시 취소해야 할까?",null,null,"twq4a"],
 ["sq21-8","처음부터 읽기: 남의 서버에 맡긴 정보를 지키는 클라우드컴퓨팅법과 그 밖의 제도",null,null,"tw6"],
 ["sq21-8","궁금한 점: 클라우드에서 정보가 유출되면 누구누구에게 알려야 할까?",null,null,"twq6a"],
 ["","보안의 세 가지 목표","봉투로 내용을 가리고, 봉인으로 변경을 확인하고, 필요할 때 찾을 수 있게 보관합니다. 세 가지 중 하나라도 빠지면 거래가 곤란해져요.","CIA"],
 ["","임의적 접근제어","회비를 누가 정리하는지는 전산실보다 장부 주인 민지가 더 잘 알아요. 그래서 시스템은 민지에게 공유 버튼을 맡깁니다. 지훈이는 읽기만, 수아는 수정까지 허용할 수 있어요. 읽을 수 있다는 사실만으로 공유할 권한까지 생기지는 않아요.","DAC/임의적 접근통제/소유자 재량"],
 ["","강제적 접근제어","민지가 장부를 보여 주겠다고 해도 기밀 표시가 있으면 학교 경비원은 출입증 등급을 확인합니다. 소유자의 허락만으로 학교의 등급 규칙을 건너뛸 수 없어요.","MAC/강제적 접근통제"],
 ["","역할 기반 접근제어","총무에게 장부와 영수증 보관함 열쇠를 묶어 줍니다. 총무가 바뀌면 다음 사람에게 그 역할을 배정해요. 파일마다 명단을 다시 쓸 수고가 줄어요.","RBAC/역할 기반 접근통제/역할 기반"],
 ["","속성 기반 접근제어","같은 총무라도 학교에서 오후 5시에 장부를 열면 통과하고 집에서 밤 10시에 열면 거절됩니다. 사람, 자료, 행동, 시간과 장소를 조합해 판단해요.","ABAC/속성 기반 접근통제/속성 기반"],
 ["","접근제어 목록","장부 표지 안쪽에 ‘지훈은 읽기, 수아는 읽기와 쓰기’라고 붙였습니다. 한 객체를 중심으로 누가 무엇을 할 수 있는지 기록합니다.","ACL/접근통제 목록/접근 권한 목록/액세스 제어 목록"],
 ["","능력 리스트","지훈이 지갑에 ‘장부 열람권, 영수증 입력권’이 들어 있어요. 한 주체에게 어떤 객체를 다룰 권한이 있는지 모읍니다.","능력 목록/케이퍼빌리티"],
 ["","주체","민지가 장부를 읽으면 민지가 주체예요. 정산 프로그램이 대신 읽으면 그 프로그램도 주체가 됩니다. ‘누가 행동하나’를 찾으세요.","접근 주체"],
 ["","객체","지훈이가 장부를 읽는다면 읽히는 장부가 객체예요. ‘무엇에 접근하나’를 찾으면 됩니다.","접근 객체"],
 ["","소유자","내 사진첩을 친구가 볼 수 있어도 공유 대상을 정하는 버튼은 내게만 있을 수 있어요. 소유자와 열람자는 다른 자리입니다.","객체의 소유자/파일 소유자"],
 ["","식별","호텔에서 ‘예약자 민지입니다’라고 이름을 댑니다. 명단의 어느 사람인지 알려 줬지만 아직 본인인지는 확인하지 않았어요.",""],
 ["","인증","호텔 직원이 신분증 사진과 얼굴을 대조합니다. 이름표를 댄 사람이 정말 본인인지 확인하는 단계예요.",""],
 ["","인가","본인임이 확인돼도 직원 금고는 못 열죠. 객실과 헬스장 중 어디를 이용할 수 있는지 결정하는 단계입니다.","권한 부여"],
 ["","감사 추적","장부의 변경 기록을 시간순으로 되짚어 누가 언제 어느 금액을 고쳤는지 살펴봐요.","감사 로그"],
 ["","최소 권한","청소 담당자에게 청소할 방 열쇠만 줍니다. 금고까지 열리는 마스터키를 줄 이유는 없어요.","최소 권한 원칙"],
 ["","직무 분리","환불 신청과 승인을 다른 사람에게 맡기면 혼자 돈을 빼고 승인까지 마칠 수 없어요.","임무 분리"],
 ["","벨–라파둘라","2층 비밀이 1층에 새지 않아야 해요. 1층 사람이 위층 명단을 읽는 길과 2층 사람이 아래에 적는 길을 모두 막습니다.","BLP/벨 라파둘라/벨-라파둘라/벨 라파듈라"],
 ["","비바","검증된 장부가 2층에 있다면 1층의 틀린 메모가 올라가면 안 돼요. 엄격한 모델은 위층의 아래 읽기와 아래층의 위 쓰기를 막습니다.","Biba/비바 모델"],
 ["","만리장성","만리장성(Chinese Wall)처럼 경쟁자 사이에 **정보의 벽**을 세워 비밀이 넘어가는 걸 막아요.\n\n축구 결승전에서 청팀의 승부차기 방향을 미리 본 분석관이 홍팀 골키퍼에게도 조언하면 작전이 새겠죠.\n\n**처음엔** 청팀과 홍팀 중 어느 쪽이든 선택 가능\n**청팀 작전표를 열면** 청팀은 계속 열람 가능, 홍팀은 잠김\n\n이렇게 **먼저 본 자료에 따라** 접근 권한이 달라지는 게 브루어–내시(Brewer–Nash) 모델이에요.","만리장성 모델/브루어 내시/브루어–내시/브루어-내시/Chinese Wall/Brewer-Nash/Brewer–Nash"],
 ["","클라크–윌슨","장부 잔액을 직접 고치지 못하고 환불 신청과 다른 사람의 확인을 거쳐야 해요. 승인된 절차로 무결성을 지킵니다.","클락-윌슨/클라크-윌슨/클락 윌슨/클라크 윌슨"],
 ["","커버로스","놀이공원에서 본인 확인은 한 번만 해요. 매표소에서 교환권을 받고, 그걸로 기구별 발권소에서 전용 탑승권을 받습니다. 교환권을 갖고 곧장 탈 수는 없어요.","Kerberos/케르베로스/커버러스"],
 ["","인증 서버","놀이공원 입구 매표소입니다. 처음 본인을 확인한 뒤 다른 탑승권을 받는 데 쓸 교환권(TGT)을 내줍니다.","AS"],
 ["","티켓 발급 티켓","손목에 차는 교환권이에요. 유효기간 동안 발권소에 여러 번 보여 줄 수 있습니다. 롤러코스터 입구에선 이 팔찌로 바로 탈 수 없어요.","TGT/티켓 승인 티켓/티켓 발급용 티켓"],
 ["","티켓 발급 서버","기구별 발권소입니다. 교환권과 새 인증자를 확인하고 원하는 기구의 탑승권을 내줘요. 회전목마를 타려면 이곳에서 회전목마용 표를 받아요.","TGS/티켓 발행 서버"],
 ["","서비스 티켓","롤러코스터에서만 받는 탑승권입니다. 회전목마용으로는 쓸 수 없어요. 실제로는 대상 서비스에 이 표와 새 인증자를 제시합니다.","서비스용 티켓/서비스 승인 티켓"],
 ["","키 분배 센터","놀이공원 본부예요. 커버로스에서는 처음 신원을 확인하는 매표소와 서비스별 표를 주는 발권소 역할을 맡습니다.","KDC/키 분배센터"],
 ["","인증자","팔찌를 보여 줄 때마다 매번 새로 찍는 시간 도장입니다. 티켓과 함께 받은 세션키로 이번 요청의 인증자를 만들어요.",""],
 ["","네트워크 주소의 MAC","같은 건물 안에서 배달할 실제 우편함을 구분하는 이름표예요. 접근제어 단원의 등급 규칙과는 다른 뜻입니다.","MAC 주소/물리 주소"],
 ["","메시지 인증 코드","공유한 도장으로 편지 내용에 맞는 확인표를 붙여요. 받는 쪽이 다시 계산해 보면 내용이 바뀌었는지 알 수 있어요.","MAC/메시지 인증코드"],
 ["","위협","집에 피해를 줄 수 있는 화재나 침입자를 생각하세요. 피해를 일으킬 수 있는 원인입니다.",""],
 ["","취약점","현관문 잠금장치가 고장 나 있어요. 실제로 사고가 나기 전부터 존재하는 빈틈입니다.",""],
 ["","위험","가게에 불이 날 가능성과 불이 나면 잃을 물건의 가치를 함께 따져요.",""],
 ["","가명정보","명부의 이름을 참가 번호로 바꿨어요. 별도로 보관한 대조표가 있어야 누구인지 다시 알 수 있어요.",""],
 ["","개인정보","한 장의 명부에서 실제 사람을 알아볼 수 있게 해 주는 이름이나 다른 단서들을 생각하세요.",""],
 ["","정보주체","회원 명부에 민지의 주소가 적혀 있다면 그 정보의 주인공인 민지가 정보주체예요.",""],
 ["","개인정보처리자","회원 자료를 업무에 활용하는 동아리 운영 기관을 생각하세요. 명부 속 회원과 명부를 운영하는 쪽을 구분합니다.",""],
 ["","비밀번호","내가 기억하고 있는 금고 번호로 자격을 증명해요. 같은 종류의 번호를 두 번 물어도 다른 인증 요소가 추가되지는 않습니다.","패스워드"],
 ["","일회용 비밀번호","극장 입장 때 한 번 확인한 번호는 다음 입장에는 쓸 수 없어요. 같은 번호를 되풀이해 제출하는 일을 막습니다.","OTP"],
 ["","통합 인증","호텔에서 한 번 체크인하면 객실과 헬스장마다 신분증을 꺼내지 않아도 돼요. 직원 금고까지 열리는 건 아니에요.","SSO/싱글 사인온/통합 로그인"],
 ["","오수락률","방문 자격이 없는 사람 100명을 검사해 2명을 들였다면 2%예요. 분모가 외부인이라는 점을 보세요.","FAR"],
 ["","오거부율","등록된 회원 100명을 검사해 3명을 돌려보냈다면 3%예요. 분모가 진짜 회원입니다.","FRR"],
 ["","등오류율","문지기의 통과 기준을 바꿔 가며 외부인을 들이는 비율과 회원을 돌려보내는 비율이 같아지는 지점을 찾습니다.","EER"],
 ["","공개키","편지 받을 사람이 사람들에게 나눠 준 열린 자물쇠예요. 누구나 편지를 잠가 보낼 수 있습니다.",""],
 ["","개인키","편지 받을 사람이 혼자 보관하는 열쇠예요. 암호화해 온 편지를 열거나 자신의 전자서명을 만들 때 씁니다.","사설키"],
 ["","대칭키","양쪽이 같은 열쇠를 한 벌씩 보관하고 한쪽이 잠근 상자를 다른 쪽이 여는 방식이에요.","공유 비밀키"],
 ["","해시","한 권의 책을 대표하는 짧은 검수 번호처럼 원문을 다시 계산해 같은 값인지 대조해요.","해시값"],
 ["","등록 기관","신분증 신청을 받는 창구로, 신청자가 누구인지 확인하고 발급 기관에 넘깁니다.","RA/등록기관"],
 ["","인증 기관","신분증 발급 기관처럼 이름과 공개키를 연결해 인증서에 서명해 줍니다.","CA/인증기관"],
 ["","침입 탐지 시스템","침입을 발견하면 상황실에 알리는 경보기예요. 경보가 울린다고 방화문도 닫혔다고 볼 수는 없습니다.","IDS/침입 탐지"],
 ["","침입 방지 시스템","출입로 한가운데 설치한 방화문처럼 수상한 통행을 감지하고 직접 막을 수 있습니다.","IPS/침입 방지"],
 ["","복구 목표 시간","정오에 멈춘 가게를 오후 두 시까지 다시 열어야 해요. 장애 시점에서 앞으로 재는 두 시간입니다.","RTO/목표 복구 시간"],
 ["","복구 목표 시점","정오에 장애가 나도 11시 45분까지의 주문은 남아야 해요. 장애 시점에서 뒤로 재는 15분입니다.","RPO/목표 복구 시점"],
 ["","접근통제","건물 관리실이 직원별로 열 수 있는 문과 들어가서 할 수 있는 일을 정합니다.","접근 제어"],
 ["","세션","호텔에 한 번 체크인한 뒤 체크아웃할 때까지의 이용 기간처럼 이어지는 접속 상태입니다.",""],
 ["","로그","출입문이 언제 누구에게 열렸는지를 시간 순서로 적어 둔 기록입니다.",""],
 ["","전자서명","내용이 바뀌면 맞지 않는 인감이에요. 내 개인키로 서명하고 상대가 내 공개키로 검증합니다.","디지털 서명"],
 ["","인증서","공개키의 주인을 확인해 주는 신분증입니다. 발급 기관이 서명해 줍니다.","X.509"],
 ["","인증서 폐지 목록","유효기간이 남아 있어도 분실 신고된 카드라면 사용을 막아야 합니다. 그런 카드를 모아 둔 명단이에요.","CRL"],
 ["","인증서 상태 확인","신분증 한 장의 번호를 발급 기관 쪽에 보여 주고 지금도 유효한지 물어봅니다.","OCSP"],
 ["","전자우편 전송","받는 이의 우편함까지 편지를 보내는 우편 배달 업무를 담당합니다.","SMTP"],
 ["","전자우편 수신","우편함에서 편지를 내 기기로 찾아오는 방식입니다. 설정에 따라 서버에 사본을 남길 수도 있어요.","POP3/POP"],
 ["","메일함 동기화","여러 기기에서 같은 우편함을 보며 읽음 표시와 폴더 상태를 맞춥니다.","IMAP"],
 ["","무선 접속점","휴대전화가 무선으로 들어와 다른 통신망으로 갈 수 있게 이어 주는 출입구입니다.","AP"],
 ["","도메인 이름 시스템","사람이 기억하기 쉬운 가게 이름을 컴퓨터가 찾아갈 수 있는 주소로 바꿔 주는 전화번호부입니다.","DNS"],
 ["","인터넷 주소","다른 동네로도 찾아갈 수 있게 편지 겉면에 적는 목적지 주소를 떠올리세요. IP는 이런 주소를 이용해 데이터를 전달하는 통신 규칙입니다.","IP/IP 주소"],
 ["","연결형 전송","여러 상자에 번호를 붙여 보내고 누락된 것이 없는지 확인하며 순서대로 건네주는 택배입니다.","TCP"],
 ["","비연결형 전송","엽서를 바로 부칩니다. 이 운송 규칙 자체가 도착과 순서를 보장해 주지는 않아요.","UDP"],
 ["","가상 사설망","공용 도로를 지나가도 회사 안에서 쓰는 통로를 따로 이어 놓은 것처럼 연결해요.","VPN"],
 ["","전송 계층 보안","두 사람이 대화를 시작하기 전 신원을 확인하고 보호 방법을 정한 뒤 합의한 방법으로 편지를 포장합니다.","TLS"],
 ["","인터넷 프로토콜 보안","애플리케이션마다 따로 포장하지 않고 네트워크의 배송 단계에서 꾸러미를 보호합니다.","IPsec/IPSec"],
 ["","인증 헤더","상자에 검사용 봉인을 붙입니다. 내용이 바뀌었는지는 살피지만 내용물을 가리지 않습니다.","AH"],
 ["","보안 페이로드 캡슐화","운송할 내용물을 별도 포장에 넣어 선택한 방식에 따라 기밀성과 무결성 등을 보호할 수 있습니다.","ESP"],
 ["","웹 통신","손님이 메뉴를 요청하고 식당이 메뉴판을 건네는 식으로 브라우저의 요청과 서버의 응답이 오갑니다.","HTTP"],
 ["","서비스 거부","가게 전화가 통화 중이라 손님이 주문하지 못합니다. 제때 서비스를 쓰지 못하는 문제예요.","DoS"],
 ["","분산 서비스 거부","한 가게로 여러 곳에서 동시에 전화가 몰려 정작 주문을 받을 수 없는 상황입니다.","DDoS"],
 ["","호스트 기반 탐지","한 가게 안에 설치한 경보기처럼 특정 컴퓨터의 파일과 기록을 살펴봅니다.","HIDS"],
 ["","네트워크 기반 탐지","여러 가게 앞을 지나는 도로를 살피는 카메라처럼 네트워크에서 오가는 자료를 관찰합니다.","NIDS"],
 ["","네트워크 접근제어","사원증과 노트북의 상태를 확인하는 출입구처럼 장치가 사내망에 들어와도 될지 정합니다.","NAC"],
 ["","정보 유출 방지","회사 밖으로 나가는 서류를 보고 반출이 금지된 내용이 섞였는지 확인합니다.","DLP"],
 ["","보안 정보와 이벤트 관리","정문과 금고와 서버실에서 남긴 기록을 한 상황실에서 시간순으로 대조해 사건의 연관성을 찾습니다.","SIEM"],
 ["","지능형 지속 위협","한 기관에 오랫동안 이어지는 위협입니다. 하루치 기록만 보지 않고 여러 날의 이상 징후를 이어서 살핍니다.","APT"],
 ["","바이러스","다른 문서나 프로그램에 붙어서 함께 옮겨 다니는 오염을 떠올리세요.",""],
 ["","웜","다른 파일에 붙지 않고도 스스로 퍼지는 해로운 프로그램입니다.",""],
 ["","트로이 목마","선물처럼 보이는 상자 안에 원하지 않은 기능이 숨어 있어요. 겉모습과 실제 동작이 다릅니다.",""],
 ["","랜섬웨어","내 서류함을 남이 잠그고 열어 주는 대가로 돈을 요구하는 상황이에요. 별도 사본이 있어야 업무를 되살리기 쉽습니다.",""],
 ["","피싱","진짜 은행처럼 보이는 안내를 받고 속는 상황입니다. 안내의 발신처와 실제 기관을 구별하는 것이 중요해요.",""],
 ["","실행 방지","자료를 보관하라고 둔 창고에서는 작업 지시를 실행하지 못하게 구역을 구분합니다.","DEP"],
 ["","주소 공간 배치 무작위화","건물을 열 때마다 일부 방의 배치가 달라지듯 프로그램을 실행할 때 메모리 배치를 바꿉니다.","ASLR"],
 ["","레지스트리","컴퓨터와 사용자별 설정을 서랍별로 나눈 큰 설정 보관함입니다.",""],
 ["","현재 사용자 설정","여러 명이 쓰는 책상에서 지금 로그인한 사람의 개인 서랍입니다.","HKCU"],
 ["","컴퓨터 전체 설정","개인 서랍과 별도로 모든 사용자가 같이 쓰는 컴퓨터의 설정을 담은 공용 서랍입니다.","HKLM"],
 ["","데이터베이스 질의 언어","도서관 사서에게 어떤 책을 찾고 어떻게 정리할지 정해진 형식으로 요청하는 언어입니다.","SQL"],
 ["","업무 연속성 계획","본점이 문을 닫아도 임시 매장에서 주문을 계속 받는 방법까지 준비합니다.","BCP"],
 ["","업무 영향 분석","계산대와 창고 중 어디가 멈추면 손실이 더 큰지 따져 먼저 복구할 순서를 정합니다.","BIA"],
 ["","재해 복구 계획","침수된 매장의 주문 서버와 자료를 어느 순서로 다시 살릴지 정한 복구 계획표입니다.","DRP"],
 ["","연간 예상 손실액","사고 한 번에 100만 원, 한 해 평균 두 번이면 연간 예상 손실은 200만 원입니다.","ALE"],
 ["","단일 예상 손실액","사고가 딱 한 번 일어났을 때 손실을 셉니다. 상품 100만 원어치의 절반이 손상되면 50만 원이에요.","SLE"],
 ["","연간 발생률","재작년 한 번, 작년 한 번, 올해 한 번이면 3년 동안 연평균 한 번입니다. 금액과 구분하세요.","ARO"],
 ["","정보보호 관리체계","문서함에 자물쇠를 다는 데서 끝내지 않고 누가 열쇠를 관리하고 언제 점검할지도 정해 운영합니다.","ISMS"],
 ["","보호 프로파일","아직 특정 제품을 고르기 전 은행 금고라면 어떤 보호 기능을 갖춰야 하는지 적은 요구서입니다.","PP"],
 ["","보안 목표 명세서","특정 금고 모델의 제작사가 이 제품은 어떤 위협을 어떻게 막겠다고 명시한 약속입니다.","ST"],
 ["","평가 대상","금고 검사대에 실제로 올려놓은 제품과 평가 범위에 포함된 구성요소입니다.","TOE"],
 ["","작업 증명","기록할 자격을 정할 때 정해진 작업을 수행했다는 확인표를 봅니다.","PoW"],
 ["","지분 증명","공동 장부를 검증할 사람을 고를 때 맡겨 둔 지분을 기준으로 삼는 방식입니다.","PoS"],
 ["","정보보호 최고책임자","조직의 정보보호 계획과 운영을 총괄하는 책임자입니다. 현장 경비원과 경비 체계 전체를 책임지는 사람을 구별하세요.","CISO"],
 ["","고급 암호 표준","한 번에 담는 상자는 항상 128비트예요. AES-256에서 256은 상자의 크기가 아니라 열쇠 길이입니다.","AES/AES-256"],
 ["","데이터 암호화 표준","한 상자에 64비트씩 담아 처리하는 옛 블록 암호의 이름입니다. 열쇠 길이와 상자 크기를 구분하세요.","DES"],
 ["","삼중 데이터 암호화","한 묶음을 처리할 때 같은 종류의 가공 설비를 세 차례 거치는 방식입니다.","3DES/Triple DES"],
 ["","삼중 암호화 순서","세 작업대에서 잠금, 풀기, 다시 잠그기 순으로 작업합니다. 각 자리의 열쇠가 같다는 뜻은 아니에요.","EDE"],
 ["","아리아","국내에서 만든 블록 암호예요. 128비트 상자에 길이가 다른 세 종류의 열쇠를 사용할 수 있습니다.","ARIA"],
 ["","경량 암호","짐은 같은 단위로 나눠 담되 작은 장치에서도 일할 수 있게 가벼운 공정으로 설계한 국내 블록 암호입니다.","LEA"],
 ["","전자 코드북 모드","학생마다 다른 학생의 답을 기다리지 않고 자기 문제지 한 장씩 독립적으로 처리합니다.","ECB"],
 ["","암호 블록 연결 모드","앞 상자의 처리 결과를 다음 상자에 반영합니다. 맨 앞에는 넘겨받을 결과가 없으니 시작값을 줍니다.","CBC"],
 ["","암호 피드백 모드","다음번 작업을 준비할 때 앞서 포장한 암호문이 다시 기계로 들어갑니다.","CFB"],
 ["","출력 피드백 모드","다음 재료를 만들 때 포장된 짐 대신 기계 자체에서 나온 출력을 다시 넣습니다.","OFB"],
 ["","카운터 모드","일련번호가 적힌 작업지를 나눠 받으면 앞사람이 끝나기를 기다리지 않고 각자 처리할 수 있어요.","CTR"],
 ["","안전한 해시 알고리즘","문서를 검수 번호로 바꾸는 기계의 계열입니다. SHA-256과 SHA3-256은 출력이 256비트이고 SHAKE는 출력 길이를 선택합니다.","SHA/SHA-256/SHA3-256/SHAKE"],
 ["","기가바이트","여러 상자의 용량을 한꺼번에 표시하는 큰 단위예요. 기가바이트의 대문자 B는 바이트를 뜻합니다.","GB"],
 ["","디지털 서명 표준","전자서명에 어떤 방식을 사용할지 정하는 규격집이에요. 규격집과 그 안의 개별 방식을 나눠 기억하세요.","DSS"],
 ["","디지털 서명 알고리즘","서명이라는 일을 실제로 처리하는 방법의 한 이름입니다. 규정집 DSS와 구분하세요.","DSA"],
 ["","타원곡선 디지털 서명","타원곡선이라는 수학적 도구를 쓰는 전자서명 방식이에요. 서명은 문서의 작성자와 변경 여부를 확인합니다.","ECDSA"],
 ["","타원곡선","점의 좌표를 이용하는 수학적 도구가 EC, 이를 활용하는 암호 기술을 묶어 부르는 말이 ECC예요.","EC/ECC"],
 ["","개인 식별 번호","현금 인출기에서 카드와 함께 입력하는 비밀 번호처럼 내가 아는 것으로 자격을 확인합니다.","PIN"],
 ["","2계층 터널링","기존 통신망 위에 별도의 통로를 마련합니다. 그 안의 내용을 잠그는 기능은 따로 구분해요.","L2TP"],
 ["","인터넷 키 교환","안전하게 운송을 시작하기 전 두 지점이 보호 방법과 쓸 열쇠를 합의하는 회의입니다.","IKE"],
 ["","수신인 지정","우체국 접수 직원에게 실제로 배달할 주소를 불러 주는 단계입니다.","RCPT/RCPT TO"],
 ["","연결 시작 신호","전화 통화를 시작하려고 첫 인사를 건네며 앞으로 쓸 순서 번호를 맞추는 신호입니다.","SYN"],
 ["","수신 확인","상자를 받은 사람이 “여기까지 받았고 다음은 이 번호예요”라고 보내는 확인 쪽지입니다.","ACK"],
 ["","랜드","보낸 곳과 받는 곳의 표시를 살펴 구분하는 서비스 거부 사례예요. 시험에서는 주소 칸에 주목합니다.","LAND"],
 ["","인터넷 프로토콜 버전 4","32비트 주소를 네 묶음의 십진수로 표시하는 주소 체계입니다. 우편번호의 칸 수를 떠올리세요.","IPv4"],
 ["","인터넷 프로토콜 버전 6","주소를 적는 칸을 128비트로 넓힌 체계예요. 더 많은 기기에 서로 다른 번호를 줄 수 있습니다.","IPv6"],
 ["","파일 전송 프로토콜","통신망 너머의 자료실에 파일을 올리거나 내려받을 때 쓰는 전송 규칙입니다.","FTP"],
 ["","검사 시점과 사용 시점","좌석이 비었다고 확인한 직후 다른 창구가 팔아 버렸어요. 확인한 순간과 실제 사용하는 순간 사이에 상태가 달라졌습니다.","TOCTOU"],
 ["","보안 계정 관리자","윈도 컴퓨터의 로컬 계정 정보를 보관하는 사원 명부를 떠올리세요.","SAM"],
 ["","로컬 보안 기관","윈도에서 신원 확인과 지역 보안 정책을 맡은 경비실 역할입니다.","LSA"],
 ["","그룹 권한으로 실행","특정 프로그램을 실행하는 동안 지정한 그룹의 업무 배지를 달고 일하는 경우입니다.","SetGID"],
 ["","웹 보안 프로젝트","웹 서비스에서 자주 만나는 안전 문제를 함께 조사하고 점검 자료를 나누는 공동체입니다.","OWASP"],
 ["","공통 약점 목록","같은 종류의 설계나 구현 실수를 묶어 공통 번호를 매긴 분류표입니다.","CWE"],
 ["","개인정보보호 관리체계","개인정보를 수집하고 쓰고 지우는 관리 과정을 살피던 과거 제도의 이름입니다.","PIMS"],
 ["","상호 인정 약정","한 기관이 발급한 성적표를 다른 기관에서도 약속한 범위에서 인정해 주는 일입니다.","RA"],
 ["","식별 및 인증 클래스","평가 기준에서 “누구라고 주장하며 그걸 어떻게 확인하는가”에 관련된 기능을 한 서랍에 모았습니다.","FIA"],
 ["","시험 클래스","제품의 기능이 약속대로 동작하는지 시험한 근거를 모아 놓은 평가 항목입니다.","ATE"],
 ["","국내 암호모듈 검증","완성품 전체 대신 그 안의 암호 기능을 담당하는 부품을 정해진 기준으로 검사하는 국내 제도입니다.","KCMVP"],
 ["","경제협력개발기구","여러 나라가 공통 원칙을 논의하는 모임입니다. 개인정보 단원에서는 정보를 모으고 쓰고 지키는 여덟 가지 원칙과 연결하세요.","OECD"],
 ["","콜드 사이트","대체 식당을 위해 빈 점포와 전기, 수도부터 확보한 상태입니다. 장비를 들이고 영업하려면 시간이 필요해요.","콜드/콜드센터"],
 ["","웜 사이트","대체 식당에 일부 조리 기구는 있지만 남은 기구와 재료를 준비해야 영업할 수 있습니다.","웜/웜센터"],
 ["","핫 사이트","대체 식당의 주방 설비를 미리 갖춰 뒀어요. 필요한 자료를 불러와 비교적 빨리 영업할 수 있습니다.","핫/핫센터"],
 ["","미러 사이트","원래 매장과 같은 주문 내역을 실시간으로 맞춰 두는 쌍둥이 매장입니다.","미러/미러센터"],
 ["","관리적 대책","회사 금고를 누가 언제 확인할지 정하고 직원에게 교육하는 일입니다.","관리적/관리적 조치"],
 ["","물리적 대책","창고 문에 잠금장치를 달고 경비원을 두는 일입니다.","물리적/물리적 조치"],
 ["","기술적 대책","파일을 암호화하거나 컴퓨터가 권한을 확인하도록 설정합니다.","기술적/기술적 조치"],
 ["","정량적 분석","고장 한 번에 50만 원, 매년 두 번이라는 수치로 손실을 계산합니다.","정량/정량적"],
 ["","정성적 분석","사고 가능성과 영향을 높음, 보통, 낮음으로 나눠 우선순위를 매깁니다.","정성/정성적"],
 ["","이상 탐지","매일 오전에 출근하던 직원이 새벽에 열 번 출입했다면 평소와 얼마나 다른지 살펴봅니다.","이상 기반/이상 행위 탐지"],
 ["","오용 탐지","수배 전단에 적힌 특징과 대조해 이미 알려진 사건 유형을 찾습니다.","서명 기반/시그니처 기반"],
 ["","방문 기록","자료실에 누가 들어와 어떤 장부를 언제 열었는지 적는 기록입니다.","접속기록"],
 ["","정보 처리 위탁","쇼핑몰이 자기 주문을 배달하려고 택배사에 배송 업무를 맡깁니다. 누구의 일을 대신하는지 보세요.","위탁/수탁자"],
 ["","제삼자 제공","자료를 받은 다른 회사가 자기 목적에 쓰는 상황을 떠올리세요. 원래 회사의 업무를 대신하는 위탁과 구분합니다.","제3자 제공"],
 ["","개인정보 파기","보관을 끝낼 서류를 단순히 책상에서 치우는 일과 다시 읽을 수 없게 없애는 일을 구별하세요.","파기"],
 ["","개인정보 처리방침","가게가 회원 정보를 왜 받고 어디에 쓰고 어떻게 관리할지 손님에게 공개한 안내문입니다.","처리방침"],
 ["","열람","내가 맡긴 회원 정보에 어떤 내용이 적혀 있는지 직접 확인하는 일입니다.",""],
 ["","분쟁조정","양쪽이 다툴 때 중간에서 해결안을 마련해 합의를 돕는 절차입니다.",""],
 ["","본인확인기관","매장이 신분을 직접 조사하지 않고 믿을 만한 확인 창구에 본인 여부를 확인해 달라고 요청합니다.",""],
 ["","침해사고","건물의 출입 규칙을 어긴 사건이 발생하면 피해가 어디까지인지 확인하고 대응해야 합니다.",""],
 ["","보안관제","여러 곳의 경보를 한 상황실에서 살펴 이상을 찾고 필요한 대응을 연결합니다.",""],
 ["","클라우드","필요할 때 외부 창고를 빌려 쓰듯 컴퓨팅 자원을 서비스로 이용합니다.",""]
];
let securityLexicon,securityDialog;
function wordKey(s){return s.replace(/\s+/g,'').toLowerCase();}
function securityIndex(){
 if(securityLexicon)return securityLexicon;
 const labels=new Map(),aliases=new Map(),spaced=new Map();
 function index(map,k,row){
  if(!map.has(k))map.set(k,[]);
  map.get(k).push(row);
 }
 const entries=SECURITY_WORDS.map(([part,title,scene,extra,term,chapter])=>{
  const names=new Set(),row={part,title,scene,names,term,chapter};
  if(part)index(labels,title,row);
  if(scene){
   const clean=title.replace(/\([^()]*\)/g,'').trim();
   if(clean)names.add(clean);
   // '단일문자, 다중문자 치환'의 앞말만 떼면 다른 분야의 수식어에도 링크가 붙는다.
   if(title==='단일문자, 다중문자 치환'){
    names.add('단일문자 치환');names.add('다중문자 치환');
   }else if(title!=='소극적, 적극적 공격'){
    for(const name of clean.split(/,\s*/))if(name.length>=2)names.add(name);
   }
   for(const m of title.matchAll(/\(([^()]+)\)/g))if(!/^(의사|현행|배경|시험의 원칙)/.test(m[1])&&/^[가-힣A-Za-z0-9. /-]{2,18}$/.test(m[1]))names.add(m[1]);
   if(extra)for(const name of extra.split('/'))names.add(name);

   if(title==='(의사)난수생성기')names.add('의사 난수 생성기');
   if(title==='셸 코드')names.add('쉘 코드');
   if(title==='EAL(평가보증등급)')for(let i=1;i<=7;i++)names.add('EAL'+i);
   for(const name of names)if((name.length>=2||['웜','핫','뷰'].includes(name))&&name.length<=26){
    const key=name.replace(/\s/g,'');
    if(key!==name)spaced.set(key,name);
    index(aliases,key,row);
   }
  }
  const ref=part||(title==='상호 인정 약정'?'sq18-3':extra==='AS'?'sq07-6':'sq01-1');
  row.full=partNames(ref,[title,...names,scene||''].join(' ').replace(/\bEAL[1-7]\b/g,'EAL'));
  if(extra?.split('/').includes('MAC'))row.full.set('MAC',title.startsWith('강제적')?'Mandatory Access Control':'Message Authentication Code');
  if(title==='네트워크 주소의 MAC')row.full.set('MAC','Media Access Control');
  row.key=wordKey([title,...names,...row.full.values()].join(' '));
  return row;
 });
 const pattern=Array.from(aliases.keys()).sort((a,b)=>b.length-a.length).map(name=>{
  const escaped=name.replace(/[.*+?^$()|[\]\\]/g,'\\$&');
  // 짧은 단어를 글자별로 쪼개면 '공개키로 그 값을'에서 '로 그'까지 로그로 인식한다.
  if(spaced.has(name)&&/^[A-Za-z0-9]+$/.test(name))return spaced.get(name).split(/\s+/).join('[ \\t]*');
  const flexible=spaced.has(name)||name.length>=4||/^(공개키|대칭키|세션키|해시값)$/.test(name);
  return /^[가-힣]+$/.test(name)&&flexible?[...name].join('[ \\t]*'):escaped;
 }).join('|');
 securityLexicon={entries,labels,aliases,pattern:new RegExp(pattern,'g')};
 return securityLexicon;
}
function securityLookup(key,id,chip=false,before='',after='',full=''){
 const {aliases,labels}=securityIndex();
 const compact=key.replace(/\s/g,'');
 const unit=id.startsWith('rest:')?'sq'+id.slice(-2):id.slice(0,4);
 const rows=chip?(labels.get(key)||labels.get(key.replace(/\([^()]*\)$/,''))):aliases.get(compact)?.filter(row=>!row.chapter||row.chapter===unit);
 if(!rows?.length)return;
 if(!chip){
  // ‘정적 RSA’나 ‘동적 요인’의 수식어만 보고 직무 분리 또는 프로그램 분석에 연결하지 않는다.
  if(key==='정적'||key==='동적')return rows.find(r=>r.part===id);
  if(key==='세션'&&id==='sq08-4')return rows.find(r=>r.part===id);
  if(key==='웜')return rows.find(r=>r.title===(unit==='sq16'?'웜 사이트':'웜'));
  if(key==='IP'&&unit==='sq03'&&!/^\s*주소/.test(after))return rows.find(r=>r.title==='초기 치환');
  if(key==='BCP'&&(unit==='sq19'||/^\s*55\b/.test(after)))return rows.find(r=>r.title==='인터넷 모범 실무 지침');
  if(key==='인증자'&&unit==='sq10')return rows.find(r=>r.title==='무선망 인증자');
  if(compact==='인증서버'&&unit!=='sq07'&&!/커버로스|Kerberos|\bAS\b/.test(before+after))return rows.find(r=>r.title==='네트워크 인증 서버');
  if(key==='영역'){
   if(unit!=='sq07'||/관리\s*$/.test(before)||/FAR|FRR|곡선|면적/.test(before+after))return;
   if(!/^sq07-[67]$/.test(id)&&!/(?:KDC|realm|커버로스|티켓|TGS|인쇄 서버)/i.test(before+after))return;
  }
  if(key==='뷰'&&unit!=='sq15')return;
  if(key==='프로파일'&&unit!=='sq12'||compact==='추가정보'&&unit!=='sq20')return;
  if(key==='열람'&&!/^sq(20|21)$/.test(unit)||key==='주체'&&/^sq(20|21)$/.test(unit))return;
  if(/^(기술적|관리적|물리적)$/.test(key)&&!/^\s*(?:보호|보안|안전조치|통제|대책|조치|관리적|기술적|물리적|[0-9,/(]|$)/.test(after))return;
  if(['역할','연산','SSD','DSD'].includes(key)&&unit!=='sq08')return;
  if(key==='MAC'){
   if(id==='sq19-6')return;
   const name=full||securityMacName(id,before,after);
   return securityIndex().entries.find(row=>!row.part&&row.full.get('MAC')===name);
  }
  if(key==='RA')return rows.find(r=>r.title===(unit==='sq18'?'상호 인정 약정':'등록 기관'));
  if(key==='FTP'&&id==='sq18-4')return;
  if(key==='AS'&&unit!=='sq07'||key==='SET'&&unit!=='sq15'&&unit!=='sq10')return;
  if(key==='CC'&&unit!=='sq18'&&unit!=='sq17')return;
  if(key==='CA'&&id==='sq04-3')return;
  if(['핫','미러','콜드'].includes(key)&&unit!=='sq16')return;
  if((key==='지배'||key==='격자')&&unit!=='sq08')return;
  const special=rows.find(r=>!r.part);
  if(special)return special;
 }
 return rows.find(r=>r.part===id)||rows.find(r=>r.part.startsWith(unit))||rows[0];
}
function securityMatches(str,id,full=''){
 const {pattern}=securityIndex(),seen=new Map(),links=[];
 pattern.lastIndex=0;
 let m;
 while((m=pattern.exec(str))){
  const word=m[0],start=m.index,end=pattern.lastIndex,prev=str[start-1]||'',next=str[end]||'';
  if((word==='정적'||word==='동적')&&next&&next!=='은'&&!/^[,，.。)]/.test(next))continue;
  if(/[a-zA-Z0-9]/.test(word[0])&&/[a-zA-Z0-9]/.test(prev)||/[a-zA-Z0-9]$/.test(word)&&/[a-zA-Z0-9]/.test(next))continue;
  if(/^[가-힣]/.test(word)&&/[가-힣]/.test(prev))continue;
  const after=str.slice(end,end+56);
  if(/[가-힣]$/.test(word)&&/[가-힣]/.test(next)&&!/^(은|는|이|가|을|를|와|과|의|에|로|으로|까지|만|도|인|다|라|일|임|하|해|된|할|한|냐|부터|처럼|마다|보다|조차|끼리|란|이나|나(?![가-힣])|든|없이|입니다|끼|상|용|형|별|들)/.test(after))continue;
  const row=securityLookup(word,id,false,str.slice(Math.max(0,start-56),start),after,full);
  // 같은 문장 속 같은 약어도 뜻이 다르면 각각 열 수 있어야 한다.
  if(!row||seen.get(word)===row)continue;
  seen.set(word,row);links.push({word,start,end,row});
 }
 return links;
}
// 컴퓨터일반은 이미 받은 단원 안에서만 본문에 링크를 붙인다.
// 다른 단원의 용어 자료는 사용자가 사전을 검색할 때 불러온다.
const GATE_STEPS={
 '기본 셋':['AND(논리곱)는 0과 1을 곱한 값이라 AB라고 써요. OR(논리합)은 A + B라고 쓰지만, 두 입력이 모두 1이어도 결과는 1이에요. NOT(부정)은 A′로 쓰고 0과 1을 바꿔요.'],
 'XOR':['두 입력이 다르면 1이에요. A ⊕ B = AB′ + A′B예요. 입력이 여러 개면 두 개씩 계산해요. 1 ⊕ 1 ⊕ 1 = 0 ⊕ 1 = 1이에요. 그래서 1이 홀수 개일 때만 1이 남아요.'],
 '범용 게이트':['NAND 한 종류만 여러 개 연결하면 NOT, AND, OR를 만들 수 있어요. 이 세 가지를 조합해 모든 논리식을 구현할 수 있어요. NOR도 마찬가지예요.'],
 'NAND로 만들기':['AND는 NAND의 결과를 다시 뒤집어서 만들어요. NAND가 두 개 필요해요. OR는 두 입력을 각각 뒤집은 뒤 NAND에 넣어요. (A′B′)′ = A + B이므로 세 개가 필요해요.'],
 '3상 게이트':['출력선 하나가 0, 1, Z 중 한 상태가 돼요. 여기서는 제어 입력 C가 1일 때 켜지는 3상 버퍼를 써요. 켜면 데이터 A가 그대로 나가고, 끄면 A가 무엇이든 Z가 돼요.','임피던스는 전류가 흐르기 어려운 정도예요. 고임피던스(Z)에서는 출력에 전류가 거의 흐르지 않아 다른 장치가 선의 전압을 정해요.']
};
const GATE_ENTRIES=[
 ['3상 게이트','3상태 게이트|Three-state gate|Tri-state gate','출력선 하나에 가능한 상태가 **0, 1, Z** 세 가지라서 3상이에요. 입력이 세 개라는 뜻이 아니에요. 두 장치가 선을 같이 쓰면 자기 차례가 아닌 장치는 Z로 물러나요.'],
 ['3상 버퍼','3상태 버퍼|3-상태 버퍼|Tri-state buffer','마이크 스위치처럼 동작해요. 제어 입력이 1일 때 켜지는 버퍼라면, 켜면 데이터 0이나 1이 그대로 나가고 끄면 Z가 돼요.'],
 ['임피던스','Impedance','전류의 흐름을 얼마나 방해하는지 나타내는 양이에요. 같은 전압이라면 임피던스가 클수록 전류가 적게 흘러요.'],
 ['고임피던스','높은 임피던스|하이 임피던스|High impedance|High-Z|고저항|Z','임피던스는 전류가 흐르기 어려운 정도예요. **고임피던스(Z)**에서는 전류가 거의 흐르지 않아 다른 장치가 선의 전압을 정할 수 있어요. 0은 낮은 전압을 내보내는 상태예요.'],
 ['제어 입력','Enable','마이크의 켜기 스위치에 해당해요. 데이터가 무엇인지와 별개로 그 데이터를 출력선에 내보낼지 결정해요.'],
 ['범용 게이트','유니버설 게이트|Universal gate','**한 개가 아니라 한 종류**예요. 같은 모양의 블록을 여러 개 쓰듯 NAND만으로도 NOT, AND, OR를 모두 만들 수 있어요. NOR만으로도 가능해요.'],
 ['AND','논리곱','A ∧ B 또는 AB로 써요. **0과 1의 곱셈**과 같아요. 스위치 두 개를 한 줄로 연결하면 둘 다 켜야 전등이 켜져요.'],
 ['OR','논리합','A + B로 써요. 초인종을 두 곳 중 어디서 눌러도 소리가 나요. 둘 다 눌러도 출력은 1이에요.'],
 ['NOT','인버터','A′로 써요. 0이면 1, 1이면 0으로 뒤집어요. 글자 위에 가로선을 그어도 같은 뜻이에요.'],
 ['XOR','배타적 논리합|배타적 OR','A ⊕ B로 써요. 두 값이 다르면 1이에요. 세 입력은 두 개씩 계산해 보세요. 1 ⊕ 1 = 0, 이어서 0 ⊕ 1 = 1이에요.'],
 ['NAND','부정 논리곱','(AB)′로 써요. AND를 계산한 뒤 한 번 뒤집어요. **모두 1일 때만 0**이에요. NAND 한 종류를 여러 개 연결해 다른 게이트도 만들 수 있어요.'],
 ['NOR','부정 논리합','(A + B)′로 써요. OR를 계산한 뒤 한 번 뒤집어요. **모두 0일 때만 1**이에요.'],
 ['XNOR','NXOR|배타적 논리합의 부정','(A ⊕ B)′로 써요. XOR의 최종 결과를 한 번 뒤집어요. 두 입력이 같으면 1이에요. 세 입력이 모두 1이면 XOR가 1이므로 XNOR는 0이에요.']
];
const COMPUTER_EXTRA_WORDS={
 'com-cg01':[
  ['cq01-8','이진 접두어','KiB|MiB|GiB|Kibibyte|Mebibyte|Gibibyte','한 상자에 1,024개씩 포장해요. 1 KiB는 1,024바이트, 1 MiB는 1,024 KiB예요.'],
  ['cq01-8','십진 접두어','kB|MB|GB|Kilobyte|Megabyte|Gigabyte','한 묶음이 1,000개예요. 1 kB는 1,000바이트, 1 MB는 1,000 kB예요.']
 ],
 'com-cg08':[
  ['cq08-3','스택','Stack','함수를 부를 때마다 새 메모지를 맨 위에 놓고, 함수가 끝나면 그 메모지를 치워요. 나중에 부른 함수부터 돌아와요.'],
  ['cq08-3','힙 메모리','힙|Heap','필요할 때 공간을 빌려 쓰는 창고예요. 함수가 끝난 뒤에도 빌린 공간이 남을 수 있어요.'],
  ['cq08-3','동적 할당','Dynamic allocation','프로그램 실행 중 필요한 크기를 정해 메모리를 확보하는 일이에요.']
 ],
 'com-cg20':[
  ['cq20-4','단방향','Simplex','라디오 방송처럼 한쪽에서만 보내요.'],
  ['cq20-4','반이중','Half-duplex','무전기처럼 양쪽 다 말할 수 있지만 한 번에 한쪽씩 번갈아 보내요.'],
  ['cq20-4','전이중','Full-duplex','전화처럼 양쪽이 동시에 말하고 들을 수 있어요.'],
  ['cq20-18','직렬 전송','Serial transmission','문 하나를 한 명씩 통과하듯 비트를 한 줄로 차례로 보내요.'],
  ['cq20-18','병렬 전송','Parallel transmission','문을 여러 개 열어 두듯 여러 선으로 비트를 동시에 보내요.'],
  ['cq20-18','비동기 전송','Asynchronous transmission','문자마다 시작과 끝을 표시해요. 문자를 보내는 간격은 일정하지 않아도 돼요.']
 ]
};
const computerLexicons=new WeakMap();
function computerIndex(rule){
 const box=BASICS.box(rule);
 if(!box)return;
 if(computerLexicons.has(box))return computerLexicons.get(box);
 const unit='comq-'+rule.slice(4),map=conceptUnitMap(unit);
 if(!map)return;
 const entries=[],labels=new Map(),aliases=new Map(),owners=new Map();
 for(const [id,p] of Object.entries(map.parts))for(const k of p.own)owners.set(k,id);
 function add(part,title,names,scene,term){
  const full=partNames(part,title),words=new Set([title,...names]);
  const key=wordKey([title,...names,term?.origin||'',...full.values()].join(' '));
  const row={part,title,names:words,scene,term,full,key,rule};
  entries.push(row);
  for(const name of words){
   const compact=name.replace(/\s/g,'');
   // 한 글자짜리 변수, 일반 수식어, 긴 질문은 검색과 표제어 버튼으로만 제공한다.
   if(compact.length<2&&!['Z','힙'].includes(name)||compact.length>26||!/^[-가-힣a-zA-Z0-9.+/]+$/.test(compact))continue;
   if(!aliases.has(compact))aliases.set(compact,row);
  }
  return row;
 }
 if(rule==='com-cg03'||rule==='com-cg07'){
  for(const [title,extra,scene] of GATE_ENTRIES){
   if(rule==='com-cg07'&&!['3상 버퍼','임피던스','고임피던스'].includes(title))continue;
   add(rule==='com-cg07'?'cq07-15':/^(AND|OR|XOR|NOT|XNOR)$/.test(title)?'cq03-1':'cq03-2',title,extra.split('|'),scene);
  }
 }
 for(const [part,title,extra,scene] of COMPUTER_EXTRA_WORDS[rule]||[])add(part,title,extra.split('|'),scene);
 for(const original of box.terms){
  const t=displayedTerm(original);
  const title=t.word,part=owners.get(t.id)||'rest:'+unit;
  let row=aliases.get(title.replace(/\s/g,''));
  if(!row?.scene){
   const names=[];
   if(!/^(처음부터 읽기|궁금한 점)/.test(title)){
    const plain=title.replace(/\([^()]*\)/g,'').trim();
    if(plain!==title&&!plain.includes(','))names.push(plain);
    if(plain.includes(','))for(const name of plain.split(/,\s*/)){
     if(/^[A-Z][A-Za-z0-9./-]+$/.test(name)||/^[가-힣0-9 ]{3,16}$/.test(name)&&!/(여럿인|언어 번역 프로그램|기억장치 설계|데이터 구조)$/.test(name))names.push(name);
    }
    for(const m of title.matchAll(/\(([A-Z][A-Za-z0-9./-]+)\)/g))names.push(m[1]);
   }
   row=add(part,title,names,null,t);
  }
  labels.set(t.id,row);
 }
 const source=[...aliases.keys()].sort((a,b)=>b.length-a.length).map(k=>{
  const escaped=k.replace(/[.+]/g,'\\$&');
  if(/^[가-힣0-9]{3,}$/.test(k))return [...k].join('[ \\t]*');
  const spaced=[...aliases.get(k).names].find(n=>n.includes(' ')&&n.replace(/\s/g,'')===k);
  return spaced?spaced.replace(/[.+]/g,'\\$&').replace(/ +/g,'[ \\t]*'):escaped;
 }).join('|');
 const index={entries,labels,aliases,pattern:new RegExp(source,'g')};
 computerLexicons.set(box,index);return index;
}
function computerMatches(str,index,id){
 const links=[],seen=new Set();
 for(const m of str.matchAll(index.pattern)){
  const word=m[0],start=m.index,end=start+word.length,key=word.replace(/\s/g,'');
  if(seen.has(key))continue;
  if(/[a-z0-9]/i.test(str[start-1]||'')||/[a-z0-9]/i.test(str[end]||''))continue;
  if(/^[가-힣]/.test(word)&&/[가-힣]/.test(str[start-1]||''))continue;
  if(/[가-힣]$/.test(word)&&/^[가-힣]/.test(str.slice(end))&&!/^(은|는|이|가|을|를|와|과|의|에|로|으로|도|만|인|다|라|일|임|하|해|한|부터|처럼|마다|보다|란|이나|들|형|상태)/.test(str.slice(end)))continue;
  if(key==='Z'&&id!=='cq03-2'&&!/임피던스|3-?상|출력/.test(str))continue;
  seen.add(key);links.push({word,start,end,row:index.aliases.get(key)});
 }
 return links;
}
function computerRule(id){
 const match=/^(?:cq|rest:comq-cg|comq-cg|cg)(\d\d)/.exec(id||'');
 return match?'com-cg'+match[1]:null;
}
function linkComputerWords(root,id,rule=computerRule(id)){
 if(!document.createTreeWalker||!rule)return;
 const index=computerIndex(rule);
 if(index)linkDictionaryWords(root,id,index);
}
function linkSecurityWords(root,id){linkDictionaryWords(root,id);}
function linkDictionaryWords(root,id,computer){
 if(!document.createTreeWalker)return;
 const {labels}=computer||securityIndex();
 const trigger=(word,row)=>{
  const b=btn(word,e=>{
   e.preventDefault();e.stopPropagation();
   if(computer)showWordDictionary(id,row,computer);
   else securityDictionary(id,row);
  },'security-word');
  b.type='button';b.setAttribute('aria-haspopup','dialog');
  b.title='비유로 이해하기 — '+row.title;
  return b;
 };
 for(const chip of root.querySelectorAll('.b-term .b-chip')){
  if(chip.querySelector('button'))continue;
  const rows=labels.get(chip.dataset.entry);
  let row=computer?labels.get(chip.dataset.term):rows?.find(r=>r.term===chip.dataset.term&&r.part.startsWith(id.slice(0,4)))||securityLookup(chip.textContent,id,true);
  if(computer&&row?.title!==chip.dataset.entry){
   // 기출 대입에는 다른 단원에서 빌려온 표제어도 있다. 단원마다 용어 번호가 겹친다.
   const source=Object.keys(BASICS.boxes).find(rule=>rule.startsWith('com-cg')&&BASICS.box(rule).terms.some(t=>t.id===chip.dataset.term&&t.word===chip.dataset.entry));
   row=source?computerIndex(source)?.labels.get(chip.dataset.term):null;
  }
  if(row)chip.replaceChildren(trigger(chip.textContent,row));
 }
 const walker=document.createTreeWalker(root,4),nodes=[];
 for(let node=walker.nextNode();node;node=walker.nextNode()){
  const p=node.parentElement;
  if(p.closest('button,a,input,textarea,select,code,pre,svg,.gate-lab summary,.part-names span,.course-source,.b-origin,.concept-nav,.status,.course-count,.word-guide'))continue;
  nodes.push(node);
 }
 for(const node of nodes){
  const str=node.data,output=[],full=node.parentElement.closest('.part-names b')?.nextElementSibling?.textContent;
  let end=0;
  for(const link of computer?computerMatches(str,computer,id):securityMatches(str,id,full)){
   if(link.start>end)output.push(str.slice(end,link.start));
   output.push(trigger(link.word,link.row));end=link.end;
  }
  if(output.length)node.replaceWith(...output,str.slice(end));
 }
}
function linkSecurityFeedback(root,cardId){
 if(!document.createTreeWalker)return;
 let part=PARTS.partOf(cardId);
 // 기출의 partOf는 강의 ID(sq08-4)가 아닌 단원 ID(is08)일 수도 있다.
 if(!/^sq\d/.test(part||'')&&cardId.includes('-security-')&&Content.applyBox(cardId)){
  const box=BASICS.box(Content.applyBox(cardId));
  if(box)part=conceptFor(box,BASICS.apply[cardId]?.use||[])?.id;
 }
 if(/^sq\d/.test(part||''))linkSecurityWords(root,part);
}
function linkComputerFeedback(root,cardId){
 if(!document.createTreeWalker)return;
 const part=PARTS.partOf(cardId);
 const rule=computerRule(part)||computerRule(cardId)||Content.applyBox(cardId);
 if(/^com-cg\d+$/.test(rule))linkComputerWords(root,part||cardId,rule);
}
function securityDictionary(id,selected){showWordDictionary(id,selected);}
function showWordDictionary(id,selected,computer){
 const {entries}=computer||securityIndex();
 const dialog=elem('dialog',undefined,'security-dict');
 securityDialog=dialog;
 const head=elem('div',undefined,'dict-head'),title=elem('strong',computer?'컴퓨터일반 개념 사전':'정보보호론 비유 사전');
 title.id='security-dict-title';dialog.setAttribute('aria-labelledby',title.id);
 const close=btn('닫기',()=>dialog.close(),'secondary');
 close.type='button';head.append(title,close);
 const input=elem('input');input.type='search';input.placeholder='개념이나 약어 검색  예) 임의적, DAC';
 if(computer)input.placeholder='전 단원 검색  예) 3상, 임피던스, NAND';
 input.setAttribute('aria-label','개념 이름이나 영문 약어 검색');
 const article=elem('section',undefined,'dict-reading'),results=elem('div',undefined,'dict-results');
 article.setAttribute('aria-live','polite');
 function read(row){
  const {part,title,scene,full}=row;
  article.replaceChildren(elem('h3',title.replace(/^(처음부터 읽기|궁금한 점):\s*/,'')));
  if(computer){
   if(full.size)article.append(partNameList(full));
   if(scene)article.append(basicsLines(scene));
   else article.append(...basicsTerm(row.term).slice(1));
   if(['3상 게이트','3상 버퍼','고임피던스'].includes(title))article.append(threeStateLab());
   if(['NAND','범용 게이트'].includes(title))article.append(nandLab());
   article.hidden=false;dialog.scrollTop=0;return;
  }
  const terms=new Map(full);
  if(!scene){
   const partStory=ACCESS_STORIES[part]?.sections||KERBEROS_STORIES[part];
   const text=partStory?partStory.flat().join(' '):SECURITY_ANALOGIES[part];
   for(const [key,value] of partNames(part,text))terms.set(key,value);
  }
  if(terms.size)article.append(partNameList(terms));
  if(scene)article.append(basicsLines(scene));
  else{
   article.append(elem('small','이 강의의 비유'));
   const story=ACCESS_STORIES[part]?.sections||KERBEROS_STORIES[part];
   if(story)for(const [h,text] of story)article.append(elem('h4',h),basicsLines(text));
   else article.append(basicsLines(SECURITY_ANALOGIES[part]));
  }
  article.hidden=false;dialog.scrollTop=0;
 }
 let allTerms;
 async function search(){
  const q=wordKey(input.value);
  results.replaceChildren();
  if(computer&&q&&!allTerms){
   const rules=conceptUnits('컴퓨터일반').map(u=>conceptUnitMap(u.id).box);
   results.append(elem('small','전체 단원 검색 중…'));
   try{
    await Content.load(Content.needBoxes(rules));
    allTerms=rules.flatMap(r=>computerIndex(r)?.entries||[]);
   }catch{
    if(q!==wordKey(input.value)||!dialog.open)return;
    results.replaceChildren(elem('small','전체 단원을 받지 못해 현재 단원에서만 찾아요.'));
   }
   if(q!==wordKey(input.value)||!dialog.open)return;
   if(allTerms)results.replaceChildren();
  }
  const rows=q?(allTerms||entries).filter(r=>r.key.includes(q)):entries.filter(r=>r.part===id);
  if(computer&&!q)rows.push(...entries.filter(r=>r.part!==id));
  const preferred=q&&(computer?entries.find(r=>wordKey(r.title)===q):securityLookup(/^[a-z0-9]+$/.test(q)?q.toUpperCase():q,id));
  const rank=r=>r===preferred?-1:Array.from(r.names).some(n=>wordKey(n)===q)?(r.part?1:0):r.part===id?2:r.part.startsWith(id.slice(0,4))?3:4;
  if(q)rows.sort((a,b)=>rank(a)-rank(b));
  const lessons=computer?[]:q?conceptItems('정보보호론').filter(x=>wordKey(x.title).includes(q)):[conceptItem(id)].filter(Boolean);
  const related=lessons.map(x=>({title:x.title,part:x.id,full:partNames(x.id,x.title)}));
  if(q)rows.push(...related);else rows.unshift(...related);
  results.append(elem('small',q?'검색 결과 '+rows.length+'개':computer?'이 단원의 개념':'이 파트의 개념'));
  if(!rows.length)results.append(elem('p','검색어를 줄이거나 다른 이름으로 찾아보세요.'));
  for(const row of rows){
   const b=btn(row.title,()=>{read(row);close.focus({preventScroll:true});},'dict-result');
   b.type='button';
   const code=[...row.full.keys()].filter(k=>!row.title.includes(k)).slice(0,2).join(', ');
   if(code)b.append(elem('small',code));
   if(computer&&q)b.append(elem('small',BASICS.box(row.rule).title));
   results.append(b);
  }
 }
 input.oninput=()=>{article.hidden=true;search();};
 dialog.onkeydown=e=>e.stopPropagation();
 dialog.onclick=e=>{if(e.target===dialog){
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 }};
 dialog.onclose=()=>{dialog.remove();if(securityDialog===dialog)securityDialog=null;};
 dialog.append(head,input,article,results);
 document.body.append(dialog);
 article.hidden=true;
 if(selected)read(selected);
 search();dialog.showModal();
 if(!selected)input.focus();
}
function securityExample(id){
 const access=ACCESS_STORIES[id],story=access?.sections||KERBEROS_STORIES[id],lines=SECURITY_DIAGRAMS[id];
 const example=elem('section',undefined,'security-example');
 example.append(elem('h3',access?.title||(story?'놀이공원에서 이해하는 커버로스':'비유로 이해하기')));
 if(story){
  for(const [heading,body] of story)example.append(elem('h4',heading),basicsLines(body));
 }else example.append(basicsLines(SECURITY_ANALOGIES[id]));
 if(lines){
  const flow=['sq06-6','sq07-7','sq10-2','sq10-7','sq15-1','sq16-7','sq16-8','sq17-2'].includes(id);
  const chart=elem('div',undefined,flow?'security-chart sequence':'security-chart');
  for(const line of lines){
   const [scene,term,meaning]=line.split('|'),row=elem('div');
   row.append(elem('span',scene),elem('b',term),elem('span',meaning));
   chart.append(row);
  }
  example.append(chart);
 }
 if(access){
  const [prompt,answer]=access.check,check=elem('details',undefined,'first-check access-check');
  check.append(elem('summary',prompt),basicsLines(answer));
  example.append(check);
 }
 const names=partNames(id,lessonText(example));
 if(names.size)example.append(partNameList(names));
 return example;
}
function securityGlossary(id,content){
 const names=partNames(id,lessonText(content));
 if(!names.size)return null;
 const words=elem('details',undefined,'first-check part-extra-names');
 words.append(elem('summary','영문 풀네임 '+names.size+'개 보기'),partNameList(names));
 return words;
}
const COMPUTER_EXAMPLES={
 "cq01-1":["계산기에서 2+3 누르기","입력~키보드로 2와 3을 보냄","처리~연산장치가 더함","출력~화면에 5를 표시","기억장치는 계산할 값과 결과를 잠시 붙들어 줍니다."],
 "cq01-2":["공유기 하나를 열어 보면","하드웨어~안테나와 회로판","펌웨어~기기 안에 저장된 제어 프로그램","응용 프로그램~휴대폰에서 여는 설정 앱","펌웨어도 프로그램이에요. 기기 자체를 움직이는 역할이 특징입니다."],
 "cq01-3":["사진을 한 장 인쇄하면","응용 소프트웨어~사진 앱이 인쇄를 요청","시스템 소프트웨어~운영체제와 드라이버가 프린터를 제어","같은 프린터를 문서 앱에서도 쓰는 건 제어 업무를 따로 맡겼기 때문이에요."],
 "cq01-4":["계산할 때 사람이 하는 일이 어떻게 줄었을까?","주판~사람이 알을 옮김","파스칼의 계산기~톱니가 자리올림을 처리","해석기관 설계~명령에 따라 여러 연산을 하도록 구상","자리올림 자동화와 명령을 바꿔 다른 문제를 푸는 능력을 구분하세요."],
 "cq01-5":["같은 전자 스위치를 더 작게 넣으려면","1세대~진공관","2세대~트랜지스터","3세대~집적회로","4세대~고밀도 집적회로와 마이크로프로세서","세대를 묻는 문제에서는 먼저 그 시대 기계의 핵심 부품을 찾아요."],
 "cq01-6":["온도를 어떻게 나타낼까?","아날로그~온도에 따라 연속으로 변하는 전압","디지털~측정값을 23.5처럼 숫자로 기록","혼합형~연속 신호를 받아 숫자로 바꿔 계산","기계 크기와 자료를 표현하는 방식은 서로 다른 분류 기준입니다."],
 "cq01-7":["전등 여덟 개로 보는 단위","전등 1개~꺼짐 0 또는 켜짐 1 → 1비트","전등 4개~1010 → 1니블","전등 8개~1010 1100 → 1바이트","전등 하나마다 두 가지 선택이 있어 8개면 2⁸ = 256가지예요."],
 "cq01-8":["저장 공간 2 KiB를 바이트로","1 KiB~2¹⁰ = 1,024바이트","2 KiB~2 × 1,024 = 2,048바이트","2 kB~2 × 1,000 = 2,000바이트","같은 숫자 2라도 1,024배 단위인지 1,000배 단위인지 먼저 확인합니다."],
 "cq01-9":["숫자 59를 한 자리씩 포장하기","숫자 5~0101","숫자 9~1001","숫자용 BCD~0101 1001","표준 BCD 문자 코드는 앞에 존 2비트가 더 있어 한 문자에 6비트를 씁니다."],
 "cq01-10":["숫자 5와 글자 ‘5’는 다릅니다","계산할 값 5~이진수 101","문자 ‘5’~ASCII 번호 53 → 0110101","문자 ‘6’~바로 다음 번호 54","숫자 문자들은 순서대로 놓여 있어 ‘5’의 코드에서 ‘0’의 코드 48을 빼면 5예요."],
 "cq01-11":["이름표 번호를 몇 개 만들 수 있을까?","6비트~2⁶ = 64가지","7비트~2⁷ = 128가지","8비트~2⁸ = 256가지","한 칸을 늘릴 때마다 기존 번호 앞에 0과 1을 붙일 수 있어 두 배가 됩니다."],
 "cq01-12":["화상 회의에 연결한 장치들","마이크~내 목소리가 컴퓨터로 들어감","스피커~상대 목소리가 컴퓨터에서 나옴","터치 화면~화면을 보여 주고 손가락 위치를 받음","방향은 컴퓨터를 기준으로 판단하세요. 포트는 장치가 연결되는 접점입니다."],
 "cq01-13":["같은 덧셈을 세 언어로 쓰면","고급 언어~합 = 가격 + 세금","어셈블리어~ADD처럼 사람이 읽을 수 있는 기호","기계어~처리기가 해석하는 비트 배열","어셈블러는 ADD 같은 기호를 해당 기계의 명령 비트로 바꿔요."],
 "cq01-14":["무인 주문기에서 커피 두 잔 주문","입력~수량 2를 누름","기억~가격 3,000원과 수량을 보관","연산~3,000 × 2 = 6,000","출력~결제 금액 표시","제어장치는 이 일들이 알맞은 순서로 진행되도록 각 장치에 신호를 보냅니다."],
 "cq02-1":["1011₂를 십진수로 읽기","자리의 무게~왼쪽부터 8, 4, 2, 1","적힌 숫자~1, 0, 1, 1","값을 더하면~8 + 0 + 2 + 1 = 11","십진수에서 왼쪽으로 한 칸 가면 10배, 이진수에서는 2배예요."],
 "cq02-2":["13을 둘씩 묶어 보기","13 ÷ 2~몫 6, 나머지 1","6 ÷ 2~몫 3, 나머지 0","3 ÷ 2~몫 1, 나머지 1","1 ÷ 2~몫 0, 나머지 1","첫 나머지가 맨 오른쪽 자리라서 아래부터 읽어요. 1101₂ = 8 + 4 + 1입니다."],
 "cq02-3":["10110.11₂를 두 방식으로 묶기","8진수용 3칸~010 110 . 110 → 26.6₈","16진수용 4칸~0001 0110 . 1100 → 16.C₁₆","소수점에서 바깥쪽으로 묶어요. 모자라는 칸은 정수 왼쪽과 소수 오른쪽에 0을 채웁니다."],
 "cq02-4":["10₁₆과 17₈ 중 어느 쪽이 클까?","10₁₆~1 × 16 + 0 = 16","17₈~1 × 8 + 7 = 15","십진수로 단위를 맞추면 10₁₆이 1만큼 더 큽니다."],
 "cq02-5":["두 자리 37을 기준으로 본 보수","9의 보수~99 − 37 = 62","10의 보수~100 − 37 = 63","37 + 63 = 100입니다. 바로 다음 자리로 넘어가게 채우는 수가 10의 보수예요."],
 "cq02-6":["네 칸에서 7 − 3을 더하기로","3을 반전~0011 → 1100","1 더하기~1100 + 1 = 1101","7과 더하기~0111 + 1101 = 1 0100","네 칸을 벗어난 맨 앞 1을 버리면 0100, 즉 4가 남습니다."],
 "cq02-7":["같은 −3을 네 칸에 담기","부호와 절댓값~1과 011을 붙여 1011","1의 보수~+3인 0011을 뒤집어 1100","2의 보수~1100에 1을 더해 1101","같은 비트도 표현 방식에 따라 읽는 값이 달라져요."],
 "cq02-8":["1101은 왜 −3일까?","부호 확인~4비트 2의 보수에서 맨 앞 1은 음수","크기 찾기~1101 → 뒤집어 0010 → 1을 더해 0011","검산~−8 + 4 + 0 + 1 = −3","맨 왼쪽 자리의 무게를 −8로 놓아도 같은 답이 나옵니다."],
 "cq02-9":["네 칸에서 여덟 칸으로 늘리기","부호 없음~1101 = 13 → 00001101","2의 보수~1101 = −3 → 11111101","앞에 붙이는 비트가 다른 이유는 원래 값을 유지해야 하기 때문이에요."],
 "cq02-10":["0.625를 이진 소수로 바꾸기","0.625 × 2~1.25 → 1을 적고 0.25만 남김","0.25 × 2~0.5 → 0을 적고 0.5를 남김","0.5 × 2~1.0 → 1을 적고 끝","위부터 읽은 0.101₂는 1/2 + 1/8 = 0.625입니다."],
 "cq02-11":["101.1₂의 소수점 옮기기","원래 값~101.1₂ = 5.5","왼쪽 두 칸~1.011₂로 줄어듦","크기 복원~1.011₂ × 2²","소수점을 왼쪽으로 옮겨 값이 1/4이 됐으니 4를 곱해 보상해요."],
 "cq02-12":["음수 지수를 양수 번호표로","실제 지수~−3","약속한 기준값~127","저장할 값~−3 + 127 = 124","읽을 때는 거꾸로 124에서 127을 빼요. 문제에서 정한 기준값을 사용합니다."],
 "cq02-13":["단정도로 5.5를 저장하면","정규화~101.1₂ = 1.011₂ × 2²","부호와 지수~양수 0, 2 + 127 = 129 → 10000001","소수 부분~011 뒤에 0을 20개 채움","정규화한 수의 맨 앞 1은 이미 아는 값이라 23칸에는 소수점 뒤만 적어요."],
 "cq02-14":["4비트에서 7 + 1이 왜 음수로 보일까?","계산~0111 + 0001 = 1000","해석~2의 보수에서 1000은 −8","범위~표현 가능한 최대는 +7","실제 답 +8이 범위 밖이라 부호가 뒤집혔어요. 이것이 오버플로입니다."],
 "cq02-15":["13개씩 11상자면 몇 개일까요?","상자 수~1011을 오른쪽부터 읽으면 1상자, 2상자, 8상자를 골라요. 4의 자리는 0이니까 건너뛰어요.","과자 수~1상자에 13개, 2상자에 26개, 8상자에 104개예요.","세로셈에서 각 자리마다 따로 계산한 값이 부분곱이에요. 모두 더하면 13 + 26 + 0 + 104 = 143개예요."],
 "cq02-16":["부동소수점 덧셈에서 단위 맞추기","첫 수~1.1₂ × 2³ = 12","둘째 수~1.0₂ × 2² = 0.1₂ × 2³ = 4","더한 값~10.0₂ × 2³ = 1.0₂ × 2⁴ = 16","만원과 천원을 한 단위로 맞추듯 작은 쪽의 지수를 큰 쪽에 맞춘 뒤 더합니다."],
 "cq02-17":["1010에서 오른쪽 두 자리 바꾸기","두 칸 지우기~1010 AND 1100 = 1000","새 값 01 넣기~1000 OR 0001 = 1001","AND의 0이 지우개, OR의 1이 켜는 스위치 역할을 합니다."],
 "cq02-18":["두 답안에서 다른 칸만 찾기","첫 답안~1011","둘째 답안~1001","XOR 결과~0010","오른쪽에서 두 번째만 달라요. 그 칸만 1인 0010으로 첫 답안을 다시 XOR하면 둘째 답안이 됩니다."],
 "cq02-19":["오른쪽으로 한 칸","처음~0001~1100","산술~0000~1110","논리~0000~0110","순환~1000~0110","0001의 끝자리 1은 산술과 논리 이동에서는 사라져요. 순환할 때만 맨 앞으로 돌아와요."],
 "cq03-1":["1 ⊕ 1 ⊕ 1을 두 개씩 계산하기","먼저~1 ⊕ 1 = 0 (같아요)","이어서~0 ⊕ 1 = 1 (달라요)","3입력 XOR의 결과는 1이에요. XNOR는 마지막 결과만 한 번 뒤집어 0이에요."],
 "cq03-2":["두 장치가 전선 하나를 같이 쓸 때","장치 A~1을 내보내요.","장치 B~Z로 물러나요. 전선에는 A의 1이 남아요.","B가 0을 내보내면 A의 1과 충돌해요. 그래서 차례를 기다리는 장치는 Z로 둬요."],
 "cq03-3":["같은 스위치를 두 번 검사하면","A가 0~0 AND 0 = 0","A가 1~1 AND 1 = 1","입력이 어느 쪽이든 A AND A의 결과는 A입니다."],
 "cq03-4":["AB + AB′를 줄이기","A 묶기~A(B + B′)","괄호 계산~B와 그 반대 중 하나는 항상 1","결과~A × 1 = A","B를 바꿔도 출력이 같으니 회로에서 빼도 됩니다."],
 "cq03-5":["스위치를 눌러 진리표 확인하기","A만 켜짐~AB′","B만 켜짐~A′B","두 최소항 중 하나라도 1이면 전등이 켜져요."],
 "cq03-6":["진리표에서 카르노 맵으로","1 0 1 0","F = B′"],
 "cq03-7":["맵에서 1 두 칸을 묶으면","첫 칸~A=1, B=0 → AB′","옆 칸~A=1, B=1 → AB","두 칸을 묶을 때 변하는 B는 빠지고 공통인 A만 남습니다."],
 "cq03-8":["전등 켜고 끄기","켜기~1~0~1 켜짐","손 떼기~0~0~1 유지","끄기~0~1~0 꺼짐","손 떼기~0~0~0 유지","두 번의 **손 떼기**를 비교해 보세요. 둘 다 S = 0, R = 0인데 한 번은 켜져 있고 한 번은 꺼져 있어요. **00은 직전 값을 그대로 두라는 뜻**이에요."],
 "cq03-9":["현재 값 Q가 1이라면","D=0~다음 신호에 0을 복사","T=1~현재 값을 반전해 0","J=K=0~그대로 1 유지","입력과 현재 상태를 함께 적고 다음 클록에서 바뀔 값을 읽습니다."],
 "cq03-10":["현관등과 엘리베이터","조합 회로~지금 스위치 두 개의 상태로 결정","순차 회로~같은 3층 버튼도 현재 층에 따라 위나 아래로 이동","이전 상태를 기억해야 하는지가 갈림길입니다."],
 "cq03-11":["이진수 1 + 1 + 1","반가산기~먼저 1 + 1 = 10₂","전가산기~아랫자리의 올림 1도 더하면 11₂","현재 자리에는 1을 적고 다음 자리에 1을 넘깁니다."],
 "cq03-12":["한 덧셈기로 5 − 2 계산","뺄 값 0010~비트 반전 → 1101","첫 올림 1~0101 + 1101 + 1 = 1 0011","맨 앞 올림을 버리면 0011입니다. 반전과 첫 올림이 합쳐져 2의 보수를 만들어요."],
 "cq03-13":["1011에 짝수 패리티 붙이기","현재 1의 개수~세 개라 홀수","추가 비트~1을 붙여 10111","이제 1이 네 개입니다. 한 비트가 바뀌면 짝수 약속이 깨져요."],
 "cq03-14":["버튼 네 개와 번호 두 자리","인코더~0번부터 3번 중 2번만 누름 → 10₂","디코더~10₂ 입력 → 2번 선만 켜짐","여럿 중 하나를 번호로 줄이는 방향과 번호를 다시 펼치는 방향이 반대입니다."],
 "cq03-15":["마이크 네 개와 스피커 한 개","선택기~4개 마이크 중 1개를 스피커로","분배기~1개 마이크를 4개 방 중 한 곳으로","0번부터 3번까지 지정하려면 선택선 두 개면 됩니다."],
 "cq03-16":["네 칸 기억장치에 1, 0, 1 넣기","처음~0000","왼쪽 이동 후 1~0001","다음 0~0010","다음 1~0101","기존 값은 한 칸씩 왼쪽으로 가고 새 값은 오른쪽 끝에 들어옵니다."],
 "cq03-17":["세 자리 이진 계수기","시작~000 → 001 → 010 → 011","이어 세면~100 → 101 → 110 → 111","여덟 번째 신호에 000으로 돌아옵니다. 0부터 7까지 여덟 상태예요."],
 "cq04-1":["처리기 안에서 3과 5를 더하기","레지스터~두 값을 잠시 보관","내부 버스~값을 연산장치로 운반","연산장치~3 + 5 = 8","제어장치가 어느 길을 열고 어떤 계산을 할지 지시합니다."],
 "cq04-2":["같은 두 입력에 다른 연산 신호","입력~0011과 0001","덧셈 선택~0100","AND 선택~0001","입력은 그대로인데 연산을 고르는 신호가 달라 결과가 바뀝니다."],
 "cq04-3":["4비트에서 1111 + 0001","실제 합~1 0000","저장된 네 칸~0000이므로 Z=1","밖으로 나온 1~올림 C=1","부호 있게 읽으면 −1 + 1 = 0이라 부호 오버플로는 없습니다."],
 "cq04-4":["책을 읽는 처리기","PC~다음에 읽을 쪽 번호","IR~지금 펼친 명령 내용","MAR과 MBR~가져올 주소와 그 주소에서 받은 자료","주소와 내용을 따로 적으면 어느 레지스터인지 보입니다."],
 "cq04-5":["레시피 한 문장 실행","인출~다음 조리 지시를 읽기","해독~‘설탕을 더하라’는 뜻 확인","실행~실제로 설탕을 넣기","제어장치는 각 단계에 필요한 장치에 신호를 보냅니다."],
 "cq04-6":["2 GHz로 10억 명령 실행","한 명령~평균 3클록","총 클록~10억 × 3 = 30억","시간~30억 ÷ 초당 20억 = 1.5초","시계가 빠르더라도 명령당 몇 번 뛰어야 하는지 함께 봅니다."],
 "cq04-7":["주소 100의 4바이트 명령","인출~100번지의 명령을 읽음","다음 주소~100 + 4 = 104","실행~분기하면 PC를 목적지로 변경","순서대로 갈 때의 다음 주소와 실제 이동한 주소를 구분합니다."],
 "cq04-8":["기호 명령을 실행하기까지","소스~ADD R1, R2","어셈블러~해당 기계의 비트 명령으로 변환","처리기~변환된 명령을 읽고 덧셈","사람은 기호를 읽고 기계는 정해진 비트 패턴을 해석합니다."],
 "cq04-9":["함수 호출 뒤 돌아갈 곳","호출~100번에서 500번으로 이동","복귀 주소~다음 명령 104번을 따로 보관","복귀~함수를 마치고 104번으로 이동","돌아올 주소를 챙기는 점이 단순 점프와 다릅니다."],
 "cq04-10":["A와 B를 더해 결과를 둘 곳","3주소~C ← A + B","2주소~A ← A + B","1주소~누산기 ← 누산기 + B","0주소~스택 위 두 값을 꺼내 더하고 다시 넣음","주소가 줄어들수록 미리 정해 둔 저장 장소가 더 많은 일을 합니다."],
 "cq04-11":["16비트 명령어를 칸으로 나누면","연산 32종~2⁵ = 32이므로 5비트","레지스터 8개 중 하나~3비트","남는 주소 칸~16 − 5 − 3 = 8비트","주소에 8칸을 배정하면 0부터 255까지 구별합니다."],
 "cq04-12":["식재료를 준비해 더하는 방법","RISC식 예~가져오기 → 더하기 → 저장","CISC식 예~메모리 값을 직접 다루는 복합 명령 사용","한 명령에 맡기는 일의 범위가 다릅니다. 명령 개수만으로 실행 속도를 단정할 수 없어요."],
 "cq04-13":["명령에 20이라고 적혔다면","즉시~20 자체를 사용","직접~20번지의 값 80을 사용","간접~20번지에서 주소 80을 얻고 80번지를 다시 읽음","20이 값인지, 주소인지, 주소가 든 곳인지 구분합니다."],
 "cq04-14":["명령의 변위가 +12라면","기준 레지스터 100~100 + 12 = 112","상대 방식에서 다음 PC가 204~204 + 12 = 216","같은 12라도 어느 위치에서 출발하는지가 달라요."],
 "cq04-15":["명령 한 개 가져오기","주소 전달~MAR ← PC","메모리 읽기~MBR ← 메모리[MAR]","명령 보관~IR ← MBR","‘명령을 읽는다’는 큰 일을 내부에서 값 하나씩 옮기는 동작으로 풀었습니다."],
 "cq04-16":["자동문을 제어하는 두 방법","하드와이어드~센서와 동작을 회로로 바로 연결","마이크로프로그램~내부 지시표를 차례로 읽어 신호 발생","제어 순서를 바꿀 때 회로를 고칠지 지시표를 고칠지 생각하세요."],
 "cq04-17":["작은 지시표를 읽는 순서","주소 레지스터~읽을 지시표 번호 7 보관","제어 기억장치~7번의 마이크로 명령을 내보냄","다음 주소 결정~순서대로 8 또는 조건에 따른 다른 번호","일반 프로그램 속 명령 하나를 더 작은 제어 동작으로 실행합니다."],
 "cq04-18":["8가지 동작 중 하나 고르기","수평형(직접 표시)~전등 8개 중 해당 등을 켬","수직형(번호 표시)~3비트로 번호를 보내 해독","직접 표시하면 폭이 넓어지고 번호로 줄이면 해독 단계가 필요합니다."],
 "cq04-19":["10초 걸리는 일의 60%를 세 배 빠르게","그대로 남는 일~10 × 0.4 = 4초","개선한 일~6 ÷ 3 = 2초","전체 시간~4 + 2 = 6초","전체 속도 향상은 10 ÷ 6 ≈ 1.67배입니다. 빨라지지 않는 4초를 빼먹지 마세요."],
 "cq05-1":["세탁과 건조를 겹치면","첫 시간~빨래 A 세탁","둘째 시간~A 건조와 B 세탁","셋째 시간~B 건조","한 묶음은 여전히 두 시간이지만 두 묶음을 네 시간 대신 세 시간에 끝냈어요."],
 "cq05-2":["명령 하나가 지나는 다섯 역","앞부분~명령 인출 → 해독","중간~연산 또는 주소 계산","뒷부분~필요한 메모리 접근 → 결과 기록","한 명령이 해독 단계에 있을 때 다음 명령은 인출 단계에 들어갈 수 있어요."],
 "cq05-3":["공장에서 줄이 멈춘 세 이유","구조 문제~두 작업자가 한 기계를 동시에 원함","데이터 문제~앞 공정 결과가 안 나옴","제어 문제~어느 공정으로 갈지 아직 모름","기계 추가, 결과 전달, 다음 경로 예측이 각각 어떤 원인을 줄이는지 연결해 보세요."],
 "cq05-4":["4단계로 명령 6개 처리","첫 명령 완료~4클록 필요","남은 5개~이상적이면 한 클록마다 하나씩 완료","합계~4 + 5 = 9클록","겹치지 않으면 4 × 6 = 24클록입니다. 처음 채우는 시간을 반드시 포함합니다."],
 "cq05-5":["한 줄을 빠르게 할까, 여러 줄을 열까?","파이프라인~주문과 조리를 겹침","슈퍼스칼라~같은 순간에 여러 주문을 다른 조리대로 보냄","단계를 겹치는 것과 한 번에 여러 명령을 발행하는 것은 함께 쓸 수 있습니다."],
 "cq05-6":["같은 지시를 여러 사람에게","SIMD~학생 전원이 각자 다른 수에 2를 곱함","MIMD~한 팀은 합계, 다른 팀은 정렬","학생 수보다 서로 다른 명령 흐름과 데이터 흐름을 세세요."],
 "cq05-7":["작업자 둘이 자료를 공유하면","공유 메모리~한 칠판을 함께 읽고 씀","분산 메모리~자기 공책에 쓰고 서로 메시지를 보냄","공유 칠판은 동시에 고치지 않도록 순서를 맞춰야 해요."],
 "cq05-8":["쇼핑몰 서버 두 대를 묶는 이유","부하 분산~고객 100명을 두 서버에 나눔","장애 대비~한 대가 멈추면 다른 서버가 인계","평소 일을 나누려는지 고장에도 계속 운영하려는지 구분합니다."],
 "cq05-9":["컴퓨터가 더 필요해졌다면","클러스터~한 센터의 장비를 긴밀하게 묶음","그리드~여러 연구소의 여유 장비를 연결","클라우드~필요한 기간만 자원을 빌림","장비가 어디에 있고 누가 운영하며 어떻게 이용하는지 보면 구분됩니다."],
 "cq06-1":["녹음의 30분 지점을 찾을 때","테이프~앞에서부터 감아 이동","메모리~주소로 원하는 위치를 지정","찾아가는 데 걸리는 시간과 찾은 뒤 초당 읽는 양은 따로 봅니다."],
 "cq06-2":["요리사와 재료 보관 장소","손에 든 재료~레지스터","바로 앞 조리대~캐시","냉장고와 창고~주기억장치와 보조기억장치","가까운 곳은 빠르지만 작아서 자주 쓰는 재료만 둬요."],
 "cq06-3":["25번지에 적힌 90 읽기","MAR~주소 25를 넣음","읽기 신호~25번 칸을 선택","MBR~꺼낸 값 90을 받음","주소는 사물함 번호, 데이터는 안에 든 물건입니다."],
 "cq06-4":["빈칸 100, 500, 200에 180 넣기","최초 적합~처음 맞는 500","최적 적합~20만 남기는 200","최악 적합~가장 큰 500","가장 먼저 만난 칸과 낭비가 가장 작은 칸이 다를 수 있어요."],
 "cq06-5":["1,024칸에 한 칸당 8비트","주소선~2¹⁰ = 1,024 → 10개","데이터선~한 번에 8비트 → 8개","총용량~1,024 × 8비트 = 1 KiB","사물함의 개수와 한 칸의 폭을 구분하세요."],
 "cq06-6":["메모한 내용을 유지하려면","SRAM~전원이 있는 동안 회로 상태를 유지","DRAM~새는 물통처럼 주기적으로 다시 채움","새로 고침은 DRAM에 필요합니다. 둘 다 전원을 끄면 내용이 사라져요."],
 "cq06-7":["4K × 8 칩의 내부","위치 수~4 × 1,024 = 4,096","위치 번호~2¹² = 4,096 → 주소 12비트","한 위치의 폭~8비트","행과 열 주소를 나눠 같은 핀으로 보내면 주소 비트 수와 핀 수가 달라질 수 있어요."],
 "cq06-8":["기기를 끄고도 남는 안내문","PROM~처음 한 번 기록","EPROM~자외선으로 지운 뒤 다시 기록","EEPROM~전기적으로 지워 다시 기록","기억 내용을 무엇으로 지우는지부터 보세요."],
 "cq06-9":["플래시의 두 쓰임","NOR~기기의 실행 코드를 바로 읽을 때","NAND~사진과 영상을 대량 저장할 때","플래시는 연필처럼 한 글자씩 지우지 않고 여러 칸을 블록 단위로 지워요."],
 "cq06-10":["1K × 4 칩으로 4K × 8 만들기","폭 맞추기~8 ÷ 4 = 2개 나란히","깊이 맞추기~4K ÷ 1K = 4묶음","칩 합계~2 × 4 = 8개","같은 주소에서 둘을 함께 읽고 상위 주소로 네 묶음 중 하나를 고릅니다."],
 "cq06-11":["책상에 지금 읽는 책 두기","시간 지역성~방금 읽은 쪽을 다시 봄","공간 지역성~바로 다음 쪽을 이어 읽음","최근에 쓴 자료와 이웃 자료를 가까이 두면 서가에 갈 일이 줄어요."],
 "cq06-12":["캐시 1 ns, 실패하면 추가 50 ns","100회 중 90회 적중~기본 1 ns는 매번 지불","나머지 10회~10 × 50 = 500 ns 추가","평균~(100 + 500) ÷ 100 = 6 ns","문제의 50이 추가 시간인지 실패 때의 전체 시간인지 먼저 확인합니다."],
 "cq06-13":["64바이트씩 가져오는 4 KiB 캐시","저장 공간~4 × 1,024 = 4,096바이트","블록 수~4,096 ÷ 64 = 64개","블록 크기를 두 배로 하면 이웃 자료는 더 가져오지만 들어가는 블록 수는 절반입니다."],
 "cq06-14":["16비트 바이트 주소를 직접 사상하면","블록 16바이트~안쪽 위치 4비트","캐시 64칸~칸 번호 6비트","태그~16 − 4 − 6 = 6비트","주소는 왼쪽부터 태그 6칸, 인덱스 6칸, 블록 안 위치 4칸입니다."],
 "cq06-15":["두 칸에 A, B, A, C 순으로 요청","C 직전~A가 먼저 왔고 방금 다시 쓰임","FIFO~먼저 들어온 A를 뺌","LRU~마지막 사용이 더 오래된 B를 뺌","들어온 시각과 마지막 사용 시각이 다릅니다."],
 "cq06-16":["책상 메모와 원본 장부","즉시 쓰기~고칠 때마다 원본도 수정","나중 쓰기~메모에 변경 표시 후 내보낼 때 원본 반영","나중 쓰기에서는 원본과 달라졌는지 표시할 비트가 필요합니다."],
 "cq06-17":["두 단계 캐시 접근 비용","1차~항상 1 ns","2차~10%가 추가 5 ns","주기억장치~그중 20%가 추가 100 ns","평균은 1 + 0.1 × (5 + 0.2 × 100) = 3.5 ns입니다. 끝까지 가는 비율은 2%예요."],
 "cq06-18":["요리법과 재료를 어디에 둘까?","분리 캐시~명령용 선반과 데이터용 선반을 분리","통합 캐시~두 종류가 한 공간을 나눠 씀","분리하면 동시에 꺼내기 좋고 통합하면 한쪽의 남는 자리를 활용할 수 있어요."],
 "cq06-19":["두 계산대가 같은 재고를 볼 때","처음~양쪽 캐시에 재고 5개","한 곳에서 판매~첫 계산대만 4개로 수정","일관성 유지~다른 쪽의 옛 값 5를 무효화하거나 갱신","다른 계산대가 계속 5라고 믿지 않게 만드는 게 핵심입니다."],
 "cq07-1":["전원을 켜면 어디서 읽을까?","펌웨어~장치를 준비하고 시작할 곳을 찾음","부트로더~저장장치의 운영체제를 메모리로 불러옴","운영체제~필요한 서비스를 시작","전원이 꺼져도 남는 저장장치와 실행 중 쓰는 메모리를 구분합니다."],
 "cq07-2":["같은 디스크 두 개로 자료 저장","RAID 0~A와 B를 서로 다른 디스크에 분산","RAID 1~두 디스크에 각각 A와 B를 똑같이 저장","분산만 하면 한쪽이 고장 났을 때 잃은 부분을 복원할 사본이 없어요."],
 "cq07-3":["세 칸 중 한 칸이 사라지면","자료~1010과 1100","패리티~1010 XOR 1100 = 0110","첫 자료 복구~0110 XOR 1100 = 1010","같은 값을 두 번 XOR하면 원래 값으로 돌아옵니다."],
 "cq07-4":["2 TB 디스크 네 개","전체~4 × 2 = 8 TB","RAID 5~한 개 분량 제외 → 6 TB","RAID 6~두 개 분량 제외 → 4 TB","검사 정보가 여러 디스크에 흩어져도 전체에서 차지하는 용량을 합쳐 셉니다."],
 "cq07-5":["1 TB 네 개로 RAID 10 만들기","복제~두 개씩 짝지어 각각 1 TB","분산~두 쌍에 자료를 나눠 기록","사용 용량~1 + 1 = 2 TB","네 개 모두 쓰지만 각 자료를 두 벌로 보관합니다."],
 "cq07-6":["SSD에서 사진을 지우면","운영체제~TRIM으로 불필요해진 영역을 알림","제어기~유효한 자료를 모으고 블록을 정리","마모 분산~특정 블록만 반복 사용하지 않게 함","삭제 통지와 실제 블록 정리는 서로 다른 작업입니다."],
 "cq07-7":["빠른 컴퓨터와 느린 프린터","처리기~인쇄 데이터를 보냄","입출력 모듈~잠시 담아 상태와 속도를 맞춤","프린터~준비된 만큼 인쇄","중간 완충 공간 덕분에 한 글자마다 처리기가 기다릴 필요가 줄어요."],
 "cq07-8":["프린터에 명령을 보낼 주소","메모리 사상~메모리 주소 중 일부를 장치에 배정","분리형~장치 전용 주소와 입출력 명령을 사용","주소록을 함께 쓰는지 따로 쓰는지 보세요."],
 "cq07-9":["택배를 건네는 두 방법","스트로브~보내는 쪽이 준비 신호를 보냄","핸드셰이크~받는 쪽도 확인 신호를 돌려줌","고개를 끄덕이는 답을 받는지에 주목하세요."],
 "cq07-10":["인쇄가 끝났는지 확인하려면","폴링~처리기가 자꾸 물어봄","인터럽트~장치가 끝났다고 부름","DMA~전송은 전담 장치가 맡고 완료를 알림","누가 기다리고 누가 실제 자료를 옮기는지 구분합니다."],
 "cq07-11":["책을 읽다가 초인종이 울리면","중단~읽던 위치와 상태를 보관","처리~현관에 다녀옴","복귀~책갈피를 펴고 이어 읽음","처리기가 원래 일을 이어가려면 복귀 주소와 필요한 상태가 남아 있어야 해요."],
 "cq07-12":["여러 장치 중 누가 불렀을까?","폴링~차례로 직접 물어봄","데이지 체인~연결 순서대로 승인 신호 전달","벡터~어느 처리 루틴을 쓸지 알려 주는 번호","요청자의 우선순위를 정하는 일과 처리 위치를 찾는 일을 나눠 봅니다."],
 "cq07-13":["파일 4 KiB 옮기기","처리기~시작 주소, 방향, 크기를 설정","DMA 제어기~장치와 메모리 사이를 직접 전송","완료~처리기에 결과를 알림","처리기는 일을 지시하지만 매 바이트를 직접 나르지 않아요."],
 "cq07-14":["배송을 전담 부서에 맡기면","처리기~입출력 작업을 요청","채널 또는 입출력 프로세서~명령에 따라 장치 제어와 전송 수행","작업 목록을 따라 여러 단계를 스스로 관리할 수 있어요."],
 "cq07-15":["버스로 12번지에 7 쓰기","주소 버스~12번지를 지정","데이터 버스~값 7을 운반","제어 버스~쓰기 동작을 알림","어디에, 무엇을, 어떻게 하는지 세 갈래입니다."],
 "cq07-16":["64비트 버스가 초당 1억 번 전송","한 번에~64 ÷ 8 = 8바이트","초당~8 × 1억 = 8억 바이트","십진 단위~800 MB/s","매번 자료가 실린다는 가정의 최대치입니다. 대기 시간이 있으면 실제 전송량은 줄어요."],
 "cq07-17":["세탁기 안의 작은 컴퓨터","입력~수위 센서가 물 높이를 보고","판단~설정한 높이에 도달했는지 비교","출력~급수 밸브를 닫음","기기 속에서 정해진 일을 맡아 움직이는 임베디드 시스템이에요."],
 "cq08-1":["일을 언제 처리할까?","일괄 처리~밤에 급여 1,000건을 모아 계산","시분할~여러 사용자가 짧게 번갈아 실행","실시간~정해진 시간 안에 자동차 제동 신호 처리","실시간 시스템에서는 마감 시간을 맞추는 것까지 정답의 일부입니다."],
 "cq08-2":["편집기를 두 번 실행하면","디스크~설치한 프로그램 한 벌","실행 중~각각 별도 프로세스로 열면 두 실행 상태가 생김","악보 한 장으로 두 사람이 따로 연주할 수 있는 것과 같아요."],
 "cq08-3":["함수 하나를 실행할 때","코드~실행할 명령","데이터~전역 변수와 정적 변수","스택~함수의 지역 변수와 복귀 정보","힙~실행 중 동적으로 확보한 공간","변수가 언제 생기고 언제 사라질지를 함께 생각하세요."],
 "cq08-4":["프린터 응답을 기다리는 작업","실행 → 대기~출력을 요청하고 기다림","대기 → 준비~출력 완료 신호 도착","준비 → 실행~처리기를 배정받음","기다리던 일이 끝나도 처리기를 받아야 다시 실행할 수 있습니다."],
 "cq08-5":["책상을 한 명씩 번갈아 쓰면","A 중단~책 위치와 메모를 A의 PCB에 보관","B 시작~B의 PCB에서 이전 상태 복원","문맥 교환 중에는 자리를 정리하느라 본래 일이 진행되지 않아요."],
 "cq08-6":["문서 편집과 자동 저장","함께 쓰는 것~같은 문서 데이터와 코드, 힙","따로 갖는 것~각 스레드의 스택, 레지스터, 다음 명령 위치","같은 원고를 읽어도 작업자가 각자 자기 책갈피를 갖습니다."],
 "cq08-7":["음악을 틀면서 목록 내리기","재생 스레드~소리를 계속 내보냄","화면 스레드~스크롤을 처리","제어 블록~각 스레드가 어디까지 실행했는지 기록","일을 나눠 두면 한쪽의 대기 때문에 모든 동작이 멎는 일을 줄일 수 있어요."],
 "cq08-8":["자식 프로세스가 끝나면","종료~실행을 마치고 종료 정보를 남김","대기 전~부모가 결과를 아직 회수하지 않으면 좀비 상태","회수~부모가 종료 정보를 받아 감","종료한 자식의 흔적과 계속 실행 중인 고아 프로세스를 구별하세요."],
 "cq08-9":["준비된 작업이 메모리 밖으로 나가면","준비~처리기만 받으면 실행 가능","준비 중단~잠시 밖으로 내보내 실행할 수 없음","재개~메모리로 돌아와 다시 준비","우선순위가 높아도 중단 상태이면 먼저 재개해야 합니다."],
 "cq08-10":["fork를 한 번 호출하면","호출 전~프로세스 한 개","부모 쪽 반환값~새 자식의 번호","자식 쪽 반환값~0","성공하면 두 프로세스가 호출 직후부터 이어갑니다. 0은 자식 자신의 번호가 아니에요."],
 "cq08-11":["두 프로그램이 소식을 주고받기","파이프~한쪽에서 쓴 내용을 다른 쪽이 읽음","메시지 큐~쪽지를 줄 세워 전달","공유 메모리~같은 칠판에 쓰고 읽음","공유 칠판은 동시에 덮어쓰지 않도록 순서를 맞춰야 합니다."],
 "cq08-12":["유닉스에서 파일 목록 보기","사용자~셸에 명령을 입력","셸~명령을 해석하고 프로그램 실행","커널~파일 시스템 접근과 장치 사용을 관리","셸은 주문받는 창구이고 커널은 실제 자원을 관리합니다."],
 "cq08-13":["일기.txt를 찾는 길","디렉터리~이름을 아이노드 번호 42와 연결","아이노드 42~권한, 크기, 자료 위치를 보관","데이터 블록~실제 일기 내용","파일 이름과 파일의 관리 정보가 서로 다른 곳에 있어요."],
 "cq08-14":["사진 앱에서 카메라 쓰기","앱~촬영 기능 요청","프레임워크~앱이 쓸 공통 기능 제공","하위 계층~드라이버를 통해 장치와 통신","안드로이드의 바탕에는 하드웨어와 자원을 관리하는 리눅스 커널이 있습니다."],
 "cq09-1":["두 작업이 서로 기다리면","A~프린터를 잡고 스캐너를 기다림","B~스캐너를 잡고 프린터를 기다림","둘 다 가진 자원을 놓지 않으면 기다려도 끝나지 않아요."],
 "cq09-2":["교착 상태가 생길 수 있는 네 조건","상호배제~열쇠는 한 명만 사용","점유와 대기~하나를 쥐고 다른 것을 기다림","비선점~강제로 뺏을 수 없음","순환 대기~A는 B를, B는 A를 기다림","네 조건 중 하나라도 성립하지 않게 만들면 교착을 예방할 수 있어요."],
 "cq09-3":["좁은 길에서 차들이 마주칠 때","예방~아예 일방통행으로 만듦","회피~빠져나갈 수 있을 때만 진입 허용","탐지와 복구~막힌 뒤 한 대를 뒤로 물림","막히기 전과 후, 규칙을 정할 때와 요청이 올 때를 구별하세요."],
 "cq09-4":["공구를 빌리는 순서를 정하면","규칙~드릴 먼저, 망치는 나중","A가 드릴 사용 중~B는 드릴부터 기다림","B가 망치를 먼저 쥐지 못하므로 서로의 공구를 기다리는 고리가 끊깁니다."],
 "cq09-5":["남은 자원이 두 개일 때","A~하나를 갖고 두 개 더 필요","B~세 개가 더 필요해 대기","A 먼저 완료~남은 두 개를 주면 세 개 반납","반납된 세 개로 B도 끝나요. A 다음 B가 안전 순서입니다."],
 "cq09-6":["교착 상태를 발견했다면","작업 종료~한 작업을 멈춰 자원을 되찾음","자원 회수~가능한 작업을 이전 상태로 돌리고 자원을 넘김","어느 작업의 진행분을 잃을지 복구 비용까지 비교합니다."],
 "cq09-7":["긴 작업 뒤에 짧은 일이 계속 오면","선점~실행 중인 일을 잠시 멈출 수 있음","기아~한 일이 계속 밀려 차례가 안 옴","선점은 빼앗을 수 있는지, 기아는 오래 기다려도 기회가 없는지 묻습니다."],
 "cq09-8":["시작과 동시에 A(6초), B(2초)가 도착","A부터 처리~대기 0초와 6초 → 평균 3초","짧은 B부터~대기 0초와 2초 → 평균 1초","두 작업의 총 실행 시간은 8초로 같아도 대기 시간이 달라집니다."],
 "cq09-9":["응급환자가 계속 들어오는 병원","우선순위~응급환자를 먼저 진료","기아~일반 환자가 끝없이 밀림","에이징~오래 기다린 환자의 우선순위를 높임","처음에 낮은 순위라도 결국 기회를 얻도록 만듭니다."],
 "cq09-10":["시간 할당량 2초, A 5초와 B 3초","0초부터~A 실행 2초 → 3초 남음","2초부터~B 실행 2초 → 1초 남음","나머지~A 2초 → B 1초 → A 1초","교체 비용을 빼면 8초에 끝납니다. 할당량이 작을수록 교체는 잦아져요."],
 "cq09-11":["대기 줄이 세 개라면","다단계 큐~배정받은 줄에서 계속 기다림","다단계 피드백 큐~시간을 다 쓴 작업을 다른 줄로 옮길 수 있음","줄이 몇 개인지보다 줄 사이를 옮길 수 있는지 확인하세요."],
 "cq09-12":["오래 기다린 A와 마감이 가까운 B","A의 응답률~(대기 6 + 실행 2) ÷ 2 = 4","B의 응답률~(대기 1 + 실행 1) ÷ 1 = 2","HRN은 A, B의 마감이 더 빠르다면 EDF는 B를 먼저 골라요."],
 "cq09-13":["B가 1초에 도착했을 때","실행 순서~0 ─ A ─ 4 ─ B ─ 7","B의 반환 시간~완료 7 − 도착 1 = 6초","B의 대기 시간~반환 6 − 실행 3 = 3초","도착부터 끝까지 잰 뒤 실제로 일한 시간을 빼면 기다린 시간이 남습니다."],
 "cq09-14":["열쇠가 두 개 있는 방","처음~사용 가능 2개","두 명이 들어감~각각 하나씩 가져가 0개","한 명이 나옴~열쇠를 돌려줘 다음 사람이 입장","가져가는 연산이 wait, 돌려주는 연산이 signal입니다."],
 "cq09-15":["잔액 100원에 두 사람이 10원씩 입금","둘 다 읽음~A도 100, B도 100","각각 계산~둘 다 110을 기록","결과~120이어야 하는데 110만 남음","읽고 더하고 쓰는 중간에 다른 작업이 끼어든 결과예요."],
 "cq09-16":["화장실 문 하나를 공유할 때","상호배제~동시에 한 명만 사용","진행~비었고 대기자가 있다면 다음 사람 결정","한정 대기~새치기로 무한히 밀리지 않아야 함","문을 잠그는 기능만으로 공정한 순서까지 보장되지는 않습니다."],
 "cq10-1":["10 KiB를 4 KiB씩 나누기","앞 두 페이지~4 + 4 = 8 KiB","마지막 페이지~2 KiB 사용, 2 KiB 남음","페이지 세 개를 배정받고 마지막 페이지 안에서 낭비한 2 KiB가 내부 단편화입니다."],
 "cq10-2":["페이지 크기 1,024, 논리 주소 2,100","페이지 번호~2,100 ÷ 1,024의 몫 2","페이지 안 위치~나머지 52","2번 페이지가 5번 프레임이라면~5 × 1,024 + 52 = 5,172","건물은 달라져도 방 번호 52는 그대로예요."],
 "cq10-3":["두 단계 주소록","첫 번호~어느 분권을 펼칠지 결정","둘째 번호~그 안에서 프레임 번호 찾기","마지막 위치~프레임 안의 원하는 바이트","사용하지 않는 구역의 하위 주소록을 만들지 않아도 됩니다."],
 "cq10-4":["주소 쪽지함 TLB가 있다면","적중~쪽지함 10 ns + 자료 100 ns = 110 ns","실패~쪽지함 10 + 페이지표 100 + 자료 100 = 210 ns","적중률 90%라면 0.9 × 110 + 0.1 × 210 = 120 ns예요. 페이지 부재는 없다고 봅니다."],
 "cq10-5":["두 앱이 같은 글꼴을 읽으면","앱 A~가상 페이지 2 → 프레임 7","앱 B~가상 페이지 8 → 프레임 7","한 벌만 보관하고 읽기만 허용하면 어느 앱도 원본을 마음대로 바꾸지 못합니다."],
 "cq10-6":["시작 주소 1,000, 길이 200인 구역","위치 150~200보다 작음 → 1,150","위치 200~범위를 벗어나 거절","0부터 세므로 마지막 유효한 위치는 199예요. 범위 확인 뒤 더합니다."],
 "cq10-7":["책상보다 큰 책 읽기","디스크~전체 책을 보관","메모리~지금 읽는 페이지만 올려 둠","주소 변환~책의 쪽수로 책상 위 위치를 찾음","프로그램의 모든 페이지가 동시에 올라와 있을 필요는 없어요."],
 "cq10-8":["필요한 쪽이 책상에 없다면","요청~페이지표에서 메모리에 없음 확인","가져오기~운영체제가 빈 프레임을 마련해 읽음","재시도~페이지표를 고치고 멈췄던 명령을 다시 실행","유효한 주소라도 아직 올라오지 않았다면 페이지 부재가 납니다."],
 "cq10-9":["두 칸에 A와 B가 있는데 C가 필요해요","빈칸 없음~내보낼 페이지를 선택","변경된 페이지~필요하면 저장장치에 먼저 기록","새 페이지~C를 올리고 대응표 수정","칸이 많아도 FIFO에서는 부재가 오히려 늘어나는 예외가 있어요."],
 "cq10-10":["빈 프레임 두 개에 A B A C A 요청","FIFO~부재, 부재, 적중, 부재, 부재 → 4회","LRU~부재, 부재, 적중, 부재, 적중 → 3회","C가 올 때 FIFO는 먼저 온 A를, LRU는 최근에 안 쓴 B를 내보냅니다."],
 "cq10-11":["자주 본 책과 방금 본 책","LFU~누적 이용 횟수가 가장 적은 책 선택","2차 기회~참조 표시가 있으면 지우고 이번에는 넘김","예전에 많이 본 기록과 최근 한 번이라도 봤다는 표시는 다릅니다."],
 "cq10-12":["한꺼번에 네 쪽이 필요한데 두 칸뿐이라면","요청~A → B → C → D 반복","결과~읽자마자 밀려나 다시 가져옴","해결~필요한 칸을 늘리거나 동시 작업을 줄임","계산보다 페이지를 옮기는 데 더 많은 시간을 쓰는 상태가 스래싱입니다."],
 "cq10-13":["디스크에서 파일 하나 읽기","탐색~헤드를 트랙까지 옮기는 데 5 ms","회전 대기~원하는 부분이 올 때까지 3 ms","전송~자료를 읽는 데 1 ms","다른 지연을 제외한 접근 시간은 5 + 3 + 1 = 9 ms입니다."],
 "cq10-14":["헤드 50, 요청 80 → 40 → 60","도착순~50 → 80 → 40 → 60, 이동 90","가까운 순~동률이면 낮은 쪽부터 50 → 40 → 60 → 80, 이동 50","각 이동 거리의 절댓값을 합하세요. 마지막 위치 차이만 재면 안 됩니다."],
 "cq10-15":["분당 7,200바퀴 도는 원판","초당 회전~7,200 ÷ 60 = 120회","한 바퀴~1,000 ms ÷ 120 ≈ 8.33 ms","평균 대기~절반인 약 4.17 ms","도착한 순간 원하는 위치가 무작위라고 보면 평균 반 바퀴를 기다립니다."],
 "cq10-16":["학생 번호 42의 기록 찾기","순차~첫 기록부터 차례로 검사","직접~위치를 계산해 바로 접근","색인~번호표에서 기록의 위치를 찾아 이동","책을 처음부터 읽는지, 쪽수를 아는지, 색인을 거치는지 비교하세요."],
 "cq11-1":["C 소스가 실행되기까지","전처리~헤더와 매크로 반영","번역과 조립~소스 → 어셈블리 → 목적 파일","링크~다른 목적 파일과 필요한 함수를 연결","목적 파일의 외부 함수 이름에 실제 연결 대상을 찾아 주는 단계가 링크입니다."],
 "cq11-2":["세 앱이 같은 도구를 쓴다면","정적 링크~각 실행 파일에 필요한 도구 코드를 넣음","동적 링크~실행 시 공유 라이브러리와 연결","실행 파일은 작아질 수 있지만 실행 환경에 맞는 라이브러리가 필요해요."],
 "cq11-3":["외국어 연극을 준비하면","컴파일~미리 대본 전체를 번역","인터프리트~진행하며 내용을 해석","혼합 방식~중간 코드로 바꾼 뒤 가상 머신에서 실행","번역 시점과 중간 산출물을 구분하세요."],
 "cq11-4":["수량을 담을 상자 만들기","선언~int count → 정수 이름을 정함","초기화~int count = 3 → 처음부터 3을 넣음","대입~count = 5 → 나중에 5로 바꿈","초기화는 변수를 만들면서 처음 값을 주는 일입니다."],
 "cq11-5":["C에서 이름과 크기 확인","이름~sum2는 가능, 2sum은 숫자로 시작해 불가","크기~sizeof(char)는 1, sizeof(int)는 구현에 따라 다름","문제에 int가 4바이트라고 주어지면 int 세 개는 12바이트로 계산해요."],
 "cq11-6":["같은 이름 x가 두 개라면","함수 밖~전역 x = 10","함수 안~지역 x = 3을 선언하고 출력 → 3","함수를 나온 뒤~전역 x는 여전히 10","가까운 범위의 이름이 바깥 이름을 잠시 가립니다."],
 "cq11-7":["함수를 두 번 부를 때","자동 변수~매번 0으로 시작해 1, 1 출력","정적 지역 변수~처음만 0으로 시작해 1, 2 출력","둘 다 함수 안에서만 이름을 쓰지만 값이 살아 있는 기간이 달라요."],
 "cq11-8":["파일을 읽다가 예외가 나면","try~파일을 읽다가 오류 발생","catch~일치하는 예외 처리","finally~열어 둔 자원 정리","정상 처리와 예외 처리에 공통으로 필요한 일을 마지막에 둡니다."],
 "cq11-9":["같은 급여 계산을 표현하는 방법","절차 중심~기본급을 읽고 수당을 더하는 순서","객체 중심~직원 객체가 자신의 급여를 계산","함수 중심~입력 목록을 새 급여 목록으로 변환","문법 기호보다 프로그램을 어떤 단위로 구성했는지 살펴요."],
 "cq11-10":["괄호 짝을 기억하려면","유한 오토마타~한정된 상태 사이를 이동","푸시다운 오토마타~여는 괄호를 스택에 쌓고 닫을 때 꺼냄","중첩 깊이가 계속 커지면 계속 쌓을 기억 공간이 필요합니다."],
 "cq11-11":["성적표 출력 절차 그리기","순차~점수를 입력","선택~60 이상이면 합격, 아니면 불합격","반복~다음 학생이 있으면 되풀이","나씨–슈나이더만 도표에서는 각 동작을 사각형 안에 나눠 넣습니다."],
 "cq12-1":["2 + 3 × 4는 어디부터 계산할까?","곱셈 먼저~3 × 4 = 12","이후 덧셈~2 + 12 = 14","괄호를 붙인 (2 + 3) × 4는 먼저 5를 만들어 20이 됩니다."],
 "cq12-2":["처음 x가 3일 때 한 번씩 따로 실행","y = x++~3을 y에 넣고 x는 4가 됨","y = ++x~x를 먼저 4로 올리고 y에도 4를 넣음","두 경우 모두 끝난 뒤 x는 4입니다. 차이는 y에 어떤 값이 들어갔느냐예요."],
 "cq12-3":["6과 3을 AND로 묶으면","논리 연산~6 && 3 → 둘 다 0이 아니므로 1","비트 연산~0110 & 0011 → 0010, 즉 2","참과 거짓을 한 번 판단할지, 같은 위치의 비트를 하나씩 비교할지 구분하세요."],
 "cq12-4":["if 안에 if가 있을 때","코드~if (a) if (b) x = 1; else x = 2;","a가 참이고 b가 거짓~안쪽 else가 실행돼 x는 2","a가 거짓~안쪽 전체를 건너뛰어 x는 그대로","중괄호가 없으면 else는 가장 가까운 짝 없는 if와 연결됩니다."],
 "cq12-5":["i가 1부터 3까지일 때 합계 구하기","처음~sum = 0","i가 1, 2, 3~0 + 1 = 1 → 1 + 2 = 3 → 3 + 3 = 6","i가 4~i ≤ 3이 거짓이므로 종료","마지막 조건 검사까지 세면 검사는 네 번, 덧셈은 세 번입니다."],
 "cq12-6":["1, 2, 3을 출력하다 2를 만나면","continue~2만 건너뛰어 1, 3 출력","break~반복을 끝내 1만 출력","중첩 반복에서는 break가 들어 있는 가장 안쪽 반복부터 끝납니다."],
 "cq12-7":["int a[4] = {7, 8}의 내용","인덱스~0, 1, 2, 3","저장값~7, 8, 0, 0","두 번째 원소는 a[1]입니다. 일부만 초기화했으므로 남은 칸은 0으로 채워져요."],
 "cq12-8":["같은 서랍과 이름표","공용체~한 공간을 여러 멤버가 겹쳐 사용","열거형~enum { RED, BLUE } → RED는 0, BLUE는 1","공용체는 저장 공간, 열거형은 정수에 붙이는 이름에 주목하세요."],
 "cq12-9":["C에서 A 한 글자를 저장하면","문자 배열 초기화~char s[] = \"A\"","첫 칸~s[0]에 문자 A","다음 칸~s[1]에 종료 문자 값 0","읽는 글자는 하나지만 배열 크기는 두 칸입니다."],
 "cq12-10":["정수 7을 네 자리 폭에 출력","%4d~앞에 공백 세 개와 7","%04d~0007","%-4d~7 뒤에 공백 세 개","폭은 최소 공간이에요. 12345를 %4d로 찍어도 마지막 숫자가 사라지지 않습니다."],
 "cq13-1":["변수 x가 100번지에 있고 값이 7이라면","&x~변수의 주소 100","p = &x~포인터 p에 100을 저장","*p = 9~100번지에 9를 써서 x도 9","주소가 적힌 쪽지를 고치는 일과 그 주소의 물건을 바꾸는 일은 달라요."],
 "cq13-2":["정수 한 개가 4바이트라면","p가 a[0]을 가리킴~주소 100","p + 1~a[1]의 주소 104","*(p + 2)~주소 108에 있는 a[2]의 값","포인터에 1을 더하면 가리키는 자료형 하나만큼 이동합니다."],
 "cq13-3":["함수에서 x를 9로 바꾸려면","숫자 3 전달~복사본을 고쳐도 원래 x는 3","주소 &x 전달~받은 포인터로 원래 칸을 고치면 x는 9","C는 주소도 값으로 복사합니다. 복사한 주소가 같은 칸을 가리키는 거예요."],
 "cq13-4":["f(n) = n × f(n−1), f(1) = 1","내려갈 때~f(3) → f(2) → f(1)","멈추는 곳~f(1)은 1을 돌려줌","돌아올 때~f(2) = 2 × 1, f(3) = 3 × 2","답은 6입니다. 호출을 시작한 순서와 계산을 끝내는 순서가 반대예요."],
 "cq13-5":["하노이 탑 원판 세 장 옮기기","위 두 장 먼저~보조 기둥으로 3번 이동","가장 큰 한 장~목적지로 1번 이동","위 두 장 다시~목적지로 3번 이동","3 + 1 + 3 = 7번입니다. 작은 문제를 앞뒤로 두 번 푸는 구조예요."],
 "cq13-6":["실행 중 정수 세 칸을 빌리면","할당~malloc(3 * sizeof(int))로 공간 요청","사용~성공한 경우에만 0, 1, 2번 칸 접근","반납~free(p) 이후에는 그 공간을 쓰지 않음","빌린 방의 열쇠가 손에 남아 있어도 반납한 뒤에는 사용할 수 없습니다."],
 "cq14-1":["같은 결제 버튼을 카드와 현금에 연결","인터페이스~결제한다는 공통 동작을 약속","구현 클래스~카드는 승인 요청, 현금은 받은 금액 확인","호출하는 쪽은 같은 결제 동작을 요청하지만 처리 방법은 구현체가 결정합니다."],
 "cq14-2":["서로 다른 패키지의 일반 클래스라면","public~외부에서도 접근 가능","지정자 없음~같은 패키지까지만 접근","private~선언한 클래스 내부에서 사용","protected는 같은 패키지 외에 다른 패키지의 하위 클래스에도 조건에 맞는 접근을 허용합니다."],
 "cq14-3":["학생 번호와 학교 이름","인스턴스 필드~학생마다 별도의 번호","static~학생 객체들이 학교 이름 한 칸을 공유","final~한 번 정한 변수에 새 값을 대입할 수 없음","공유 여부와 다시 대입할 수 있는지는 별개의 질문입니다."],
 "cq14-4":["Animal a = new Dog()로 만들면","선언 타입~Animal에서 호출 가능한 메소드 확인","실제 객체~Dog가 재정의한 울음소리 메소드 실행","같은 이름에 매개변수가 다른 오버로딩은 컴파일할 때 어떤 메소드를 부를지 고릅니다."],
 "cq14-5":["자식 객체 하나를 만드는 순서","호출~자식 생성자가 부모 생성자를 부름","부모~기본 상태를 먼저 초기화","자식~이어 자식 고유 상태를 초기화","단순한 생성자 본문에 출력문이 하나씩 있다면 부모 문장이 먼저 나와요."],
 "cq14-6":["도형의 넓이를 구하는 설계","추상 클래스~모든 도형에 넓이 계산을 요구","사각형~가로 × 세로","삼각형~가로 × 높이 ÷ 2","공통 틀은 있지만 도형마다 다른 계산식은 구체적인 클래스에서 채웁니다."],
 "cq14-7":["같은 설계로 계좌 두 개 열기","클래스~잔액과 입금 기능을 정한 설계도","객체 A~잔액 3만 원","객체 B~잔액 7만 원","A에만 1만 원을 입금하면 A는 4만 원, B는 그대로 7만 원입니다."],
 "cq14-8":["자동차와 엔진은 어떤 관계일까?","상속~전기차는 자동차의 한 종류","포함~자동차는 엔진이나 모터를 가짐","‘한 종류다’가 자연스러운지, ‘가지고 있다’가 자연스러운지 문장으로 읽어 보세요."],
 "cq15-1":["시작 100, 원소 4바이트인 배열","a[0]~주소 100","a[3]~100 + 3 × 4 = 112","한 행이 5칸인 2차원 배열의 [2][3]~(2 × 5 + 3) × 4 + 100 = 152","0부터 번호를 매기는 행 우선 배치입니다. 앞선 두 행의 열 칸부터 건너뛰어요."],
 "cq15-2":["A와 B 사이에 X 끼우기","배열~A B C → B와 C를 뒤로 밀어 A X B C","연결 리스트~A → X → B → C로 연결 변경","연결 리스트도 삽입할 위치를 모르면 먼저 찾아가야 합니다."],
 "cq15-3":["A → B 사이에 X 넣기","먼저~X의 다음을 B에 연결","이어서~A의 다음을 X로 변경","결과~A → X → B","X를 삭제할 때는 A가 다시 B를 가리키게 하면 됩니다."],
 "cq15-4":["마지막 노드에서 다음으로 가면","원형~A → B → C → A","이중 연결~A ↔ B ↔ C","원형은 끝에서 처음으로, 이중 연결은 현재 위치에서 앞뒤로 갈 수 있어요."],
 "cq15-5":["접시 A, B, C 차례로 쌓기","push 세 번~바닥 A → B → C 맨 위","pop 한 번~C를 꺼내고 B가 맨 위","가장 나중에 올린 C가 먼저 나옵니다. 뒤로 가기도 최근 위치부터 되돌아가요."],
 "cq15-6":["스택에 7을 추가할 때","배열 방식~맨 위 위치를 한 칸 올려 7 저장","연결 방식~7 노드가 기존 맨 위를 가리키게 한 뒤 꼭대기 변경","꼭대기 한 곳에서 넣고 뺀다는 규칙은 같습니다."],
 "cq15-7":["후위식 8 3 − 2 × 따라가기","8, 3 읽기~스택 아래부터 [8, 3]","− 읽기~3부터 꺼내고 8을 꺼내 8 − 3 = 5","2와 × 읽기~[5, 2] → 5 × 2 = 10","먼저 꺼낸 3이 뺄셈의 오른쪽 수입니다. 순서를 바꾸면 답이 달라져요."],
 "cq15-8":["A + B × C의 세 표기","중위~A + (B × C)","전위~+ A × B C","후위~A B C × +","곱셈 묶음을 하나의 덩어리로 보고 바깥 덧셈 기호를 맨 앞이나 맨 뒤에 둡니다."],
 "cq15-9":["매표소에 A, B, C가 도착","뒤로 입장~앞 A → B → C 뒤","앞에서 처리~A가 나가고 B → C","먼저 온 사람이 먼저 나갑니다. 프린터 대기열도 같은 순서로 처리할 수 있어요."],
 "cq15-10":["길이 5인 원형 큐에서 한 칸 비우기","현재~front = 1, rear = 4","한 개 넣기~rear = (4 + 1) mod 5 = 0","다음 위치~(0 + 1) mod 5 = 1, front와 같음","마지막에서 0으로 돌아갑니다. 이제 네 칸이 차서 더 넣을 수 없어요."],
 "cq15-11":["A와 B가 줄을 서 있을 때","보통 큐~C를 뒤에 넣고 A부터 꺼냄","덱~C를 앞이나 뒤에 넣고 어느 끝에서도 꺼냄","연결 구조는 구현 방법이고, 어느 끝을 쓸 수 있는지는 동작 규칙입니다."],
 "cq16-1":["컵라면 조리법을 알고리즘으로","입력~면과 뜨거운 물","명확한 지시~표시선까지 붓고 3분 기다림","출력~완성된 면","‘적당히 기다린다’보다 종료 시점이 분명해야 누구나 같은 과정을 밟습니다."],
 "cq16-2":["자료가 10개에서 20개로 늘면","한 번씩 읽기~10회 → 20회","모든 순서쌍 확인~100회 → 400회","입력이 두 배일 때 일이 두 배인지 네 배인지로 선형과 제곱 증가를 구분해요."],
 "cq16-3":["A 아래 B와 C, B 아래 D가 있다면","루트~맨 위 A","잎~자식이 없는 C와 D","높이~A → B → D의 간선 2개","루트 깊이를 0으로 정한 예입니다. 층수를 세면 3층이에요."],
 "cq16-4":["루트가 배열 1번인 이진 트리","부모 3번~왼쪽 6번, 오른쪽 7번","자식 7번~7 ÷ 2의 몫 3이 부모","링크 방식은 번호를 계산하는 대신 각 노드가 자식의 위치를 직접 가리켜요."],
 "cq16-5":["A의 왼쪽 B, 오른쪽 C","전위~A → B → C","중위~B → A → C","후위~B → C → A","왼쪽 B가 오른쪽 C보다 먼저라는 점은 같고 루트 A의 방문 순서만 달라요."],
 "cq16-6":["루트 8, 왼쪽 자식 3에 5 넣기","8과 비교~5가 작아 왼쪽","3과 비교~5가 커서 오른쪽","빈자리~3의 오른쪽에 5 삽입","따라간 비교 경로가 다음에 5를 검색할 때의 길입니다."],
 "cq16-7":["양쪽에 자식이 있는 8 지우기","오른쪽 부분 트리~12 아래 왼쪽 자식 10","후계자 선택~오른쪽에서 가장 작은 10","교체~8 자리에 10을 놓고 원래의 10 삭제","다음으로 큰 값을 쓰면 왼쪽은 작고 오른쪽은 큰 순서가 유지됩니다."],
 "cq16-8":["최대 힙 [9, 7, 8, 2] 읽기","첫 값~루트 9가 최댓값","자식~7과 8은 둘 다 9 이하","정렬 시작~9를 맨 뒤로 보내고 남은 힙 복구","형제끼리는 7, 8처럼 오름차순이어도 돼요. 부모와 자식만 비교합니다."],
 "cq16-9":["최대 힙 [9, 5, 7]에 8 추가","끝에 붙임~[9, 5, 7, 8]","부모 5와 비교~8이 더 커서 교환","다음 부모 9~9가 더 커서 [9, 8, 7, 5]에서 정지","삭제는 루트를 꺼내고 맨 끝 값을 올린 뒤 큰 자식 방향으로 내려보냅니다."],
 "cq16-10":["[3, 1, 2]를 오름차순으로","선택~최솟값 1을 찾아 맨 앞으로","삽입~정렬된 [1, 3] 사이에 2 삽입","버블~3과 1, 이어서 3과 2를 바꿔 3을 끝으로","셸 정렬은 떨어진 원소끼리 먼저 삽입 정렬하고 마지막에는 간격을 1로 줄입니다."],
 "cq16-11":["31, 12, 21을 분류하는 기준","합병~[12, 31]과 [21]의 작은 앞값부터 합침","퀵~기준 21보다 작은 12와 큰 31을 양쪽으로","기수~일의 자리순 31, 21, 12 → 십의 자리순 12, 21, 31","기수 정렬에서 같은 자리값끼리는 이전 순서를 유지합니다."],
 "cq16-12":["점수가 같은 민지와 수아","입력~민지 80, 지훈 70, 수아 80","안정 정렬~지훈 70, 민지 80, 수아 80","동점 두 사람의 원래 순서를 보장하는 게 안정성입니다. 실행 속도와 별도로 봅니다."],
 "cq16-13":["도시 세 곳을 도로로 연결","정점~서울, 대전, 부산","간선~서울–대전, 대전–부산","가중치~도로마다 표시한 거리","일방통행이면 화살표를 붙여 갈 수 있는 방향도 표시합니다."],
 "cq16-14":["A와 B, A와 C만 연결","인접 행렬~A행의 A B C 칸은 0 1 1","인접 리스트~A의 이웃은 [B, C]","연결이 드물어도 행렬은 모든 쌍의 칸을 마련하지만 목록은 이웃만 적어요."],
 "cq16-15":["A의 이웃 B와 C, B의 이웃 D","깊이 우선~A → B → D → C","너비 우선~A → B → C → D","B부터 방문한다고 정했어요. 깊이는 안쪽으로, 너비는 같은 거리의 이웃부터 봅니다."],
 "cq16-16":["세 마을의 통신선 설치비","후보~AB 1, BC 2, AC 5","선택~AB와 BC로 세 마을 연결","비용~1 + 2 = 3","이미 모두 이어져서 AC를 더하면 고리와 추가 비용만 생깁니다."],
 "cq16-17":["사물함 10개에 번호 27 넣기","규칙~번호를 10으로 나눈 나머지","계산~27 mod 10 = 7","보관~7번 칸","원래 번호 전체를 순서대로 찾지 않고 계산으로 먼저 갈 칸을 정합니다."],
 "cq16-18":["27과 37이 모두 7번 칸이라면","체이닝~7번 칸에 27 → 37을 함께 연결","선형 조사~7번이 차면 다음 빈칸 8번에 보관","같은 칸에 모아 두는지 표 안의 다른 빈칸을 찾는지 보세요."],
 "cq16-19":["30, 20, 10 순서로 넣은 AVL 트리","처음~30의 왼쪽 20, 그 왼쪽 10","문제~30에서 왼쪽 높이가 2만큼 큼","오른쪽 회전~20이 루트, 왼쪽 10과 오른쪽 30","가운데 값이 올라와 검색 순서는 유지되고 높이 차이는 줄어요."],
 "cq16-20":["[4, 9, 2, 7]에서 2 찾기","차례대로~4 아님 → 9 아님 → 2 발견","비교 횟수~세 번째에서 멈춰 3회","없는 값 8을 찾으면 네 개를 모두 봐야 합니다. 정렬되지 않은 목록이기 때문이에요."],
 "cq17-1":["영상 통화 한 번을 일곱 층으로","윗층 7, 6, 5~앱 사용, 표현 변환, 대화 관리","가운데 4~양 끝의 프로그램 사이 전달","아래 3, 2, 1~경로, 이웃 전달, 물리 신호","보낼 때 아래로 내려가고 받을 때 위로 올라옵니다."],
 "cq17-2":["편지 위에 봉투를 겹쳐 씌우면","전송 계층~데이터 앞에 포트 등 추가","네트워크 계층~앞에 IP 주소 등 추가","데이터링크 계층~앞에 헤더, 뒤에 검사 정보 추가","받는 쪽은 바깥 포장부터 차례로 벗겨요."],
 "cq17-3":["파일을 보내는 역할 분담","표현 계층~형식을 바꾸거나 압축","세션 계층~대화 진행과 동기점 관리","전송 계층~양 끝 프로그램에 전달","네트워크 계층은 목적지까지 갈 경로를 고릅니다. 무엇을 결정하는지 먼저 보세요."],
 "cq17-4":["두 사람이 무전기를 쓴다면","구문~호출명 다음에 내용을 말함","의미~‘수신’은 들었다는 뜻","타이밍~상대가 끝낸 뒤 응답","어떻게 생겼는지, 무슨 뜻인지, 언제 말할지 모두 맞아야 통신됩니다."],
 "cq17-5":["웹 요청을 따라 내려가기","응용~HTTP가 요청 내용을 표현","전송~TCP가 순서와 전달을 관리하는 경우","네트워크~IP가 목적지 주소를 표시","HTTP를 TCP 위에서 사용하는 예입니다. 계층마다 맡은 일이 다릅니다."],
 "cq17-6":["통신 장비가 읽는 표지","리피터~물리 신호를 다시 살림","2계층 스위치~MAC 주소로 보낼 포트 선택","라우터~목적지 IP로 다음 경로 선택","어떤 정보를 읽고 결정하는지가 작동 계층의 단서입니다."],
 "cq17-7":["일곱 층을 네 묶음으로","OSI 7, 6, 5~TCP/IP 응용 계층","4와 3~각각 전송과 인터넷 계층","2와 1~네트워크 접근 계층","새 기능을 더한 것이 아니라 여러 역할을 한 묶음으로 본 분류예요."],
 "cq17-8":["같은 동네에 자료를 보낼 때","IP~어느 주소로 갈지 표시","ARP~해당 IPv4 주소의 실제 링크 주소 확인","ICMP~전달 과정의 오류나 상태를 알림","주소 확인과 문제 통보를 구분하세요."],
 "cq17-9":["한 자료의 이름이 바뀌는 순서","TCP~세그먼트","IP~패킷","데이터링크~프레임","물리 계층에 이르면 프레임을 구성하는 비트가 신호로 전달됩니다."],
 "cq17-10":["회사 건물로 서류 한 통 보내기","IP 주소~찾아갈 회사 건물","포트 번호~건물 안 담당 창구","MAC 주소~지금 구간에서 건넬 다음 상대","목적지 IP가 그대로여도 라우터를 지날 때 구간별 주소는 달라질 수 있어요."],
 "cq17-11":["목적지까지 두 길이 있을 때","경로 A~라우터 2단계, 비용 합 20","경로 B~라우터 3단계, 비용 합 6","홉 수 기준이면 A, 비용 합 기준이면 B예요. RIP와 OSPF의 판단 기준을 연결하세요."],
 "cq18-1":["주소를 찾고 웹페이지를 여는 예","DNS 질의~일반적인 짧은 조회는 UDP를 쓸 수 있음","웹 요청~HTTP/1.1은 TCP 연결로 전달","서비스 이름과 자료를 나르는 방식을 구분하세요. DNS도 경우에 따라 TCP를 씁니다."],
 "cq18-2":["파일과 실시간 음성을 보내면","TCP~빠진 조각을 확인해 순서대로 전달","UDP~개별 데이터그램을 보내며 자체 재전송 보장 없음","실시간 통화에서는 늦게 온 음성보다 다음 음성이 더 필요할 수 있어요."],
 "cq18-3":["두 운송장의 항목 비교","공통~출발지와 목적지 포트, 검사합","TCP~순서 번호, 확인응답 번호, 윈도 크기","UDP~길이 칸을 포함한 기본 헤더 8바이트","순서와 수신 여유량을 관리하는 칸은 TCP에서 찾습니다."],
 "cq18-4":["전화 연결에 빗댄 TCP 신호","SYN~연결을 시작하자","ACK~여기까지 확인했다","FIN~내가 보낼 내용은 끝났다","받는 쪽의 송신은 아직 남을 수 있어 양쪽이 각각 종료를 알립니다."],
 "cq18-5":["보낼 양을 키우는 두 방식","느린 시작~이상적인 왕복마다 1 → 2 → 4 → 8","혼잡 회피~이후 대략 8 → 9 → 10","한 번에 얼마나 빨리 증가하는지 보세요. 실제 증가는 응답과 혼잡 상황에 따라 달라집니다."],
 "cq18-6":["수신 창 5,000바이트와 혼잡 창 3,000바이트","허용 범위~둘 중 작은 3,000바이트","확인 전 자료~이미 보낸 1,000바이트","추가 여유~3,000 − 1,000 = 2,000바이트","상대방의 빈자리와 통신 경로 사정을 모두 고려합니다."],
 "cq18-7":["보낸 값 101101과 받은 값 비교","101001~한 자리만 달라 단일 비트 오류","100111~여러 자리가 달라짐","처음과 마지막으로 바뀐 위치 사이를 양 끝까지 포함해 재면 버스트 길이입니다."],
 "cq18-8":["짝수 패리티가 놓치는 경우","보낸 값~1010에는 1이 두 개","한 칸 변경~1110은 세 개라 오류 발견","두 칸 변경~1100은 여전히 두 개","1의 개수가 짝수인지 여부만 보면 두 비트 오류는 지나칠 수 있어요."],
 "cq18-9":["4비트 검사합 계산","더하기~1010 + 1001 = 1 0011","넘친 1을 다시 더하기~0011 + 1 = 0100","비트 반전~0100 → 1011","받는 쪽에서 접어 더한 0100과 검사합 1011을 더하면 1111입니다."],
 "cq18-10":["CRC로 1101을 보내기, 생성식 1011","세 자리 확보~1101 뒤에 000 → 1101000","왼쪽 1을 맞춰 XOR~1101000 → 0110000 → 0011100","계속 XOR~0011100 → 0001010 → 0000001","생성식의 차수가 3이라 마지막 세 칸 001이 나머지예요. 보낼 값은 1101001입니다."],
 "cq18-11":["받은 글자 하나가 틀렸을 때","재전송~“못 읽었어요. 다시 보내 주세요.”","전진 오류 정정~함께 받은 여분의 정보로 직접 고침","다시 보내 달라고 할 수 있는지, 수신자가 바로 고칠 수 있는지 따져 보세요."],
 "cq18-12":["자료 4비트에 검사 비트 몇 개?","2개 시도~2² = 4, 필요한 상태는 4 + 2 + 1 = 7","3개 시도~2³ = 8, 필요한 상태도 4 + 3 + 1 = 8","일곱 자리 오류 위치와 정상 한 가지를 구별해야 합니다. 검사 자리는 1, 2, 4번이에요."],
 "cq18-13":["무전기 대화를 조절하는 규칙","회선 제어~지금 누가 말할까?","흐름 제어~받아 적을 수 있는 속도인가?","오류 제어~잘못 들은 부분을 어떻게 고칠까?","같은 대화도 차례, 양, 오류라는 세 가지 질문으로 나뉩니다."],
 "cq18-14":["확인 전까지 보낼 수 있는 양","정지 대기~한 장 보내고 답을 기다림","윈도 크기 3~1, 2, 3번을 먼저 보냄","1번의 수신이 확인되면 한 칸 여유가 나서 4번을 보낼 수 있습니다."],
 "cq18-15":["프레임이 하나 빠졌다면","보낸 순서~1 → 2 → 3","받은 순서~1 → 3","순서 번호가 있어서 2번이 빠졌음을 알 수 있어요. 내용의 오류를 살피는 검사값과 구분합니다."],
 "cq18-16":["확인응답만 사라진 경우","송신자~0번을 보내고 응답을 기다림","수신자~0번을 받고 답했으나 답이 유실","시간 초과~송신자가 0번을 다시 보냄","수신자는 번호를 보고 중복 자료를 다시 넘기지 않고 확인응답을 보냅니다."],
 "cq18-17":["1, 2, 3, 4 중 2번만 유실","Go-Back-N~2, 3, 4를 다시 보냄","선택적 재전송~수신자가 3, 4를 보관했다면 2만 다시 보냄","뒤에 정상 도착한 자료를 보관할 수 있는지가 차이를 만들어요."],
 "cq18-18":["내용과 프레임 경계 구분하기","문자 중심 BSC~제어 문자를 기준으로 구분","비트 중심 HDLC~내용에 1이 다섯 개 이어지면 0 삽입","내용 111111은 1111101로 보내고 받는 쪽에서 끼운 0을 빼 원래 값을 얻습니다."],
 "cq19-1":["인터넷으로 회사의 한 프로그램 찾기","이더넷 MAC~보통 48비트의 구간 주소","IPv4 또는 IPv6~32비트 또는 128비트의 네트워크 주소","포트~16비트로 통신 종점 구분","같은 기기에서도 여러 프로그램이 다른 포트를 사용할 수 있어요."],
 "cq19-2":["IPv4의 /26을 마스크로","앞 24칸~11111111 세 묶음 → 255.255.255","나머지 8칸~11000000 → 128 + 64 = 192","마스크는 255.255.255.192예요. 앞 26칸은 네트워크, 나머지 6칸은 호스트입니다."],
 "cq19-3":["/24를 /26으로 나누면","빌린 비트~26 − 24 = 2 → 구역 4개","남은 비트~32 − 26 = 6 → 구역당 주소 64개","일반적인 IPv4 서브넷에서 네트워크 주소와 방송 주소를 빼면 구역당 62개를 호스트에 씁니다."],
 "cq19-4":["192.0.2.77/26은 어느 구간일까?","한 구역 크기~2⁶ = 64개","마지막 숫자 구간~0–63, 64–127, 128–191, 192–255","77이 든 구간~네트워크 .64, 방송 .127","호스트에는 192.0.2.65부터 192.0.2.126까지 사용합니다."],
 "cq19-5":["이웃한 /25 두 개 합치기","192.0.2.0/25~끝번호 0부터 127","192.0.2.128/25~끝번호 128부터 255","두 범위의 공통 앞 24비트를 남기면 192.0.2.0/24 하나로 표현할 수 있어요."],
 "cq19-6":["IPv4 패킷의 길이 읽기","IHL = 5~5 × 4바이트 = 헤더 20바이트","전체 길이 = 120~헤더를 포함해 120바이트","자료는 120 − 20 = 100바이트예요. 두 칸의 단위가 다릅니다."],
 "cq19-7":["자료 3,000바이트, 최대 전송 크기 1,500","헤더 20씩 제외~자료 1,480 + 1,480 + 40","각 조각의 시작 위치~0, 1,480, 2,960바이트","오프셋 칸~8로 나눠 0, 185, 370","오프셋은 원래 자료의 시작부터 센 위치라서 조각마다 붙이는 헤더는 더하지 않아요."],
 "cq19-8":["주소가 적힌 엽서 세 장","보낼 때~1, 2, 3 순서로 발송","도착 예~2가 먼저 오고 3은 늦거나 빠질 수 있음","IP는 각 패킷 전달을 시도하지만 도착과 순서를 보장하지 않아요."],
 "cq19-9":["옛 클래스 방식으로 첫 숫자 읽기","10으로 시작~앞 비트 0 → A","172로 시작~앞 비트 10 → B","192로 시작~앞 비트 110 → C","문제에서 /숫자를 따로 주면 그 접두사 길이로 범위를 계산하세요."],
 "cq19-10":["IPv6의 128비트는 어떻게 적을까?","네 자리 16진수~4 × 4 = 16비트","여덟 묶음~16 × 8 = 128비트","주소 하나의 길이는 16바이트입니다. IPv6 기본 헤더 전체의 40바이트와 다릅니다."],
 "cq19-11":["2001:0db8:0:0:0:0:0:1 줄이기","앞의 0 생략~2001:db8:0:0:0:0:0:1","연속된 0 묶음 압축~2001:db8::1","두 군데에 ::를 쓰면 빠진 묶음 수를 나눌 수 없어서 한 주소에 한 번만 사용합니다."],
 "cq19-12":["두 종류의 도로를 연결하는 방법","듀얼 스택~두 주소 체계를 모두 사용","터널링~기존 패킷을 다른 형식의 봉투에 넣음","변환~서로 다른 형식 사이를 번역","두 언어를 모두 쓰는지, 봉투로 감싸는지, 통역하는지 보세요."],
 "cq19-13":["같은 안내를 누구에게 보낼까?","유니캐스트~한 사람에게","멀티캐스트~가입한 모임에","애니캐스트~같은 주소를 쓰는 여러 곳 중 경로상 적합한 한 곳에","애니캐스트는 주소를 여럿이 쓰지만 한 요청을 모두에게 전달하지 않아요."],
 "cq20-1":["두 사무실을 연결하는 방식","점대점~두 곳만 잇는 전용 선","다중점~한 선에 여러 지점 연결","교환~중간 장치가 목적지로 연결","직접 이어진 장치가 둘뿐인지, 선을 공유하는지, 중간에서 길을 고르는지 봅니다."],
 "cq20-2":["장치 다섯 대를 모두 직접 연결","각 장치~나를 뺀 네 대와 연결","다섯 대 합계~5 × 4 = 20","중복 제거~A–B와 B–A가 같은 선 → 20 ÷ 2 = 10","선의 양 끝에서 한 번씩 셌으니 2로 나눕니다."],
 "cq20-3":["선 하나가 끊어지면","별형~끝 장치 하나의 선이라면 그 장치만 단절","버스형~공용 중심선에 문제가 생기면 여러 장치에 영향","별형도 가운데 연결 장치 자체가 고장 나면 전체가 영향을 받아요."],
 "cq20-4":["두 사람이 말을 주고받는 방식","단방향~라디오 방송","반이중~무전기로 번갈아 말하기","전이중~전화로 동시에 말하고 듣기","양쪽 모두 보낼 수 있는지와 동시에 가능한지를 나눠 보세요."],
 "cq20-5":["거리로 보는 통신망","PAN~내 손목시계와 휴대전화","LAN~한 사무실 안의 기기들","WAN~서울 본사와 부산 지사","인터넷은 서로 다른 망들이 연결돼 이루어진 큰 네트워크입니다."],
 "cq20-6":["이더넷 주소 00:11:22:33:44:55","묶음 하나~16진수 두 자리 = 8비트","전체~6묶음 × 8 = 48비트","이더넷은 IEEE 802.3으로 분류하고 이 주소는 데이터링크 계층의 MAC 부계층에서 사용합니다."],
 "cq20-7":["여럿이 한 선을 쓰는 반이중 이더넷","보내기 전~다른 장치가 쓰는지 듣기","동시 전송~충돌을 감지하면 중단","다시 시도~서로 다른 임의 시간만큼 기다림","같이 멈췄다가 동시에 다시 출발하면 또 부딪칠 수 있어요."],
 "cq20-8":["기본 이더넷 프레임의 최소 길이","주소 둘과 유형~6 + 6 + 2 = 14바이트","자료와 채움~최소 46바이트","오류 검사~4바이트","합계 64바이트입니다. 여기에는 프리앰블과 시작 구분자를 넣지 않았어요."],
 "cq20-9":["컴퓨터 네 대를 연결하면","공유 허브~네 대가 하나의 충돌 영역을 공유","스위치~포트마다 분리된 연결","전이중으로 직접 연결한 스위치 링크에서는 양쪽이 함께 보내도 충돌하지 않아요."],
 "cq20-10":["전화 한 통을 거는 과정","설정~통화할 경로를 먼저 확보","통화~연결을 유지한 채 음성을 전달","해제~통화를 끝내고 자원을 돌려줌","회선 교환에서는 말을 쉬는 동안에도 확보한 자리가 유지됩니다."],
 "cq20-11":["한 편지를 세 조각으로 보내면","데이터그램~조각마다 갈 길을 따로 결정","가상 회선~먼저 정한 논리 경로를 함께 이용","패킷으로 나눈다는 점은 같지만 경로를 언제 정하는지가 달라요."],
 "cq20-12":["택배가 다 오기 전에 보낼까?","저장 후 전달~프레임 전체를 받아 검사하고 전달","컷스루~목적지 정보를 읽으면 전달 시작","빨리 출발하는 쪽은 끝에 붙은 오류 검사값을 미리 확인할 수 없어요."],
 "cq20-13":["양옆 교실의 학생이 중앙 교사에게 질문","숨은 단말~두 학생이 서로의 목소리를 못 들음","결과~둘 다 조용하다고 생각해 동시에 말할 수 있음","무선에서는 송신 전에 대기 시간을 두는 등 충돌을 피하는 방식이 필요합니다."],
 "cq20-14":["무선 규격의 주파수 대조","802.11b와 g~2.4 GHz","802.11a~5 GHz","802.11n~2.4 GHz와 5 GHz 지원","이름의 알파벳 순서만 보고 사용 주파수를 추측하지 마세요."],
 "cq20-15":["등산로에서 기기끼리 임시망 만들기","A와 C~멀어서 직접 통신 불가","B가 중계~A → B → C","중앙 기지국 없이 각 기기가 전달도 맡습니다. B가 이동하면 길을 다시 찾아야 해요."],
 "cq20-16":["임시망에서 길 찾기","DSDV~평소에도 길 안내표를 관리","AODV~보낼 일이 생기면 경로 탐색","DSR~찾은 경로를 패킷에 기록","평소에 관리하는 비용과 처음 보낼 때 기다리는 시간을 비교하세요."],
 "cq20-17":["가까운 무선 기기의 용도","블루투스~무선 이어폰 연결","지그비~전력을 적게 쓰는 센서 여러 개 연결","NFC~가까이 대는 교통카드","거리와 전력뿐 아니라 무엇을 연결하려는지도 함께 봅니다."],
 "cq20-18":["네 비트 1011을 보내기","병렬~네 선에 1, 0, 1, 1을 동시에","직렬~한 선에서 1 → 0 → 1 → 1","직렬 전송에서 문자마다 시작과 끝 표시를 붙이는 것은 비동기 방식의 예입니다."],
 "cq20-19":["어느 정보를 보고 보낼 곳을 고를까?","L2 스위치~MAC 주소","L3 스위치~IP 주소","L4 스위치~전송 계층 포트 등","층이 올라가면 전달 결정을 위해 살펴보는 정보도 달라집니다."],
 "cq21-1":["주소가 바뀐 회원 한 명","파일별 관리~주문 파일은 새 주소, 배송 파일은 옛 주소","통합 관리~회원 번호로 같은 주소 자료를 참조","중복을 줄이면 서로 다른 값이 남는 문제도 줄어듭니다. 대신 관리 체계를 갖춰야 해요."],
 "cq21-2":["회원과 주문을 저장하는 방식","계층형~회원 아래 주문을 자식으로 연결","관계형~회원 표와 주문 표를 회원 번호로 연결","휴대전화 앱 안에 작은 데이터베이스를 둘 때는 SQLite 같은 내장형 제품도 씁니다."],
 "cq21-3":["학교 성적표를 세 관점으로","외부~학생은 자기 성적만 확인","개념~학교 전체 학생, 과목, 수강 관계","내부~파일과 인덱스를 어디에 어떻게 저장할지 결정","같은 자료라도 사용자, 전체 구조, 실제 저장이라는 관점이 다릅니다."],
 "cq21-4":["검색을 빠르게 하려고 인덱스 추가","바뀐 것~내부 저장과 검색 방법","그대로인 것~학생이 보는 표와 조회문","물리적 데이터 독립성의 예입니다. 열의 이름과 자료형 같은 설명은 데이터 사전에서 찾아요."],
 "cq21-5":["도서관 표를 관리하는 세 업무","DDL~CREATE로 대출 표 만들기","DML~INSERT로 대출 한 건 넣기","DCL~GRANT로 담당자에게 권한 주기","표의 구조, 표 안의 값, 표를 쓸 자격을 구분합니다."],
 "cq21-6":["수강 신청 화면을 표로 옮기면","대상~학생과 과목","관계~학생이 과목을 신청함","관계형 설계~학생, 과목, 수강이라는 세 표","수강 표에 학생 번호와 과목 번호를 함께 두면 누가 뭘 듣는지 알 수 있어요."],
 "cq21-7":["한 학과에 여러 학생이 있다면","개체~학과와 학생은 사각형","관계~소속은 마름모","속성~학생 이름은 타원","학생마다 한 학과만 둔다는 조건에서는 학과에서 학생 방향이 1 대 다입니다."],
 "cq21-8":["학생 표에 열 3개, 학생 20명","열~학번, 이름, 학과 → 차수 3","행~학생 한 명이 튜플 하나 → 카디널리티 20","학생 한 명을 추가하면 행만 하나 늘고 차수는 그대로예요."],
 "cq21-9":["학번과 이메일이 각각 유일하다면","후보키~학번 하나 또는 이메일 하나","기본키~둘 중 학번을 선택","대체키~남은 이메일","학번과 이름을 묶어도 구별은 되지만 이름을 빼도 되므로 최소성을 만족하지 않아요."],
 "cq21-10":["없는 학생에게 성적을 줄 수 있을까?","학생 표~학번 1, 2만 존재","성적 표~학번 3을 넣으면 참조할 학생이 없음","외래키로 연결했다면 참조 무결성에 어긋납니다. 학생 표의 기본키는 비어 있어도 안 돼요."],
 "cq21-11":["수학반 {민지, 수아}, 영어반 {수아, 지훈}","합집합~민지, 수아, 지훈","교집합~수아","수학반에서 영어반을 뺀 차집합~민지","중복된 수아를 합집합에서 두 번 세지 않습니다."],
 "cq21-12":["학생 표의 일부만 보기","선택~학년이 2인 학생의 행만 남김","투영~이름과 학과 열만 남김","선택은 가로로 학생을 고르고 투영은 세로로 필요한 항목을 고릅니다."],
 "cq21-13":["학생과 수강 기록 연결하기","조인~학번을 맞춰 이름 옆에 과목 붙이기","디비전~수학과 영어를 모두 들은 학생 고르기","민지는 수학만, 수아는 둘 다 들었다면 디비전 결과에는 수아만 남아요."],
 "cq21-14":["회원 표의 입력 규칙","PRIMARY KEY~회원 번호 중복과 빈 값 금지","NOT NULL~이름을 비워 둘 수 없음","CHECK~나이 ≥ 0으로 제한","표를 만들 때 조건을 써 두면 잘못된 입력을 저장하기 전에 거를 수 있어요."],
 "cq21-15":["학생 점수 60, 95, 80 조회","WHERE 점수 >= 70~95와 80을 남김","ORDER BY 점수 DESC~높은 점수부터 95, 80 순","SELECT 이름을 지정하면 점수로 걸러 정렬한 뒤 화면에는 이름만 표시할 수 있어요."],
 "cq21-16":["검색 조건의 한 글자 차이","LIKE '김%'~김으로 시작하고 뒤 길이는 자유","LIKE '김_'~김 뒤에 딱 한 글자","IS NULL~값이 없는 행을 찾음","NULL은 숫자 0이나 빈 문자열과 다르게 다룹니다."],
 "cq21-17":["반별 평균이 80 이상인 반","1반 70과 90~평균 80","2반 60과 80~평균 70","GROUP BY 반으로 묶고 HAVING AVG(점수) >= 80을 적용하면 1반만 남습니다."],
 "cq21-18":["회원 7번을 관리하는 세 동작","INSERT~회원 7번을 새로 추가","UPDATE~회원 7번의 주소 변경","DELETE~회원 7번의 행 삭제","행 삭제 뒤에도 회원 표의 열과 구조는 남습니다."],
 "cq21-19":["학생 명부 중 이름만 공개하기","원본~학번, 이름, 전화번호","뷰~이름만 보여 주는 조회 창","뷰 제거~조회 창만 없어지고 원본은 유지","가림막을 걷는 것과 원본 서류를 없애는 것은 다른 작업이에요."],
 "cq21-20":["수강 시스템을 설계하는 순서","요구 분석~한 학생이 여러 과목 신청 가능","개념 설계~학생과 과목의 관계를 그림으로","논리 설계~학생, 과목, 수강 표로 변환","물리 설계에서는 어떤 인덱스와 저장 구조를 쓸지 정합니다."],
 "cq22-1":["수강 행마다 교수 전화번호를 반복하면","수정 이상~한 행만 고쳐 서로 다른 번호가 남음","삭제 이상~마지막 수강생을 지우자 교수 정보도 사라짐","삽입 이상~신청자 없이 교수 정보만 넣기 곤란","교수 정보를 따로 두고 번호로 연결하면 중복이 줄어요."],
 "cq22-2":["학번이 같으면 이름도 같아야 한다면","101번~민지, 민지 → 조건 만족","102번~수아, 지훈 → 조건 위반","학번이 이름을 결정한다는 뜻입니다. 이름이 같다고 반드시 학번까지 같은 건 아니에요."],
 "cq22-3":["수강 표를 차례로 나누기","1정규형~과목 여러 개를 한 칸에 쓰지 않음","2정규형~복합키 중 학번만으로 정해지는 이름을 학생 표로","3정규형~학과 번호로 정해지는 학과명을 학과 표로","값이 어느 항목에 직접 달려 있는지 따라가며 묶음을 분리합니다."],
 "cq22-4":["A가 B에게 1만 원 송금","처음~A 3만 원, B 2만 원","성공~A 2만 원, B 3만 원","실패~출금만 남기지 않고 처음 상태로 복귀","둘 다 처리하거나 둘 다 취소하는 것이 원자성입니다."],
 "cq22-5":["송금 버튼을 누른 뒤","실행~출금과 입금을 기록","성공 경로~필요한 기록을 남기고 COMMIT으로 확정","실패 경로~ROLLBACK으로 취소","마지막 계산이 끝난 순간과 결과를 안전하게 확정한 순간을 구분하세요."],
 "cq22-6":["잔액을 100에서 80으로 바꿀 때","변경 전~100을 기록해 두면 되돌릴 수 있음","변경 후~80을 기록해 두면 다시 적용할 수 있음","장애 뒤에 어떤 거래가 끝났는지 판별하려면 거래 번호와 확정 기록도 필요해요."],
 "cq22-7":["장애 직전 A는 확정되고 B는 미완료","REDO~저장되지 않은 A의 확정 결과를 다시 반영","UNDO~이미 반영된 B의 미확정 변경을 되돌림","다시 할지 취소할지는 거래가 확정됐는지와 무엇이 저장됐는지를 보고 정합니다."],
 "cq22-8":["두 거래가 잔액 100을 함께 읽으면","거래 A~10을 더해 110 저장","거래 B~옛 값 100에서 20을 빼 80 저장","정상 합계는 90입니다. A의 변경이 사라진 갱신 손실이에요."],
 "cq22-9":["충돌 순서를 화살표로 그리기","자료 X~A가 쓴 뒤 B가 읽음 → A에서 B","자료 Y~B가 쓴 뒤 A가 읽음 → B에서 A","A → B → A로 순환하므로 두 거래를 한 방향으로만 세워 같은 충돌 순서를 만들 수 없습니다."],
 "cq22-10":["한 장부를 함께 쓰는 규칙","공유 잠금~두 사람이 함께 읽을 수 있음","배타 잠금~수정하는 동안 다른 사람의 읽기와 쓰기를 제한","열람자 둘은 공존하지만 수정자는 혼자 쓴다고 생각하세요."],
 "cq22-11":["두 단계로 열쇠 빌리기","확장 단계~A와 B의 열쇠를 차례로 얻음","축소 단계~하나라도 반납한 뒤에는 새로 얻지 않음","서로 다른 열쇠를 쥔 채 기다리는 일까지 사라지는 것은 아니어서 교착은 여전히 가능해요."],
 "cq23-1":["폭포수 방식으로 도서관 앱 만들기","요구 분석~책을 검색하고 빌릴 수 있어야 함","설계와 구현~화면과 자료 구조를 정해 코드로 작성","시험~빌린 책이 중복 대출되지 않는지 확인","뒤늦게 요구가 바뀌면 앞 단계의 설계까지 수정할 수 있어요."],
 "cq23-2":["시제품과 나선형의 차이","프로토타입~대출 화면을 먼저 보여 주고 의견을 받음","나선형~반복할 때마다 실패 위험을 분석하고 대책을 검토","반복한다는 말만으로 고르지 말고 무엇을 먼저 확인하는지 보세요."],
 "cq23-3":["도서관 대출을 어디서부터 볼까?","구조적~검색 → 대출 → 반납으로 기능 분해","객체지향~회원과 책이 하는 일을 정의","통합 프로세스~주요 사용 시나리오를 반복해서 구현하며 구조를 검증","일을 쪼개는 기준과 프로젝트 진행 방법을 구분합니다."],
 "cq23-4":["2주씩 나눠 개발하는 팀","첫 2주~검색 기능을 완성해 사용자에게 보여 줌","의견~검색보다 예약이 급하다는 요청","다음 2주~우선순위를 바꿔 예약 기능 개발","작동하는 결과와 피드백으로 다음 계획을 조정합니다."],
 "cq23-5":["기능 개수에 가중치를 곱하면","외부 입력~3개 × 가중치 4 = 12","외부 출력~2개 × 가중치 5 = 10","가정한 두 항목의 합은 22점입니다. 조회와 파일 기능도 주어지면 같은 방식으로 더해요."],
 "cq23-6":["쇼핑몰의 필수 절차와 선택 절차","include~결제할 때 항상 금액을 계산","extend~할인권이 있을 때만 할인 절차 추가","실행할 때마다 꼭 호출하는지 조건에 따라 붙는지 확인합니다."],
 "cq23-7":["카페 운영을 설계 패턴으로 분류","생성~주문에 맞춰 음료 만들기","구조~컵에 보온 덮개 씌우기","행위~주문 완료를 구독자에게 알리기","생성은 만드는 법, 구조는 엮는 법, 행위는 협력하는 법에 초점을 둡니다."],
 "cq23-8":["주문 처리 프로그램의 생성 패턴","싱글턴~공용 설정 관리자 한 개 사용","빌더~빵, 속재료, 소스를 단계별로 조립","팩토리 메소드~지점별 하위 클래스가 만들 제품을 결정","개수 제한, 조립 순서, 생성 결정권이라는 단서를 찾습니다."],
 "cq23-9":["기존 물건을 감싸는 세 가지 이유","어댑터~다른 규격의 플러그를 연결","데코레이터~기존 음료에 휘핑크림 기능 추가","프록시~입장 자격을 확인한 뒤 실제 서비스로 연결","겉을 감싼 모양보다 규격, 기능, 접근 중 무엇이 달라졌는지 봅니다."],
 "cq23-10":["한 모듈 안의 일들이 얼마나 가까울까?","우연적~세금 계산과 음악 재생이 한 모듈","시간적~시작할 때 할 일들을 한데 묶음","기능적~급여 계산 한 가지에 집중","같은 목적을 위해 모인 정도가 강할수록 응집도가 높습니다."],
 "cq23-11":["배송 함수에 무엇을 넘길까?","자료 결합~필요한 우편번호 하나만 전달","스탬프 결합~우편번호만 쓰면서 회원 기록 전체 전달","공통 결합~여러 모듈이 같은 전역 기록에 의존","필요 이상으로 상대의 자료 구조를 알면 변경의 영향이 커집니다."],
 "cq23-12":["똑같은 주문을 세 종류의 그림으로","유스케이스~고객이 주문한다는 기능","클래스~고객, 주문, 상품의 구조와 관계","순차 다이어그램~고객 → 주문 시스템 → 결제사의 시간순 메시지","누가 무엇을 쓰는지, 구조가 어떤지, 어떤 순서인지 구분하세요."],
 "cq23-13":["가입 가능 나이가 18세 이상이라면","블랙박스~명세를 보고 17, 18, 19세 시험","화이트박스~코드를 보고 참과 거짓 경로가 실행되게 시험","같은 18세를 넣어도 시험값을 뽑은 근거가 다를 수 있어요."],
 "cq23-14":["if (x > 0) 문장 한 개가 있다면","x = 1~참 쪽의 문장을 실행","x = 0~거짓 쪽도 지나감","실행문이 참 쪽에만 있다면 첫 시험으로 문장은 모두 지나도 두 분기를 다 확인한 건 아니에요."],
 "cq23-15":["계산기를 시험하는 범위","단위~덧셈 함수 하나","통합~입력 버튼과 계산 함수의 연결","시스템~계산기 전체가 요구대로 동작하는지 확인","버그를 고친 뒤 잘되던 뺄셈도 다시 확인하는 것은 회귀 테스트입니다."],
 "cq23-16":["아직 완성되지 않은 부품을 대신하려면","하향식~위에서 부르는 아래 모듈 대신 스텁","상향식~아래 모듈을 불러 줄 위쪽 대신 드라이버","호출을 받는 가짜와 호출을 시작하는 가짜를 구분하세요."],
 "cq23-17":["개발팀이 일하는 방식의 변화","1 → 2단계~개인 경험에 의존하다가 프로젝트별 관리 시작","3 → 4단계~조직 표준을 정하고 수치로 관리","5단계~원인을 분석해 지속적으로 개선","표준이 있는지, 숫자로 관리하는지, 개선까지 이어지는지 살펴요."],
 "cq23-18":["배포 직전에 기능 변경 요청이 오면","형상 통제~요청을 검토하고 승인","상태 보고~어느 판에 반영했는지 기록","형상 감사~승인 내용과 실제 배포본을 대조","바꿔도 되는지 정하는 일과 바꾼 결과를 검증하는 일은 다릅니다."],
 "cq23-19":["개발 도구가 돕는 단계","상위 CASE~요구 분석과 설계도 작성","하위 CASE~코드 생성과 시험 지원","통합 CASE~여러 단계를 연결해 관리","도구가 개발 과정 중 어디를 돕는지 먼저 찾으세요."],
 "cq23-20":["결제 수단을 하나 더 넣으려면","기존 방식~상점 코드마다 결제 분기 추가","개선 방식~공통 결제 규격에 맞는 새 클래스를 추가","기존 코드를 크게 고치지 않고 새 동작을 확장하는 개방 폐쇄 원칙의 예입니다."],
 "cq24-1":["뉴스 사진을 다시 열 때","첫 방문~서버에서 사진을 받고 사본을 저장","재방문~유효한 사본이면 그대로 사용","가까운 배포 서버가 자료를 주면 이동 거리가 줄고, 브라우저 캐시는 같은 자료를 다시 받는 일을 줄입니다."],
 "cq24-2":["제목의 내용과 모양을 나누기","HTML~‘도서 목록’이 제목이라고 표시","CSS~제목 글씨를 파란색으로 지정","스타일만 바꿔도 제목이라는 문서의 구조와 글 내용은 유지됩니다."],
 "cq24-3":["포스터의 QR 코드를 찍으면","QR 코드~기계가 읽는 무늬에 주소를 담음","URL~어느 자료를 요청할지 위치 표시","MIME 유형~받은 자료가 사진인지 문서인지 표시","무늬와 그 안의 주소, 내려받은 파일의 종류를 차례로 구분해요."],
 "cq24-4":["1초에 8,000번, 16비트로 10초 녹음","한 채널~8,000 × 16 × 10 = 1,280,000비트","바이트로~8로 나눠 160,000바이트","스테레오~두 채널이므로 320,000바이트","압축과 파일 헤더는 제외한 값입니다. 채널 수를 마지막에 확인하세요."],
 "cq24-5":["문자열 전체를 ab 뒤의 반복으로 맞추기","ab*~a, ab, abb 모두 가능","ab+~ab와 abb 가능, a는 불가","ab?~a와 ab 가능, abb는 불가","기호는 바로 앞의 b에 붙어요. (ab)*처럼 괄호를 쓰면 ab 전체가 반복됩니다."],
 "cq24-6":["800 × 600, 24비트 그림 한 장","픽셀 수~800 × 600 = 480,000","픽셀 하나~24 ÷ 8 = 3바이트","전체~480,000 × 3 = 1,440,000바이트","압축과 파일 부가 정보가 없는 픽셀 자료만 계산했습니다."],
 "cq24-7":["원 모양 로고를 확대하면","비트맵~기존 픽셀을 확대해 경계가 계단처럼 보일 수 있음","벡터~중심과 반지름 정보로 원을 다시 그림","사진은 점마다 다른 색이 중요하고 로고는 모양을 다시 그리기 쉬운지가 중요합니다."],
 "cq24-8":["가로 3픽셀짜리 24비트 BMP","실제 색 자료~3 × 3바이트 = 9바이트","행 크기 맞춤~4의 배수인 12바이트까지 3바이트 추가","기본적인 비압축 BMP에서는 각 행의 채움과 파일 헤더도 용량에 들어갑니다."],
 "cq24-9":["JPEG로 사진을 줄이기","변환~작은 블록의 색 변화를 주파수 성분으로 표현","양자화~정밀도를 줄여 덜 중요한 차이를 생략","부호화~남은 정보를 효율적으로 기록","일반적인 손실 JPEG에서 원본의 세부가 사라지는 핵심 단계는 양자화입니다."],
 "cq24-10":["그림을 어디에 쓸까?","JPEG~색 변화가 많은 사진","PNG~투명 배경의 선명한 아이콘","GIF~제한된 색으로 짧은 움직임 표현","사진의 용량, 투명도, 여러 화면 재생 중 필요한 기능을 먼저 고르세요."],
 "cq24-11":["빛과 잉크를 섞으면","화면 RGB~빨강과 초록 빛을 더하면 노랑","인쇄 CMYK~종이에 잉크를 올려 반사되는 빛을 줄임","모니터가 빛을 내는지 종이가 빛을 반사하는지에서 출발하세요."],
 "cq24-12":["영상이 재생되기까지","코덱~영상과 소리를 압축하고 복원","컨테이너~영상, 음성, 자막을 하나로 담음","스트리밍~파일을 전부 받기 전에도 재생 시작","내용을 줄이는 방법, 담는 그릇, 전달 방식을 구별하세요."],
 "cq25-1":["집에 들어오면 자동으로 켜지는 조명","감지~사람이 현관을 지남","판단~주변이 어둡고 사람이 있음","실행~조명을 켬","컴퓨터를 직접 켜지 않아도 생활 공간에 들어 있는 장치가 상황에 반응합니다."],
 "cq25-2":["할인 행사 하루만 서버가 더 필요하면","평소~서버 2대로 운영","행사 중~8대로 늘림","행사 종료~다시 2대로 줄임","필요에 따라 자원 규모를 바꾸고 사용한 만큼 비용을 내는 모습입니다."],
 "cq25-3":["가게를 여는 세 가지 방법","IaaS~빈 주방을 빌려 장비와 운영 환경을 직접 구성","PaaS~조리 설비가 갖춰진 곳에서 내 메뉴를 개발","SaaS~완성된 주문 서비스를 바로 사용","아래 장비부터 완성된 프로그램까지 공급자가 어디까지 맡는지 봅니다."],
 "cq25-4":["배달 앱의 자료를 보면","규모~수백만 건의 주문","속도~초마다 들어오는 위치 정보","다양성~주문 표, 리뷰 글, 사진","같은 앱의 자료도 양, 발생 속도, 표현 형식이라는 세 관점으로 볼 수 있어요."],
 "cq25-5":["여러 대로 단어 횟수 세기","분할~책을 나눠 작업자에게 맡김","Map~각자 ‘사과’가 3번과 5번 나왔다고 기록","Reduce~같은 단어의 횟수를 합해 8번","자료를 나눠 보관하는 일과 나눠 계산한 답을 모으는 일을 구분합니다."],
 "cq25-6":["비닐하우스 자동 급수","센서~흙의 수분을 측정","통신~측정값을 관리 시스템에 전달","제어~설정값보다 낮으면 밸브를 엶","사물 인터넷은 기기 사이의 연결과 서비스, 이동통신은 그 연결을 제공하는 수단 중 하나입니다."],
 "cq25-7":["등산 중 만나는 세 기술","웨어러블~손목시계가 심박수 측정","가상 현실~실내에서 가상의 산길을 체험","증강 현실~실제 산길 화면 위에 방향 화살표 표시","현실 장면을 대체하는지 그 위에 정보를 더하는지 살펴보세요."],
 "cq25-8":["냉장 창고의 상자를 추적하면","RFID~태그를 읽어 어떤 상자인지 확인","센서~현재 온도 측정","센서망~여러 측정값을 관리실에 전달","물건의 신원과 주변 상태는 서로 다른 자료입니다."],
 "cq25-9":["온라인 상점의 주문 한 건","CRM~단골 고객과 상담 내역 관리","ERP~주문에 따라 재고와 회계 처리","SCM~공급업체부터 배송까지 흐름 조율","고객 관계, 회사 안 자원, 공급망 중 어디를 관리하는지 봅니다."],
 "cq25-10":["한 컴퓨터로 두 운영체제 돌리기","실제 장비~처리기와 메모리 제공","하이퍼바이저~자원을 나누고 가상 환경 관리","가상 머신~각각 별도 운영체제를 실행","두 운영체제가 서로 다른 컴퓨터에 있는 것처럼 동작해도 물리 장비는 공유할 수 있습니다."],
 "cq25-11":["서로 이어진 공동 장부","첫 장~거래를 묶어 기록","다음 장~앞 장을 대표하는 해시값을 함께 기록","여러 참여자~약속한 절차로 다음 기록을 확인","각 장에 앞 장을 가리키는 정보가 있어 기록의 연결 관계를 확인할 수 있습니다."],
 "cq25-12":["근처 식당을 찾아 친구에게 공유하면","위치 기반 서비스~내 위치 주변 식당 검색","지리 정보 시스템~지도 위에 도로와 상권 자료를 겹쳐 분석","소셜 네트워크~친구들과 후기와 위치를 공유","위치를 이용하는 일, 공간 정보를 분석하는 일, 사람을 잇는 일을 구분합니다."],
 "cq25-13":["완성된 시간표 검토와 직접 짜기","답 검토~같은 교실에 두 수업이 겹쳤는지 확인","답 찾기~모든 조건을 만족하는 배치를 직접 구성","답을 확인하는 절차와 답을 찾는 절차를 구분하세요. 양자 중첩도 모든 답을 한 번에 읽는 기능은 아닙니다."],
 "cq25-14":["고양이 사진을 분류하려면","훈련~여러 사진과 정답을 보여 줌","평가~훈련에 쓰지 않은 사진으로 확인","활용~새 사진을 보고 고양이인지 예측","외운 사진의 점수와 처음 보는 사진의 점수를 구분합니다."],
 "cq25-15":["학생에게 사과와 배를 가르친다면","지도 학습~이름표가 달린 과일 사진으로 배움","비지도 학습~이름 없이 비슷한 과일끼리 묶음","강화 학습~과일을 고르는 행동의 보상을 받으며 배움","정답표, 자료의 유사성, 행동 결과의 보상 중 무엇이 주어지는지 보세요."],
 "cq25-16":["입력 두 개를 받는 퍼셉트론","가중합~입력 1과 2, 가중치 3과 1 → 1×3 + 2×1 = 5","판정~4 이상이면 1을 내는 규칙 → 출력 1","이런 계산 단위를 여러 층으로 연결하면 앞 층의 출력이 다음 층의 입력이 됩니다."],
 "cq26-1":["브라우저로 은행에 접속할 때","인증서~방문한 도메인과 일치하는지 확인","신뢰 확인~서명 경로와 유효기간 등을 검사","TLS~합의한 방식으로 오가는 내용을 보호","자물쇠 표시만으로 사이트 안의 모든 광고나 상품이 믿을 만하다는 뜻은 아니에요."],
 "cq26-2":["전자책 한 권에 붙는 보호 장치","DRM~구매한 계정에 이용 범위를 설정","워터마크~저작권자의 표식을 내용에 넣음","핑거프린트~구매자별로 서로 다른 표식을 넣음","이용을 관리하는지, 소유자를 밝히는지, 배포한 사본을 구별하는지 비교하세요."],
 "cq26-3":["휴대전화에서 신원을 확인하는 두 상황","가짜 택배 문자~문자로 속이면 스미싱","지문 검사~다른 사람을 통과시키면 오인식","내 지문 거절~본인을 막으면 오거부","사기 문제는 연락 수단을, 생체 인식 문제는 문 앞에 선 사람이 누구인지 먼저 봅니다."],
 "rest:comq-cg04":["사진 속 모든 픽셀을 밝게 하면","명령 하나~밝기 10을 더하라","자료 여러 개~20, 40, 50 → 30, 50, 60","각자 다른 값에 같은 명령을 적용하는 SIMD입니다."],
 "rest:comq-cg05":["계산은 빠른데 재료가 늦게 온다면","처리기~1초에 100개 계산 가능","공용 통로~1초에 30개만 공급 가능","공급을 기다리게 돼요. 명령과 자료가 통로를 공유하는 폰 노이만 병목의 예입니다."],
 "rest:comq-cg08":["가상 교실을 여는 두 위치","1형~하드웨어 → 하이퍼바이저 → 가상 머신","2형~하드웨어 → 호스트 운영체제 → 하이퍼바이저 → 가상 머신","호스트 운영체제가 꼭 필요하다는 말은 1형에 맞지 않아요."],
 "rest:comq-cg12":["매크로를 세 번 쓰면","매크로~호출한 곳마다 정의한 내용이 펼쳐짐","함수~같은 함수의 코드를 호출해 재사용할 수 있음","본문이 길면 매크로를 여러 번 펼칠수록 코드가 늘어날 수 있어요."],
 "rest:comq-cg14":["반복과 목록에서 묶음 확인","1, 2, 3 중 2에서 continue~1과 3을 처리","같은 자리에서 break~1만 처리","빈 목록에 [7, 8]을 append하면 길이는 1입니다. 붙인 대상이 목록 한 개이기 때문이에요."],
 "rest:comq-cg15":["배열의 뒤에서부터 더하면","값~[2, 5, 9]","방문~9 → 5 → 2","누적~0 → 9 → 14 → 16","방문 순서는 반대여도 세 원소를 한 번씩 모두 더한 합은 같아요."],
 "rest:comq-cg16":["작업 2, 4, 3분을 한 명에게 배정","원래 순서~완료 시각 2, 6, 9","짧은 순서~완료 시각 2, 5, 9","마지막 시각은 같지만 완료 시각의 합은 17에서 16으로 줄어요."],
 "rest:comq-cg18":["IPv6를 쓸 때 달라지는 점","주소~128비트 = 16바이트","기본 헤더~고정 40바이트","주소 한 개와 헤더 전체의 크기를 섞지 마세요. 출발지와 목적지 주소 두 개만 합쳐도 32바이트입니다."],
 "rest:comq-cg20":["노트북이 새 네트워크에 연결되면","주소 설정~라우터 광고의 접두사와 인터페이스 식별자를 조합","서비스 이용~DNS 서버에 도메인 이름을 질의","주소를 마련하는 일과 다른 서비스의 주소를 찾는 일은 다릅니다."],
 "rest:comq-cg25":["앱을 만들기 전에 문제를 작게 나누기","분해~회원 가입, 검색, 결제로 구분","추상화~검색에 필요한 제목과 가격만 추림","알고리즘~검색어를 읽고 일치한 상품을 표시","반복되는 공통 처리 방식을 발견하는 단계는 패턴 인식입니다."],
 "rest:comq-cg26":["감염된 기기 때문에 업무가 멈추면","웜~다른 프로그램에 붙지 않고 스스로 퍼질 수 있음","업무 중단~필요할 때 서비스를 못 쓰므로 가용성 피해","악성코드의 종류와 그 결과로 훼손된 보안 목표는 별도로 판단합니다."],
 "comq-cg02-015":["1100 × 0101에서 어느 쪽이 승수일까요?","1100은 12~상자 하나에 과자가 12개씩 들어 있어요. 12는 곱해지는 수, 즉 피승수예요.","0101은 5~상자가 5개예요. 5는 몇 배로 할지 정하는 수, 즉 승수예요.","5상자를 4상자와 1상자로 나누면 48 + 12 = 60개예요. 이진수로는 00110000 + 00001100 = 00111100이에요."],
 "cg01":["UTF-8로 가A1을 저장하면","가~한글 한 글자에 3바이트","A와 1~영문 대문자와 숫자는 각각 1바이트","세 글자가 3 + 1 + 1 = 5바이트를 차지해요."],
 "cg06":["직접 사상 캐시에 0번부터 3번까지 네 칸이 있어요","블록 1~1을 4로 나눈 나머지가 1이므로 1번 칸으로 가요.","블록 5~5를 4로 나눈 나머지도 1이에요. 블록 1 대신 블록 5를 넣어요.","좌석이 지정된 기차처럼, 옆 칸이 비어도 정해진 칸에만 들어가요."],
 "cg11":["자바에서 변수 n에 정수 0을 넣고 나누면","1 / n~정수끼리 나누면 ArithmeticException 예외가 발생해요.","1.0 / n~실수로 계산하므로 결과는 양의 무한대인 Infinity예요.","둘 다 0으로 나눴어요. 먼저 피연산자의 자료형을 보세요."],
 "cg15":["A, B, C 순서로 들어오면","접시 쌓기~맨 위의 C부터 꺼내요. 스택은 C → B → A 순서예요.","매표소 대기~먼저 온 A부터 표를 사요. 큐는 A → B → C 순서예요.","다음에 하나를 더 꺼내면 둘 다 B가 나와요. 처음과 마지막이 서로 바뀝니다."],
 "cg18":["휴대폰에서 쓴 메일을 친구가 노트북으로 읽기","보낼 때~SMTP로 내 메일 서버에 맡겨요. 서버끼리 전달할 때도 SMTP를 써요.","읽을 때~IMAP은 서버의 편지함을 동기화해요. POP3는 기기로 메일을 내려받아요.","보내는 쪽은 발송 창구를, 읽는 쪽은 도착한 편지함을 떠올리세요."],
 "cg21":["학생 명단을 이름순에서 학번순으로 바꾸면","이름순~나연 2번 → 민수 1번","학번순~민수 1번 → 나연 2번","이름과 학번의 짝이 그대로이므로 같은 릴레이션이에요. 한 열만 따로 섞으면 짝이 달라져요."],
 "cg26":["공개 공지와 개인 성적표","공지~누구나 읽어도 되지만 학교에서 보낸 원문인지 확인해야 해요. 학교의 전자서명을 검증해요.","성적표~학생만 읽도록 그 학생의 공개키로 암호화하면 짝이 되는 개인키로 열어요.","누가 보냈는지, 내용이 바뀌었는지, 누가 읽을 수 있는지를 구분하세요."]
};
const COMPUTER_FIGURES={
 "cq02-1":["자리의 무게","8 4 2 1","1 0 1 1"],
 "cq02-5":["어디까지 채울까?","37 + 62 = 99","37 + 63 = 100"],
 "cq02-6":["자리올림은 네 칸 밖으로","□ 0 1 1 1","+ 1 1 0 1","① 0 1 0 0"],
 "cq02-7":["왼쪽부터 한 칸씩 대조","부호 1 0 1 1","반전 1 1 0 0","+1 1 1 0 1"],
 "cq02-8":["2의 보수에서 각 자리의 값","−8 4 2 1","1 1 0 1"],
 "cq02-13":["부호, 지수, 소수부의 폭","1비트 8비트 23비트","0 10000001 011…0"],
 "cq02-17":["AND에서 0은 지우개","1 0 1 0","1 1 0 0","1 0 0 0"],
 "cq02-18":["XOR에서 다른 자리만 1","1 0 1 1","1 0 0 1","0 0 1 0"],
 "cq03-1":["입력이 둘일 때 진리표","A B AND OR XOR","0 0 0 0 0","0 1 0 1 1","1 0 0 1 1","1 1 1 1 0"],
 "cq03-7":["아래 두 칸에서 B만 달라요","A＼B 0 1","0 0 0","1 1 1"],
 "cq03-16":["오른쪽 끝에 한 칸씩 넣기","0 0 0 1","0 0 1 0","0 1 0 1"],
 "cq04-11":["16비트 안의 세 구역","연산 레지스터 주소","5비트 3비트 8비트"],
 "cq05-1":["같은 시각에 세로로 보세요","시간 1 2 3","A 세탁 건조 —","B — 세탁 건조"],
 "cq05-2":["명령 A가 해독할 때 B는 인출","클록 1 2 3 4 5 6","A 인출 해독 연산 접근 기록 —","B — 인출 해독 연산 접근 기록"],
 "cq06-14":["16비트 주소의 경계","태그 칸번호 위치","6비트 6비트 4비트"],
 "cq06-15":["위에서 아래로 요청 1개씩 처리","요청 FIFO LRU","A A A","B A,B A,B","A A,B A,B","C C,B A,C"],
 "cq07-2":["디스크에 들어간 자료","구성 1번 2번","분산 A B","복제 AB AB"],
 "cq07-3":["각 칸을 위에서 아래로 XOR","자료A 1 0 1 0","자료B 1 1 0 0","검사값 0 1 1 0"],
 "cq09-8":["한 칸이 1초인 작업표","A A A A A A B B","B B A A A A A A"],
 "cq09-10":["한 칸은 1초, 두 칸씩 교대","A A B B A A B A"],
 "cq09-13":["시간 0에서 시작, 한 칸은 1초","A A A A B B B"],
 "cq10-1":["한 칸당 1 KiB, 빈칸 두 개","사용 사용 사용 사용","사용 사용 사용 사용","사용 사용 빈칸 빈칸"],
 "cq10-2":["페이지 번호만 바꿔요","논리 2 52","물리 5 52"],
 "cq10-10":["부재는 ×, 적중은 ○","요청 A B A C A","FIFO × × ○ × ×","LRU × × ○ × ○"],
 "cq12-3":["두 입력이 모두 1인 칸만 남아요","0 1 1 0","0 0 1 1","0 0 1 0"],
 "cq12-5":["한 바퀴를 돌 때마다 갱신","i 1 2 3","합계 1 3 6"],
 "cq12-7":["첫 번호는 0","번호 0 1 2 3","값 7 8 0 0"],
 "cq13-2":["한 칸이 4바이트","칸 a[0] a[1] a[2]","주소 100 104 108"],
 "cq15-1":["아래로 갈수록 행 번호가 커져요","100 104 108 112 116","120 124 128 132 136","140 144 148 152 156"],
 "cq15-10":["한 바퀴 돌아 0번에 새 값 추가","0 1 2 3 4","새값 빈칸 A B C"],
 "cq16-5":["루트 A의 왼쪽과 오른쪽","_ A _","↙ _ ↘","B _ C"],
 "cq16-8":["형제 7과 8의 순서에 주목","_ _ _ _ 9 _ _ _ _","_ _ _ ↙ _ ↘ _ _ _","_ _ 7 _ _ _ 8 _ _","_ ↙ _ _ _ _ _ _ _","2 _ _ _ _ _ _ _ _"],
 "cq16-14":["같은 길을 양방향으로 표시","대상 A B C","A 0 1 1","B 1 0 0","C 1 0 0"],
 "cq16-15":["A에서 출발해 B를 먼저 고르기","_ _ _ _ A _ _ _ _","_ _ _ ↙ _ ↘ _ _ _","_ _ B _ _ _ C _ _","_ ↙ _ _ _ _ _ _ _","D _ _ _ _ _ _ _ _"],
 "cq16-19":["회전 뒤의 부모와 자식","_ 20 _","↙ _ ↘","10 _ 30"],
 "cq18-12":["검사와 자료가 들어갈 위치","1 2 3 4 5 6 7","검사 검사 자료 검사 자료 자료 자료"],
 "cq18-17":["재전송할 번호만 남기면","방식 1 2 3 4","일괄 — 재전송 재전송 재전송","선택 — 재전송 — —"],
 "cq19-2":["마스크의 마지막 여덟 칸","128 64 32 16 8 4 2 1","1 1 0 0 0 0 0 0"],
 "cq19-4":["77이 들어 있는 두 번째 구역","0–63 64–127 128–191 192–255","— 77 — —"],
 "cq19-7":["헤더를 제외한 자료만 계산","조각 시작위치 오프셋","1 0 0","2 1480 185","3 2960 370"],
 "cq21-12":["학생을 고르면 행, 항목을 고르면 열","이름 학년 학과","수아 1 문학","지훈 2 전산"],
 "cq21-17":["반별로 먼저 모으기","반 점수 평균","1반 70,90 80","2반 60,80 70"],
 "cq22-4":["두 잔액의 합은 5만 원","시점 A B","송금전 3만원 2만원","송금후 2만원 3만원"],
 "cq24-8":["가로 한 행의 바이트 수","화소1 화소2 화소3 채움","3 3 3 3"]
};
const COMPUTER_INTROS={"cg01":"cg01","cg02":"cq02-9","cg03":"cq03-10","cg04":"cq04-13","cg05":"cq05-1","cg06":"cg06","cg07":"cq07-13","cg08":"cq08-7","cg09":"cq09-13","cg10":"cq10-10","cg11":"cg11","cg12":"cq12-2","cg13":"cq13-3","cg14":"cq14-4","cg15":"cg15","cg16":"cq16-8","cg17":"cq17-10","cg18":"cg18","cg19":"cq19-4","cg20":"cq20-3","cg21":"cg21","cg22":"cq22-1","cg23":"cq23-20","cg24":"cq24-4","cg25":"cq25-15","cg26":"cg26"};
// 제어가 1일 때 켜지는 3상 버퍼. 끌 때 데이터 값은 그대로 두고 출력만 분리한다.
function threeStateLab(){
 const root=elem('section',undefined,'gate-lab');
 const output=elem('strong'),note=elem('p'),live=elem('div');
 let a=0,c=1;
 const data=btn('',()=>{a=1-a;draw();},'secondary');
 const enable=btn('',()=>{c=1-c;draw();},'secondary');
 data.type=enable.type='button';
 live.setAttribute('aria-live','polite');
 live.append(output,note);
 root.append(elem('b','3상 버퍼를 직접 켜고 끄기'),elem('p','데이터를 0에 두고 제어를 꺼 보세요.'),data,enable,live);
 function draw(){
  data.textContent='데이터 A = '+a;enable.textContent='제어 C = '+c+(c?' (켜짐)':' (꺼짐)');
  output.textContent='출력 Y = '+(c?a:'Z');
  note.textContent=c?'입력 '+a+'을 그대로 내보내요.': '입력이 '+a+'이어도 선에 신호를 보내지 않아요.';
 }
 draw();return root;
}
function nandLab(){
 const lab=elem('details',undefined,'gate-lab');
 lab.append(elem('summary','NAND만으로 NOT, AND, OR 만들기'),
  elem('p','같은 종류의 블록을 여러 개 연결해요. 출력 끝의 작은 원은 결과를 뒤집는다는 표시예요.'));
 const gates=[
  ['NOT / NAND 1개','A를 두 입력에 함께 넣으면 A′가 나와요. 0을 넣으면 1, 1을 넣으면 0이에요.'],
  ['AND / NAND 2개','첫 번째 출력 (AB)′를 다음 NAND의 두 입력에 넣어요. 두 번 뒤집어 AB가 돼요.'],
  ['OR / NAND 3개','앞의 두 NAND로 A와 B를 각각 뒤집어요. 마지막 NAND가 (A′B′)′ = A + B를 만들어요.']
 ];
 for(const [i,[label,text]] of gates.entries()){
  const wires=[
   'M28 28H76M76 19V37M76 19H97M76 37H97M147 28H209',
   'M28 19H50M28 37H50M100 28H126M126 19V37M126 19H147M126 37H147M197 28H211',
   'M28 26H38M38 17V35M38 17H52M38 35H52M28 78H38M38 69V87M38 69H52M38 87H52M102 26H123V43H147M102 78H123V61H147M197 52H211'
  ][i];
  const shape=(x,y)=>'M'+x+' '+(y-17)+'h23a17 17 0 0 1 0 34h-23z M'+(x+40)+' '+y+'a5 5 0 1 0 10 0a5 5 0 1 0 -10 0';
  const icons=[shape(97,28),shape(50,28)+shape(147,28),shape(52,26)+shape(52,78)+shape(147,52)];
  const diagram=koVector('0 0 260 '+(i===2?104:56),[wires,icons[i]],'gate-diagram');
  if(document.createElementNS){
   const labels=[[['A',10,28],['A′',216,28]],[['A',10,19],['B',10,37],['AB',216,28]],[['A',10,26],['B',10,78],['A+B',216,52]]][i];
   for(const [word,x,y] of labels){
    const t=document.createElementNS('http://www.w3.org/2000/svg','text');
    t.setAttribute('x',x);t.setAttribute('y',y+5);t.textContent=word;diagram.append(t);
   }
  }
  lab.append(elem('strong',label),diagram,elem('p',text));
 }
 return lab;
}
function gateSymbols(){
 const list=elem('details',undefined,'gate-lab');
 list.append(elem('summary','회로 기호와 부정 기호 비교'),elem('p','출력에 작은 원을 붙이면 결과를 뒤집어요. 식에서는 ′ 또는 윗줄로 표시해요.'));
 const table=elem('table');
 for(const [name,formula] of [['AND','AB'],['OR','A + B'],['XOR','A ⊕ B']]){
  const row=elem('tr');
  for(const negative of [false,true]){
   const cell=elem('td'),and=name==='AND',xor=name==='XOR';
   const outline=and?'M30 8H55A20 20 0 0 1 55 48H30Z':'M24 8Q48 8 61 15Q70 20 75 28Q70 36 61 41Q48 48 24 48Q40 28 24 8Z';
   const wire='M5 18H30M5 38H30';
   const svg=koVector('0 0 108 56',[wire+(negative?'M85 28H103':'M75 28H103'),outline+(xor?'M17 8Q33 28 17 48':'')+(negative?'M75 28a5 5 0 1 0 10 0a5 5 0 1 0 -10 0':'')],'gate-diagram');
   cell.append(elem('b',negative?(xor?'XNOR':'N'+name):name),svg,elem('span',negative?'('+formula+')′':formula));
   row.append(cell);
  }
  table.append(row);
 }
 list.append(table);return list;
}
function lampExample(card,items,point){
 const [onlyA,onlyB]=items.map(item=>item.split('~'));
 const switches=elem('div',undefined,'lamp-controls'),light=elem('output'),status=elem('span');
 const bits=[1,0],controls=bits.map((_,i)=>{
  const button=btn('',()=>{bits[i]^=1;draw()});
  button.type='button';button.setAttribute('aria-label','스위치 '+(i?'B':'A'));
  switches.append(button);return button;
 });
 const bulb=elem('span',undefined,'lamp-bulb');bulb.setAttribute('aria-hidden','true');
 light.append(bulb,status);switches.append(light);
 const table=elem('table',undefined,'lamp-truth'),head=elem('thead'),header=elem('tr'),body=elem('tbody');
 table.setAttribute('aria-label','스위치 A와 B에 따른 전등의 진리표');
 for(const label of ['번호','A','B','전등 F']){
  const th=elem('th',label);th.scope='col';header.append(th);
 }
 head.append(header);table.append(head,body);
 const rows=[],calculation=elem('span',undefined,'lamp-calculation');
 for(let n=0;n<4;n++){
  const a=n>>1,b=n&1,row=elem('tr');
  row.append(elem('td',String(n)),elem('td',String(a)),elem('td',String(b)),elem('td',a!==b?'1 켜짐':'0 꺼짐'));
  rows.push(row);body.append(row);
 }
 function draw(){
  const [a,b]=bits,on=a!==b;
  controls.forEach((button,i)=>{
   button.textContent=(i?'B':'A')+' = '+bits[i];
   button.setAttribute('aria-pressed',String(!!bits[i]));
  });
  rows.forEach((row,i)=>row.setAttribute('aria-current',String(i===2*a+b)));
  light.dataset.on=String(on);
  status.textContent=on?'F = 1 켜짐':'F = 0 꺼짐';
  calculation.textContent='지금은 '+(2*a+b)+'번이에요. F = '+(a&(1-b))+' + '+((1-a)&b)+' = '+Number(on);
 }
 draw();
 card.append(elem('p','0은 꺼짐, 1은 켜짐이에요. 두 스위치를 눌러 보세요. 표에서 지금 상태가 강조돼요.'),switches,table);
 card.append(elem('strong','전등이 켜지는 2번과 1번을 볼까요?'),
  basicsLines('**2번은 A만 켜져요.** A는 1이고 B는 0이에요. AND는 둘 다 1이어야 하니까 B를 뒤집어 1로 만들어요. B를 뒤집었다는 표시가 B′예요.'),
  elem('p','A AND B′ = '+onlyA[1],'cg-point'),
  basicsLines('**1번은 B만 켜져요.** A는 0이고 B는 1이니까 이번에는 A를 뒤집어요.'),
  elem('p','A′ AND B = '+onlyB[1],'cg-point'),
  basicsLines('AB′와 A′B는 각각 딱 한 가지 입력에서만 1이 돼요. 이렇게 모든 입력 변수를 AND로 묶은 식 하나를 **최소항**이라고 해요.'));
 const sum=elem('div',undefined,'lamp-sum');
 sum.append(elem('b',onlyA[0]+' 또는 '+onlyB[0]),elem('strong','F = '+onlyA[1]+' + '+onlyB[1]),
  elem('span','+는 OR예요. '+point),calculation);
 card.append(sum);
 const more=elem('details',undefined,'first-check');
 more.append(elem('summary','같은 전등을 꺼지는 경우로 표현하면?'),
  basicsLines('표에서 F가 0인 경우는 0번과 3번이에요. 이번에는 각각 **그때만 0이 되는 식**을 만들어요. OR는 두 값이 모두 0일 때만 0이에요.'),
  basicsLines('**둘 다 꺼짐**  A와 B가 모두 0이므로 A + B가 0이에요.'),
  basicsLines('**둘 다 켜짐**  A와 B가 모두 1이므로 둘 다 뒤집으면 A′ + B′가 0이에요.'),
  basicsLines('이렇게 모든 입력 변수를 OR로 묶은 식 하나가 **최대항**이에요. 어느 하나라도 0이면 불이 꺼지도록 두 식을 AND로 이어요.'),
  elem('p','F = (A + B)(A′ + B′)','cg-point'),
  basicsLines('두 식 모두 각 항에 A와 B가 빠짐없이 들어가서 **표준형**이에요. 표의 번호로 쓰면 켜지는 경우는 Σm(1, 2), 꺼지는 경우는 ΠM(0, 3)이에요.'));
 card.append(more);
}
function karnaughExample(card,outputs,answer){
 const lab=elem('div',undefined,'kmap-lab'),pair=elem('div',undefined,'kmap-pair');
 const values=outputs.split(' '),rows=[],cells=[],note=elem('p',undefined,'kmap-note');
 note.setAttribute('aria-live','polite');
 function makeTable(title,labels){
  const table=elem('table'),head=elem('thead'),row=elem('tr'),body=elem('tbody');
  for(const label of labels){
   const th=elem('th',label);th.scope='col';row.append(th);
  }
  head.append(row);table.append(elem('caption',title),head,body);
  return {table,body};
 }
 const truth=makeTable('① 주어진 진리표',['입력 A','입력 B','출력 F']);
 const map=makeTable('② 같은 값을 옮긴 카르노 맵',['출력 F','B = 0','B = 1']);
 function select(i){
  rows.forEach((row,j)=>{
   row.setAttribute('aria-current',String(i===j));
   cells[j].setAttribute('aria-pressed',String(i===j));
  });
  const a=i>>1,b=i&1;
  note.textContent='A = '+a+'인 행과 B = '+b+'인 열이 만나는 '+(b?'오른쪽':'왼쪽')+(a?' 아래':' 위')+' 칸에 출력값 '+values[i]+'을 적어요.';
 }
 for(const a of [0,1]){
  const band=elem('tr'),label=elem('th','A = '+a);label.scope='row';band.append(label);
  for(const b of [0,1]){
   const i=2*a+b,f=values[i],row=elem('tr'),cell=elem('td');
   row.append(elem('td',String(a)),elem('td',String(b)),elem('td',f));
   row.onclick=()=>select(i);
   truth.body.append(row);rows.push(row);
   const button=btn(f,()=>select(i));
   button.type='button';button.setAttribute('aria-label','입력 A '+a+', B '+b+', 출력 '+f);
   cell.append(button);band.append(cell);cells.push(button);
  }
  map.body.append(band);
 }
 truth.table.className='kmap-truth';map.table.className='kmap-grid';
 pair.append(truth.table,map.table);select(2);
 const toggle=btn('',()=>group(map.table.dataset.group!=='true'),'kmap-toggle');
 toggle.type='button';
 function group(on){
  toggle.textContent=on?'묶음 풀고 최소항 보기':'두 칸 다시 묶기';
  map.table.dataset.group=String(on);
  cells.forEach((button,i)=>{
   if(values[i]==='1')button.textContent=on?'1':(i===0?'1 (A′B′)':'1 (AB′)');
  });
 }
 group(true);
 lab.append(elem('p','진리표의 한 행이나 맵의 숫자를 눌러 보세요. 같은 입력과 출력이 두 표에서 함께 표시돼요.'),pair,note,toggle);
 lab.append(elem('strong','③ 왼쪽 두 칸을 묶으면 왜 A가 빠질까요?'),
  basicsLines('두 칸 모두 **B는 0**이에요. 위 칸은 A가 0이고 아래 칸은 A가 1인데, 어느 쪽이든 출력이 1이죠. 그래서 이 묶음은 **B가 0**이라는 조건 하나로 충분해요.'));
 const result=elem('div',undefined,'kmap-result');
 result.append(elem('span','B가 0이면 F는 1, B가 1이면 F는 0'),
  elem('strong',answer),elem('span','B′는 B를 뒤집은 값이에요. 진리표의 네 경우와 모두 일치해요.'));
 lab.append(result,elem('strong','앞에서 배운 최소항으로도 확인해 봐요.'));
 const proof=elem('div',undefined,'kmap-proof');
 for(const [formula,why] of [['A′B′ + AB′','왼쪽 위 칸 A′B′와 왼쪽 아래 칸 AB′를 OR로 이어요.'],['(A′ + A)B′','두 항에 공통인 B′를 묶어요.'],['1 AND B′ = B′','A와 A′ 중 하나는 항상 1이에요.']]){
  const step=elem('div');step.append(elem('b',formula),elem('span',why));proof.append(step);
 }
 const wrap=elem('details',undefined,'first-check');
 wrap.append(elem('summary','왜 열 순서가 00, 01, 11, 10일까요?'),
  elem('p','이번에는 입력 C를 하나 더 두고, C가 바뀌어도 출력은 그대로라고 해 봐요. 세로에는 C를, 가로에는 A와 B를 나란히 적어요. 10은 A가 1이고 B가 0이라는 뜻이에요.'));
 const order=[0,1,3,2],wide=makeTable('같은 함수에 입력 C를 추가한 예',['A, B',...order.map(i=>i.toString(2).padStart(2,'0'))]);
 wide.table.className='kmap-wide';
 for(const c of [0,1]){
  const row=elem('tr'),th=elem('th','C = '+c);th.scope='row';row.append(th);
  for(const i of order)row.append(elem('td',values[i]));
  wide.body.append(row);
 }
 wrap.append(wide.table,basicsLines('01과 10은 두 자리 모두 달라요. 01 옆에 11을 두면 **이웃한 칸마다 한 자리만** 달라져요. 이 순서를 그레이 코드라고 해요.'),
  basicsLines('양 끝의 **00과 10**도 A만 달라서 이웃이에요. 네 모서리의 1을 한 번에 묶으면 A와 C는 바뀌고 B만 0으로 같아서 역시 **B′**가 남아요.'),
  elem('p','상하좌우로 이웃한 1을 1, 2, 4, 8칸처럼 2의 거듭제곱 크기의 직사각형으로 묶어요. 대각선 두 칸만 묶을 수는 없어요.'));
 lab.append(proof,wrap);card.append(lab);
}
// NOR 두 개의 안정된 출력과 교차 되먹임. S=R=1인 금지 상태는 실습에서 선택하지 않는다.
function latchDiagram(s,r,q){
 const inv=1-q;
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 346" width="800" height="692" lang="ko">
 <title>NOR 게이트 두 개로 만든 R-S 래치</title>
 <desc>위 게이트의 출력 Q는 아래 게이트로, 아래 게이트의 출력 Q′는 위 게이트로 되돌아갑니다. 가운데 교차점에서는 연결되지 않습니다.</desc>
 <style>
  text { font:700 21px Arial,"Malgun Gothic",sans-serif; text-anchor:middle; fill:currentColor }
  .sub {font-size:16px;font-weight:600}
  .wire {fill:none;stroke:currentColor;stroke-width:3;stroke-linejoin:round}
  .bit0 {color:#596677}
  .bit1 {color:#045fc4}
  .bit1 .wire {stroke-width:4.5}
 </style>
 <rect width="400" height="346" rx="16" fill="#fafbfd"/>
 <g color="#192e44">
  <text x="200" y="29">NOR 게이트 두 개의 연결</text>
  <text x="200" y="332" class="sub">파란 선은 1, 회색 선은 0, ● 표시가 연결점</text>
 </g>
 <g class="bit${r}" fill="currentColor">
  <text x="42" y="54" class="sub">끄기</text>
  <text x="42" y="79">R = ${r}</text>
  <path class="wire" d="M78 72H144"/><path d="M114 65l13 7-13 7Z"/>
 </g>
 <g class="bit${s}" fill="currentColor">
  <text x="42" y="307" class="sub">켜기</text>
  <text x="42" y="287">S = ${s}</text>
  <path class="wire" d="M78 280H144"/><path d="M114 273l13 7-13 7Z"/>
 </g>
 <g class="bit${q}" fill="currentColor">
  <text x="353" y="74" class="sub">전등</text>
  <text x="353" y="99">Q = ${q}</text>
  <path class="wire" d="M242 92H310 M280 92V131L87 221V240H144"/>
  <circle cx="280" cy="92" r="5.5"/><path d="M114 233l13 7-13 7Z M298 85l13 7-13 7Z"/>
  <text x="42" y="247">Q = ${q}</text>
 </g>
 <g class="bit${inv}" fill="currentColor">
  <text x="353" y="242" class="sub">반대 출력</text>
  <text x="353" y="267">Q′ = ${inv}</text>
  <path d="M280 221L87 131" fill="none" stroke="#fafbfd" stroke-width="12"/>
  <path class="wire" d="M242 260H310 M280 260V221L87 131V112H144"/>
  <circle cx="280" cy="260" r="5.5"/><path d="M114 105l13 7-13 7Z M298 253l13 7-13 7Z"/>
  <text x="42" y="119">Q′ = ${inv}</text>
 </g>
 <g stroke="#192e44" stroke-width="3" fill="#e6edf6">
  <path d="M129 56Q159 92 129 128Q200 131 228 92Q200 53 129 56Z"/>
  <path d="M129 224Q159 260 129 296Q200 299 228 260Q200 221 129 224Z"/>
  <circle cx="235" cy="92" r="7" fill="white"/><circle cx="235" cy="260" r="7" fill="white"/>
 </g>
 <g color="#192e44"><text x="181" y="99">NOR</text><text x="181" y="267">NOR</text></g>
</svg>`);
}
function latchExample(card,items,point){
 const lab=elem('div',undefined,'rs-lab'),controls=elem('div',undefined,'rs-controls');
 const panel=elem('div',undefined,'rs-panel'),inputs=elem('span'),lamp=elem('output'),status=elem('span');
 const bulb=elem('span',undefined,'lamp-bulb'),note=elem('p',undefined,'rs-note');
 bulb.setAttribute('aria-hidden','true');lamp.append(bulb,status);panel.append(inputs,lamp);
 panel.setAttribute('aria-live','polite');panel.setAttribute('aria-atomic','true');
 const table=elem('table'),head=elem('thead'),header=elem('tr'),body=elem('tbody');
 for(const label of ['동작','S','R','전등 Q']){
  const th=elem('th',label);th.scope='col';header.append(th);
 }
 head.append(header);table.append(head,body);
 const rows=items.map(item=>{
  const [label,s,r,out]=item.split('~'),tr=elem('tr'),th=elem('th',label);th.scope='row';
  tr.append(th,elem('td',s),elem('td',r),elem('td',out));body.append(tr);return tr;
 });
 const circuit=elem('img',undefined,'rs-circuit'),path=elem('p',undefined,'rs-path');
 circuit.width=400;circuit.height=346;
 // 꺼 둔 전등에서 시작한다. 손을 떼면 두 입력만 0이 되고 Q는 그대로다.
 let q=0;
 function show(s,r,initial=false){
  if(s)q=1;
  if(r)q=0;
  inputs.textContent='S = '+s+'　R = '+r;
  lamp.dataset.on=String(!!q);
  status.textContent='Q = '+q+(q?' 켜짐':' 꺼짐');
  circuit.src=latchDiagram(s,r,q);
  circuit.alt='위 NOR는 R = '+r+'과 아래 출력 Q′ = '+(1-q)+'을 받아 Q = '+q+'을 내요. 아래 NOR는 S = '+s+'과 위 출력 Q = '+q+'을 받아 Q′ = '+(1-q)+'을 내요.';
  path.textContent=q?'위쪽 출력 Q = 1이 아래로 돌아가요. 아래 NOR는 1을 받았으니 Q′ = 0을 내요.':'아래쪽 출력 Q′ = 1이 위로 돌아가요. 위 NOR는 1을 받았으니 Q = 0을 내요.';
  const index=s?0:r?2:q?1:3;
  rows.forEach((row,i)=>row.setAttribute('aria-current',String(i===index)));
  note.textContent=initial?'지금은 꺼 둔 상태예요. S 켜기를 누른 다음 손 떼기를 눌러 보세요.':
   s||r?(s?'S만 1이라 불이 켜져요.':'R만 1이라 불이 꺼져요.')+' 이제 손 떼기를 눌러 보세요.':
   q?'두 버튼을 놓아도 켜져 있죠? 이번엔 R 끄기를 누르고 손을 떼 보세요.':'손을 떼기 전에 불이 꺼져 있었으니 계속 꺼져 있어요.';
 }
 for(const [label,s,r] of [['S 켜기',1,0],['손 떼기',0,0],['R 끄기',0,1]]){
  const b=btn(label,()=>show(s,r));b.type='button';controls.append(b);
 }
 show(0,0,true);
 lab.append(basicsLines('**S(Set)**는 켜기, **R(Reset)**은 끄기 버튼이에요. 누른 버튼은 1, 놓은 버튼은 0이에요. **Q**는 전등의 현재 상태예요.'),
  controls,panel,note,circuit,path,
  basicsLines('**●에서 선이 갈라져** 상대편 게이트로 돌아가요. 가운데 X에서는 두 선이 연결되지 않아요.'),
  table,basicsLines(point),
  elem('strong','왜 기억할 수 있을까요?'),
  basicsLines('NOR 게이트는 두 입력이 모두 0일 때만 1을 내요. 이 게이트 두 개가 서로의 출력을 입력으로 받아요. 이 **되먹임(Feedback)** 덕분에 손을 떼도 값이 남아요.'),
  elem('strong','두 버튼을 동시에 누르면?'),
  basicsLines('두 출력 Q와 Q′는 원래 하나가 1이면 다른 하나는 0이에요. S와 R이 모두 1이면 두 게이트 모두 0을 내서 이 관계가 깨져요. 그래서 **11은 금지(불능)**예요.'));
 const timing=elem('details',undefined,'rs-timing');
 timing.append(elem('summary','래치와 플립플롭의 차이'),
  elem('p','래치와 플립플롭(Flip-Flop)은 둘 다 1비트를 기억해요. 이번엔 값을 언제 저장할지 알려 주는 신호를 추가해 볼게요.'),
  basicsLines('**레벨(Level)**은 신호가 1이나 0인 상태예요. **에지(Edge)**는 신호가 바뀌는 순간이에요.'),
  elem('p','신호가 0에서 1로 올라갈 때 입력값은 0이었어요. 신호가 계속 1인 동안 입력값만 1로 바꾸면 어떻게 될까요?'));
 const compare=elem('table');
 for(const [i,values] of [['시점','올라간 순간','그 직후'],['신호','0 → 1','1 유지'],['입력값','0','1로 변경'],['래치 출력','0','1로 변경'],['플립플롭 출력','0','0 유지']].entries()){
  const tr=elem('tr');
  values.forEach((v,j)=>{const cell=elem(i===0||j===0?'th':'td',v);if(!i||!j)cell.scope=i?'row':'col';tr.append(cell);});compare.append(tr);
 }
 timing.append(compare,basicsLines('**래치**는 허용 신호가 1인 동안 문을 열어 둔 셈이에요. 그동안은 입력이 바뀌면 출력도 따라 바뀌어요.'),
  basicsLines('**상승 에지 플립플롭**은 사진을 찍듯 클록(Clock)이 0에서 1로 바뀌는 순간의 값만 저장해요. 다음 상승 에지까지 0을 유지해요.'));
 lab.append(timing);card.append(lab);
}
const COMPUTER_EXPLAINS={
 'cq04-3':[
  '# 기호부터 읽기',
  '**상태 비트**는 방금 한 계산이 어땠는지 0이나 1로 적어 두는 표시예요.',
  '**Z**(Zero)는 결과가 0이면 1이에요.',
  '**C**(Carry)는 맨 윗자리에서 올림이 밖으로 나가면 1이에요.',
  '**V**(Overflow)는 부호 있는 수로 읽었을 때 답이 범위를 넘어 틀리면 1이에요.',
  '# C와 V는 왜 따로 있을까요?',
  '같은 네 칸도 부호 없이 읽으면 0부터 15까지, 부호 있게 읽으면 −8부터 7까지예요. 덧셈에서 C는 부호 없이 읽을 때, V는 부호 있게 읽을 때 넘쳤는지 알려 줘요.',
  {label:'덧셈 네 가지의 C와 V',head:['계산','남는 값','C','V','부호 있게 읽으면'],rows:[
   ['1111 + 0001','0000','1','0','−1 + 1 = 0, 맞음'],
   ['0101 + 0100','1001','0','1','5 + 4인데 −7, 틀림'],
   ['1000 + 1000','0000','1','1','−8 + −8인데 0, 틀림'],
   ['0010 + 0011','0101','0','0','2 + 3 = 5, 맞음']
  ]},
  '# V를 빨리 찾는 법',
  '맨 앞 칸이 부호예요. **같은 부호끼리 더했는데 답의 부호가 바뀌면 V = 1**이에요. 부호가 다른 두 수를 더하면 V는 늘 0이에요.',
  '확인: 0110 + 0011 = 1001이면 양수끼리 더했는데 음수가 나왔으니 V = 1, 밖으로 나간 올림은 없으니 C = 0이에요.'
 ],
 'cq04-10':[
  '# 낱말부터 읽기',
  '**주소 수**는 명령 한 줄에 값의 위치를 몇 개 적는지예요.',
  '**누산기**(AC, Accumulator)는 계산할 값과 결과를 담아 두는 CPU 안의 정해진 칸이에요. 늘 그 칸을 쓰기로 정해서 이름을 적지 않아요.',
  '**스택**은 접시 더미처럼 맨 위에만 넣고(PUSH) 맨 위에서만 꺼내는(POP) 저장 공간이에요. 더할 값은 늘 맨 위 두 개라 위치를 적지 않아요.',
  '# C = A + B를 네 방식으로 쓰면',
  {label:'주소 수에 따른 프로그램',head:['방식','프로그램','줄 수'],rows:[
   ['3주소','ADD C, A, B','1줄'],
   ['2주소','MOV C, A → ADD C, B','2줄'],
   ['1주소','LOAD A → ADD B → STORE C','3줄'],
   ['0주소','PUSH A → PUSH B → ADD → POP C','4줄']
  ]},
  '# 왜 줄 수가 늘어날까요?',
  '한 줄에 적는 위치가 줄면 명령 한 줄은 짧아져요. 대신 값을 정해진 곳에 옮기는 줄이 따로 필요해서 프로그램은 길어져요.',
  '0주소라는 이름은 ADD 같은 연산 명령에 주소가 없다는 뜻이에요. PUSH와 POP에는 옮길 위치를 적어요.',
  '확인: LOAD와 STORE가 보이고 ADD 뒤에 이름이 하나면 1주소 방식이에요.'
 ],
 'cq04-18':[
  '# 낱말부터 읽기',
  '**제어 신호**는 CPU 안의 장치 하나에 “지금 움직여라” 하고 보내는 신호예요.',
  '**마이크로 명령어**는 같은 순간에 보낼 제어 신호를 적은 한 줄이에요.',
  '# 신호 8개 가운데 3번과 5번을 켜려면',
  '번호는 0번부터 7번까지이고 왼쪽 칸이 0번이에요.',
  {label:'수평형과 수직형 비교',head:['비교','수평형','수직형'],rows:[
   ['적는 법','신호마다 한 칸','신호의 번호'],
   ['3번과 5번 켜기','00010100 한 줄','011, 101 두 줄'],
   ['한 줄 길이','8비트','3비트'],
   ['해독','거의 필요 없어 빠름','번호를 풀어야 해 느림'],
   ['동시에 켜기','쉬움','어려움']
  ]},
  '# 이름은 왜 수평과 수직일까요?',
  '수평형은 한 줄이 가로로 길어요. 수직형은 한 줄이 짧은 대신 줄 수가 늘어 세로로 길어져요.',
  '확인: 신호가 16개면 수평형은 16비트, 수직형은 2⁴ = 16이라 4비트예요.'
 ],
 'cq05-6':[
  '# 글자부터 읽기',
  '**S**(Single)는 하나, **M**(Multiple)은 여럿이에요. **I**(Instruction)는 명령, **D**(Data)는 데이터예요.',
  '앞의 두 글자가 명령, 뒤의 두 글자가 데이터예요. SIMD는 SI + MD, 명령 하나에 데이터 여럿이에요.',
  '# 네 가지 모두 보기',
  {label:'플린 분류 네 가지',head:['이름','명령','데이터','예'],rows:[
   ['SISD','하나','하나','처리기 하나가 차례로 계산'],
   ['SIMD','하나','여럿','배열 처리기, 벡터 처리기'],
   ['MISD','여럿','하나','실제로 쓰는 예가 거의 없음'],
   ['MIMD','여럿','여럿','다중 프로세서, 클러스터']
  ]},
  '# 헷갈리는 곳',
  '파이프라인은 여러 명령의 단계를 겹치지만 명령 흐름은 하나예요. 그래서 그 자체로는 SISD로 봐요.',
  '확인: 처리기 네 개가 서로 다른 프로그램을 각자의 자료로 돌리면 MIMD예요.'
 ],
 'cq06-14':[
  '# 낱말부터 읽기',
  '**블록**은 메모리에서 한 번에 가져오는 묶음이고, 캐시의 칸 하나에 블록 하나가 들어가요.',
  '**태그**는 그 칸에 지금 어느 블록이 들어 있는지 적은 이름표예요.',
  '**세트**는 캐시의 칸을 몇 개씩 묶은 모둠이에요.',
  '# 태그는 왜 필요할까요?',
  '칸이 4개면 1번, 5번, 9번, 13번 블록은 4로 나눈 나머지가 모두 1이라 같은 1번 칸에 와요. 칸만 봐서는 누구인지 몰라서 나눈 몫을 태그로 적어요. 13 ÷ 4는 몫 3, 나머지 1이니 1번 칸에 태그 3이에요.',
  '# 13번 블록은 어디에 앉을까요?',
  '칸 4개로 비교해요. 집합 연관은 두 칸씩 묶어 세트가 2개예요.',
  {label:'캐시 사상 세 가지',head:['방식','앉는 곳','특징'],rows:[
   ['직접 사상','1번 칸 하나(13 ÷ 4의 나머지)','단순하지만 자리다툼이 잦음'],
   ['완전 연관','네 칸 중 아무 데나','자리다툼은 적지만 태그를 모두 비교'],
   ['집합 연관','1번 세트의 두 칸 중 아무 데나(13 ÷ 2의 나머지)','둘의 중간']
  ]},
  '# 주소를 자르는 법',
  '주소 16비트, 블록 16바이트, 캐시 64칸이에요. 블록 안 위치는 2⁴ = 16이라 늘 4비트예요.',
  {label:'사상 방식별 주소 비트',head:['방식','태그','고르는 번호','블록 안 위치'],rows:[
   ['직접 사상','6','칸 번호 6','4'],
   ['2칸씩 집합 연관','7','세트 번호 5','4'],
   ['완전 연관','12','없음','4']
  ]},
  '두 칸씩 묶으면 64 ÷ 2 = 32세트이고 2⁵ = 32라 세트 번호는 5비트예요. 남는 비트가 태그예요.',
  '확인: 한 세트에 칸을 많이 묶을수록 세트 번호는 짧아지고 태그는 길어져요.'
 ],
 'cq09-7':[
  '# 낱말부터 읽기',
  '**선점**은 실행 중인 작업에게서 CPU를 빼앗아 다른 작업에 줄 수 있다는 뜻이에요.',
  '**비선점**은 한번 CPU를 받으면 끝나거나 스스로 내놓을 때까지 빼앗지 않는다는 뜻이에요.',
  '**기아**는 차례가 계속 밀려 실행되지 못하는 상태예요.',
  '# 기법별로 가르기',
  {label:'스케줄링 기법의 선점과 기아',head:['기법','갈래','먼저 고르는 작업','기아'],rows:[
   ['FCFS','비선점','먼저 온 작업','없음'],
   ['SJF','비선점','실행 시간이 짧은 작업','생김'],
   ['HRN','비선점','응답률이 높은 작업','막아 줌'],
   ['RR','선점','차례대로 같은 시간씩','없음'],
   ['SRT','선점','남은 시간이 짧은 작업','생김'],
   ['다단계 큐','선점','위쪽 줄의 작업','생김'],
   ['우선순위','둘 다 가능','순위가 높은 작업','생김']
  ]},
  '다단계 피드백 큐도 선점이에요. 오래 기다린 작업을 위쪽 줄로 올려 주면 기아를 줄일 수 있어요.',
  '# SJF와 SRT는 무엇이 다를까요?',
  'SJF는 CPU가 빌 때만 비교해요. SRT는 새 작업이 올 때마다 남은 시간을 비교해요.',
  '확인: 5초 남은 작업이 실행 중일 때 2초짜리가 오면 SJF는 하던 작업을 계속하고, SRT는 2초짜리로 바꿔요.'
 ],
 'cq09-14':[
  '# 기호부터 읽기',
  '**세마포어 S**는 지금 쓸 수 있는 자리 수를 적어 둔 정수예요.',
  '**P**는 네덜란드어 Proberen(시도하다)의 첫 글자예요. 들어가도 되는지 시도하는 연산이고 wait라고도 해요.',
  '**V**는 네덜란드어 Verhogen(늘리다)의 첫 글자예요. 자리를 돌려주는 연산이고 signal이라고도 해요.',
  '**원자적**은 중간에 다른 작업이 끼어들지 못하게 한 번에 끝낸다는 뜻이에요.',
  '# 두 연산이 하는 일',
  {label:'P와 V 연산',head:['연산','하는 일'],rows:[
   ['P(S)','S가 0보다 크면 1을 빼고 들어감. 0이면 기다림'],
   ['V(S)','기다리는 작업이 있으면 하나를 깨움. 없으면 S에 1을 더함']
  ]},
  '# S = 1에서 A와 B가 차례로 오면',
  {label:'세마포어 값 따라가기',head:['순서','S','결과'],rows:[
   ['A가 P','0','A가 들어감'],
   ['B가 P','0','B는 기다림'],
   ['A가 V','0','A가 나가고 B가 들어감'],
   ['B가 V','1','B가 나가고 자리가 빔']
  ]},
  '# 왜 P가 앞이고 V가 뒤일까요?',
  '자리를 먼저 얻고(P) 일을 마친 뒤 돌려줘야(V) 하기 때문이에요. 임계구역 앞에 P, 뒤에 V를 둬요.',
  '확인: S의 처음 값이 3이면 세 작업까지 함께 들어가고 네 번째부터 기다려요.'
 ],
 'cq11-10':[
  '# 낱말부터 읽기',
  '**오토마타**는 글자를 하나씩 읽고 규칙에 맞는 글인지 답하는 상상 속의 기계예요.',
  '**정규 언어**는 정해진 몇 가지 상태만 기억하면 되는 규칙이에요. 예: a가 짝수 개인 글.',
  '**문맥자유 언어**는 짝을 맞추는 규칙까지 담아요. 예: 여는 괄호와 닫는 괄호의 짝.',
  '**문맥민감 언어**는 더 복잡한 규칙이에요. 예: a, b, c가 차례로 같은 개수만큼 나오는 글.',
  '**튜링 기계**는 끝없이 긴 테이프에 읽고 쓰는 기계예요. 네 기계 가운데 가장 강해요.',
  '# 네 층을 나란히 보기',
  {label:'촘스키 언어 계층',head:['형','언어','기계','기억할 곳'],rows:[
   ['3형','정규','유한 오토마타','상태만'],
   ['2형','문맥자유','푸시다운 오토마타','스택 하나'],
   ['1형','문맥민감','선형 한정 오토마타','입력 길이만큼의 테이프'],
   ['0형','제한 없음','튜링 기계','끝없는 테이프']
  ]},
  '번호가 작을수록 규칙의 제한이 적고 기계가 강해요. 정규 언어는 모두 문맥자유 언어이기도 해요.',
  '# 괄호 짝에는 왜 스택이 필요할까요?',
  '몇 겹이나 열릴지 미리 알 수 없어서 정해진 상태만으로는 다 못 세요. 열 때 쌓고 닫을 때 꺼내면 짝이 맞는지 알 수 있어요.',
  '확인: 프로그램의 괄호와 문장 구조는 문맥자유 문법, 변수 이름의 모양은 정규 표현으로 다뤄요.'
 ],
 'cq14-4':[
  '# 낱말부터 읽기',
  '**메소드**는 객체가 하는 일에 이름을 붙인 코드예요.',
  '**바인딩**은 호출한 이름을 실제로 실행할 코드에 연결하는 일이에요.',
  '**오버로딩**(Overloading)은 이름은 같고 매개변수가 다른 메소드를 여러 개 두는 일이에요.',
  '**오버라이딩**(Overriding)은 부모의 메소드를 자식이 같은 이름, 같은 매개변수로 다시 쓰는 일이에요.',
  '# 둘을 나란히 보기',
  {label:'오버로딩과 오버라이딩 비교',head:['비교','오버로딩','오버라이딩'],rows:[
   ['매개변수','다름','같음'],
   ['정하는 때','컴파일할 때','실행할 때'],
   ['보는 것','인수의 선언 타입','실제 객체'],
   ['연결 이름','정적 바인딩','동적 바인딩']
  ]},
  '# Animal a = new Dog()일 때',
  'a의 선언 타입은 Animal, 실제 객체는 Dog예요. 두 클래스에 sound()와 name이 모두 있고 fetch()는 Dog에만 있어요.',
  {label:'선언 타입과 실제 객체',head:['코드','결과'],rows:[
   ['a.sound()','Dog의 sound() 실행'],
   ['a.name','Animal의 name 값'],
   ['a.fetch()','컴파일 오류']
  ]},
  '부를 수 있는지는 선언 타입이 정하고, 오버라이딩한 메소드 중 무엇을 실행할지는 실제 객체가 정해요. 필드와 static 메소드는 선언 타입을 따라요.',
  '확인: 부모 타입 변수로 불러도 자식이 다시 쓴 메소드가 있으면 자식 것이 나와요.'
 ],
 'cq16-19':[
  '# 낱말부터 읽기',
  '**높이**는 아래로 몇 층이 있는지예요. 여기서는 자식이 없는 노드를 1, 빈자리를 0으로 세요.',
  '**균형 인수**는 왼쪽 높이에서 오른쪽 높이를 뺀 값이에요. −1, 0, 1이면 균형이고 2나 −2가 되면 돌려요.',
  '**회전**은 값의 순서는 그대로 두고 가운데 값을 위로 올리는 일이에요.',
  '# 기울어진 네 모양',
  {label:'AVL 회전 네 가지',head:['모양','넣은 순서','고치는 법'],rows:[
   ['LL(왼쪽, 왼쪽)','30, 20, 10','오른쪽으로 한 번'],
   ['RR(오른쪽, 오른쪽)','10, 20, 30','왼쪽으로 한 번'],
   ['LR(왼쪽, 오른쪽)','30, 10, 20','왼쪽, 오른쪽으로 두 번'],
   ['RL(오른쪽, 왼쪽)','10, 30, 20','오른쪽, 왼쪽으로 두 번']
  ]},
  '네 경우 모두 가운데 값 20이 맨 위로 가고 10은 왼쪽, 30은 오른쪽에 와요.',
  '# 꺾인 모양은 왜 두 번 돌릴까요?',
  '30의 왼쪽이 10이고 10의 오른쪽이 20이면 꺾인 모양이에요. 바로 30을 돌리면 10이 위로 올라와 여전히 기울어요.',
  '① 먼저 10을 왼쪽으로 돌려 30 → 20 → 10으로 곧게 펴요. ② 그다음 30을 오른쪽으로 돌려 20을 맨 위로 올려요.',
  '확인: 왼쪽 높이가 2, 오른쪽 높이가 0이면 균형 인수는 2라서 돌려야 해요.'
 ],
 'cq17-11':[
  '# 낱말부터 읽기',
  '**홉**은 목적지까지 가며 거치는 구간이에요. 라우터 하나를 지날 때마다 1씩 늘어요.',
  '**자율 시스템**(AS, Autonomous System)은 통신사처럼 한 기관이 같은 규칙으로 관리하는 망의 묶음이에요.',
  '**거리 벡터**는 이웃 라우터에게 “나는 그곳까지 몇 홉이야” 하고 알려 주는 방식이에요. 전체 지도는 몰라요.',
  '**링크 상태**는 내게 붙은 선의 비용을 모두에게 알려, 각자 전체 지도를 그리고 가장 싼 길을 계산하는 방식이에요.',
  '**경로 벡터**는 목적지까지 거치는 자율 시스템의 목록을 함께 알려 주는 방식이에요.',
  '# 세 프로토콜 비교',
  {label:'라우팅 프로토콜 비교',head:['이름','쓰는 곳','방식','길을 고르는 기준'],rows:[
   ['RIP','AS 안','거리 벡터','홉 수, 최대 15'],
   ['OSPF','AS 안','링크 상태','비용의 합'],
   ['BGP','AS 사이','경로 벡터','정책과 거치는 AS']
  ]},
  '# RIP는 왜 큰 망에 맞지 않을까요?',
  '15홉까지만 갈 수 있고 16홉은 닿을 수 없는 곳으로 쳐요. 선이 빠른지 느린지도 따지지 않아요.',
  'OSPF는 지도에서 가장 싼 길을 찾을 때 다익스트라 알고리즘을 써요.',
  '확인: 통신사와 통신사 사이의 길을 정하면 BGP예요.'
 ],
 'cq18-5':[
  '# 낱말부터 읽기',
  '**혼잡**은 망에 자료가 몰려 막히는 상태예요.',
  '**혼잡 창**은 확인응답을 받기 전에 한꺼번에 내보낼 수 있는 양이에요. 보내는 쪽이 망의 사정을 보고 늘리거나 줄여요.',
  '**임계값**은 두 배씩 늘리기를 멈추고 하나씩 늘리기로 바꾸는 기준이에요.',
  '# 임계값이 8이면',
  {label:'왕복마다 커지는 혼잡 창',head:['왕복','창 크기','단계'],rows:[
   ['1번째','1','느린 시작'],
   ['2번째','2','느린 시작'],
   ['3번째','4','느린 시작'],
   ['4번째','8','임계값에 닿음'],
   ['5번째','9','혼잡 회피'],
   ['6번째','10','혼잡 회피']
  ]},
  '느린 시작이라는 이름은 1부터 작게 시작해서 붙었어요. 늘어나는 속도는 두 배씩이라 오히려 빨라요.',
  '# 창이 16일 때 문제가 생기면',
  {label:'혼잡 신호에 따른 대응',head:['신호','새 임계값','새 창'],rows:[
   ['시간 초과','8','1부터 느린 시작'],
   ['중복 확인응답 3개','8','8부터 혼잡 회피']
  ]},
  '시간 초과는 답이 아예 없으니 심하게 막혔다고 봐요. 중복 확인응답 3개는 뒤의 자료가 도착하고 있다는 뜻이라, 빠진 것만 바로 다시 보내고(빠른 재전송) 반만 줄여요(빠른 회복). 이는 리노 방식이고, 타호 방식은 이때도 1부터 시작해요.',
  '확인: 창이 20일 때 시간 초과가 나면 임계값은 10, 창은 1이 돼요.'
 ],
 'cq18-10':[
  '# 기호부터 읽기',
  '**생성식**은 보내는 쪽과 받는 쪽이 미리 정해 둔 나누는 수예요.',
  '**차수**는 가장 높은 자리의 지수예요. 1011의 네 칸은 왼쪽부터 x³, x², x, 1이라서 x³ + x + 1이고 3차예요. 비트 수에서 1을 빼면 바로 나와요.',
  '**XOR**은 두 칸이 같으면 0, 다르면 1이에요. CRC에서는 뺄셈 대신 써요.',
  '# 1101000을 1011로 나누기',
  '3차라서 나머지는 세 칸이에요. 그 자리로 0을 세 개 붙여 1101000을 만들고, 맨 왼쪽의 1에 1011을 맞춰 XOR해요.',
  {label:'CRC 나눗셈 과정',head:['단계','지금 값','맞춘 1011','XOR 결과'],rows:[
   ['1','1101000','1011000','0110000'],
   ['2','0110000','0101100','0011100'],
   ['3','0011100','0010110','0001010'],
   ['4','0001010','0001011','0000001']
  ]},
  '앞 네 칸이 모두 0이 되면 멈춰요. 남은 세 칸 001이 나머지예요.',
  '# 받는 쪽은 어떻게 확인할까요?',
  '원래 자료 1101 뒤에 001을 붙여 1101001을 보내요. 받는 쪽이 다시 1011로 나눠 나머지가 000이면 오류를 찾지 못한 거예요.',
  '확인: 생성식이 10011이면 다섯 비트라 4차이고, 0을 네 개 붙여요.'
 ],
 'cq18-12':[
  '# 낱말부터 읽기',
  '**검사 비트**는 맡은 자리들의 1의 개수를 짝수로 맞추려고 넣는 비트예요(짝수 패리티일 때).',
  '**해밍 거리**는 길이가 같은 두 부호에서 서로 다른 칸의 수예요. 1011과 1001은 한 칸만 달라 1이에요.',
  '# 자료 1011을 부호로 만들기',
  '자료는 3, 5, 6, 7번 자리에 차례로 1, 0, 1, 1을 넣어요. 1, 2, 4번은 검사 자리예요.',
  {label:'검사 비트 구하기',head:['검사 자리','맡은 자리','자료의 1의 개수','넣을 값'],rows:[
   ['1번','1, 3, 5, 7','2개','0'],
   ['2번','2, 3, 6, 7','3개','1'],
   ['4번','4, 5, 6, 7','2개','0']
  ]},
  '1번부터 차례로 적으면 보낼 부호는 0110011이에요.',
  '# 맡은 자리는 왜 그럴까요?',
  '자리 번호를 1, 2, 4의 합으로 나눠요. 6 = 2 + 4라서 6번 자리는 2번과 4번 검사가 맡아요.',
  '# 0110001을 받았다면',
  {label:'틀린 자리 찾기',head:['검사 자리','맡은 자리의 값','1의 개수','판정'],rows:[
   ['1번','0, 1, 0, 1','2개','맞음'],
   ['2번','1, 1, 0, 1','3개','틀림'],
   ['4번','0, 0, 0, 1','1개','틀림']
  ]},
  '틀린 검사 자리 번호를 더하면 2 + 4 = 6이에요. 6번 자리를 0에서 1로 뒤집으면 0110011로 돌아와요.',
  '확인: 1번과 2번 검사만 틀리면 1 + 2 = 3번 자리가 잘못된 거예요.'
 ],
 'cq22-3':[
  '# 낱말부터 읽기',
  '**A → B**는 A를 알면 B가 하나로 정해진다는 뜻이에요. 이때 A를 **결정자**라고 해요.',
  '**부분 종속**은 묶음으로 된 키의 일부만 알아도 값이 정해지는 일이에요. 키가 (학번, 과목)인데 학번 → 이름이면 부분 종속이에요.',
  '**이행 종속**은 키가 아닌 값을 한 번 거쳐 정해지는 일이에요. 학번 → 학과번호 → 학과명에서 학과명이 그래요.',
  '**후보키**는 한 행을 구별할 수 있고 군더더기가 없는 키예요.',
  '# 단계마다 없애는 것',
  {label:'정규형마다 없애는 것',head:['정규형','없애는 것'],rows:[
   ['1정규형','한 칸에 든 여러 값'],
   ['2정규형','부분 종속'],
   ['3정규형','이행 종속'],
   ['BCNF','후보키가 아닌 결정자'],
   ['4정규형','다치 종속'],
   ['5정규형','후보키로 설명되지 않는 조인 종속']
  ]},
  '앞 단계를 지킨 표에서 다음 단계를 따져요. BCNF인 표는 늘 3정규형이에요.',
  '# 3정규형인데 BCNF가 아닌 표',
  '키가 (학생, 과목)이고 교수마다 한 과목만 맡는다고 해요. 그러면 교수 → 과목인데 교수는 후보키가 아니에요. (학생, 교수)와 (교수, 과목)으로 나누면 BCNF가 돼요.',
  '확인: 기본키가 속성 하나뿐이고 다른 후보키가 없으면 부분 종속이 생길 수 없어요. 1정규형이면 바로 2정규형이에요.'
 ],
 'cq22-9':[
  '# 낱말부터 읽기',
  '**스케줄**은 여러 거래의 읽기와 쓰기를 실행한 순서대로 늘어놓은 것이에요.',
  '**직렬 스케줄**은 한 거래를 다 끝낸 뒤 다음 거래를 하는 순서예요.',
  '**직렬 가능**은 섞어서 실행했지만 한 거래씩 차례로 한 것과 결과가 같다는 뜻이에요.',
  '**충돌**은 서로 다른 두 거래가 같은 자료를 만지고, 적어도 한쪽이 쓰기인 경우예요. 둘 다 읽기만 하면 충돌이 아니에요.',
  '**선행 그래프**는 거래를 점으로 찍고, 충돌마다 먼저 한 거래에서 나중 거래로 화살표(**간선**)를 그은 그림이에요.',
  '# 자료 X로 두 경우 비교',
  {label:'충돌 직렬 가능성 판정',head:['실행 순서','화살표','판정'],rows:[
   ['A 읽기, A 쓰기, B 읽기, B 쓰기','A → B','직렬 가능'],
   ['A 읽기, B 읽기, A 쓰기, B 쓰기','A → B, B → A','고리가 있어 아님']
  ]},
  '둘째 줄에서 A의 읽기가 B의 쓰기보다 먼저라 A → B, B의 읽기가 A의 쓰기보다 먼저라 B → A예요.',
  '# 고리가 있으면 왜 안 될까요?',
  'A가 B보다 앞이면서 B도 A보다 앞이어야 해요. 그런 차례는 없으니 한 줄로 세울 수 없어요.',
  '확인: 화살표가 A → B, B → C뿐이면 고리가 없고 A, B, C 순으로 실행한 것과 같아요.'
 ],
 'cq23-10':[
  '# 낱말부터 읽기',
  '**모듈**은 프로그램을 나눈 한 부분이에요. **응집도**는 한 모듈 안의 일들이 얼마나 가까운 사이인지예요.',
  '# 높은 쪽부터 일곱 가지',
  {label:'응집도 일곱 가지',head:['이름','함께 묶은 이유','예'],rows:[
   ['기능적','한 가지 일만 함','급여 계산'],
   ['순차적','앞의 결과를 뒤에서 받아 씀','평균을 내고 그 평균으로 등급 매기기'],
   ['통신적(교환적)','같은 자료를 씀','같은 성적표로 평균과 최고점 구하기'],
   ['절차적','정해진 순서로 실행할 뿐임','사용자 확인 뒤 기록 파일 열기'],
   ['시간적','같은 때에 실행함','켤 때 하는 초기화 모음'],
   ['논리적','비슷한 종류라서 모음','화면, 파일, 프린터 출력을 골라 쓰기'],
   ['우연적','이유가 없음','세금 계산과 음악 재생']
  ]},
  '# 헷갈리는 세 가지 가르기',
  '순차적은 **값이 이어지고**, 절차적은 **순서만 있고**, 통신적은 순서와 상관없이 **같은 자료를 써요**.',
  '외우기: 낮은 쪽부터 우, 논, 시, 절, 통, 순, 기. 응집도는 높을수록, 결합도는 낮을수록 좋아요.',
  '확인: 프로그램을 켤 때 변수 비우기와 파일 열기를 한 모듈에 모았다면 시간적 응집도예요.'
 ],
 'cq23-14':[
  '# 낱말부터 읽기',
  '**커버리지**는 시험이 코드를 얼마나 지나갔는지 재는 기준이에요.',
  '**제어 흐름 그래프**는 코드의 처리를 점(**노드**)으로, 다음으로 가는 길을 화살표(**간선**)로 그린 그림이에요.',
  '**순환 복잡도**는 서로 다른 기본 길이 몇 개인지 나타내는 수예요. 클수록 시험할 길이 많아요.',
  '# 직접 세어 보기',
  'if와 else가 한 번 나오면 점은 조건, 참일 때, 거짓일 때, 끝으로 4개예요. 화살표는 조건에서 둘로 갈라지는 2개와 끝으로 모이는 2개예요.',
  {label:'순환 복잡도 계산',head:['코드','간선','노드','복잡도'],rows:[
   ['if else 하나','4','4','4 − 4 + 2 = 2'],
   ['if else 둘을 이어서','8','7','8 − 7 + 2 = 3']
  ]},
  '빠른 확인법은 둘로 갈라지는 조건의 수에 1을 더하는 거예요. 조건이 1개면 2, 2개면 3이에요.',
  '# 커버리지 세 가지',
  {label:'커버리지 비교',head:['이름','확인하는 것'],rows:[
   ['문장','모든 문장을 한 번 이상 실행'],
   ['분기(결정)','조건식 전체가 참일 때와 거짓일 때'],
   ['조건','조건식 안의 작은 조건마다 참과 거짓']
  ]},
  'a > 0 그리고 b > 0이라는 조건식에서 (참, 거짓)과 (거짓, 참)만 시험하면 조건은 다 채워도 전체는 늘 거짓이에요. 그래서 조건 커버리지를 채워도 분기 커버리지는 못 채울 수 있어요.',
  '확인: 간선이 9개, 노드가 7개면 순환 복잡도는 9 − 7 + 2 = 4예요.'
 ]
};
function computerExplanation(id){
 const explanation=elem('div',undefined,'jk-explanation');
 for(const block of COMPUTER_EXPLAINS[id]){
  if(typeof block==='string'){
   explanation.append(block.startsWith('# ')?elem('strong',block.slice(2)):basicsLines(block));
  }else{
   const table=elem('table',undefined,'cg-explain'),head=elem('thead'),header=elem('tr'),body=elem('tbody');
   table.setAttribute('aria-label',block.label);
   for(const label of block.head){const th=elem('th',label);th.scope='col';header.append(th);}
   head.append(header);table.append(head,body);
   for(const values of block.rows){
    const row=elem('tr');
    values.forEach((value,i)=>{const cell=elem(i===0?'th':'td',value);if(i===0)cell.scope='row';row.append(cell);});
    body.append(row);
   }
   explanation.append(table);
  }
 }
 return explanation;
}
function jkFlipFlopExample(){
 const explanation=elem('div',undefined,'jk-explanation');
 explanation.append(elem('strong','기호부터 읽기'),
  basicsLines('**Q**는 지금 저장된 값(출력)이에요. 전등이면 1은 켜짐, 0은 꺼짐이에요.'),
  basicsLines('**Q′**는 Q의 반대 값이에요. Q가 1이면 0, 0이면 1이에요.'),
  basicsLines('**클록 펄스**는 “지금 바꿔라” 하고 알리는 신호예요.'),
  basicsLines('**J**는 켜는(1로 만드는) 입력, **K**는 끄는(0으로 만드는) 입력이에요. RS의 S 자리와 R 자리에 해당해요.'),
  elem('p','J와 K는 입력 이름이며 공식 약자가 아니에요. 외울 때만 J는 Jump(1로 점프), K는 Kill(0으로 끄기)로 떠올려요. Jump와 Kill은 실제 약자가 아니에요.'),
  elem('strong','다음 값 네 가지'));
 const table=elem('table',undefined,'jk-truth'),head=elem('thead'),header=elem('tr'),body=elem('tbody');
 table.setAttribute('aria-label','JK 플립플롭의 다음 값 네 가지');
 for(const label of ['J','K','하는 일','다음 값']){
  const th=elem('th',label);th.scope='col';header.append(th);
 }
 head.append(header);table.append(head,body);
 for(const values of [['0','0','아무도 일하지 않음','그대로 Q'],['0','1','K가 끔','0'],['1','0','J가 켬','1'],['1','1','뒤집음','반대 값 Q′']]){
  const row=elem('tr');for(const value of values)row.append(elem('td',value));body.append(row);
 }
 explanation.append(table,elem('strong','둘 다 1이면 왜 뒤집힐까요?'),
  elem('p','둘 다 1이어도 회로에서 J는 꺼져 있을 때(Q = 0)만, K는 켜져 있을 때(Q = 1)만 일해요.'),
  elem('p','① 꺼져 있으면 J만 일해서 켜져요. ② 켜져 있으면 K만 일해서 꺼져요. 어느 쪽이든 지금과 반대예요.'),
  elem('p','RS에서 금지였던 11을 JK는 뒤집기로 써요.'),
  elem('strong','답에 왜 Q와 Q′를 쓸까요?'),
  elem('p','00과 11은 지금 값에 따라 결과가 달라져서 0이나 1 하나로 못 적어요. 그대로면 Q, 반대면 Q′라고 적어요.'),
  elem('p','확인: Q = 0이고 J = K = 1이면 다음 값은 1이에요.'));
 return explanation;
}
function computerExample(id,showNames=false){
 const [title,...items]=COMPUTER_EXAMPLES[id],point=items.pop();
 const card=elem('details',undefined,'cg-example');
 card.open=true;
 card.append(elem('summary','예시로 보기 — '+title));
 if(id==='cq03-5'){lampExample(card,items,point);return card;}
 if(id==='cq03-6'){karnaughExample(card,items[0],point);return card;}
 if(id==='cq03-8'){latchExample(card,items,point);return card;}
 const shift=id==='cq02-19';
 const table=elem('table',undefined,shift?'cg-shift':'cg-pairs');
 table.setAttribute('aria-label',title);
 for(const item of items){
  const [label,...values]=item.split('~');
  const row=elem('tr'),head=elem('th',label);
  head.scope='row';
  row.append(head);
  for(const value of values){
   const header=shift&&item===items[0],cell=elem(header?'th':'td');
   if(header)cell.scope='col';
   if(shift){
    cell.append(elem('strong',value[0],'cg-arrow'),document.createTextNode(value.slice(1)));
   }else value.split(' → ').forEach((part,i)=>{
    if(i)cell.append(elem('span',' → ','cg-arrow'));
    cell.append(document.createTextNode(part));
   });
   row.append(cell);
  }
  table.append(row);
 }
 card.append(table);
 const picture=COMPUTER_FIGURES[id];
 if(picture){
  const [caption,...lines]=picture,grid=elem('table',undefined,'cg-grid');
  grid.append(elem('caption',caption));
  for(const line of lines){
   const row=elem('tr');grid.append(row);
   for(const word of line.split(' '))row.append(elem('td',word==='_'?'':word));
  }
  card.append(grid);
 }
 card.append(elem('p',point,'cg-point'));
 if(id==='cq03-9')card.append(jkFlipFlopExample());
 if(COMPUTER_EXPLAINS[id])card.append(computerExplanation(id));
 if(id==='cq03-1')card.append(gateSymbols());
 if(id==='cq03-2')card.append(threeStateLab(),nandLab());
 if(id==='cq02-15')card.append(binaryProductLab());
 if(showNames){
  const names=partNames(id,[...COMPUTER_EXAMPLES[id],...(picture||[])].join(' '));
  if(names.size)card.append(partNameList(names));
 }
 return card;
}
function binaryProductLab(){
 const lab=elem('section',undefined,'cg-product'),weights=[8,4,2,1],initial=[13,11],values=initial.slice();
 const controls=elem('div',undefined,'cg-operands'),inputs=[],labels=[];
 lab.append(elem('strong','직접 계산하기'),elem('p','0과 1을 눌러 보세요. 부호가 없어서 맨 왼쪽의 1도 8을 뜻해요. 위 숫자는 한 상자에 든 과자 수, 아래 숫자는 상자 수예요.'));
 controls.append(elem('small','자릿값'));
 for(const weight of weights)controls.append(elem('small',weight));
 for(const [i,label] of ['과자','상자'].entries()){
  labels[i]=elem('b');
  controls.append(labels[i]);
  inputs[i]=weights.map(weight=>{
   const button=btn('',()=>{values[i]^=weight;draw()});
   button.type='button';
   button.setAttribute('aria-label',label+' 수의 '+weight+'의 자리');
   controls.append(button);
   return button;
  });
 }
 const table=elem('table',undefined,'cg-factors'),head=elem('thead'),header=elem('tr');
 table.append(elem('caption','상자 수를 오른쪽부터 한 자리씩 읽어요'));head.append(header);
 for(const name of ['자리','비트','부분곱','이진수'])header.append(elem('th',name));
 const body=elem('tbody'),footer=elem('tfoot'),foot=elem('tr'),total=elem('th','합계');
 total.colSpan=2;
 const decimal=elem('td'),binary=elem('td'),result=elem('p',undefined,'cg-point');
 foot.append(total,decimal,binary);footer.append(foot);table.append(head,body,footer);
 result.setAttribute('aria-live','polite');
 const reset=btn('13 × 11로 돌아가기',()=>{values.splice(0,2,...initial);draw()});
 reset.type='button';
 lab.append(controls,table,result,reset);
 function draw(){
  const [a,b]=values,parts=[];
  for(const [i,buttons] of inputs.entries()){
   labels[i].textContent=values[i]+(i?'상자':'개씩');
   buttons.forEach((button,j)=>{
    const on=!!(values[i]&weights[j]);
    button.textContent=on?'1':'0';
    button.setAttribute('aria-pressed',String(on));
   });
  }
  body.replaceChildren();
  for(const weight of [1,2,4,8]){
   const n=b&weight,part=n*a,row=elem('tr');body.append(row);
   parts.push(part);
   row.append(elem('th',weight),elem('td',n?'1':'0'),elem('td',a+'×'+n+'='+part),elem('td',part.toString(2).padStart(8,'0')));
   if(!n)row.className='cg-zero';
  }
  decimal.textContent=a*b+'개';
  binary.textContent=(a*b).toString(2).padStart(8,'0');
  result.textContent=a+'개씩 '+b+'상자면 '+parts.join(' + ')+' = '+a*b+'개예요.';
 }
 draw();
 return lab;
}

function partStart(x,box,own){
 const brief=PART_STARTS[x.id];
 if(!brief)return null;
 const [situation,rule,hook]=brief,ids=new Set(own);
 const example=box.examples.find(e=>ids.has(e.id)&&!e.ok)||box.examples.find(e=>ids.has(e.id));
 const card=elem('details',undefined,'first-lesson part-start');
 card.dataset.part=x.id;card.open=true;
 const plan=courseFor(x,box);
 const names=partNames(x.id,[x.title,...brief,...(COMPUTER_EXAMPLES[x.id]||[]),...(COMPUTER_FIGURES[x.id]||[])].join(' '));
 if(x.id==='cq03-8')names.delete('RS');
 const points=elem('ul',undefined,'part-rule');
 points.append(elem('li',rule));
 card.append(elem('summary',situation),elem('strong','시험 핵심','part-rule-title'),points);
 const memory=elem('p',undefined,'part-hook');
 memory.append(elem('strong','암기고리 '),elem('span',hook));
 card.append(memory);
 if(COMPUTER_EXAMPLES[x.id])card.append(computerExample(x.id));
 if(names.size>3){
  const glossary=elem('details',undefined,'part-glossary');
  glossary.append(elem('summary','영문 풀네임 '+names.size+'개 보기'),partNameList(names));
  card.append(glossary);
 }else if(names.size)card.append(partNameList(names));
 card.append(elem('small','이 파트 연습 '+plan.practice.length+'문제'+(plan.papers.length?' / 연결 기출 '+plan.papers.length+'문제':''),'course-count'));
 const after=elem('div',undefined,'part-more'),lab=firstLab(PART_LABS[x.id]);
 after.hidden=true;
 const controls=elem('div',undefined,'first-controls');
 const more=btn('더 알아보기',()=>{
  after.hidden=!after.hidden;
  more.textContent=after.hidden?'더 알아보기':'상세 설명 접기';
  more.setAttribute('aria-expanded',String(!after.hidden));
 });
 more.setAttribute('aria-expanded','false');
 controls.append(more);
 const security=x.unit.subject==='정보보호론';
 if(security)after.append(securityExample(x.id));
 if(lab)after.append(lab);
 const review=courseReview(x,box,plan);
 const extra=partNames(x.id,security?lessonText(review)+' '+lessonText(after):review.textContent);
 for(const key of names.keys())extra.delete(key);
 if(extra.size){
  const words=elem('details',undefined,'first-check part-extra-names');
  words.append(elem('summary','상세 설명의 영문 풀네임'),partNameList(extra));
  after.append(words);
 }
 after.append(review);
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
 card.append(controls,after);
 return card;
}
function lessonSteps(card,steps,after){
 const list=elem('ol'),controls=elem('div',undefined,'first-controls');
 list.setAttribute('aria-live','polite');
 let count=0;
 const back=btn('이전',()=>draw(count-1)),more=btn('다음 단계',()=>draw(count+1),'primary');
 const all=btn('한 번에 보기',()=>draw(steps.length));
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
  const example=COMPUTER_INTROS[box.slice(4)];if(example)rest.append(computerExample(example,true));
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
   if(id.includes('-security-'))linkSecurityFeedback(feedback,id);
   if(id.includes('-computer-'))linkComputerFeedback(feedback,id);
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
 body.append(elem('p',(s==='국어'?'각 파트를 열면 비유와 그림이 먼저 나와요. 생각해 보기를 눌러 답을 확인하세요. ':'파트마다 그 파트에서 쓰는 말, 표, 규칙만 모았어요. ')+'파트 아래 읽음 버튼을 누르면 읽음으로 표시돼요. 읽음 '+read+'/'+xs.length+'.','status'));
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
 const own=x.part?m.parts?.[x.id]?.own||[]:m.rest||[],also=x.part?m.parts?.[x.id]?.also||[]:[];
 // 이어 읽기, 문제 해설에서 돌아오기, 다음 개념으로 진입 모두 같은 파트 강의와 정규 풀이를 쓴다.
 const start=x.part&&partStart(x,box,own);
 if(start)body.append(start,conceptSolveButton(x));
 const reference=elem('details',undefined,'course-reference');
 reference.append(elem('summary','이 단원 암기고리와 상세 설명 보기'));
 const archive=start?reference:body;
 if(!start&&COMPUTER_EXAMPLES[x.id])archive.append(computerExample(x.id,true));
 if(u.subject==='정보보호론'){
  archive.append(securityExample(x.id),gichulNote());
 }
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
 if(u.subject==='정보보호론'){
  const glossary=securityGlossary(x.id,archive);
  if(glossary)archive.append(glossary);
 }
 if(start)body.append(reference);
 if((u.subject==='정보보호론'||u.subject==='컴퓨터일반')&&document.createTreeWalker){
  const computer=u.subject==='컴퓨터일반'?computerIndex(m.box):null;
  linkDictionaryWords(body,x.id,computer);
  const bar=elem('div',undefined,'word-guide');
  bar.append(elem('small',computer?'점선 밑줄을 누르면 뜻과 예시가 열려요.':'점선 밑줄을 눌러 비유를 보세요.'));
  const anchor=start?.querySelector('.part-hook')||body.querySelector('.status');
  anchor?.after(bar);
 }
 conceptNav(x,body,!!start);
}
// 파트 화면 위: 목록(기록을 쌓지 않고 목록으로 바꾼다).
function gichulNote(){return elem('p','노란 줄은 9급 기출에 나온 내용이에요. 숫자는 나온 문제 수.','b-gichul-note');}
// '반드시 외울 것'(v432, 사용자 2026-11-07 "기출은 어디서 나왔다. 그래서 이건 반드시 외워야 한다"): 상자 칸 must = {scope, lines:[{text, src:[기출 id]}], drop}.
// 기초 개념 공부에서 단원 첫 파트와 나머지 파트의 요약 글을 달리해 펼침 기억이 넘어가지 않게 한다.
const MUST_EXAM={national9:'국가',local9:'지방',local9extra:'지방 추가'};
function mustSrcLabel(id){const m=String(id).match(/^gichul-([a-z0-9]+)-(\d{4})[a-z]?-[a-z]+-(\d+)$/);return m?m[2]+' '+(MUST_EXAM[m[1]]||m[1])+' '+(+m[3]):String(id);}
function mustBlock(box,{open=false,again=false}={}){
 const m=box&&box.must;if(!m||!Array.isArray(m.lines)||!m.lines.length)return null;
 const d=elem('details',undefined,'b-must');d.open=open;d.append(elem('summary',(again?'이 장 반드시 외울 것 '+m.lines.length+'줄 다시 보기':'반드시 외울 것 '+m.lines.length+'줄 (기출 근거)')));
 if(m.scope)d.append(basicsLines(m.scope,'b-must-scope'));
 // v500: 소제목(group)이 있으면 소제목마다 머리 줄 + 번호가 이어지는 목록(ol start), 없으면 전처럼 목록 하나.
 let ol=elem('ol',undefined,'b-must-lines'),group=null,count=0;const groups=Array.isArray(m.groups)&&m.groups.length;
 for(const l of m.lines){if(groups&&l.group!==group){if(ol.children.length)d.append(ol);group=l.group;d.append(elem('div',group,'b-must-group'));ol=elem('ol',undefined,'b-must-lines');if(count)ol.setAttribute('start',String(count+1));}count++;const li=elem('li');li.append(...basicsInline(l.text));if(l.hook)li.append(elem('small','고리: '+l.hook,'b-must-hook'));const src=[...(l.src||[])].sort((a,b)=>mustSrcLabel(b).localeCompare(mustSrcLabel(a))),shown=src.slice(0,4).map(mustSrcLabel);
  li.append(elem('small','기출 '+src.length+': '+shown.join(', ')+(src.length>4?' 외 '+(src.length-4):''),'b-must-src'));ol.append(li);}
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
// 국어 강의별 그림과 확인 문제. 같은 정리를 두 파트에서 다룰 때는 파트별로 다른 예를 쓴다.
const KO_VISUALS={
 "logic-ch1-argument":["join","shelf","전제 두 개가 결론을 어떻게 받칠까?","선반을 받치는 두 받침대를 떠올려 보세요. 하나는 규칙, 하나는 지금 상황이에요.","규칙~휴관일에는 대출을 쉰다","상황~오늘은 휴관일이다","결론~오늘은 대출을 쉰다","‘왜?’의 답은 전제, 그 이유로 믿어 달라는 말은 결론이에요.","‘오늘은 대출을 쉰다’를 먼저 말하면 전제가 될까요?","아니요. 문장 순서가 바뀌어도 두 이유가 뒷받침하는 판단은 같아요.","전제와 결론",["추론과 논증~창문이 젖어 비를 짐작함 → 추론. 그 근거를 말로 제시함 → 논증.","설명과 논증~‘이미 늦은 이유’는 설명, ‘늦었으니 택시를 타자’는 제안을 뒷받침하는 논증이에요.","표시어~‘왜냐하면’ 뒤는 보통 이유, ‘따라서’ 뒤는 보통 결론이에요."]],
 "logic-ch1-concept":["nest","bag","조건을 늘리는데 왜 대상은 줄어들까?","쇼핑몰에서 검색 조건을 하나씩 켜 보세요. 물건에 붙는 조건은 늘고 검색 결과는 좁아져요.","전체~가방 40개","색깔 추가~파란 가방 12개","모양 추가~파란 배낭 3개","내포는 고르는 조건, 외연은 그 조건에 맞는 대상이에요.","파란 배낭에 ‘방수’ 조건을 더하면 4개가 될까요?","아니요. 원래 3개 안에서만 골라요. 셋 다 방수라면 3개 그대로일 수도 있어요.","내포와 외연",["상위와 하위~가방은 큰 분류, 배낭은 그중 한 종류예요. 모든 배낭은 가방이지만 손가방도 가방이에요.","범위가 그대로일 때~마지막 세 개가 모두 방수라면 ‘방수’를 추가해도 세 개가 남아요."]],
 "logic-ch1-deduction":["join","blocks","틀린 전제로도 타당한 논증을 만들 수 있을까?","계산기에 잘못된 가격을 넣어도 덧셈 자체는 정확할 수 있죠. 입력값과 계산 방법을 따로 검사해요.","전제 1~모든 새는 날 수 있다","전제 2~펭귄은 새다","따라오는 결론~펭귄은 날 수 있다","전제가 참이면 결론도 꼭 참일 때 타당해요. 실제 전제까지 참이면 건전해요.","건전하려면 무엇이 더 필요할까요?","추론이 타당하고 전제도 모두 참이어야 해요.","연역",["반례 찾기~전제가 모두 참인데 결론이 거짓인 경우 하나 → 부당.","결론만 참인 경우~‘고양이는 동물, 개도 동물, 따라서 지구는 둥글다.’ 결론이 참이어도 앞말과 연결되지 않아요."]],
 "logic-ch1-induction":["sample","cup","몇 번을 더 봐야 확실할까?","국 한 숟갈로 냄비 전체의 간을 짐작해요. 한쪽만 계속 뜨면 여러 번 맛봐도 치우칠 수 있어요.","관찰~어제 탄 버스가 만원","추가 관찰~오늘도 같은 시각에 만원","예측~내일도 붐빌 가능성이 있다","관찰한 사례를 바탕으로 아직 못 본 경우를 예상해요.","내일 버스가 한산하면 앞의 관찰도 거짓일까요?","어제와 오늘 만원이었다는 사실과 내일 한산하다는 사실은 함께 성립해요.","귀납",["연역과 구별~모든 손님이 입장했다 → 손님인 나도 입장했다. 예외가 불가능하면 연역이에요.","강도~출근 시간 버스만 100번 봐도 한낮의 혼잡도는 알기 어려워요."]],
 "logic-ch2-proposition":["fork","stamp","문장이라면 전부 명제일까?","참과 거짓 중 하나의 도장을 찍을 수 있는지 생각해요. 답을 지금 몰라도 판단 자체가 가능하면 돼요.","상황~창문을 두고 한 말","명제~창문이 열려 있다","명령~창문을 열어라","참인지 거짓인지 판단할 수 있는 말이 명제예요.","‘문이 닫혔고 불이 켜졌다’는요?","두 명제를 ‘그리고’로 이은 복합 명제예요. 두 사실이 모두 맞아야 참이에요.","명제",["단순 명제~‘해가 떴다’는 한 가지 판단이에요.","복합 명제~‘해가 떴고 바람이 분다’는 두 판단을 ‘그리고’로 이었어요.","현재 모름~‘상자 속에 공이 있다’는 아직 열어 보지 않았어도 명제예요."]],
 "logic-ch2-connective":["fork","light","‘또는’은 둘 다 해도 될까?","두 개의 스위치를 상상하세요. 한 개만 켜도 불이 들어오는 회로와 두 개 다 켜야 하는 회로가 있어요.","현재 상태~왼쪽 켬, 오른쪽 끔","그리고 ∧~둘 다 필요해서 꺼짐","또는 ∨~하나만 켜도 켜짐","‘그리고’는 둘 다, ‘또는’은 하나 이상이면 참이에요.","둘 중 딱 하나만 허용하려면요?","‘둘 다인 경우는 제외한다’는 조건이 더 필요해요.","논리 연결사",["부정 ¬~‘열려 있다’의 부정은 ‘열려 있지 않다’예요.","조건 →~‘당첨되면 받는다’는 당첨됐는데 못 받을 때만 거짓이에요.","쌍조건 ↔~‘A일 때 그리고 그때만 B’는 양쪽 방향을 모두 약속해요.","괄호~‘(비 또는 눈) 그리고 바람’에서 마지막으로 묶는 말은 ‘그리고’예요."]],
 "logic-ch2-truth":["truth","bag","조건문은 언제 거짓이 될까?","도장 세 칸을 채운 사람에게 선물을 주는 행사예요. 두 칸만 채운 사람에게는 어떤 약속도 하지 않았어요.","앞 조건~도장을 다 모음","뒤 결과~선물 지급","거짓인 경우~다 모았는데 못 받음","도장 세 개를 모으면 선물을 줘요. 약속을 어긴 경우를 골라 보세요.","도장을 못 모은 아이가 선물을 받았다면요?","다른 행사로 받아도 약속을 어긴 건 아니에요. ‘모은 사람에게만 준다’는 약속은 없었어요.","진리표",["진리표 읽기~두 조건의 참과 거짓을 빠짐없이 짝지으면 네 경우가 돼요.","논증 검사~전제는 전부 참인데 결론만 거짓인 경우가 하나라도 있으면 부당해요."]],
 "logic-ch2-laws":["fork","rain","‘모두’의 반대말은 ‘아무도’일까?","우산 두 개를 펼쳐 보세요. 빨강과 파랑 하나씩이라면 양 끝의 주장이 둘 다 틀릴 수 있어요.","주장~모두 빨간 우산이다","모순~빨갛지 않은 게 있다","반대~빨간 게 하나도 없다","모순은 정확히 한쪽만 참이에요. 반대는 둘 다 거짓일 수도 있어요.","파란 우산 하나만 찾으면 무엇이 확실할까요?","‘모두 빨갛다’가 거짓이에요. 나머지까지 파랗다고 할 수는 없어요.","모순과 반대",["동일률~같은 대화 안에서는 ‘빨강’의 뜻을 일정하게 써요.","모순율~같은 우산이 같은 때 같은 기준으로 빨강이면서 빨강이 아닐 수는 없어요.","배중률~‘빨강’과 ‘빨강 아님’ 중 하나는 참이에요. 파랑도 ‘빨강 아님’에 들어가요."]],
 "logic-ch2-implication":["path","map","규칙 두 개를 어떻게 이어 붙일까?","환승역 이름이 같으면 열차를 갈아탈 수 있어요. 앞 규칙의 도착점과 뒤 규칙의 출발점을 맞춰요.","출발~신청을 마쳤다","환승~신청을 마치면 번호가 나온다","도착~번호가 나오면 문자가 온다","신청하면 번호가 나오고, 번호가 나오면 문자가 와요. 신청했다면 문자도 오겠죠?","문자가 안 왔다면 신청을 마쳤을까요?","두 규칙에 예외가 없다면 번호도 안 나왔고 신청도 마치지 않았어요. 결과를 부정하며 거꾸로 가는 대우예요.","추론 규칙",["전건 긍정~신청하면 번호가 나온다 ＋ 신청했다 → 번호가 나온다.","후건 부정~신청하면 번호가 나온다 ＋ 번호가 안 나왔다 → 신청하지 않았다.","선언 삼단 논법~지하철 또는 버스를 탔다 ＋ 버스는 안 탔다 → 지하철을 탔다.","역과 이~신청 → 발급에서 ‘발급 → 신청’은 역, ‘미신청 → 미발급’은 이예요. 둘 다 보장되지 않아요."]],
 "logic-ch2-fallacy":["join","door","결과를 보고 원인을 맞힐 수 있을까?","공연장으로 들어가는 문이 두 개예요. 객석에 있는 사람만 봐서는 어느 문으로 왔는지 몰라요.","입구 하나~초대장이 있으면 입장","다른 입구~표를 사도 입장","확인한 결과~민아가 안에 있다","들어가는 길이 둘이면, 도착했다는 사실만으로 출발점을 알 수 없어요.","초대장이 없으면 못 들어갈까요?","표를 살 수 있어요. 앞 조건이 없다고 결과도 없다고 하면 전건 부정의 오류예요.","조건문 오류",["후건 긍정~‘역에 왔으니 걸어왔겠지.’ 버스로 온 사람이 반례예요.","전건 부정~‘안 걸었으니 역에 못 왔겠지.’ 버스로 온 사람이 이 판단도 깨요."]],
 "logic-ch2-replacement":["flip","pencil","뜻은 그대로 두고 표현만 바꾸려면?","‘우유와 달걀을 둘 다 사지는 않았다’는 영수증에 한 품목 이상 빠졌다는 말이에요.","원래 말~둘 다 샀다는 말은 거짓","부정의 범위~우유와 달걀을 함께 묶어 부정","같은 뜻~우유를 안 샀거나 달걀을 안 샀다","‘둘 다 샀다’의 부정은 ‘적어도 하나는 안 샀다’예요.","우유만 산 영수증도 조건에 맞나요?","네. 달걀을 안 샀으므로 ‘둘 다 사지는 않았다’가 참이에요.","동치와 대치",["드모르간~‘둘 중 하나 이상 샀다’를 부정하면 우유도 달걀도 안 샀다는 뜻이에요.","대우~회원이면 할인 → 할인받지 못했다면 회원이 아니에요.","조건문의 부정~‘회원이면 할인’이 거짓 → 회원인데 할인받지 못한 경우가 있어요."]],
 "logic-ch2-reductio":["path","lock","반대로 가정하면 어떻게 답이 나올까?","열쇠가 서랍 두 개 중 한 곳에만 있고 표시등은 정확하다고 해요. 어느 쪽을 골라야 모순이 생기는지 봐요.","가정~열쇠가 왼쪽에 있다","규칙~왼쪽에 있으면 빨간 등이 켜진다","모순~등이 켜져야 하는데 실제로는 꺼져 있다","반대로 가정해 보세요. 모순이 생기면 그 가정은 틀렸어요.","서랍이 세 개였다면요?","왼쪽만 제외할 수 있어요. 남은 두 곳 중 어디인지는 더 알아야 해요.","귀류법",["모순이란~같은 표시등이 동시에 켜져야 하고 꺼져야 한다면 모순이에요.","아직 모순이 없다면~단서를 다 쓰지 않았다면 더 확인해요. 모순을 못 찾았다고 참으로 확정하지 않아요."]],
 "logic-ch2-exam":["path","lock","조건이 많으면 어디서 시작할까?","잠금장치가 연달아 열리는 자물쇠처럼, 이미 확정된 사실 하나가 다음 조건을 풀어 줘요.","사실~민아와 다윤 중 적어도 한 명은 참석하고 민아는 불참","첫 판단~다윤의 참석이 확정","다음 규칙~다윤이 참석하면 서준도 참석","민아가 빠지면 다윤이 와야 해요. 다윤이 오면 서준도 와요.","민아가 참석한다는 사실만 알았다면 다윤도 알 수 있나요?","둘 다 참석해도 되므로 다윤이 올지는 아직 몰라요.","조건 추론",["하나만 거짓~딱 한 말만 거짓이라고 해 봐요. ‘민아가 온다’와 ‘민아가 안 온다’ 중 하나가 거짓이니 나머지 발언은 모두 참이에요.","경우 나누기~가든 안 가든 수아가 나온다면 수아의 참석은 확정이에요.","빈칸 전제~신청 → □ → 입장. 앞 규칙의 결과가 다음 규칙의 조건과 맞아야 해요."]],
 "logic-ch2-condition":["join","lock","필요와 충분을 어떻게 구별할까?","자물쇠가 두 개 달린 상자예요. 두 자물쇠를 모두 풀면 바로 열리고, 다른 방법은 없어요.","필요조건 하나~왼쪽 자물쇠를 푼다","다른 필요조건~오른쪽 자물쇠를 푼다","열기에 충분한 조합~두 열쇠로 모두 풀기","없으면 안 되는 건 필요조건, 그것만으로 되는 건 충분조건이에요.","상자가 열렸다면 왼쪽 자물쇠도 풀렸을까요?","네. 결과가 생기려면 반드시 갖춰야 하는 쪽이 필요조건이에요.","필요와 충분",["방향~‘합격하면 수료한다’에서 합격은 수료의 충분조건, 수료는 합격의 필요조건이에요.","필요하지만 부족~문을 열려면 열쇠와 번호가 모두 필요해요. 열쇠만으로는 못 열어요.","필요충분~짝수라면 2로 나누어떨어지고, 2로 나누어떨어지는 정수는 짝수예요."]],
 "logic-ch3-proposition":["fork","picture","‘어떤’은 딱 한 명만일까?","단체 사진에 안경 쓴 사람이 있는지 찾아보세요. 한 사람만 찾아도 ‘있다’는 확인돼요.","살펴볼 무리~사진 속 여섯 명","전칭 긍정~여섯 명 모두 안경을 썼다","특칭 긍정~한 명 이상 안경을 썼다","‘모든’은 전체, ‘어떤’은 적어도 하나예요. 그다음 긍정인지 부정인지 봐요.","여섯 명 전부 안경을 쓰면 ‘어떤 사람은 썼다’도 참일까요?","네. ‘어떤’에는 적어도 하나라는 뜻만 있고 상한은 없어요.","정언 명제",["네 요소~‘모든 새는 동물이다’에서 범위는 모든, 주어는 새, 술어는 동물, 연결은 긍정 ‘이다’예요.","‘만’의 방향~회원만 입장 → 입장한 사람은 모두 회원.","존재 함축~현대 논리에서는 ‘모든 유니콘은 하얗다’만으로 유니콘이 실제 있다고 결론 내리지 않아요."]],
 "logic-ch3-square":["square","light","네 문장 중 어느 짝이 모순일까?","불이 켜진 방과 꺼진 방이 섞인 복도를 떠올려요. 방은 적어도 하나 있다고 해요.","기준~방이 적어도 하나 있을 때","대각선~정확히 한쪽만 참","윗변~둘 다 거짓일 수 있음","방이 하나 이상일 때, 대각선의 두 문장은 반드시 하나만 참이에요.","켜진 방과 꺼진 방이 하나씩이면 아래 두 문장은요?","둘 다 참이에요. ‘하나 이상 켜짐’과 ‘하나 이상 꺼짐’은 동시에 가능해요.","대당 사각형",["반대와 소반대~위 두 문장은 함께 거짓일 수 있고, 아래 두 문장은 함께 참일 수 있어요.","함축~방이 하나 이상이고 모두 켜졌다면 켜진 방이 적어도 하나 있어요. 위에서 아래로 읽어요.","반박~‘모두 켜졌다’를 깨려면 꺼진 방 하나만 찾으면 돼요."]],
 "logic-ch3-diagram":["venn","book","주어와 술어를 바꿔도 될까?","두 모임의 명단을 겹쳐 봐요. 둘 다 가입한 사람은 겹치는 곳에 이름이 있어요. 명단을 읽는 순서를 바꿔도 그 이름은 그대로예요.","왼쪽 원~수영부","오른쪽 원~악단","공통 구역~두 곳에 모두 가입","주어와 술어를 맞바꾸는 걸 환위라고 해요. E와 I만 뜻이 그대로예요.","‘수영부는 모두 악단원’이면 악단원도 모두 수영부일까요?","아니요. 악단에만 속한 사람이 있어도 원래 문장은 참이에요.","벤, 라이프니츠, 환위",["빗금과 ×~빗금은 0명, ×는 1명 이상이에요. 표시가 없으면 몇 명인지 몰라요.","선분 길이~같은 위치에 두 선이 있으면 두 모임에 함께 속해요. 길이로 회원 수를 읽지는 않아요.","환위~‘모든 참새는 새’에서 두 이름을 바꿔 ‘모든 새는 참새’라고 하면 틀려요.","존재 조건~전통 논리에서 주어의 존재를 가정하면 남은 주어 영역에 ×도 표시해요."]],
 "logic-ch3-syllogism":["nest","mail","두 전제를 이어 주는 말은 어디로 갈까?","작은 봉투를 큰 봉투에 차례로 넣어요. 맨 안쪽 것을 꺼내려면 바깥 봉투도 거쳐야 하죠.","큰 무리~동물","가운데 무리~모든 새는 동물","작은 무리~모든 참새는 새","두 전제를 잇고 결론에서 사라지는 말이 매개념이에요.","‘모든 새는 동물’에서 동물 전체를 말했나요?","새 전체만 다뤘어요. 이때 ‘새’는 범위 전체를 가리켜 주연되고, ‘동물’은 주연되지 않아요.","삼단 논법",["소개념과 대개념~결론 ‘모든 참새는 동물’에서 주어 참새는 소개념, 술어 동물은 대개념이에요.","주연~무리 전체를 말하면 주연돼요. ‘모든 새는 동물’은 새 전체를 말하지만 동물 전체를 말하지 않아요.","주연되는 쪽~A는 주어, E는 양쪽, I는 없음, O는 술어예요."]],
 "logic-ch3-rules":["join","picture","같은 무리에 속하면 서로 같을까?","큰 운동장에 두 팀이 들어왔어요. 운동장이 같다고 두 팀의 선수가 같아지는 건 아니에요.","첫 전제~고양이는 모두 동물","둘째 전제~강아지도 모두 동물","잘못된 결론~고양이는 모두 강아지","‘동물’이라는 말이 두 번 나와도 같은 동물을 가리킨다는 보장은 없어요.","어느 말이 매개념일까요?","두 전제에 공통으로 나오고 결론에서 빠지는 ‘동물’이에요.","삼단 논법의 오류",["부당 주연~전제에서 ‘동물 일부’만 이야기하고 결론에서 ‘동물 전체’로 넓히면 안 돼요.","부정 전제~부정 전제가 하나면 타당한 결론도 부정이어야 해요. 둘 다 부정이면 두 대상을 이을 수 없어요.","특칭 둘~‘어떤 학생은 가수’와 ‘어떤 학생은 선수’의 학생이 같다는 보장은 없어요."]],
 "logic-ch3-forms":["path","mail","식과 격을 따로 읽는 이유는?","우편물에 붙은 종류 표시와 주소를 따로 봐요. 식은 문장의 유형, 격은 매개념의 자리예요.","대전제~모든 꽃은 식물이다","소전제~모든 장미는 꽃이다","결론~모든 장미는 식물이다","식은 세 문장의 종류, 격은 매개념의 위치예요. 결론부터 찾으세요.","소전제가 먼저 제시되면 격도 달라질까요?","아니요. 결론의 술어인 ‘식물’이 있는 대전제를 먼저 놓고 판정해요.","식과 격",["식~대전제, 소전제, 결론이 모두 전칭 긍정이면 AAA예요.","격~매개념의 자리 순서가 주어와 술어면 1격, 술어 둘은 2격, 주어 둘은 3격, 술어와 주어면 4격이에요.","형식 수~각 문장에 네 종류가 있으니 4×4×4 = 64가지 식, 각 식에 4격을 적용하면 256가지예요."]],
 "logic-ch4-predicate":["attendance","book","‘모든 학생’과 ‘어떤 학생’을 기호로 어떻게 쓸까?","출석부를 손으로 가리고 철수 한 줄만 보세요. 철수가 왔으니 ‘어떤 학생은 출석했다’는 이미 참이에요. ‘모든 학생이 출석했다’까지 참이라고 하려면 나머지 세 명도 확인해야 해요.","출석부","모든 학생이 출석했다.","어떤 학생은 출석했다.","‘철수가 출석했다’에서 이름만 바꿔 볼게요. 출석했는지 확인할 학생은 우리 반 네 명이에요.","수요일에는 지수만 출석했어요. 두 문장 중 어느 쪽이 참일까요?","‘어떤 학생은 출석했다’만 참이에요. 지수가 출석했으니 한 명 이상이지만 네 명 전부는 아니에요.","술어와 양화",["기호 읽기~∀x는 ‘모든 x에 대해’, ∃x는 ‘어떤 x가 적어도 하나 있어’라고 읽어요. 이 단원에서 (∀) Px와 (∃) Px로 줄여 쓴 식도 각각 ∀x P(x), ∃x P(x)와 같은 뜻이에요.","술어~P(x)의 x에 철수를 넣으면 P(철수), 즉 ‘철수가 출석했다’예요. 월요일에는 P(철수)가 참이고 P(민수)는 거짓이에요.","논의 영역~이 출석부에서 ‘모든 학생’은 우리 반 네 명이에요. 이렇게 판단할 대상의 범위를 논의 영역이라고 해요.","반례~월요일에 ‘모든 학생이 출석했다’가 틀렸다는 걸 보여 주는 한 사람, 결석한 민수가 반례예요."]],
 "logic-ch4-symbol":["flip","stamp","‘모두 제출했다’를 부정하려면?","검사 도장 하나가 빠진 서류철도 ‘전부 확인 완료’라고 할 수 없어요.","원문~모든 학생이 제출했다","틀리게 만드는 장면~민수 한 명이 아직 안 냈다","정확한 부정~제출하지 않은 학생이 있다","‘모두 했다’를 부정하려면 안 한 사람 하나만 찾으면 돼요.","‘늦은 사람이 있다’의 부정은요?","늦은 사람이 한 명도 없어요. 즉 모두 늦지 않았다는 뜻이에요.","양화와 부정",["부분 부정~‘전원이 낸 것은 아니다’ → 안 낸 사람이 적어도 한 명 있어요.","전체 부정~‘낸 사람이 없다’ → 누구도 내지 않았어요.","기호~모든 학생이 제출했다면 학생 → 제출. 제출한 학생이 있다면 학생이면서 제출한 한 명을 찾아요."]],
 "logic-ch4-inference":["path","search","‘어떤’이라는 말이 두 번 나오면 같은 사람일까?","분실물 표 두 장에 ‘누군가’라고만 쓰여 있어요. 이름이 없으면 같은 사람으로 합칠 근거가 없어요.","한 사람을 고름~어떤 선수는 학생이다","모두에게 적용~모든 학생은 출입증이 있다","같은 사람을 추적~어떤 선수는 출입증이 있다","‘어떤’이 두 번 나오면 서로 다른 사람일 수 있어요.","둘째 전제가 ‘어떤 학생은 출입증이 있다’라면요?","그 학생이 처음의 선수와 다를 수 있어요. 결론을 보장할 수 없어요.","양화 추론",["같은 사람~어떤 학생은 선수 ＋ 모든 선수는 훈련 → 훈련하는 학생이 있어요.","다른 사람~어떤 학생은 가수 ＋ 어떤 학생은 선수 → 가수인 선수가 있는지는 몰라요.","한 명에서 존재로~민지가 선수임을 확인하면 선수가 적어도 한 명 있다는 결론은 가능해요."]],
 "logic-ch5-induction":["sample","cup","조사한 사람이 많으면 무조건 믿어도 될까?","수프를 젓지 않고 표면만 백 번 뜨면 바닥의 건더기는 안 보여요. 표본이 누구를 대표하는지 봐요.","조사 대상~마을 주민 전체","실제 응답자~체육관 회원 500명","주장~주민 대부분이 운동을 좋아한다","표본이 많아도 한쪽에 쏠리면 전체를 대표하기 어려워요.","다른 동네 헬스장 회원도 추가하면 충분할까요?","여전히 운동 시설 이용자에 치우쳐요. 이 마을의 비이용자도 조사해야 해요.","귀납의 강도",["표본 수~같은 추출 방식이라면 5명보다 500명의 의견이 일반적으로 더 안정적이에요.","대표성~모든 시간대 손님을 조사하려면 아침 손님만 뽑아선 부족해요.","결론의 세기~열 번 다 맞았다는 근거로 ‘앞으로 반드시 맞는다’까지 확정할 수 없어요."]],
 "logic-ch5-causal":["join","search","공통으로 남는 원인 후보는?","같은 날 얼룩진 셔츠 두 장의 세탁 기록을 겹쳐 봐요. 두 번 모두 쓰인 것부터 찾는 게 일치법이에요.","얼룩이 생긴 첫 세탁~세제 A와 향료 B","얼룩이 생긴 둘째 세탁~세제 A와 향료 C","공통으로 남은 후보~세제 A","같은 결과에서 공통점을 찾으면 일치법, 조건 하나만 바꿔 보면 차이법이에요.","두 번 다 같은 세탁기를 썼다면요?","세탁기도 공통 후보예요. 공통점이 여러 개면 A 하나로 원인을 확정할 수 없어요.","밀의 방법",["일치법~고장이 난 날은 월, 수, 금. 세 날 모두 켠 장치는 선풍기뿐이라면 선풍기가 후보예요.","차이법~다른 조건을 고정하고 선풍기를 켠 경우와 끈 경우를 비교해요.","병용법~고장 난 날마다 선풍기를 켰고, 고장 없는 날마다 껐다면 두 무리를 함께 비교한 거예요."]],
 "logic-ch6-concept":["fork","search","어디가 잘못됐는지 먼저 찾으려면?","빵을 망쳤다면 재료와 조리 순서를 따로 살펴요. 논증도 근거의 내용과 추론 형식을 나눠 봐요.","검사할 것~주장을 믿게 하는 이유","형식적 오류~결과가 같으니 원인도 같다고 함","비형식적 오류~주장 대신 말한 사람을 비난함","추론의 모양이 틀렸는지, 근거로 쓴 말의 내용이 부적절한지 구분해요.","‘인기 강사가 말했으니 무조건 맞다’는요?","인기만으로 주장의 진위가 결정되지 않아요. 근거의 적절성을 따지는 비형식적 오류예요.","오류의 두 갈래",["형식적 오류~‘A면 B, B다, 따라서 A다.’ 기호만으로 잘못을 찾을 수 있어요.","비형식적 오류~‘친구가 말했으니 틀림없어.’ 친분이 판단의 근거가 되는지 따져요."]],
 "logic-ch6-formal":["fork","bus","왜 화살표를 거꾸로 타면 안 될까?","같은 종점에 여러 버스가 도착해요. 1번 버스가 역에 간다는 말만 알아요.","주어진 규칙~1번을 타면 역에 간다","후건 긍정 오류~역에 갔으니 1번을 탔다","전건 부정 오류~1번을 안 탔으니 역에 못 갔다","‘1번 버스면 역에 간다’는 1번 버스만 간다는 뜻이 아니에요.","‘1번 또는 2번을 탔다’에서 1번을 탔으면 2번은 안 탔나요?","환승할 수도 있죠. 둘 다 가능할 때 하나를 인정하고 나머지를 지우면 선언지 긍정의 오류예요.","형식적 오류",["후건 긍정~역에 갔다고 1번을 탔다고 할 수 없어요.","전건 부정~1번을 안 타도 다른 버스로 역에 갈 수 있어요.","선언지 긍정~커피 또는 차를 주문했다면 커피를 시켰어도 차를 함께 시켰을 수 있어요."]],
 "logic-ch6-syllogism":["join","picture","서로 떨어져 있다는 말 두 개로 무엇을 알까?","두 사람이 모두 운동장 밖에 있어요. 둘이 같은 교실에 있을 수도, 다른 건물에 있을 수도 있죠.","전제 하나~합창단은 누구도 농구부가 아니다","전제 둘~악단원 중에도 농구부원은 없다","알 수 없는 관계~합창단과 악단이 겹치는가","두 무리가 모두 농구부와 겹치지 않아도, 서로 겹칠 수 있어요.","한 사람이 합창단과 악단을 겸해도 될까요?","네. 그 사람이 농구부가 아니면 두 전제와 충돌하지 않아요.","삼단 논법 점검",["매개념 점검~‘고래도 동물, 사람도 동물’에서 동물 전체를 말한 전제는 하나도 없어요.","범위 점검~결론이 전체를 가리킨다면 전제에서도 그 무리를 전체로 다뤘는지 봐요.","부호 점검~두 전제가 모두 긍정인데 갑자기 ‘아니다’가 결론이면 잘못된 추론이에요."]],
 "logic-ch6-linguistic":["fork","lock","같은 단어가 다른 뜻으로 바뀌면?","열쇠에 같은 이름표가 달려 있어도 홈이 다르면 다른 자물쇠를 열어요. 단어도 앞뒤 뜻을 확인해요.","같은 글자~눈","첫 문장~눈이 내려 길이 하얗다","둘째 문장~눈은 보는 기관이다","같은 낱말을 앞뒤에서 다른 뜻으로 쓰면 연결이 끊겨요.","어떻게 검산할까요?","한쪽은 ‘하늘에서 내리는 눈’, 다른 쪽은 ‘시각 기관’으로 바꿔 읽으면 뜻이 달라진 자리가 보여요.","언어적 오류",["애매어~‘눈’이 날씨 이야기에서 신체 기관으로 슬쩍 바뀌어요.","모호한 문장~‘예쁜 동생의 옷’은 옷이 예쁜지 동생이 예쁜지 갈려요.","은밀한 재정의~‘약속을 어겼으니 진짜 친구가 아니야.’ 반례를 피하려고 친구의 기준을 바꿨어요.","강조~‘일부만 무료’에서 ‘무료’만 크게 보여요.","범주~‘과일 말고 사과를 살래.’ 사과도 과일인데 둘을 같은 단계의 선택지로 놓았어요."]],
 "logic-ch6-material1":["sample","picture","두 사례로 전체를 판단해도 될까?","큰 사진에서 구석 두 칸만 잘라 냈어요. 두 칸이 파랗다고 사진 전체가 파랗다는 보장은 없어요.","첫 경험~가게 한 곳이 비쌌다","둘째 경험~옆 가게도 비쌌다","지나친 결론~이 도시 가게는 모두 비싸다","직접 확인한 범위와 결론에서 말한 범위를 비교하세요.","‘내가 본 두 가게는 비쌌다’는요?","관찰한 범위만 말했으므로 같은 일반화 오류가 없어요.","자료적 오류 ①",["성급한 일반화와 우연~두 가게만 보고 도시 전체가 비싸다 → 성급한 일반화. 예외를 무시하고 일반 규칙을 기계적으로 적용 → 우연.","인과와 공통 원인~수영객과 빙수 판매가 함께 늘어도 수영이 원인일까요? 더위가 둘을 늘렸을 수 있어요.","합성과 분할~가벼운 벽돌이라 벽도 가볍다 → 합성. 팀이 우승했으니 모두 최고다 → 분할.","흑백 사고~내 의견에 찬성하지 않으면 적이라고 해요. 중립도 가능해요.","논점 일탈과 의도 확대~예산이 충분한지 물었는데 사업의 보람만 말하면 논점을 벗어나요. 실수를 일부러 한 일로 단정하면 의도를 확대해요."]],
 "logic-ch6-material2":["flip","flag","주장을 바꿔 놓고 반박하면 왜 문제일까?","축구 골대를 옆으로 옮겨 놓고 공을 넣은 셈이에요. 원래 주장의 범위를 그대로 복원해 보세요.","원래 제안~금요일 하루만 차를 줄이자","바꿔 버린 주장~차를 영원히 없애자","엉뚱한 반박~그럼 구급차도 못 다닌다","상대의 말과 실제로 반박한 말이 같은지 확인하세요.","원래 제안에 맞는 질문은요?","‘금요일에 어떤 차량을 얼마나 줄일 건가요?’라고 물으면 제안 자체를 검토하게 돼요.","자료적 오류 ②",["순환과 무지~‘옳으니까 맞다’는 결론을 반복해요. ‘반박 못 했으니 참’은 증거의 빈자리를 근거로 써요.","복합 질문~‘이제 지각을 그만할래?’는 이미 지각했다는 가정을 숨겨요.","발생학적 오류~‘처음에 군사용으로 만들었으니 지금도 오직 군사용이다.’ 출발점의 성질이 지금도 같다고 단정했어요.","경사면과 순서~작은 허용이 곧 파국이라 뛰어넘으면 미끄러운 경사면, 원인과 결과를 거꾸로 놓으면 수레를 말 앞에 놓는 오류예요.","유비와 주의 돌리기~같은 색이니 맛도 같다고 하면 엉뚱한 유비예요. 맛을 물었는데 포장만 칭찬하면 주의를 돌린 거예요."]],
 "logic-ch6-psych":["scale","scale","안타까운 사정이 주장을 증명할까?","저울 한쪽에 성적표 대신 사연을 올린 장면이에요. 지금 판단하려는 기준을 먼저 확인해요.","판단할 것~답이 채점 기준에 맞나","실제 근거~풀이와 정답의 일치","마음을 움직이는 말~밤을 새웠으니 정답으로 해 줘","상대의 말에 마음이 움직였어도 주장을 입증할 근거가 있는지 보세요.","노력을 평가하는 과제여도 밤샘은 무관할까요?","평가 기준에 과정이 포함되면 관련될 수 있어요. 무엇을 판정하는지부터 봐요.","심리적 오류",["공포와 연민~‘안 믿으면 혼난다’는 위협, ‘불쌍하니 믿어 달라’는 동정에 기대요.","대중과 권위~‘다들 믿잖아’는 사람 수, ‘유명 배우도 추천해’는 분야 밖 유명세를 근거로 삼아요.","정황과 인신공격~‘업체 직원이니 틀렸다’는 처지, ‘성격이 나쁘니 틀렸다’는 인격을 겨냥해요.","피장파장과 원천 봉쇄~‘너도 그랬잖아’로 비판을 피하거나 ‘반대하면 다 무식하다’며 반론을 미리 막아요."]],
 "logic-ch6-sort":["fork","map","합성과 분할은 방향이 어떻게 다를까?","축구 선수 개인과 팀 전체를 오가며 생각해요. 화살표가 어디서 출발하는지 읽으세요.","기준~선수 개인과 팀 전체","합성의 오류~선수마다 뛰어나니 팀워크도 좋을 것","분할의 오류~우승 팀이니 모든 선수가 최고일 것","대상이 바뀌는 방향을 따라가면 비슷한 오류를 구별할 수 있어요.","‘가벼운 벽돌로 쌓았으니 벽도 가볍다’는요?","벽돌 하나에서 벽 전체로 건너갔어요. 개수가 늘며 무게가 더해지므로 합성의 오류예요.","오류 구별",["부분과 전체~부품 하나의 성질을 기계 전체로 → 합성. 기계 전체의 성질을 부품 하나로 → 분할.","사례와 규칙~적은 사례를 전체로 → 성급한 일반화. 예외를 무시한 채 일반 규칙을 한 사례에 → 우연.","관찰과 원인~두 현상이 함께 나타나면 한쪽이 원인인지, 둘을 만든 다른 원인이 있는지 확인해요."]],
 "reading-read1-principle":["fork","rain","무엇이 본문이고 무엇이 예일까?","우산 손잡이를 잡으면 펼쳐진 살이 함께 딸려 오죠. 예시들을 함께 설명하는 문장을 찾아요.","중심 문장~동물은 다양한 방식으로 체온을 조절한다","예시 하나~개가 헐떡인다","예시 둘~코끼리가 큰 귀를 흔든다","사례를 빼고 읽어도 남는 주장이 무엇인지 찾으세요.","‘동물은 모두 헐떡인다’로 요약해도 될까요?","한 사례를 전체에 적용했어요. 둘을 아우르는 말은 ‘다양한 방식’이에요.","중심과 예시",["대등~‘수영도 좋고 걷기도 좋다’는 둘을 함께 살려 ‘여러 운동의 장점’으로 묶어요.","종속~‘운동은 유익하다. 예를 들면…’에서는 예가 앞말을 받쳐요."]],
 "reading-read1-pattern-link":["path","flag","‘물론’ 다음이 글쓴이의 결론일까?","고개를 한 번 끄덕인 뒤 원래 가던 곳을 가리키는 모습이에요. 인정한 내용과 최종 입장을 구분해요.","주장~도서관을 더 늦게까지 열자","물론~운영비가 늘어난다","그러나~야간 이용 기회를 더 보장해야 한다","‘물론’에서 인정한 내용과 ‘그러나’ 뒤에 지킨 주장을 구분해요.","‘운영비가 늘지 않는다’가 글쓴이의 생각일까요?","늘어난다는 점을 인정했어요. 결론에 반대되는 사실도 받아들일 수 있어요.","나열, 역접, 양보",["나열~‘가볍고 튼튼하다’ → 두 장점을 모두 남겨요.","역접~‘가볍지만 약하다’ → 뒤에서 평가가 바뀌어요.","양보~‘물론 비싸다. 그래도 사자’ → 비용을 인정하고도 구매를 주장해요."]],
 "reading-read1-pattern-cause":["fork","search","‘왜?’의 답이 원인일까, 근거일까?","형사는 사건이 일어난 까닭을 찾고, 배심원은 어떤 판단을 믿을 이유를 찾아요.","같은 소재~운동장에 물이 고였다","현상의 원인~밤새 비가 내려서 물이 고였다","판단의 근거~물이 고였으니 경기를 미루자","현상이 생긴 이유는 원인, 주장을 믿을 이유는 근거예요.","‘미끄러우므로 뛰지 말자’에서 판단은요?","‘뛰지 말자’예요. 미끄럽다는 사실은 그 제안을 뒷받침해요.","인과와 논증",["원인 → 결과~비가 왔다. 그래서 땅이 젖었다.","근거 → 결론~땅이 미끄럽다. 그러니 천천히 걷자.","순서 주의~‘젖은 것은 비가 왔기 때문이다’도 비가 원인이에요."]],
 "reading-read1-pattern-restate":["fork","picture","‘즉’과 ‘예를 들어’는 무엇이 다를까?","같은 사진에 설명을 다시 붙이는 일과 사진첩에서 한 장을 꺼내는 일이 달라요.","원문~이 가게는 연중무휴다","즉~일 년 내내 쉬는 날이 없다","예를 들어~설날에도 문을 연다","‘즉’은 같은 뜻을 풀고 ‘예를 들어’는 사례 하나를 꺼내요.","설날에 문을 열면 연중무휴인가요?","다른 날에 쉴 수 있어요. 예 하나가 원문 전체를 보장하지 않아요.","환언과 예시",["환언~무료다 → 즉, 돈을 받지 않는다.","예시~무료 행사가 많다 → 예를 들어 이 음악회도 무료다.","비유~‘시간은 화살처럼 빠르다’의 화제는 화살이 아니라 시간이에요.","조건~‘예약하면 할인’에서 ‘할인’만 남기면 예약 조건이 사라져요."]],
 "reading-read1-marking":["path","map","긴 문장을 읽을 때 어디에 표시할까?","지도에 길과 목적지만 표시하듯 원인, 중간 변화, 결과를 하나씩 골라요.","원인에 밑줄~버스 배차 간격이 줄었다","연결에 화살표~그래서 대기 시간이 짧아졌다","결과에 동그라미~이용객이 늘었다","원인에서 결과 쪽으로 화살표를 그리면 방향을 뒤집지 않게 돼요.","‘이용객이 늘어서 버스를 늘렸다’도 같은 뜻인가요?","원인과 결과의 순서가 바뀌었어요. 같은 낱말이 보여도 화살표를 거꾸로 읽으면 달라져요.","읽으며 표시하기",["나열과 순서~준비물은 연필＋자, 만드는 순서는 재기 → 그리기로 적어요.","수식어~‘지난주에 새로 연 가게가 붐빈다’에서 ‘지난주에 새로 연’을 잠시 빼면 뼈대가 보여요.","질문과 답~‘왜 녹았을까?’ 옆에는 질문 표시를, ‘기온이 올라서다’에는 답 표시를 해요."]],
 "reading-read1-structure-a":["fork","book","화제만 알아도 글을 요약할 수 있을까?","같은 식재료로도 삶거나 구울 수 있죠. 글도 무엇을 다뤘는지와 어떻게 풀었는지를 짝지어요.","공통 화제~도시 숲","개념과 예시~도시 숲의 뜻을 풀고 가로수 길을 든다","인과~그늘이 늘어 바닥 온도가 낮아진다","글의 대상이 무엇인지, 글쓴이가 그 대상을 어떻게 설명하는지 찾아요.","두 숲의 넓이를 나란히 견주면요?","같은 기준으로 두 대상을 비교하는 구조예요.","글의 짜임",["개념과 예시~‘도시 안에 만든 숲’은 도시 숲의 뜻, ‘가로수 길’은 한 사례예요.","비교와 대조~두 숲의 닮은 점에 주목하면 비교, 다른 점을 부각하면 대조예요.","인과~숲이 그늘을 만듦 → 바닥 온도가 낮아짐. 변화의 이유가 중심이에요."]],
 "reading-read1-structure-b":["path","search","문제와 해결책이 제대로 짝을 이룰까?","자전거 바퀴가 샐 때는 공기를 넣기 전에 새는 곳부터 찾아요. 글에서도 원인과 대책이 맞물려야 해요.","문제~반납 창구에 줄이 길다","원인~대출과 반납이 한 창구에 몰린다","해결~반납 전용 창구를 연다","대책이 앞에서 짚은 원인을 실제로 줄이는지 보세요.","새 책을 더 사자는 대책은요?","장서 부족에는 도움이 되겠지만 창구 혼잡의 원인과는 바로 연결되지 않아요.","문제와 해결",["특성과 종류~‘가볍고 질기다’는 한 물건의 특성, ‘천 가방과 가죽 가방’은 종류예요.","효과~창구를 늘려 대기 시간이 줄었다면 ‘대기 시간 단축’이 대책의 효과예요.","대책 확인~창구가 부족했다면 창구를 늘리는 방안이 직접 연결돼요."]],
 "reading-read1-contrast":["scale","scale","비교할 때 무엇을 고정할까?","양팔저울은 양쪽에 같은 단위의 추를 올려야 읽을 수 있어요. 비교 기준도 양쪽에서 같아야 해요.","같은 기준~목적지까지 가는 시간","급행~이동 20분과 대기 15분","일반~이동 30분과 대기 2분","대기까지 더하면 급행 35분, 일반 32분이에요. 일반이 3분 빨라요.","열차 안에 타고 있는 시간만 묻는다면요?","급행이 10분 짧아요. 무엇을 재는지 바뀌면 답도 달라져요.","대비 기준",["총시간~급행 20＋15＝35분, 일반 30＋2＝32분. 일반이 3분 빨라요.","이동만~급행 20분, 일반 30분. 차량 안에서는 급행이 10분 짧아요.","공통점~급행도 일반도 같은 역에 도착한다면 목적지는 같아요."]],
 "reading-read1-options-b":["fork","bag","본문 단어만 쓴 보기도 틀릴 수 있을까?","사물함 두 칸의 이름표를 바꾸면 물건은 그대로여도 주인을 잘못 찾게 돼요.","본문~북관은 열람실, 남관은 강의실","뜻을 지킨 바꿔 쓰기~북관에서 자료를 읽는다","정보를 섞은 보기~북관의 강의실에서 수업한다","낱말이 같아도 대상과 설명의 짝이 바뀌면 오답이에요.","‘북관이 더 크다’는요?","공간의 쓰임만 나왔어요. 크기는 제시되지 않아 판단을 보류해요.","바꿔 쓴 보기",["치환~‘열람’과 ‘자료를 읽음’처럼 문맥에서 같은 뜻으로 바꾸면 맞아요.","혼용~북관의 시설을 남관에 붙이면 두 사실을 섞은 거예요.","글에 없음~시설만 소개한 글에서 두 건물의 높이는 알 수 없어요."]],
 "reading-read1-options-a":["flip","picture","한 단어가 결론을 얼마나 바꿀까?","카메라로 일부만 찍었는데 화면 밖 사람까지 다 봤다고 하면 범위가 넓어져요.","본문~일부 점포가 일찍 닫았다","바뀐 말~일부가 모두로 바뀌었다","확정할 수 없는 보기~모든 점포가 일찍 닫았다","‘일부 점포가 닫았다’만 보고 모든 점포가 닫았다고 할 수는 없어요.","그럼 ‘일찍 닫지 않은 곳도 있다’는 확실할까요?","그것도 몰라요. ‘일부만’이라고 범위를 제한했는지 살펴야 해요.","범위와 방향",["수치~10명에서 15명은 5명 증가, 증가율은 5÷10＝50%예요.","의도~좋은 결과를 냈다고 처음부터 그 결과를 노렸다고 할 수는 없어요.","인과~‘비가 와서 취소했다’를 ‘취소해서 비가 왔다’로 바꾸면 방향이 뒤집혀요."]],
 "reading-read1-options-c":["flip","stamp","‘등록한 사람만’에서 화살표는 어디로 갈까?","입장객의 손목띠를 봐요. 안에 있는 사람은 모두 띠가 있지만 띠를 받고 돌아간 사람도 있어요.","문장~등록한 사람만 입장했다","방향~입장했다면 등록했다","대우~등록하지 않았다면 입장하지 않았다","‘등록한 사람만 입장했다’는 입장한 사람이 모두 등록했다는 뜻이에요.","등록한 현우는 입장했나요?","등록만 하고 돌아갔을 수도 있어요. 주어진 말로는 몰라요.","조건문의 방향",["충분과 필요~입장한 사실만으로 등록을 알 수 있어요. 등록은 입장에 꼭 필요했어요.","잘못 뒤집기~등록했어도 집에 있을 수 있어요. 등록만으로 입장이 확정되진 않아요.","필수가 아님~‘예약이 꼭 필요하지 않다’는 예약 없이 가능한 경우도 있다는 뜻이에요."]],
 "reading-read1-dev-time":["seat","book","순서가 나오면 모두 과정 설명일까?","같은 빵집을 일기, 조리법, 과학책에서 각각 어떻게 소개할지 생각해 보세요.","서사~제빵사에게 무슨 일이 생겼나?","과정~어떤 순서로 빵을 만드나?","인과~반죽은 왜 부푸나?","사건은 ‘무슨 일’, 절차는 ‘어떻게’, 원인은 ‘왜’에 답해요.","‘반죽하고 숙성한 뒤 굽는다’의 초점은요?","무엇을 어떤 순서로 하는지 알려 주므로 과정이에요.","서사, 과정, 인과",["서사~제빵사가 가게를 잃고 다시 열기까지의 사건을 따라가요.","과정~반죽 → 발효 → 굽기. 만드는 순서를 보여 줘요.","인과~반죽이 부푼 까닭을 기체가 생겼기 때문이라고 설명해요."]],
 "reading-read1-dev-define":["join","search","뜻을 빠짐없이 설명하려면?","사람을 찾을 때 단체 이름과 그 사람만의 특징을 함께 알려 주면 찾기 쉬워요.","큰 범주~삼각형이다","구별할 특징~세 변의 길이가 모두 같다","정의~정삼각형은 세 변의 길이가 같은 삼각형이다","뜻을 정하면 정의, 하나를 가리키면 지정, 사례를 들면 예시예요.","‘칠판의 빨간 도형이 바로 그것이다’는요?","특정 대상을 가리켰으니 지정이에요. 공통된 뜻을 설명하는 정의와 역할이 달라요.","정의, 지정, 예시",["정의의 재료~큰 무리 ‘삼각형’에 구별점 ‘세 변의 길이가 같음’을 더해요.","지정~‘저 빨간 도형을 보세요’라고 대상을 짚어요.","예시~각의 종류를 소개한 뒤 직각을 한 예로 들어요."]],
 "reading-read1-dev-compare":["fork","blocks","종류로 나누기와 부품으로 나누기는 어떻게 다를까?","자전거 가게에서 매대를 나누는 일과 정비사가 한 대를 분해하는 일을 떠올리세요.","대상~자전거","분류~산악용, 도로용 등 여러 종류","분석~한 대를 바퀴, 안장, 몸체 등으로 분해","여러 대를 종류별로 가르면 분류, 한 대를 부품별로 나누면 분석이에요.","도서관의 책을 주제별로 나누면요?","각 무리의 대상이 여전히 책이므로 분류예요.","분류와 분석",["비교와 대조~두 자전거 모두 페달이 있다 → 공통점. 바퀴 크기가 다르다 → 차이점.","분류 기준~‘산악용과 빨간색’은 용도와 색깔이 섞여 같은 자전거가 양쪽에 들어갈 수 있어요."]],
 "reading-read1-dev-image":["fork","lens","눈앞에 보이게 썼나, 닮은 점으로 추리했나?","그림을 그리는 화가와 다른 사건을 참고하는 탐정을 떠올려요.","소재~옆 동네와 닮은 골목","묘사~붉은 담을 따라 노란 등이 늘어서 있다","유추~옆 동네처럼 등을 달면 이곳도 밤길 이용자가 늘 것이다","감각으로 장면을 보여 주면 묘사, 닮은 점으로 새 결과를 짐작하면 유추예요.","‘달처럼 둥근 등’만으로 유추 논증일까요?","모양을 빗댔을 뿐 새 결과를 추론하지 않았어요.","묘사와 유추",["객관적 묘사~‘빨간 등이 세 개다’처럼 관찰한 모습을 적어요.","주관적 묘사~‘등불이 외롭게 떨렸다’처럼 느낌이 섞여요.","비유와 유추~‘달 같은 등’은 모양을 빗댔어요. 닮은 점으로 새 사실까지 추론하면 유추예요."]],
 "reading-read2-evaluation":["join","seat","주장을 믿기 전에 무엇을 물을까?","의자 다리가 단단해도 좌판과 연결되지 않으면 앉을 수 없죠. 자료 자체와 주장을 잇는 관계를 둘 다 봐요.","제시한 자료~회원 수가 100명 늘었다","추가로 볼 자료~이용자 만족도 조사","검토할 주장~회원들이 더 만족한다","근거가 믿을 만한지와 그 근거가 결론을 받치는지를 따로 보세요.","회원 수 통계가 정확하면 주장을 받아들여도 될까요?","아니요. 정확한 통계라도 각 회원의 만족도가 올랐다는 근거는 더 필요해요.","논증 평가",["수용성~회원 수를 직접 센 자료인지 확인해요.","연관성~회원이 늘어도 기존 회원이 더 만족하는지는 알 수 없어요.","중간 결론~A로 B를 보이고 B로 C를 보이면, B는 앞의 결론이자 뒤의 근거예요."]],
 "reading-read2-confirm":["fork","lens","예측을 빗나간 증거와 무관한 증거를 가르려면?","예보를 검증할 때는 예보가 가리킨 장소와 시간을 맞춰야 해요.","가설~이 센서는 문을 열 때마다 울린다","반증~문을 열었는데도 조용했다","중립~문을 닫을 때 울렸다","문을 열면 항상 울린다는 예측이에요. 한 번이라도 열었는데 조용하면 틀려요.","문을 열지 않았는데 울렸다면요?","‘열 때만’이라는 조건이 없으므로 이 가설과 모순되지 않아요.","입증, 반증, 중립",["입증~열 때마다 센서가 울리리라 예측했고 실제로 울렸어요. 한 번으로 영원히 맞다고 확정하지는 않아요.","반증~한 번이라도 열었는데 안 울리면 ‘항상 울린다’가 깨져요.","중립~닫을 때의 작동은 ‘열면 울린다’가 예고한 범위 밖이에요."]],
 "reading-read2-strengthen":["scale","scale","두 반의 점수 차이는 새 학습법 덕분일까?","달리기 기록을 비교하려면 출발선을 맞춰요. 학습법 외에 다른 차이도 있는지 보세요.","주장~새 학습법이 성적을 높였다","강화~같은 시간, 같은 출발 점수에서 더 올랐다","약화~새 방법을 쓴 반만 보충 수업도 받았다","학습법의 효과를 보려면 두 반의 다른 조건을 맞춰야 해요.","두 반의 교실 벽지 색이 다르다면요?","벽지 색과 성적을 잇는 근거가 따로 없다면 관련이 약해요.","설득력 점검",["명확성~누가, 얼마 동안, 어떤 점수에서 향상됐는지 확인해요.","관련성~성적 향상을 주장한다면 책 판매량보다 시험 점수가 알맞아요.","근거의 충분성~한 명의 소감보다 여러 학생의 전후 점수를 봐요.","반론 검토~보충 수업 때문일 가능성도 점검했는지 확인해요."]],
 "reading-read3-contrast":["scale","bag","반대 입장이라도 공통점이 있을까?","두 사람의 여행 가방에서 같은 물건과 다른 물건을 따로 꺼내 보세요.","공통 목표~쓰레기 줄이기","가의 방법~포장재를 적게 쓴다","나의 방법~포장재를 다시 쓴다","두 사람 모두 쓰레기를 줄이려 해요. 방법은 어떻게 다를까요?","나도 포장재 절약에 반대하나요?","재사용을 주장했을 뿐 사용량 절감에 대한 입장은 밝히지 않았어요.","견해 비교",["공통과 차이~둘 다 쓰레기를 줄이려 하지만 한쪽은 절약, 다른 쪽은 재사용을 강조해요.","과장 주의~‘덜 쓴다’를 ‘전혀 안 쓴다’로 바꾸면 원문보다 강해져요."]],
 "reading-read3-strengthen":["scale","scale","새 자료가 어느 쪽에 힘을 실어 줄까?","시소 양쪽에 서로 다른 설명이 앉아 있어요. 새 사실을 각 설명과 따로 맞춰요.","새 사실~요금은 그대로인데 배차를 늘리자 승객이 늘었다","설명 하나~대기 시간이 줄어 승객이 늘었다","설명 둘~요금이 내려 승객이 늘었다","새 사실을 두 주장에 따로 대 보세요. 한쪽에 유리해도 다른 쪽과 무관할 수 있어요.","승객의 가방 색깔을 조사했다면요?","어느 설명의 핵심 조건과도 이어지지 않으면 양쪽 모두에 중립이에요.","강화와 약화",["판정어~‘약화하지 않는다’는 강화뿐 아니라 무관도 포함해요.","배제와 절충~‘가격만 중요’와 ‘가격과 품질 모두 중요’는 품질이 영향을 주는 사례에서 갈려요.","조건 확인~주말에 관한 주장에 평일 자료를 대려면 서로 관련이 있는지부터 봐요."]],
 "reading-read3-inference-form":["flip","cup","대우에서 왜 순서도 바꿀까?","작은 컵이 큰 통 안에 있어요. 컵 안에 든 공이 통 바깥에 있을 수는 없어요.","원래 조건~컵 안이면 통 안이다","결과를 부정~통 밖에 있다","확실한 결론~컵 안에 있을 수 없다","‘컵 안 → 통 안’과 같은 말은 ‘통 밖 → 컵 밖’이에요.","컵 밖이면 통 밖일까요?","컵과 통 사이도 있어요. 출발점을 부정하는 것만으로는 결론이 안 나요.","대우",["역~통 안 → 컵 안. 컵 옆에 있는 공이 반례예요.","이~컵 밖 → 통 밖. 컵과 통 사이에도 공을 놓을 수 있어요.","대우~출발점과 도착점을 바꾸고 양쪽을 모두 부정해요."]],
 "reading-read3-match":["fork","search","보기 한 문장을 어떻게 확인할까?","영수증의 품목, 수량, 날짜를 원본과 하나씩 맞추듯 읽어요.","본문~토요일에만 어린이가 무료다","확인 가능~토요일에는 어린이가 무료다","확인 불가~토요일에는 보호자도 무료다","보기에서 누가, 언제, 어디까지 해당하는지 하나씩 본문과 맞추세요.","‘어린이는 매일 무료다’는 어떤가요?","‘토요일에만’과 충돌해요. 보호자 요금처럼 모르는 경우와 구분하세요.","내용 일치",["대상 확대~어린이 무료 → 보호자까지 무료. 근거가 더 필요해요.","시간 확대~토요일만 무료 → 매일 무료. ‘만’과 충돌해요.","단정 금지~보호자 요금이 나오지 않았다면 무료인지 유료인지 둘 다 몰라요."]],
 "reading-read3-inference":["join","bridge","추론은 어디까지 나가도 될까?","징검다리에 발을 디딜 때처럼 앞의 사실 두 개가 받쳐 주는 곳까지만 가요.","사실 하나~화요일엔 본관만 연다","사실 둘~오늘은 화요일이다","추론~오늘 별관은 열지 않는다","본문이 보장하는 데서 멈춰요. 문을 닫았다는 사실만으로 이유는 몰라요.","별관이 공사 중이라고 해도 될까요?","공사 때문일 수도 있지만 본문에서 확정할 수 없어요.","내용 추론",["글의 기준~글에서 청년을 ‘20대’로 한정하면 그 범위를 유지해요.","반례~‘반드시’라는 말은 예외 하나로 깨져요.","실험~같게 둔 조건과 다르게 둔 조건을 나눠야 무엇이 영향을 줬는지 판단할 수 있어요."]],
 "reading-read3-omitted":["path","blocks","빈칸에 들어갈 말의 방향은?","퍼즐 양쪽의 홈을 먼저 보세요. 앞말은 조건을 주고 뒷말은 어떤 결과가 필요한지 알려 줘요.","앞 문장~자동문 센서가 고장 났다","가운데 빈칸~사람이 다가가도 문이 열리지 않았다","뒤 문장~그래서 직원이 손으로 열어 주었다","앞 문장의 상황과 뒤 문장의 행동을 함께 설명하는 말을 넣으세요.","‘센서의 가격이 올랐다’가 어울릴까요?","센서라는 단어만 같고 직원이 문을 연 이유와 이어지지 않아요.","빈칸 추론",["앞쪽 단서~자동문이 고장 났다면 열리지 않는 상황이 가능해요.","뒤쪽 단서~직원이 열어 주었다면 앞에는 누군가 들어가지 못한 상황이 자연스러워요.","수치 빈칸~총비용은 횟수×한 번당 비용이에요. 한쪽이 줄어도 다른 쪽이 늘면 총액은 따져 봐야 해요."]],
 "reading-read3-main-idea":["join","flag","자주 나온 말이 곧 중심 생각일까?","영화 포스터의 주인공 이름과 영화가 전하는 메시지를 구분해요. 글의 화제에 판단을 붙여 보세요.","근거 하나~그늘이 생긴다","근거 둘~쉬어 갈 곳이 늘어난다","글쓴이의 제안~골목에 쉼터를 더 만들자","화제는 ‘쉼터’, 중심 생각은 ‘쉼터를 늘리자’예요. 판단까지 담으세요.","‘쉼터에는 그늘이 있다’가 부족한 이유는요?","제안을 뒷받침하는 근거 하나만 담고 글쓴이의 판단을 빠뜨렸어요.","중심 내용",["근거 가리기~‘그늘이 생긴다’와 ‘쉴 수 있다’를 가려도 ‘쉼터를 늘리자’는 제안은 남아요.","통념과 반례~흔히 믿는 말을 소개한 뒤 반례가 나오면, 그 뒤 글쓴이가 내린 판단을 찾아요."]],
 "reading-read3-order":["path","map","‘이 문제’ 앞에는 무엇이 와야 할까?","택배 상자의 이름표를 먼저 붙여야 다음 사람이 ‘그 상자’를 찾을 수 있어요.","대상 소개~자전거 보관대가 부족했다","지시어로 연결~이 문제를 풀려고 보관대를 늘렸다","결과~그 뒤 길가의 자전거가 줄었다","‘이 문제’가 나오면 그 앞에 무엇이 문제였는지부터 찾으세요.","둘째 문장을 맨 앞에 둘 수 있을까요?","앞선 맥락이 없으면 ‘이 문제’가 무엇인지 알 수 없어요.","문장 순서",["지시어~‘자리가 부족했다’ 다음에 ‘이 문제를 풀려고’가 와요.","시간~보관대를 설치한 뒤에 설치 효과가 나와야 해요.","접속어~‘반면’ 앞에는 같은 기준으로 견줄 다른 대상이 있어야 해요."]],
 "reading-read3-revision":["flip","pencil","접속어 하나를 고치면 충분할까?","두 칸짜리 기차를 연결해 보세요. 먼저 두 문장이 같은 방향으로 가는지 확인해요.","첫 문장~공연장은 만석이었다","어색한 연결~그러나 빈자리가 없었다","고친 연결~즉, 빈자리가 없었다","접속어 앞뒤가 같은 뜻인지 반대 방향인지 먼저 봐요.","뒤 문장이 ‘밖은 한산했다’라면요?","안과 밖의 상황을 대조하므로 ‘그러나’가 어울려요.","글 고치기",["환언~만석이다 ＝ 빈자리가 없다. ‘즉’으로 이어도 돼요.","대조~안은 붐볐지만 밖은 한산했다. ‘그러나’가 어울려요.","삭제~뒷말이 앞말을 그대로 되풀이해 새 정보가 없으면 덜어 내세요."]],
 "reading-read3-dialogue":["talk","speech","‘맞아요, 하지만’에서 어디까지 동의했을까?","두 장의 투명 필름을 포개듯 공통된 말과 갈라지는 제안을 따로 보세요.","함께 인정한 것~야간 조명이 필요하다","유진~그러니 밤새 켜자","도윤~맞아. 하지만 사람이 올 때만 켜자","‘맞아’가 어디까지인지, ‘하지만’ 뒤에 무엇이 달라졌는지 보세요.","도윤이 야간 조명에 반대한다는 보기는요?","조명을 켜는 방식에 대한 이견을 조명 자체에 대한 반대로 넓혔어요.","대화 분석",["입장과 기준~안전이 중요하다는 건 기준, 밤새 켜자는 건 선택이에요.","토의와 토론~해결책을 함께 찾으면 토의, 다른 입장을 근거로 겨루면 토론이에요.","대화의 네 격률~필요한 만큼, 근거 있게, 주제에 맞게, 분명하게 말하는지 봐요."]],
 "reading-read3-outline":["fork","shelf","개요에서 같은 높이에 둘 항목은?","서랍 이름을 보고 그 안에 물건을 넣듯, 상위 제목에 맞는 하위 항목을 골라요.","상위 제목~도서관 혼잡의 원인","들어갈 항목~좌석 부족","옮길 항목~좌석 예약제 도입","상위 제목이 ‘원인’이라면 그 아래에는 문제를 일으킨 이유만 놓아요.","‘시험 기간의 이용객 증가’는 어느 쪽일까요?","혼잡이 생기는 까닭이므로 원인 아래에 넣어요.","개요와 지침",["위계~‘좌석 부족’은 원인 아래, ‘좌석 늘리기’는 대책 아래에 둬요.","대응~각 원인 옆에 해결책을 하나씩 적어 보세요. 빈칸이 있으면 대책이 빠진 거예요.","공고문~누가, 언제까지, 어디에, 무엇을 내는지 표시하면 빠진 조건을 찾기 쉬워요."]],
 "kgrammar-g1-phoneme":["sound","blocks","‘달’과 ‘딸’은 무엇이 달라졌을까?","세 칸짜리 간판에서 맨 앞 글자 조각 하나만 바꾼다고 생각해요. 뜻까지 달라지는지 보세요.","달~ㄷ ㅏ ㄹ","바꾼 소리~ㄷ 대신 ㄸ","딸~ㄸ ㅏ ㄹ","‘딸’은 한 음절이지만 소리는 ㄸ, ㅏ, ㄹ 세 음운이에요.","‘딸’은 음절도 세 개일까요?","한 번에 발음하는 한 덩어리라 한 음절이에요. ㄸ도 음운 하나로 세요.","음운과 음절",["음성과 음운~두 사람의 목소리는 달라도 같은 ‘달’로 들려요. 실제 소리가 음성, 뜻을 가르는 단위가 음운이에요.","최소 대립쌍~달 ↔ 딸. 첫소리 하나만 바꿔도 뜻이 달라져요.","음절 세기~‘바나나’는 바 / 나 / 나. 세 번의 소리 덩어리예요."]],
 "kgrammar-g1-system":["fork","sound","ㅁ과 ㅂ은 어디가 같고 어디가 다를까?","입을 바람이 지나는 통로라고 생각해요. 어디를 막는지, 공기를 어떻게 보내는지 따로 봐요.","같은 자리~두 입술을 붙여 소리를 낸다","ㅁ은 비음~공기가 코로 빠진다","ㅂ은 파열음~입술로 막았다가 터뜨린다","자음은 어디서 어떻게 막는지, 모음은 혀와 입술이 어떻게 움직이는지 봐요.","ㅂ과 ㅍ은 어느 쪽이 거센소리일까요?","ㅍ이에요. ‘바’와 ‘파’는 같은 자리의 파열음이지만 터져 나오는 숨의 세기가 달라요.","자음과 모음",["조음 위치~ㅁ은 두 입술, ㄴ은 윗잇몸, 받침 ㅇ은 여린입천장에서 만들어요.","조음 방법~코로 보내는 ㅁ, 막았다 터뜨리는 ㅂ, 틈으로 마찰을 내는 ㅅ을 비교해요.","소리의 세기~불 / 뿔 / 풀. ㅂ은 예사소리, ㅃ은 된소리, ㅍ은 거센소리예요.","모음~ㅣ는 입술을 펴고 ㅜ는 둥글게 해요. ㅘ는 소리를 내는 중에 입 모양도 변해요.","의 발음~‘의자’ 첫음절은 [의], ‘희’는 [히]. 조사 ‘의’는 [에]도 허용해요."]],
 "kgrammar-g1-change-type":["sound","blocks","소리 하나가 달라졌다고 개수도 달라질까?","구슬 한 알을 다른 색으로 바꾸면 개수는 같아요. 구슬을 빼거나 합치거나 새로 넣으면 개수가 달라져요.","옷의 받침~ㅅ 한 개","발음할 때~ㅅ이 ㄷ으로 교체","결과~[옫]의 받침도 한 개","교체는 바꿈, 탈락은 빠짐, 축약은 합침, 첨가는 새로 생김이에요.","음운 수가 하나 줄었다면 무조건 탈락일까요?","둘이 하나로 합쳐지는 축약도 하나 줄어요. 남은 소리가 어떻게 생겼는지 확인해요.","음운 변동 네 가지",["교체 1 → 1~옷[옫]. 받침 ㅅ이 ㄷ 소리로 바뀌어요.","탈락 2 → 1~값[갑]. 겹받침의 ㅅ이 소리 나지 않아요.","축약 2 → 1~좋다[조타]. ㅎ과 ㄷ이 ㅌ 하나로 합쳐져요.","첨가 0 → 1~맨입[맨닙]. 두 말 사이에 ㄴ이 생겨요."]],
 "kgrammar-g1-replace":["sound","sound","‘국물’은 왜 [궁물]로 들릴까?","옆 사람의 말투가 옮듯 뒤에 오는 소리의 성질이 바로 앞 소리에 영향을 줘요.","표기~국 물","이웃한 소리~ㄱ ＋ ㅁ","발음~[궁물]","‘국물’은 [궁물]로 읽어요. 뒤의 ㅁ을 닮아 ㄱ이 콧소리 ㅇ으로 바뀌어요.","‘국물’에서 ㅇ이 새로 하나 늘었나요?","ㄱ 한 개가 ㅇ 한 개로 바뀌었으므로 교체예요. 소리의 수는 같아요.","교체",["끝소리~꽃[꼳]. 음절 끝의 ㅊ이 ㄷ으로 바뀌어요.","비음화~밥물[밤물]. ㅂ이 ㅁ 앞에서 비음 ㅁ이 돼요.","유음화~신라[실라]. ㄴ이 옆의 ㄹ을 닮아요.","구개음화~같이[가치]. 받침 ㅌ이 ‘이’를 만나 ㅊ이 돼요.","된소리되기~국밥[국빱]. 뒤의 ㅂ이 ㅃ으로 바뀌어요."]],
 "kgrammar-g1-drop-add":["fork","blocks","탈락과 축약은 어떻게 구분할까?","찰흙 두 덩이에서 하나를 치우는 것과 둘을 섞어 새 색 하나를 만드는 일을 비교해요.","공통점~두 소리에서 한 소리가 남는다","탈락~값[갑]에서 ㅄ 중 ㅅ이 사라짐","축약~좋다[조타]에서 ㅎ과 ㄷ이 ㅌ으로 합쳐짐","하나가 빠졌는지, 둘이 합쳐졌는지, 새로 생겼는지 들어 보세요.","‘맨입’이 [맨닙]으로 소리 나면요?","없던 ㄴ이 더 생겼으므로 첨가예요.","탈락, 축약, 첨가",["자음군 단순화~넋[넉]. 겹받침 ㄳ에서 ㄱ만 남아요.","탈락~살- ＋ -는 → 사는. 어간 끝의 ㄹ이 사라져요.","거센소리되기~놓고[노코]. ㅎ과 ㄱ이 만나 ㅋ이 돼요.","ㄴ 첨가~맨입[맨닙]. 표기에 없는 ㄴ이 발음에 들어가요.","사잇소리~나뭇잎[나문닙]에서 두 말 사이에 ㄴ 소리가 들려요."]],
 "kgrammar-g2-morpheme":["cut","blocks","‘봄이 왔다’를 몇 조각으로 나눌까?","같은 초콜릿도 포장 단위로 셀 때와 조각으로 쪼개 셀 때 개수가 달라요. 아래 기준을 바꿔 보세요.","어절 2개~봄이 왔다","단어 3개~봄 이 왔다","형태소 5개~봄 이 오- -았- -다","‘봄이 왔다’를 띄어쓰기, 단어, 뜻을 가진 최소 단위로 쪼개 보세요.","‘왔’은 왜 두 조각일까요?","‘오다’의 어간 ‘오-’에 과거를 나타내는 ‘-았-’이 붙어 ‘왔’으로 줄었어요.","어절, 단어, 형태소",["조사~‘이’는 앞말에 붙여도 단어 하나로 세요.","어간과 어미~‘왔다’는 오- ＋ -았- ＋ -다. 동작, 과거, 문장 끝을 각각 표시해요.","두 가지 분류~‘먹-’은 혼자 못 서므로 의존 형태소지만 먹는 동작의 뜻이 있어 실질 형태소예요."]],
 "kgrammar-g2-pos":["fork","seat","숫자를 나타내면 전부 수사일까?","혼자 서는 선수와 다른 사람 옆에서 설명해 주는 안내자를 구분해요. 뒤에 어떤 말이 붙는지 보세요.","같은 수량~사람 두 명","수사~둘이 왔다","수 관형사~두 사람이 왔다","‘둘’은 스스로 수를 가리키고 ‘두’는 바로 뒤 명사를 꾸며요.","‘셋을 골라라’에서 ‘셋’은요?","조사 ‘을’이 붙고 자체로 수량을 나타내므로 수사예요.","품사",["가변어~동사 ‘가다’, 형용사 ‘작다’, 서술격 조사 ‘이다’는 형태가 변해요.","의존 명사~‘먹을 것’의 ‘것’은 앞에서 꾸며 줘야 쓰이지만 명사라서 띄어요.","관형사와 관형어~‘새 책’의 ‘새’는 관형사, ‘읽은 책’의 ‘읽은’은 동사의 활용형이에요. 둘 다 관형어 역할을 해요."]],
 "kgrammar-g2-predicate":["fork","bag","같은 ‘걷다’인데 왜 ‘걸어’와 ‘걷어’로 갈릴까?","이름이 같은 두 사람이 서로 다른 옷을 입고 나오는 장면이에요. 뜻을 먼저 고른 뒤 어미를 붙여요.","같은 기본형~걷다에 어미 ‘-어’를 붙인다","길을 걷다~걸어. ㄷ이 ㄹ로 바뀐다","소매를 걷다~걷어. ㄷ이 그대로 남는다","‘걷다’에 ‘-어’를 붙여 보세요. 걷는 동작인지 소매를 올리는지에 따라 달라요.","‘길을 걷고’도 ‘걸고’가 될까요?","‘-고’는 자음으로 시작해요. 이때는 ‘걷고’가 돼요.","용언의 활용",["동사와 형용사~‘먹다’는 동작, ‘예쁘다’는 상태예요. 현재를 말할 때 ‘먹는다’와 ‘예쁘다’가 돼요.","규칙과 불규칙~문을 닫아 → ㄷ 유지. 길을 걸어 → ㄷ이 ㄹ로 바뀌는 불규칙 활용.","보조 용언~‘먹어 보다’에서 ‘먹다’가 실제 행동, ‘보다’는 시험 삼아 한다는 뜻을 더해요."]],
 "kgrammar-g2-josa":["fork","stamp","‘민지가’와 ‘민지도’는 뭐가 다를까?","조사는 이름 뒤에 다는 명찰과 비슷해요. 문장에서 맡은 역할을 표시하거나 특별한 뜻을 보태요.","기본 장면~민지가 도착했다","격 조사 ‘가’~누가 도착했는지 주어를 표시","보조사 ‘도’~민지도 도착했다. 다른 사람에 민지를 더함","‘내가’의 ‘가’는 주어를 표시해요. ‘나도’의 ‘도’는 나까지 포함해요.","‘민지만 도착했다’에서 더해진 뜻은요?","다른 사람은 제외한다는 한정의 뜻이에요. ‘만’도 보조사예요.","조사의 역할",["격 조사~‘내가 빵을 샀다’에서 ‘가’는 주어를, ‘을’은 목적어를 표시해요.","보조사~‘나만’은 한정, ‘나도’는 추가를 나타내요.","접속 조사~‘빵과 우유를 샀다’의 ‘과’는 두 대상을 이어요. ‘친구와 닮았다’의 ‘와’는 비교 상대를 표시해요.","품사 통용~‘오늘은 쉰다’의 오늘은 명사, ‘오늘 만났다’의 오늘은 부사로 쓰일 수 있어요."]],
 "kgrammar-g2-formation":["fork","blocks","파생어와 합성어를 나누는 기준은?","기본 블록에 장식 하나를 붙였는지, 기본 블록 두 개를 붙였는지 봐요.","단어를 만드는 재료~어근과 접사","파생어~풋사과 = 풋- ＋ 사과","합성어~돌다리 = 돌 ＋ 다리","어근에 접사를 더하면 파생어, 어근끼리 이으면 합성어예요.","‘맨손’에서 ‘맨-’이 아무것도 지니지 않았다는 뜻을 보태면요?","‘맨-’은 다른 것이 없는 상태를 더하는 접두사라 ‘맨손’은 파생어예요.","단어 만들기",["접사~‘풋사과’는 앞에 풋-, ‘멋쟁이’는 뒤에 -쟁이가 있어요.","합성어~‘돌다리’는 돌과 다리가 모두 중심 뜻을 가진 어근이에요.","통사적과 비통사적~‘작은아버지’는 ‘작은’이 명사를 꾸미는 일반적인 꼴이에요. ‘덮밥’은 ‘덮은’의 어미 없이 어간이 바로 이어져요."]],
 "kgrammar-g3-parts":["seat","seat","같은 명사가 주어도 목적어도 될까?","배우의 이름은 같아도 배역은 달라져요. 품사는 말의 종류, 문장 성분은 그 문장에서 맡은 역할이에요.","주어~아이가","목적어~공을","서술어~찼다","품사는 단어의 종류, 문장 성분은 문장 속 역할이에요.","‘공이 굴렀다’에서 ‘굴렀다’는 무슨 역할일까요?","주어인 공이 어떻게 되었는지 말하는 서술어예요.","문장 성분 일곱 가지",["주어와 서술어~‘새가 난다’에서 누가? 새가. 무엇을 하나? 난다.","목적어와 보어~‘공을 찬다’의 공을 → 목적어. ‘물이 얼음이 된다’의 얼음이 → 보어.","관형어와 부사어~‘새 공을 세게 찼다’에서 새는 공을, 세게는 찼다를 꾸며요.","독립어~‘민수야, 이리 와’에서 부르는 말 ‘민수야’는 따로 서요."]],
 "kgrammar-g3-valency":["seats","seat","‘주었다’는 왜 세 자리일까?","‘주다’를 세 자리 식탁에 빗대 볼게요. 누가, 누구에게, 무엇을 주었는지 세 의자에 각각 앉혀 보세요.","누가~지수가","누구에게~동생에게","무엇을~우산을","누가, 누구에게, 무엇을 주었나요? ‘주었다’ 자체는 세지 않아요.","‘어제’를 더하면 네 자리가 되나요?","어제를 빼도 주고받는 관계가 완성돼요. 시간을 꾸미는 말은 이 문장의 필수 자리가 아니에요.","서술어의 자릿수",["한 자리~꽃이 피었다 → 무엇이? 꽃이.","두 자리~동생이 사과를 먹었다 → 누가? 무엇을?","세 자리~지수가 동생에게 우산을 주었다 → 누가? 누구에게? 무엇을?","필수 부사어~‘동생에게’는 받는 사람을 밝혀요. ‘어제’는 빠져도 주고받는 관계가 그대로예요.","대칭 서술어~‘지수가 언니와 닮았다’에서 ‘언니와’는 닮은 상대라 꼭 필요해요."]],
 "kgrammar-g3-clause":["nest","mail","문장 속에 문장이 들어간다는 게 무슨 뜻일까?","큰 봉투의 내용물 중 하나가 작은 편지예요. 안쪽 문장이 통째로 바깥 문장의 한 역할을 맡아요.","전체 문장~나는 동생이 만든 연을 날렸다","목적어 덩어리~동생이 만든 연을","연을 꾸미는 절~동생이 만든","‘동생이 만든’이 통째로 ‘연’을 꾸며요. 문장 안에 관형절이 들어 있어요.","‘나는 연을 날렸다’만 남기면요?","주어와 서술어의 관계가 한 번인 홑문장이 돼요.","홑문장과 겹문장",["홑문장~‘아이가 웃었다’처럼 주어와 서술어의 관계가 한 번이에요.","이어진문장~‘비가 오고 바람이 분다’는 두 절이 나란해요. ‘비가 와서 쉬었다’에서는 앞 절이 이유예요.","명사절과 관형절~‘그가 오기를 바랐다’의 ‘그가 오기’는 목적어 역할을 해요. ‘그가 만든 빵’의 ‘그가 만든’은 빵을 꾸며요.","부사절과 서술절~‘소리도 없이 왔다’의 ‘소리도 없이’는 ‘왔다’를 꾸며요. ‘코끼리는 코가 길다’의 ‘코가 길다’는 서술어 역할을 해요.","인용절~‘지수가 내일 온다고 말했다’에서 ‘내일 온다고’는 지수의 말을 옮긴 부분이에요."]],
 "kgrammar-g3-voice":["fork","lens","‘먹이다’와 ‘먹히다’는 누가 무엇을 할까?","카메라가 시킨 사람을 비추는지, 행동을 당한 대상을 비추는지 보세요.","기본 장면~아이가 죽을 먹는다","사동~엄마가 아이에게 죽을 먹인다","피동~죽이 아이에게 먹힌다","사동은 시키는 사람이, 피동은 행동을 당한 대상이 주어로 나와요.","‘고양이가 쥐를 잡았다’를 피동으로 바꾸면요?","‘쥐가 고양이에게 잡혔다’예요. 잡힌 대상이 주어가 돼요.","사동과 피동",["주동 → 사동~아이가 옷을 입었다 → 엄마가 아이에게 옷을 입혔다.","능동 → 피동~경찰이 범인을 잡았다 → 범인이 경찰에게 잡혔다.","긴 표현~‘걷게 하다’는 사동, ‘만들어지다’는 피동이에요.","이중 피동~‘잊혀졌다’에서 피동이 겹쳐요. ‘잊혔다’로 줄여요."]],
 "kgrammar-g3-honorific":["seat","light","한 문장에서 누구를 높였을까?","무대 위의 행동하는 사람, 행동이 향하는 사람, 객석에서 듣는 사람에게 각각 손전등을 비춰 보세요.","주체 높임~아버지께서","객체 높임~할머니께 드리다","상대 높임~끝맺음 ‘-습니다’","‘아버지께서 할머니께 선물을 드리셨습니다’에서 높인 사람을 찾아보세요.","듣는 사람이 할머니가 아니어도 객체 높임이 있나요?","네. 선물을 받는 할머니와 그 이야기를 듣는 사람은 서로 다를 수 있어요.","높임의 대상",["주체~‘께서’와 ‘-시-’가 선물을 주는 아버지를 높여요.","객체~‘께’와 ‘드리다’가 선물을 받는 할머니를 높여요.","상대~‘-습니다’는 말을 듣는 사람을 높여요.","직접과 간접~‘할머니께서 댁에 계세요’는 할머니를 직접 높여요. ‘할머니는 눈이 밝으세요’는 신체를 통해 간접적으로 높여요."]],
 "kdoc-d1-agree":["flip","blocks","긴 문장에서 어디가 어색할까?","단추와 단춧구멍처럼 문장의 처음과 끝을 맞춰 보세요. 중간을 가리면 어긋난 짝이 보여요.","초안~우리의 목표는 대기 시간을 줄인다","뼈대만 읽기~목표는 줄인다","고친 문장~우리의 목표는 대기 시간을 줄이는 것이다","중간을 가리고 ‘목표는 줄인다’만 읽으면 짝이 어긋난 곳이 보여요.","‘우리의 계획은 책을 더 산다’를 고치면요?","‘우리의 계획은 책을 더 사는 것이다’ 또는 ‘우리는 책을 더 살 계획이다’로 써요.","주어와 서술어의 호응",["주어 유지~‘목표는’으로 시작하면 ‘줄이는 것이다’로 끝내요.","서술어 유지~‘줄인다’로 끝내려면 ‘우리는’처럼 행동 주체를 써요.","조사 확인~‘기간을 연장한다’와 ‘기간이 연장된다’에서 조사가 달라져요."]],
 "kdoc-d1-omit":["fork","rain","앞뒤에 같은 말을 한 번만 써도 될까?","두 사람이 우산 하나를 같이 쓰려면 두 사람 다 우산 안에 들어와야 하죠. 생략한 말을 양쪽에 되살려요.","초안~서류를 작성하고 회의에 참석하세요","첫 동작~서류를 작성하세요","둘째 동작~회의에 참석하세요","두 동작 앞에 생략한 말을 각각 넣어 보세요. 둘 다 맞아야 함께 쓸 수 있어요.","‘서류를 작성하고 제출하세요’는요?","서류를 작성하고 서류를 제출하므로 같은 목적어를 한 번만 써도 자연스러워요.","생략과 연결",["같은 목적어~‘서류를 작성하고 제출한다’는 두 동작 모두 서류를 대상으로 해요.","다른 짝~‘서류를 작성하고 회의에 참석한다’는 ‘서류를’과 ‘회의에’가 따로 필요해요.","대등한 꼴~‘책 읽기와 글 쓰기’처럼 같은 자리에 나란히 놓인 말의 꼴을 맞춰요."]],
 "kdoc-d1-structure":["flip","bag","명사가 줄지어 있으면 어떻게 풀까?","짐 상자에 붙은 이름표만 읽으면 누가 옮기는지 안 보여요. 행동을 나타내는 말을 되살려 보세요.","초안~신청서 제출 기한 연장 안내","행동 찾기~누가 무엇을 연장했나?","본문으로 고치기~시청은 신청서를 내는 기한을 늘렸습니다.","명사가 길게 이어지면 누가 무엇을 했는지 동사로 풀어 보세요.","‘주차장 이용 제한’을 문장으로 바꾸면요?","담당자가 시청이라면 ‘시청은 주차장 이용을 제한합니다’처럼 풀 수 있어요.","명사 나열과 번역 투",["명사화~‘신청서 제출을 부탁드립니다’ → ‘신청서를 내 주세요.’","꾸미는 말~‘가능한 한 빨리’에서 ‘가능한’은 ‘한’을 꾸미므로 띄어요.","수량 범위~10 이상과 10 이하는 10을 포함하고, 10 초과와 10 미만은 제외해요.","번역 투~‘담당자에 의해 검토되었다’ → ‘담당자가 검토했다.’"]],
 "kdoc-d1-particle":["flip","stamp","‘쓰여졌다’에는 어떤 표현이 겹쳤을까?","같은 도장을 두 번 찍었어요. 한 번만으로 뜻이 전달되는지 살펴보세요.","기본 동작~담당자가 안내문을 썼다","피동 한 번~안내문이 쓰였다","피동이 겹친 꼴~안내문이 쓰여졌다","‘쓰였다’에 이미 피동이 들어 있어요. ‘쓰여졌다’로 한 번 더 만들 필요가 없어요.","‘날씨가 추워졌다’도 같은 문제일까요?","아니요. 여기서는 상태가 달라졌다는 뜻이에요. ‘-어지다’를 무조건 지우지 않아요.","조사와 피동",["에게와 에~사람에게는 ‘담당자에게’, 기관에는 ‘시청에’ 서류를 보내요.","인용~“간다”라고 말했다 → 직접 인용. 간다고 말했다 → 간접 인용.","상태 변화~‘날이 밝아졌다’는 상태가 달라진 것이므로 ‘-어지다’를 지우지 않아요.","사동~내가 직접 안내한다면 ‘안내한다’, 다른 사람에게 맡겨 시킨다면 ‘안내하게 한다’예요."]],
 "kdoc-d1-edit":["flip","map","안내문을 읽고 바로 행동할 수 있을까?","처음 방문한 사람에게 건네는 길 안내라고 생각해요. 언제, 어디에, 무엇을 내야 하는지 찾아요.","초안~기한 내 관련 서류 제출 요망","빠진 정보~기한, 서류 이름, 제출할 곳","확인한 내용으로 수정~5월 2일까지 신청서를 1층 접수대에 내세요.","처음 읽는 사람도 무엇을 언제 어디에 내는지 알게 쓰세요.","원문에 마감일이 없다면 임의로 써도 될까요?","담당자에게 날짜를 확인한 뒤 넣어야 해요. 문장을 고치며 사실을 만들면 안 돼요.","공문서 다듬기",["내용 확인~제출 기한과 장소는 실제 공고에서 확인한 내용만 써요.","중복 삭제~‘미리 사전에 알려 주세요’ → ‘미리 알려 주세요.’","문장 점검~주체를 찾고 행동을 연결한 뒤, 고친 말을 문장 전체에 넣어 다시 읽어요."]],
 "kdoc-d2-end":["fork","speech","물음표를 한 개 쓸까, 두 개 쓸까?","설문지의 답란을 세어 보세요. 하나를 고르는 질문인지, 따로 답해야 하는 두 질문인지 구분해요.","기준~질문에 몇 번 답하는가?","한 가지 선택~차를 마실래, 물을 마실래?","독립된 두 질문~언제 왔니? 누구랑 왔니?","하나를 고르는 질문은 끝에 한 번, 따로 답하는 질문은 각각 물음표를 붙여요.","‘언제 어디서 모이나요’처럼 한 문장으로 물으면요?","여럿을 묻더라도 문장 하나로 이어졌으므로 맨 끝에 한 번 써요.","문장 끝 부호",["마침표~‘오후에 접수합니다.’처럼 사실을 알리는 문장을 마쳐요.","날짜~2026. 5. 1.처럼 연, 월, 일 자리에 마침표를 모두 찍어요.","느낌표~‘벌써 도착했구나!’처럼 강한 느낌을 나타낼 때 써요.","제목~‘신청 방법 안내’처럼 글의 제목에는 보통 마침표를 찍지 않아요."]],
 "kdoc-d2-mid":["seat","blocks","쉼표가 어느 말을 묶어 줄까?","도시락 칸막이처럼 같은 편끼리 묶어요. 두 사람씩 짝을 지은 명단에서 쉼표 자리를 보세요.","첫째 짝~수아와 민준","둘째 짝~지호와 보라","셋째 짝~나리와 주원","쉼표는 나열한 항목을 나누고, 쌍점은 앞말에 설명을 붙여요.","‘수아, 민준, 지호, 보라’만으로 짝이 드러날까요?","이름을 나열한 것만 보여요. 둘씩 묶인 관계는 따로 밝혀야 해요.","문장 안 부호",["쉼표~‘봄과 여름, 가을과 겨울’처럼 둘씩 묶은 짝 사이를 나눠요.","쌍점~항목을 소개할 때는 쌍점 뒤를 한 칸 띄워요. 시각을 표시할 때는 14:30처럼 붙여요.","빗금~‘남/여’처럼 서로 대비되는 항목 사이에는 빗금을 쓸 수 있어요."]],
 "kdoc-d2-quote":["talk","speech","같은 말인데 따옴표가 왜 다를까?","만화에서 말풍선과 생각 풍선은 꼬리 모양이 달라요. 밖으로 소리 내어 말했는지 확인해요.","장면~버스를 기다리는 지수","소리 내어 한 말~“곧 오겠지.”","마음속 생각~‘곧 오겠지.’","직접 한 말은 큰따옴표, 마음속 말은 작은따옴표로 감싸요.","남이 쓴 문장을 그대로 인용한다면요?","글을 직접 인용할 때도 큰따옴표를 써요. 인용 안에 또 인용이 들면 안쪽에 작은따옴표를 써요.","따옴표와 괄호",["인용 속 인용~“동생이 ‘가자’고 했어.” 바깥말은 크게, 안쪽은 작게 감싸요.","소괄호~연세(年歲)처럼 앞말의 원래 한자를 붙일 때 써요.","대괄호~‘꽃[꼳]’처럼 표기 옆에 발음을 표시할 때 써요."]],
 "kdoc-d2-title":["nest","book","책 제목과 그 안의 글 제목을 어떻게 나눌까?","큰 표지 안에 작은 글 한 편이 들어 있어요. 이름을 감싸는 부호도 겉과 속을 나눠 기억해요.","책 한 권~『느린 산책』","그 안의 수필 한 편~「비 오는 골목」","글 속 문장~처마를 따라 빗물이 흘렀다.","책 한 권은 겹낫표, 그 안의 글 한 편은 홑낫표로 감싸요.","법률 이름은 어느 쪽일까요?","법률 이름은 홑낫표로 감싸요. 신문 이름은 책 이름처럼 겹낫표를 써요.","제목과 특수 부호",["제목~『산책』은 책, 「오솔길」은 그 안의 수필 제목이에요.","숨김과 빠짐~알지만 감춘 이름은 김○○, 알아볼 수 없이 빠진 글자는 □로 구별해요.","범위~물결표는 시작과 끝을 이어 기간이나 범위를 보여 줘요.","줄임표~말을 흐리거나 일부를 줄일 때 써요. ‘글쎄…….’처럼 문장 끝 부호와 구별해요."]],
 "kdoc-d3-initial":["fork","bus","같은 한자가 왜 ‘여’와 ‘녀’로 달라질까?","기차의 맨 앞 칸과 중간 칸에 같은 글자를 옮겨 놓아 보세요. 단어 안의 위치가 달라져요.","같은 한자~女의 본음은 녀","단어 첫머리~여자","단어 안~소녀","같은 女도 단어 첫머리에서는 ‘여자’, 단어 안에서는 ‘소녀’로 적어요.","‘남녀’에서 女는 어떻게 적을까요?","‘녀’예요. ‘남녀’에서는 단어 안쪽에 있어요. 문장의 첫머리인지와는 관계없어요.","두음 법칙",["첫머리~녀 → 여, 리 → 이. 여자, 이발처럼 단어의 시작을 확인해요.","율과 률~모음이나 ㄴ 받침 뒤는 비율, 할인율. 다른 받침 뒤는 합격률이에요.","양과 량~앞이 고유어나 외래어면 구름양, 에너지양. 한자어 뒤는 작업량이에요."]],
 "kdoc-d3-sai":["path","rain","‘바닷가’의 ㅅ은 어디서 왔을까?","검사대 세 곳을 통과한다고 생각해요. 소리만 듣고 바로 ㅅ을 적으면 안 돼요.","말의 구성~바다와 가가 합쳐진 고유어 합성어","앞말의 끝~‘바다’는 모음 ㅏ로 끝난다","뒷말의 소리~가가 [까]로 난다","‘바다＋가’는 앞말이 모음으로 끝나고 뒤가 [까]로 나서 ‘바닷가’로 적어요.","‘뒤’와 ‘풀이’가 합쳐진 말은요?","‘뒤풀이’예요. ㅍ은 원래 거센소리이므로 사이시옷을 적지 않아요.","사이시옷",["말의 구성~고유어가 들어간 합성어인지, 앞말이 모음으로 끝나는지 먼저 봐요.","소리~바닷가[바다까], 빗물[빈물], 나뭇잎[나문닙]처럼 달라지는 소리를 확인해요.","제외~‘뒤풀이’의 ㅍ은 원래 거센소리이므로 ㅅ을 받쳐 적지 않아요.","한자어 예외~곳간, 셋방, 숫자, 찻간, 툇간, 횟수는 두 음절 한자어지만 사이시옷을 써요."]],
 "kdoc-d3-contract":["flip","rain","‘돼’를 늘여 쓰면 무엇이 나올까?","접이식 우산을 펴 보듯 줄어든 말을 원래 길이로 되돌려요.","고민한 표현~이제 가도 돼?","풀어 쓴 모습~이제 가도 되어?","확인~되어가 되므로 ‘돼’","‘돼’를 ‘되어’로 펴 보세요. 말이 되면 ‘돼’가 맞아요.","‘잘 되면’과 ‘잘 돼면’ 중 맞는 것은요?","‘잘 되면’이에요. ‘잘 되어면’으로 풀 수 없으니 ‘돼면’은 맞지 않아요.","준말",["되와 돼~‘되어요’는 ‘돼요’. ‘되면’에는 ‘어’가 없으므로 그대로 써요.","뵈와 봬~뵈어요 → 봬요. 뵈면 → 그대로 뵈면.","하가 줄 때~‘간편하게’는 ‘간편케’, ‘깨끗하지’는 ‘깨끗지’로 줄일 수 있어요."]],
 "kdoc-d3-form":["fork","stamp","‘로서’와 ‘로써’ 중 어느 쪽일까?","사람의 직함이 적힌 명찰과 손에 든 도구를 구분하세요. 자격과 수단은 서로 달라요.","같은 사람~반장의 자격으로 대화라는 수단을 사용","명찰을 붙일 자리~반장으로서 책임을 진다","도구를 넣을 자리~대화로써 갈등을 푼다","자격을 나타내면 ‘로서’, 수단을 나타내면 ‘로써’예요.","‘친구로서 조언한다’는 왜 ‘서’일까요?","친구라는 자격에서 하는 조언이에요. 도구를 뜻하지 않아요.","비슷한 조사와 어미",["자격과 도구~친구로서 조언하고 대화로써 해결해요.","대와 데~‘넓대’는 넓다고 들었어요. ‘가 보니 넓데’는 직접 겪은 일이에요.","던과 든~‘읽던 책’은 지난 일, ‘읽든 말든’은 선택이에요."]],
 "kdoc-d3-spacing":["fork","search","똑같은 ‘뿐’인데 왜 띄어 쓸까?","바로 앞말을 확대해 보는 돋보기예요. 앞에 명사가 있는지, 뒤를 꾸미는 말이 있는지 찾으세요.","공통된 뜻~그것만 해당한다","명사 뒤의 조사~남은 건 너뿐이다","꾸미는 말 뒤의 의존 명사~나는 웃을 뿐이다","‘너뿐’의 뿐은 조사라 붙이고, ‘웃을 뿐’의 뿐은 의존 명사라 띄어요.","‘기다릴뿐이다’를 고치면요?","‘기다릴 뿐이다’예요. ‘기다릴’ 다음은 띄고 ‘이다’는 ‘뿐’에 붙여요.","띄어쓰기",["대로와 만큼~순서대로 / 아는 대로, 너만큼 / 먹은 만큼. 앞말이 명사인지 꾸미는 말인지 보세요.","지~떠난 지 사흘 → 지난 시간. 떠났는지 몰라 → 의문을 담은 어미.","만~너만 왔다 → 한정. 사흘 만에 왔다 → 시간 간격.","밖에~한 명밖에 없다 → 조사. 집 밖에 있다 → 장소."]],
 "kdoc-d3-loan":["fork","map","외래어를 적을 때와 풀어 쓸 때 무엇이 다를까?","주소를 정확히 베껴 쓰는 일과 낯선 길을 쉽게 설명하는 일을 구분해요.","원래 안내~워크샵에 참여하세요","표기 바로잡기~워크숍에 참여하세요","상황에 맞게 풀기~함께 배우는 연수에 참여하세요","표기를 바로잡을 때는 ‘워크숍’, 뜻을 풀 때는 상황에 맞는 쉬운 말을 골라요.","‘워크숍’의 마지막 받침은요?","ㅂ이에요. 외래어 표기에서 쓰는 받침은 ㄱ, ㄴ, ㄹ, ㅁ, ㅂ, ㅅ, ㅇ이에요.","외래어와 다듬은 말",["받침 일곱~ㄱ, ㄴ, ㄹ, ㅁ, ㅂ, ㅅ, ㅇ만 사용해요. 로봇은 ㅅ, 워크숍은 ㅂ이에요.","소리와 표기~‘커피’와 ‘파일’은 외국어의 f 소리를 ㅍ으로 적은 예예요.","다듬기~주차장 안내문에서 ‘파킹’은 ‘주차’로 바꾸면 바로 이해돼요."]],
 "kdoc-d3-ambig":["fork","light","‘예쁜 언니의 모자’에서 예쁜 것은?","손전등을 언니와 모자에 번갈아 비춰 보세요. 꾸미는 말이 닿는 곳에 따라 뜻이 달라져요.","원문~예쁜 언니의 모자","언니를 꾸밀 때~언니가 예쁘고 그 모자는 언니 것이다","모자를 꾸밀 때~언니의 모자가 예쁘다","‘예쁜’이 누구를 꾸미는지 달라지면 문장의 뜻도 달라져요.","모자가 예쁘다는 뜻만 남기려면요?","‘언니가 쓴 모자가 예쁘다’처럼 예쁜 대상을 주어로 내세워요.","중의성과 중복",["낱말의 두 뜻~‘배가 크다’의 배는 신체일 수도, 탈것일 수도 있어요.","구조의 두 뜻~‘예쁜 언니의 모자’는 언니가 예쁜지 모자가 예쁜지 갈려요.","진행과 결과~‘옷을 입고 있다’는 입는 중일 수도, 이미 입은 상태일 수도 있어요.","겹친 뜻~‘다시 재검토하다’에서 ‘재검토하다’만으로도 다시 살핀다는 뜻이에요."]],
 "kvocab-v1-similar-a":["fork","stamp","‘결재’와 ‘결제’가 한 문장에 나온다면?","책상에 승인 도장과 지갑이 놓여 있어요. 지금 집어야 할 물건이 무엇인지 생각해요.","장면~사무실 의자를 사려 한다","도장으로 승인~팀장이 구매 요청서를 결재한다","지갑을 열어 지불~담당자가 의자 값을 결제한다","승인 도장을 찍으면 결재, 돈을 내면 결제예요.","‘부장님께 휴가 신청서의 ○○를 받았다’에는요?","‘결재’예요. 돈을 내지 않고 신청을 승인받았어요.","결재와 결제",["개발과 계발~새 제품을 개발하고 숨어 있는 재능을 계발해요.","갱신과 경신~계약은 갱신하고 최고 기록은 경신해요.","게시와 게재~게시판에는 공고를 게시하고 신문에는 글을 게재해요.","내력과 내역~건물의 지난 역사는 내력, 수리비의 세부 항목은 내역이에요."]],
 "kvocab-v1-similar-b":["fork","scale","‘반증’과 ‘방증’은 같은 증거일까?","반증은 주장을 깨는 망치, 방증은 옆에서 주장을 받치는 버팀목으로 기억해요.","주장~어젯밤 이 골목은 내내 조용했다","반증~새벽 두 시에 큰 굉음이 녹음됐다","방증~밤새 잠귀가 밝은 주민도 깨지 않았다","주장을 깨는 증거는 반증, 옆에서 뒷받침하는 증거는 방증이에요.","‘주장을 뒷받침하는 간접 자료’를 한 단어로 바꾸면요?","방증이에요. 비슷하게 들려도 증거가 향하는 방향이 달라요.","반증과 방증",["연도와 년도~‘졸업 연도’는 독립된 명사, ‘2026년도’는 숫자 뒤에 붙여 써요.","단합과 담합~힘을 모으면 단합, 업체끼리 몰래 가격을 맞추면 담합이에요.","실재와 실제~정말 있는지는 실재 여부, 예상과 견준 현실은 실제 상황이에요.","운영과 운용~기관을 꾸려 가면 운영, 자금을 효과적으로 쓰면 운용이에요."]],
 "kvocab-v1-similar-c":["fork","flag","‘지양’과 ‘지향’은 어느 쪽으로 갈까?","횡단보도의 멈춤 신호와 방향 표지를 떠올려요. 피할 행동과 향할 목표를 짝지어요.","목표~읽기 쉬운 안내문 만들기","지양할 것~불필요한 전문 용어 남용","지향할 것~누구나 이해할 수 있는 표현","‘지양’은 피할 방식, ‘지향’은 향할 목표와 짝지어요.","‘과소비를 ○○하고 절약을 ○○한다’는요?","‘과소비를 지양하고 절약을 지향한다’예요. 피할 것부터 찾으면 쉬워요.","지양과 지향",["유래와 유례~어디서 비롯됐는지 → 유래. 비슷한 전례가 있는지 → 유례.","재고와 제고~계획을 다시 생각하면 재고, 효율을 높이면 제고예요.","임대와 임차~주인이 빌려주면 임대, 세입자가 빌리면 임차예요.","일절과 일체~‘일절 금지’는 전혀 허용하지 않음, ‘비용 일체’는 모든 비용이에요.","추돌과 충돌~뒤에서 앞차를 들이받으면 추돌, 두 차가 맞부딪치면 충돌이에요."]],
 "kvocab-v1-context-a":["nest","rain","‘강우량’과 ‘강수량’ 중 어느 쪽이 더 넓을까?","큰 우산 밑에 작은 우산이 들어간다고 생각하세요. 큰 쪽은 비뿐 아니라 눈까지 받아요.","큰 범위~강수량은 비, 눈, 우박 등을 포함","그중 비만~강우량","비가 내린 예~한 시간 동안 내린 비 5밀리미터","강우량은 비의 양, 강수량은 비와 눈 등을 포함한 양이에요.","눈만 내린 날에도 강수량이 기록될 수 있나요?","네. 비가 내리지 않아도 눈은 강수량에 포함돼요.","뜻의 범위",["난도와 난이도~어려운 정도가 높으면 고난도, 쉽고 어려운 정도를 조절하면 난이도 조절이에요.","다르다와 틀리다~다른 답 두 개가 모두 맞을 수 있어요. 정답에 어긋났을 때 ‘틀리다’를 써요.","불가결과 불가피~빠져선 안 되면 불가결, 피할 수 없으면 불가피예요.","병치레와 병구완~아픈 사람이 병치레를 하고 곁에서 돌보는 사람이 병구완을 해요."]],
 "kvocab-v1-context-b":["fork","seat","선생님을 직접 만났는지가 왜 중요할까?","스승 앞에 놓인 의자와 혼자 책을 펴 놓은 책상을 떠올리세요.","공통점~같은 화가를 스승으로 삼는다","사사~화가에게 직접 그림 지도를 받았다","사숙~만난 적 없이 작품을 본보기로 삼았다","직접 배웠다면 사사, 직접 만나지 않고 스승으로 삼았다면 사숙이에요.","옛사람의 글만 읽으며 그 사람을 스승으로 삼았다면요?","직접 배운 것이 아니므로 ‘사숙했다’가 어울려요.","행동의 방향",["비율과 비중~열 명 중 세 명은 30%라는 비율, 일의 중요성을 말할 때는 비중이에요.","납부와 수납~주민이 요금을 납부하고 기관이 수납해요.","발주와 수주~일을 맡기는 회사는 발주, 주문을 받는 회사는 수주해요.","역임과 연임~여러 자리를 거치면 역임, 같은 자리를 이어 맡으면 연임이에요."]],
 "kvocab-v1-context-c":["fork","picture","귀감과 타산지석은 무엇이 다를까?","본받고 싶은 장면은 따라 하고, 실수한 장면은 되감아서 무엇을 피할지 배워요.","공통점~다른 사람에게서 배운다","귀감~이웃의 꾸준한 봉사를 본받는다","타산지석~남의 예산 낭비를 보고 내 지출을 점검한다","모범을 본받으면 귀감, 남의 잘못에서도 배우면 타산지석이에요.","‘선배의 실수를 ○○으로 삼았다’라면요?","실수에서 교훈을 얻었으니 ‘타산지석’이에요.","쓰이는 상황",["추서와 수여~상을 주는 일은 수여, 세상을 떠난 뒤 훈장 등을 주는 일은 추서예요.","향년~세상을 떠난 나이를 말할 때 써요. 살아 있는 사람의 현재 나이에는 쓰지 않아요.","흥행과 성행~영화가 관객을 모으면 흥행, 어떤 풍습이 널리 퍼져 행해지면 성행이에요."]],
 "kvocab-v2-w1":["path","light","‘각광을 받다’에서 왜 빛이 나올까?","어두운 무대 아래에서 조명이 한 배우에게 모여요. 관객의 눈도 그 배우에게 쏠려요.","본래 장면~무대 앞쪽 아래에서 비추는 빛","옮겨 간 뜻~사람들의 관심과 주목","문장에 넣기~신인 배우가 각광을 받았다","무대의 빛이 배우에게 쏠리듯 사람들의 관심이 모이는 게 각광이에요.","‘이동식 도서관이 각광을 받았다’는 무슨 뜻일까요?","사람들이 이동식 도서관에 관심을 기울이기 시작했다는 뜻이에요.","각광과 관심",["간과와 간주~위험을 가볍게 넘기면 간과, 신청한 것으로 여기면 간주예요.","기우~하늘이 무너질까 걱정하는 모습처럼 쓸데없는 걱정을 뜻해요.","계륵~먹을 살은 적고 버리기는 아까운 닭갈비처럼 처리하기 아쉬운 대상이에요."]],
 "kvocab-v2-w2":["path","boat","배가 없어도 왜 ‘난항’일까?","파도가 높아 배가 앞으로 잘 나아가지 못하는 장면을 회의실로 옮겨 보세요.","배의 움직임~파도 때문에 전진하기 어렵다","일의 진행~걸림돌 때문에 좀처럼 진척되지 않는다","문장에 넣기~비용 문제로 협상이 난항을 겪었다","배가 파도에 막히듯 일이 잘 풀리지 않으면 ‘난항을 겪다’라고 해요.","‘난항 끝에 합의했다’도 가능한가요?","네. 과정이 어려웠지만 결과적으로 합의에 이르렀다는 뜻이에요.","난항과 진행",["묵과와 간과~알면서 모른 체 넘기면 묵과, 대수롭지 않게 보고 놓치면 간과예요.","망라~그물로 모으듯 여러 분야를 빠짐없이 담아요.","등용문~신인에게 성공의 길을 열어 주는 대회나 관문을 가리켜요."]],
 "kvocab-v2-w3":["path","pencil","쓸데없이 덧붙인 말을 왜 ‘사족’이라 할까?","뱀 그림을 다 그렸는데 다리까지 그려 넣었다고 생각해요. 더 그릴수록 오히려 어색해져요.","원래 장면~뱀에게 다리를 그려 넣음","옮겨 간 뜻~필요 없는 것을 덧붙임","문장에 넣기~이미 끝난 설명에 사족을 달았다","뱀 그림에 다리를 그려 넣듯 쓸데없이 덧붙인 것이 사족이에요.","빠진 핵심 자료를 보충해도 사족일까요?","꼭 필요한 보충이면 사족이라고 하기 어려워요.","사족과 덧붙임",["반추~먹이를 되새기듯 지난 경험을 다시 생각해요.","백미~여럿 가운데 가장 뛰어난 대목이에요. ‘마지막 장면이 이 영화의 백미다.’","분수령~물이 양쪽으로 갈리는 산등성이처럼 결과가 갈리는 중요한 시점이에요."]],
 "kvocab-v2-w4":["path","sun","‘서광이 비친다’면 일이 다 끝났을까?","어두운 새벽에 지평선이 먼저 밝아져요. 정오가 되기 전에도 아침이 올 조짐은 볼 수 있어요.","원래 장면~새벽에 비치는 빛","비유한 뜻~잘 풀릴 것 같은 희망의 조짐","문장에 넣기~협상 타결의 서광이 비쳤다","해 뜨기 전 새벽빛처럼 일이 잘 풀릴 조짐이 보일 때 ‘서광’이라고 해요.","‘서광’을 ‘완료’로 바꿀 수 있나요?","아니요. 아직 성과가 확정되지 않았으니 ‘희망의 조짐’이 알맞아요.","서광과 조짐",["식언~이미 내뱉은 말을 도로 삼키듯 약속을 지키지 않아요.","와해~기와가 깨지듯 조직이나 질서가 무너져요.","위탁~업무를 다른 사람에게 맡기는 쪽이에요. 맡아서 처리하는 쪽은 수탁이에요."]],
 "kvocab-v2-w5":["path","stamp","‘유명세를 치르다’에서 치른 것은 돈일까?","유명해진 대가로 불편을 세금처럼 낸다고 떠올리세요. 실제 세금 고지서가 오는 건 아니에요.","계기~가게가 방송에 소개됐다","불편~촬영 요청이 몰려 일하기 어려웠다","표현~가게 주인이 유명세를 치렀다","유명해지면서 겪는 불편을 세금에 빗댄 말이 유명세예요.","단순히 이름이 알려졌다는 뜻을 쓰려면요?","‘유명해졌다’나 ‘이름을 알렸다’로 써요. 불편을 겪었다는 뜻까지 덧붙일 필요가 없어요.","유명세와 대가",["자충수~상대를 막으려던 수가 오히려 자기 길을 막아요.","정곡~화살이 과녁 한가운데 꽂히듯 말이 핵심을 찔러요.","천착~땅을 깊이 파듯 한 주제를 깊게 연구해요."]],
 "kvocab-v2-w6":["path","light","‘초미의 과제’는 얼마나 급할까?","눈썹에 불이 붙은 것처럼 다른 일보다 먼저 손써야 하는 모습을 생각해요.","원래 장면~눈썹에 불이 붙음","옮겨 간 뜻~한시도 미루기 어려울 만큼 급함","문장에 넣기~식수 확보가 초미의 과제가 됐다","눈썹에 불이 붙은 듯 급한 일을 ‘초미의 과제’라고 해요.","‘가장 먼저 시작한 일’로 바꿔도 될까요?","시작 순서와 시급함은 달라요. ‘아주 급한 과제’로 풀어야 해요.","초미와 시급함",["환급과 환수~더 받은 돈을 돌려주면 환급, 잘못 지급한 돈을 도로 거두면 환수예요.","회자~많은 사람이 즐겨 입에 올려요. ‘지금도 회자되는 명장면’처럼 써요.","효시~일의 맨 처음을 뜻해요. ‘이 행사가 지역 축제의 효시였다.’ "]],
 "kvocab-v2-context":["fork","lock","같은 ‘잡다’를 한 단어로 바꿀 수 있을까?","열쇠가 맞는지 확인하듯 바꿀 말을 원래 문장에 직접 꽂아 읽어요.","원래 동사~잡다","날짜를 잡다~날짜를 정하다","손잡이를 잡다~손잡이를 쥐다","‘잡다’ 앞에 무엇이 있는지 보세요. 날짜는 정하고 손잡이는 쥐어요.","‘회의 날짜를 쥐었다’가 어색한 이유는요?","날짜는 손으로 쥐는 물건이 아니에요. 여기서는 일정을 정했다는 뜻이에요.","문맥에 맞는 말",["보다~영화를 보다 → 관람하다. 환자를 보다 → 진료하다.","풀다~끈을 풀다 → 매듭을 느슨하게 하다. 문제를 풀다 → 답을 찾다.","오르다~산에 오르다 → 올라가다. 물가가 오르다 → 상승하다."]],
 "knlogic-prop":["path","map","불참 한 명으로 다른 사람의 불참도 알 수 있을까?","연달아 켜지는 전등 세 개를 떠올려요. 첫 등이 켜지면 둘째도, 둘째가 켜지면 셋째도 켜져요. 셋째가 꺼져 있다면 앞쪽도 켜질 수 없어요.","주어진 조건~민지가 오면 준호도, 준호가 오면 수아도 온다","확인한 사실~수아가 안 왔다","거꾸로 추론~준호도 민지도 안 왔다","민지 → 준호 → 수아. 수아가 안 왔다면 앞의 두 사람도 안 왔어요.","민지가 안 왔다는 사실만 주면 수아도 안 왔을까요?","수아는 다른 이유로 올 수 있어요. 앞쪽을 부정해 뒤쪽까지 지우면 안 돼요.","조건 추론",["대우~‘준호가 오면 수아가 온다’에서 수아가 안 왔으면 준호도 안 왔어요.","또는~민지 또는 준호가 오고 민지가 못 온다면 준호가 와요.","하나만 거짓~딱 한 명만 거짓말을 한다고 해요. 두 사람이 정반대로 말했다면 그중 한 명이 거짓말을 했으니 나머지는 참이에요."]],
 "knlogic-strength":["scale","picture","원인이 정말 새 안내판일까?","두 장의 사진에서 바뀐 것만 찾아보듯, 결과에 영향을 줄 다른 변화도 확인해요.","주장~새 안내판 덕분에 길을 묻는 사람이 줄었다","강화~방문객 수가 같은데 안내판을 바꾼 곳만 문의 감소","약화~그날부터 방문객 수 자체가 크게 감소","다른 원인을 지우면 주장이 강해지고, 다른 설명이 가능해지면 약해져요.","문의가 절반인데 방문객도 절반이라면요?","방문객당 문의 건수는 그대로예요. 전체 건수 감소만으로 안내판의 효과를 주장하기 어려워요.","강화와 약화",["비율로 확인~100명 중 10건과 50명 중 5건은 모두 10%예요. 건수는 줄어도 비율은 같아요.","주장 범위~주말 효과만 말한다면 평일 자료는 직접 근거가 되기 어려워요.","판정어~‘강화하지 않는 것’은 약화하는 자료와 관련 없는 자료를 모두 포함해요."]],
 "knlogic-premise":["bridge","bridge","빠진 전제를 어디에 놓아야 할까?","강 양쪽에 남아 있는 문장을 잇는 다리를 놓아요. 한쪽에는 사실, 다른 쪽에는 결론만 있어요.","근거~이 강좌는 입문 과정이다","빠진 규칙~입문 과정은 모두 수강료가 없다","결론~이 강좌는 무료다","근거의 ‘입문’과 결론의 ‘무료’를 잇는 규칙을 찾으세요.","‘무료 강좌는 모두 입문 과정이다’로 바꾸면요?","그 말로는 유료 입문 과정도 가능해요. 필요한 연결과 방향이 반대예요.","숨은 전제",["방향~입문 → 무료가 필요해요. 무료 → 입문만으로는 입문반이 유료일 수도 있어요.","갈래가 둘이면~평일 또는 주말에 오는데 둘 다 무료여야 ‘언제 와도 무료’가 따라와요.","부정해 보기~유료 입문반도 가능하다면 ‘입문이니 당연히 무료’라는 설명은 흔들려요."]],
 "knlogic-debate":["talk","speech","결론이 같으면 이유도 같을까?","두 사람이 같은 역에 내렸어도 타고 온 노선은 달라요. 주장과 기준을 따로 적으세요.","공통 결론~학교 앞 차량 통행을 줄이자","지민의 이유~아이들의 안전이 중요하다","하준의 이유~소음을 줄여야 한다","같은 결론에 도착해도 내세운 기준은 다를 수 있어요.","‘하준은 안전이 중요하지 않다고 본다’는 맞나요?","소음 문제를 말했을 뿐 안전을 부정하지 않았어요. 말하지 않은 의견을 추가하면 안 돼요.","토론 분석",["일부 동의~‘필요하긴 해. 하지만 지금은 안 돼’는 필요성에는 찬성하고 시기에는 반대해요.","조건부 찬성~‘비용을 줄이면 찬성’은 지금 무조건 찬성한다는 뜻이 아니에요.","입장 변화~처음과 마지막에 제시한 결론이 바뀌었는지 봐요. 이유를 추가한 것만으로는 입장이 바뀌지 않아요."]],
 "ko5-2":["fork","bag","표본에서 출발하는 길과 집단에서 출발하는 길은?","과일 한 상자와 사과 한 알 사이를 오간다고 생각해요. 어느 쪽을 보고 어느 쪽을 짐작했나요?","대상~사과 한 상자","귀납적 일반화~몇 알이 달아서 상자 전체도 대체로 달다고 예상","통계적 삼단 논법~이 상자의 90%가 달아서 무작위로 꺼낼 한 알도 달다고 예상","표본에서 전체로 가는지, 전체 비율에서 한 사례로 가는지 보세요.","작년과 품종과 재배 조건이 비슷해 올해도 달 거라고 하면요?","두 사례가 닮은 점을 근거로 다른 성질도 비슷하리라 짐작하는 유비예요.","귀납의 종류",["일반화~한 상자에서 사과 몇 알을 꺼내 맛본 뒤 상자 전체의 맛을 짐작해요.","통계적 삼단 논법~이 상자 사과의 90%가 달다 → 하나를 무작위로 고르면 아마 달 거예요.","유비~두 밭의 품종과 토질이 비슷하다 → 사과 맛도 비슷할 거예요.","인과~어떤 조건 때문에 더 달아졌는지 설명해요."]],
 "ko5-4":["fork","scale","남는 값을 볼까, 함께 변하는 값을 볼까?","저울에서 그릇 무게를 빼는 일과 물을 더 부을수록 무게가 늘어나는 일을 구분해요.","질문~무게 차이를 어떻게 설명할까?","잉여법~총 700g에서 그릇 200g을 빼면 물은 500g","공변법~물을 1컵, 2컵, 3컵 부을수록 무게가 증가","이미 아는 무게를 빼면 잉여법, 양과 무게가 함께 변하는지 보면 공변법이에요.","조명이 밝을수록 전력 사용량도 늘었다면요?","공변법에 해당해요. 함께 변한다는 관찰만으로 다른 원인까지 사라지지는 않아요.","잉여법과 공변법",["잉여법~짐의 무게 12kg에서 빈 가방 2kg을 빼면 내용물은 10kg이에요.","공변법~물의 양이 늘 때마다 무게가 얼마나 늘었는지 봐요.","한계~두 값이 함께 변해도 둘을 동시에 바꾼 다른 원인이 있을 수 있어요."]]
};
// 비유 옆의 작은 그림. 선과 강조 부분은 현재 테마의 글자색을 따른다.
const KO_SKETCHES={
 lock:'M18 29V20a14 14 0 0 1 28 0v9M11 29h42v26H11z M32 44v5|M36 40a4 4 0 1 1-8 0a4 4 0 1 1 8 0',
 shelf:'M6 30h52v5H6z M12 35v20l16-20M52 35v20L36 35|M16 30V10h7v20M26 30V7h7v23M43 30l-7-18 7-3 7 19',
 bus:'M13 50H8V20Q8 10 19 10h29q8 0 8 10v30H13M8 33h48M15 50v6h7v-6M42 50v6h7v-6M8 19h48M32 19v14|M16 42h5M44 42h5M26 15h12',
 bag:'M12 22h40l4 33H8z M23 26V15a9 9 0 0 1 18 0v11|M23 39l6 6 12-13',
 search:'M40 40l16 16M46 25a21 21 0 1 1-42 0a21 21 0 1 1 42 0|M14 25l7 7 14-14',
 light:'M26 47q0-6-5-10a16 16 0 1 1 22 0q-5 4-5 10z M26 53h12M29 58h6|M32 46V29l-6-6M32 29l6-6M7 11l5 5M57 11l-5 5M4 27h6M54 27h6',
 map:'M6 14l17-6 18 6 17-6v42l-17 6-18-6-17 6z M23 8v11M23 42v8M41 14v12M41 45v11|M13 38l12-13 13 13 13-15M44 23h7v7',
 cup:'M7 24h38v11q0 17-19 17T7 35z M45 27h5q12 8-7 15M5 55h48|M18 16q-5-5 0-10M27 16q-5-5 0-10M36 16q-5-5 0-10',
 door:'M6 54h52M13 54V9h38v45M17 11l22 7v38l-22-4z|M32 35h2M44 33h13m-4-4 4 4-4 4',
 picture:'M5 10h54v44H5z M5 44l16-17 13 15 9-8 16 15|M45 22a5 5 0 1 1-10 0a5 5 0 1 1 10 0',
 scale:'M32 8v45M20 55h24M8 18h48M15 18 5 39h20L15 18M49 18 39 39h20L49 18|M5 39q10 13 20 0M39 39q10 13 20 0M35 13a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
 flag:'M12 56V8M6 56h14|M12 11q11-7 22 0t20 0v23q-9 7-20 0t-22 0',
 book:'M32 16Q20 6 5 11v39q13-4 27 5 14-9 27-5V11Q44 6 32 16v39|M12 22l12 2M12 31l12 2M40 24l12-2M40 33l12-2',
 speech:'M5 8h38v25H22L12 43V33H5zM49 21h10v25h-7v10L40 46H26v-7|M13 18h21M13 25h11',
 mail:'M5 16h54v35H5z M5 16l27 22 27-22M5 51l19-19M59 51 40 32|M23 8h18',
 seat:'M13 31V14q0-6 6-6h26q6 0 6 6v17M14 42l-3 14M50 42l3 14|M8 31h48v11H8z',
 sun:'M4 44h56M13 51h38M22 58h20 M16 44a16 16 0 0 1 32 0|M32 8v11M8 19l8 8M56 19l-8 8M5 34l5 2M59 34l-5 2',
 boat:'M6 38h52L48 50H16zM32 38V6l21 25H32M26 13v18H9z|M5 56q6-6 13 0 7-6 14 0 7-6 14 0 7-6 13 0',
 rain:'M6 30a26 26 0 0 1 52 0Q45 24 32 30 19 24 6 30M32 6V3M32 30v19a6 6 0 0 1-12 0|M17 35l-4 6M49 35l-4 6M56 44l-4 6',
 stamp:'M20 36c0-10 5-9 5-15a10 10 0 1 1 14 0c0 6 5 5 5 15M10 36h44v10H10z|M14 53h36',
 bridge:'M4 31h56M9 47V12M55 47V12M9 13q23 28 46 0M18 22v9M32 27v4M46 22v9|M6 54q7-6 13 0 6-6 13 0 7-6 13 0 6-6 13 0',
 pencil:'M7 56l4-15L45 7l12 12-34 34zM11 41l12 12M38 14l12 12M17 47l27-27|M33 55h24',
 clock:'M56 32a24 24 0 1 1-48 0 24 24 0 1 1 48 0M32 9v4M32 51v4M9 32h4M51 32h4|M32 18v15l11 5',
 blocks:'M5 35h24v20H5zM35 35h24v20H35zM10 35v-6h14v6M40 35v-6h14v6|M20 8h24v16H20zM26 8V4h12v4',
 sound:'M6 24h10l16-13v42L16 40H6z|M40 22q10 10 0 20M47 14q19 18 0 36',
 lens:'M4 32q28-38 56 0-28 38-56 0z|M43 32a11 11 0 1 1-22 0 11 11 0 1 1 22 0M34 32a2 2 0 1 1-4 0 2 2 0 1 1 4 0'
};
function koVector(view,paths,cls){
 if(!document.createElementNS)return elem('span');
 const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag),root=svg('svg');
 root.setAttribute('viewBox',view);root.setAttribute('class','ko-svg '+cls);root.setAttribute('aria-hidden','true');
 for(const [i,d] of paths.entries()){
  const path=svg('path');path.setAttribute('d',d);path.setAttribute('class','ko-line-'+i);root.append(path);
 }
 return root;
}
function koSwitch(labels,draw){
 const root=elem('div',undefined,'ko-switch'),bar=elem('div',undefined,'ko-options'),out=elem('div',undefined,'ko-live');
 out.setAttribute('aria-live','polite');
 function show(i){
  controls.forEach((button,j)=>button.setAttribute('aria-pressed',String(i===j)));
  out.replaceChildren();draw(out,i);
 }
 const controls=labels.map((label,i)=>{
  const button=btn(label,()=>show(i));button.type='button';bar.append(button);return button;
 });
 root.append(bar,out);show(0);return root;
}
function koVenn(){
 const a='M115 30 A60 60 0 1 0 115 126 A60 60 0 0 1 115 30Z',both='M115 30 A60 60 0 0 1 115 126 A60 60 0 0 1 115 30Z';
 const circles='M139 78a60 60 0 1 1-120 0a60 60 0 1 1 120 0M211 78a60 60 0 1 1-120 0a60 60 0 1 1 120 0';
 const cases=[
  ['A 전칭 긍정','모든 수영부원은 악단원이다.','수영부에만 든 사람은 0명',[8,70,8,112],'모든 악단원은 수영부원이다.','악단에만 든 사람이 있을 수 있어요.'],
  ['E 전칭 부정','수영부원 중 악단원은 없다.','두 모임에 함께 든 사람은 0명',[8,50,70,112],'악단원 중 수영부원은 없다.','어느 쪽에서 봐도 겹치는 곳은 비어요.'],
  ['I 특칭 긍정','수영부원 중 악단원이 있다.','두 모임에 함께 든 사람이 1명 이상',[8,78,44,112],'악단원 중 수영부원이 있다.','둘 다 가입한 그 한 명이 증거예요.'],
  ['O 특칭 부정','수영부원 중 악단원이 아닌 사람이 있다.','수영부에만 든 사람이 1명 이상',[8,112,57,112],'악단원 중 수영부원이 아닌 사람이 있다.','악단원이 모두 수영부에 들었을 수도 있어요.']
 ];
 return koSwitch(cases.map(row=>row[0]),(out,i)=>{
  const [,sentence,fact,[s,e,p,q],reverse,reason]=cases[i],same=i===1||i===2;
  const hatch=[];
  if(i<2)for(let x=20;x<210;x+=7)for(let y=18;y<138;y+=7){
   const inside=(x,y)=>Math.hypot(x-79,y-78)<59&&(i===0?Math.hypot(x-151,y-78)>61:Math.hypot(x-151,y-78)<59);
   if(inside(x,y)&&inside(x+7,y-7))hatch.push('M'+x+' '+y+'l7-7');
  }
  const mark=i===2?'M107 70l16 16M123 70l-16 16':'M47 70l16 16M63 70 47 86';
  const charts=elem('div',undefined,'ko-charts'),venn=elem('div'),lines=elem('div');
  venn.append(elem('b','벤'),koVector('0 0 230 149',[circles,i===0?a:i===1?both:'',i<2?hatch.join(''):mark],'ko-circles'),elem('small','왼쪽은 수영부'),elem('small','오른쪽은 악단'));
  const guides=[[s,e],[e,p],[p,e],[s,p]][i].map(x=>'M'+x+' 22V56').join('');
  lines.append(elem('b','라이프니츠 예시'),koVector('0 0 120 78',['M'+s+' 22H'+e,'M'+p+' 56H'+q,guides],'ko-segments'),elem('small','위는 수영부'),elem('small','아래는 악단'));
  charts.append(venn,lines);
  const flip=elem('div',undefined,'ko-conversion');
  flip.append(elem('b','환위 → '+(same?'같은 뜻':'단정 불가')),elem('p',reverse),elem('small',reason));
  out.append(elem('strong',sentence),charts,elem('p',(i<2?'빗금':'×')+' = '+fact),flip);
 });
}
function koNode(text,i){
 const [name,desc]=text.split('~'),node=elem('div',undefined,'ko-node ko-n'+i);
 node.append(elem('b',name),elem('span',desc));return node;
}
function koAttendance([title,all,some]){
 const figure=elem('div',undefined,'ko-diagram ko-attendance');
 const sentence=elem('div',undefined,'ko-pair ko-subject');
 for(const [word,label] of [['철수가','주어'],['출석했다.','서술어']]){
  const chunk=elem('div');chunk.append(elem('b',word),elem('small',label));sentence.append(chunk);
 }
 const formula=elem('div',undefined,'ko-formula');
 formula.append(elem('strong','P(x) = “x가 출석했다”'),
  elem('p','x는 학생 이름을 넣는 자리예요. ‘출석했다’라는 조건을 술어 P라고 할게요.'),
  elem('p','철수를 넣으면 P(철수), 민수를 넣으면 P(민수)예요.'));
 figure.append(sentence,formula,elem('p','몇 명이 출석해야 참일까요? P(x) 앞에 ∀x나 ∃x를 붙여 나타내는 걸 양화라고 해요.'));
 const statements=[['∀x','네 명 모두',all],['∃x','적어도 한 명',some]];
 for(const [symbol,meaning,text] of statements){
  const line=elem('div',undefined,'ko-quantifier'),symbolCell=elem('div'),description=elem('div');
  symbolCell.append(elem('strong',symbol),elem('small',meaning));
  description.append(elem('b',symbol+' P(x)'),elem('span',text));
  line.append(symbolCell,description);figure.append(line);
 }
 figure.append(elem('strong','두 문장이 참인지 출석부로 확인해 봐요.'));
 const table=elem('table'),head=elem('thead'),body=elem('tbody'),row=elem('tr');
 const days=['월요일','화요일'];
 for(const label of [title,...days]){
  const th=elem('th',label);th.scope='col';row.append(th);
 }
 head.append(row);
 for(const name of ['철수','영희','민수','지수']){
  const tr=elem('tr'),student=elem('th',name);student.scope='row';tr.append(student);
  for(const day of days){
   const absent=name==='민수'&&day==='월요일';
   const cell=elem('td',undefined,absent?'absent':'present');
   const mark=elem('span',absent?'✕':'✓');mark.setAttribute('aria-hidden','true');
   cell.append(mark,elem('span',absent?'결석':'출석'));tr.append(cell);
  }
  body.append(tr);
 }
 table.append(head,body);figure.append(table);
 function compare([symbol,,text],results){
  const block=elem('section'),pair=elem('div',undefined,'ko-pair');
  results.forEach(([truth,reason],i)=>{
   const verdict=elem('div',undefined,truth?'present':'absent');
   verdict.append(elem('b',days[i]+' '+(truth?'참':'거짓')),elem('span',reason));pair.append(verdict);
  });
  block.append(elem('strong',symbol+' P(x)  '+text),pair);figure.append(block);
 }
 compare(statements[0],[[false,'민수가 결석했어요.'],[true,'네 명 다 왔어요.']]);
 compare(statements[1],[[true,'철수 한 명만 확인해도 충분해요.'],[true,'네 명 모두 왔으니 한 명 이상이죠.']]);
 figure.append(elem('p','‘어떤’은 ‘적어도 한 명’이라서 전원 출석한 화요일에는 두 문장이 모두 참이에요.'));
 return figure;
}
function koDiagram(mode,parts){
 if(mode==='attendance')return koAttendance(parts);
 const grid=elem('div',undefined,'ko-diagram ko-'+mode);
 const nodes=parts.map(koNode);
 const link=(d,cls='ko-connector')=>koVector('0 0 240 30',[d],cls);
 if(mode==='venn')grid.append(koVenn());
 else if(mode==='cut'){
  grid.append(koSwitch(parts.map(p=>p.split('~')[0]),(out,i)=>{
   const pieces=elem('div',undefined,'ko-pieces');
   for(const piece of parts[i].split('~')[1].split(' '))pieces.append(elem('b',piece));
   out.append(pieces,elem('p',['글에서 띄어 쓴 두 덩어리예요.','조사 ‘이’도 단어 하나로 나눠요.','‘왔다’를 어간, 과거, 문장 끝으로 더 나눠요.'][i]));
  }));
 }else if(mode==='truth'){
  grid.append(koSwitch(['완성 ＋ 받음','완성 ＋ 못 받음','미완성 ＋ 받음','미완성 ＋ 못 받음'],(out,i)=>{
   const items=elem('div',undefined,'ko-pieces');
   for(let j=0;j<3;j++)items.append(elem('b',i<2||j<2?'●':'○'));
   items.append(elem('span','→'),elem('strong',i%2?'선물 없음':'선물 받음'));
   out.append(items,elem('p',i===1?'거짓. 조건을 채웠는데 약속을 어겼어요.':i===0?'참. 세 칸을 채웠고 약속대로 받았어요.':'참. 도장을 못 모았을 때 무엇을 하겠다는 약속은 없어요.'));
  }));
 }else if(mode==='square'){
  const square=elem('div',undefined,'ko-four');
  const labels=['전칭 긍정~모두 켜짐','전칭 부정~모두 꺼짐','특칭 긍정~하나 이상 켜짐','특칭 부정~하나 이상 꺼짐'];
  square.append(koNode(labels[0],0),koNode(labels[1],1),link('M58 0L182 30M182 0L58 30'),koNode(labels[2],2),koNode(labels[3],3));
  grid.append(square,elem('small','대각선은 모순, 위의 두 문장은 반대, 아래의 두 문장은 소반대예요.'));
 }else if(mode==='nest'){
  nodes[1].append(nodes[2]);nodes[0].append(nodes[1]);grid.append(nodes[0]);
 }else if(mode==='seats'){
  const seats=elem('div',undefined,'ko-places'),sentence=elem('p');
  sentence.setAttribute('aria-live','polite');
  const words=parts.map(p=>p.split('~')[1]),filled=[true,true,true];
  const draw=()=>{sentence.textContent=words.map((word,i)=>filled[i]?word:'( '+parts[i].split('~')[0]+'? )').join(' ')+' 주었다.';};
  nodes.forEach((node,i)=>{
   const label=parts[i].split('~')[0];
   const button=btn(words[i],()=>{
    filled[i]=!filled[i];button.textContent=filled[i]?words[i]:'빈자리';
    button.setAttribute('aria-pressed',String(filled[i]));draw();
   });
   button.type='button';button.setAttribute('aria-pressed','true');button.setAttribute('aria-label',label+' 자리 '+words[i]);
   node.replaceChildren(elem('b',label),button);seats.append(node);
  });
  draw();grid.append(elem('b','서술어  ‘주었다’'),link('M120 1V29M40 29V17Q40 12 46 12H194Q200 12 200 17V29'),seats,sentence,elem('small','낱말을 누르면 그 자리가 비어요. 다시 누르면 채워져요.'));
 }else if(mode==='seat'){
  const seats=elem('div',undefined,'ko-places');
  seats.append(...nodes);grid.append(seats);
 }else if(['join','sample','fork','scale','talk'].includes(mode)){
  const pair=elem('div',undefined,'ko-pair');
  if(mode==='join'||mode==='sample'){
   pair.append(nodes[0],nodes[1]);
   grid.append(pair,link('M60 1V8Q60 13 68 13H172Q180 13 180 8V1M120 13V28M115 23L120 28 125 23'),nodes[2]);
  }else{
   pair.append(nodes[1],nodes[2]);grid.append(nodes[0]);
   if(mode==='scale')grid.append(link('M120 2V26M34 11H206M60 11L43 28H77L60 11M180 11L163 28H197L180 11M110 28H130'));
   else grid.append(link('M120 1V13M60 29V18Q60 13 68 13H172Q180 13 180 18V29'));
   grid.append(pair);
  }
 }else{
  nodes.forEach((node,i)=>{
   if(i)grid.append(link('M120 2V27M113 20L120 27 127 20'));
   grid.append(node);
  });
 }
 return grid;
}
function koWordViewer(rows){
 const root=elem('div',undefined,'ko-words'),select=elem('select'),panel=elem('div',undefined,'ko-word-panel');
 select.setAttribute('aria-label','뜻과 쓰임을 볼 한자 어휘');
 for(const [word] of rows)select.append(elem('option',word));
 panel.setAttribute('aria-live','polite');
 const show=i=>{
  const [,meaning,usage]=rows[i];
  panel.replaceChildren(koNode('쉬운 뜻~'+meaning,0),elem('span','↓'),koNode('쓰임~'+usage,2));
  select.selectedIndex=i;
 };
 select.onchange=()=>show(select.selectedIndex);
 root.append(elem('strong','다른 낱말도 골라 보세요'),select,panel);show(0);return root;
}
function koreanIllustration(rule,partId){
 const key=Object.hasOwn(KO_VISUALS,partId)?partId:rule;
 const [mode,icon,title,analogy,a,b,c,point,prompt,answer,label,extras]=KO_VISUALS[key];
 const card=elem('details',undefined,'ko-guide'),summary=elem('summary');
 card.dataset.topic=key;
 summary.append(elem('small',label),elem('span',title));
 card.append(summary,elem('p',point,'ko-point'),koDiagram(mode,[a,b,c]));
 const actions=elem('div',undefined,'ko-actions ko-options'),scene=elem('div',undefined,'ko-scene');
 scene.append(koVector('0 0 64 64',KO_SKETCHES[icon].split('|'),'ko-sketch'),elem('p',analogy));
 const examples=koSwitch(extras.map(x=>x.split('~')[0]),(out,i)=>out.append(elem('p',extras[i].split('~')[1])));
 const quiz=elem('div',undefined,'ko-check'),result=elem('details',undefined,'ko-reveal');
 result.append(elem('summary','정답 보기'),elem('p',answer));quiz.append(elem('strong',prompt),result);
 const panels=[scene,examples,quiz],titles=['비유','예시 '+extras.length+'개','확인 문제'];
 if(/^kvocab-v2-w[1-6]$/.test(rule)){
  panels.push(koWordViewer(BASICS.box(rule).table.rows));titles.push('낱말 찾기');
 }
 const buttons=panels.map((panel,i)=>{
  const button=btn(titles[i],()=>{
   const open=panel.hidden;
   panels.forEach((el,j)=>{
    el.hidden=!open||i!==j;
    buttons[j].setAttribute('aria-expanded',String(!el.hidden));
   });
   result.open=false;
  });
  button.type='button';panel.hidden=true;button.setAttribute('aria-expanded','false');
  actions.append(button);return button;
 });
 card.append(actions,...panels);
 return card;
}
function koFold(label,cls){
 const fold=elem('details',undefined,cls);
 fold.append(elem('summary',label));return fold;
}
// 글의 줄바꿈은 원래 설명의 문단 경계다. 첫 문단 뒤의 풀이는 요청할 때만 표시한다.
function koParagraphs(parent,text,cls){
 const [lead,...rest]=text.split('\n');
 parent.append(basicsLines(lead,cls));
 if(rest.length){
  const more=koFold('이어서 읽기','ko-more');
  for(const line of rest)if(line.trim())more.append(basicsLines(line,cls));
  parent.append(more);
 }
}
function koReference(rule,box){
 const label=box.title.split(' — ')[0],ref=koFold('자세히 보기 — '+label,'lesson basics ko-reference');
 const questions=t=>/^(처음부터 읽기|궁금한 점)/.test(t.word);
 const terms=box.terms.filter(t=>!questions(t)),guide=box.terms.filter(questions);
 function addTerms(list,title){
  if(!list.length)return;
  const group=koFold(title+' '+list.length+'개','ko-group');
  for(const t of list){
   const word=t.word==='반례 줄'?'반례가 되는 진리표의 행':t.word.replace(/^(처음부터 읽기|궁금한 점)[: ]*/,'');
   const detail=koFold(word+(t.hanja?' ('+t.hanja+')':''),'ko-entry');
   detail.dataset.term=t.id;
   if(t.origin)detail.append(elem('small',t.origin,'b-origin'));
   if(t.ex&&t.ex!=='—')detail.append(basicsLines(t.ex,'b-ex'));
   koParagraphs(detail,t.mean,'b-mean');
   if(t.rows?.length){
    const steps=koFold('단계별 풀이','ko-more');
    for(const row of t.rows)steps.append(basicsLines(row,'b-mean'));
    detail.append(steps);
   }
   group.append(detail);
  }
  ref.append(group);
 }
 addTerms(terms,'용어');
 const rules=koFold('규칙 '+box.rules.items.length+'개','ko-group');
 let heading;
 for(const r of box.rules.items){
  if(r.g&&heading!==r.g)rules.append(elem('h5',r.g,'b-rgroup'));
  heading=r.g;
  const detail=koFold(r.name==='환위 되는 것'?'뜻이 같은 환위':r.name,'ko-entry');
  let text=r.text;
  if(rule==='logic-ch3-diagram')text={
   r1:'빗금은 0명, ×는 한 명 이상이에요. 표시가 없으면 아직 몰라요. 선분 예시에만 보이는 관계를 조건에 보태지 마세요.',
   r2:'세 원에 전제를 표시해요. 빗금부터 치고 ×를 놓으세요. 결론이 이미 그림에 나타나면 타당해요.',
   r3:'E는 겹친 곳이 비고, I는 겹친 곳에 한 명 이상 있어요. 어느 쪽을 먼저 읽어도 같은 자리예요.',
   r4:'원래 문장이 참이면 E와 I는 주어와 술어를 바꿔도 참이에요. A와 O는 바꾼 문장이 거짓일 수도 있어요.'
  }[r.id]||text;
  koParagraphs(detail,text,'b-mean');rules.append(detail);
 }
 if(box.rules.key)rules.append(basicsLines(box.rules.key.text,'b-key'));
 ref.append(rules);
 for(const table of [box.table,...(box.tables||[])])if(table){
  const group=koFold('표 — '+table.title,'ko-group');
  const wrap=elem('div',undefined,'ko-scroll');wrap.append(basicsTable(table));group.append(wrap);
  if(table.key)group.append(basicsLines(table.key.text,'b-key'));
  ref.append(group);
 }
 if(box.examples.length){
  const group=koFold('비교 예문 '+box.examples.length+'개','ko-group');
  for(const x of box.examples){
   const detail=koFold(x.text.replace(/\*\*/g,''),'ko-entry');
   detail.append(basicsLines((x.ok?'✓ ':'✗ ')+x.why,'b-ex'+(x.ok?'':' bad')));
   group.append(detail);
  }
  ref.append(group);
 }
 addTerms(guide,'더 읽기');
 globalThis.StudyPrivateBook?.mount(ref,rule);return ref;
}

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
 if(u.subject==='국어'){
  const guides=elem('section',undefined,'ko-guides');guides.setAttribute('aria-label','그림과 비유로 이해하기');
  let first=true;
  for(const rule of rules)if(KO_VISUALS[rule]){
   const card=koreanIllustration(rule,p.id);
   card.setAttribute('name','ko-topic-'+p.id);card.open=first;first=false;guides.append(card);
  }
  body.append(guides);
 }
 const shown=new Set();
 for(const r of rules){const b=BASICS.box(r),again=seenBefore.has(r),mb=mustBlock(b,{open:!again}),d=u.subject==='국어'&&KO_VISUALS[r]?koReference(r,b):basicsDetails((again?'앞 파트에서 본 정리: ':'')+b.title,b,null,'skip',new Set(shown));
  for(const x of [...b.terms,...b.rules.items,b.table,...(b.tables||[])])if(x&&basicsShared(x,r,p.id))shown.add(JSON.stringify(x));
  d.open=!again&&(!wx||u.subject!=='국어');d.dataset.rule=r;if(mb)body.append(mb);body.append(d);}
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
 if(card.id==='comq-cg02-250')quiz={...quiz,explanation:'정답 근거: 여기서 한 줄은 세로셈에서 한 자리씩 곱한 값인 부분곱을 적는 곳이에요. 이진수는 왼쪽으로 한 칸 갈 때마다 자릿값이 두 배가 돼요. 그래서 오른쪽으로 옮긴다는 설명이 틀려요.\n\n보기 비교: 자릿값을 반영하기 전에는 0을 곱하면 0, 1을 곱하면 원래 수예요. 각 자리에 맞춰 왼쪽으로 옮긴 뒤 모두 더하면 곱이 돼요.\n\n기억 연결: 1101(13) 뒤에 0을 붙이면 11010(26)이 돼요.'};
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
 const main=elem('details',undefined,'lesson explanation-main');main.append(elem('summary','해설 보기'));const byChoice=Practice.explainByChoice(quiz);if(byChoice)main.append(choiceExplanations(quiz,byChoice,f.selectedIndex));else{if(quiz.marks)main.append(markedList(quiz));main.append(...explanationParts(quiz.explanation||card.explanation||''));}
 if(card.id==='comq-cg02-015')main.append(computerExample(card.id));
 if(card.id==='comq-cg02-250')main.append(computerExample('cq02-15'));
 // 별도 개념 자료가 없는 문제의 기존 규칙과 예문도 같은 해설 안에서 읽는다.
 if(lesson&&!BASICS.box(lesson.ruleId)){
  main.append(elem('p',lesson.hook,'hook'),...ruleLines(lesson.rule,'rule-line'));
  for(const example of lesson.examples)main.append(...ruleLines(example,'example'));
 }
 if(card.subject==='정보보호론'||card.id.startsWith('secq-')||card.id.includes('-security-'))linkSecurityFeedback(main,card.id);
 if(card.subject==='컴퓨터일반'||card.id.startsWith('comq-')||card.id.includes('-computer-'))linkComputerFeedback(main,card.id);
 attachExplanationCredit(main,reviewId,'feedback');root.append(main);if(card.id.startsWith('en-'))WordOrder.mount(root,quiz);
 appendNewPaperExplanation(root,card.id,quiz.explanation||card.explanation,reviewId,'feedback-supplement');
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
