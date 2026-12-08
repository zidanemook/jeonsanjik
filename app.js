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
function validateBackup(v){if(v?.guessMarks!==undefined){if(!Array.isArray(v.guessMarks))throw Error('Invalid guess marks');ProgressSync.unionGuesses([],v.guessMarks);}if(v?.explanationViews!==undefined){if(!Array.isArray(v.explanationViews))throw Error('Invalid explanation records');StudyCredit.unionExplanations([],v.explanationViews);}if(![1,2,3].includes(v?.version)||!Array.isArray(v.cards)||!Array.isArray(v.history))throw Error('지원하지 않는 백업입니다.');const ids=new Set();for(const c of v.cards){if(v.version!==3||c.question!==undefined)validateContent(c);if(typeof c.id!=='string'||ids.has(c.id)||!validDay(c.created)||!(c.due===null||validDay(c.due))||(v.version===1?(!Number.isInteger(c.stage)||c.stage<0||c.stage>4):(!Number.isFinite(c.ease)||c.ease<1.3||c.ease>3||!Number.isInteger(c.interval)||c.interval<0||c.interval>365||!Number.isInteger(c.streak)||c.streak<0||c.due===null)))throw Error('문제 일정 또는 ID가 올바르지 않습니다.');if(c.retryAt!==undefined&&!Number.isFinite(Date.parse(c.retryAt)))throw Error('잘못된 재학습 시간');if(c.pendingAttempt!==undefined&&(!['remember','partial','none'].includes(c.pendingAttempt.recall)||!validDay(c.pendingAttempt.date)||!Number.isFinite(Date.parse(c.pendingAttempt.at))||typeof c.pendingAttempt.delayedFirst!=='boolean'))throw Error('잘못된 회상 기록');ids.add(c.id);}for(const h of v.history){if(typeof h.id!=='string'||typeof h.cardId!=='string'||!validDay(h.date)||!['correct','unsure','wrong'].includes(h.result))throw Error('복습 기록이 올바르지 않습니다.');}if(v.quizFeedback!==undefined&&(!v.quizFeedback||typeof v.quizFeedback.cardId!=='string'||!Number.isInteger(v.quizFeedback.selectedIndex)||!['correct','wrong','unsure'].includes(v.quizFeedback.result)))throw Error('퀴즈 피드백이 올바르지 않습니다.');if(v.queueMode!==undefined&&!queueModeList().some(([m])=>m===v.queueMode))throw Error('대기열 모드가 올바르지 않습니다.');if(v.queueModes!==undefined&&(!v.queueModes||typeof v.queueModes!=='object'||Array.isArray(v.queueModes)||Object.entries(v.queueModes).some(([k,m])=>typeof k!=='string'||k.length>40||!queueModeList().some(([x])=>x===m))))throw Error('과목별 대기열 모드가 올바르지 않습니다.');if(v.targetExam!==undefined&&JSON.stringify(ExamScore.target(v.targetExam))!==JSON.stringify(v.targetExam))throw Error('목표 점수가 올바르지 않습니다.');if(v.dailyGoals!==undefined&&(!v.dailyGoals||typeof v.dailyGoals!=='object'||Array.isArray(v.dailyGoals)||Object.entries(v.dailyGoals).some(([k,g])=>typeof k!=='string'||k.length>40||!Number.isInteger(g)||g<1||g>500)))throw Error('과목별 하루 목표가 올바르지 않습니다.');if(v.includeMastered!==undefined&&v.includeMastered!==true)throw Error('외운 문제 옵션이 올바르지 않습니다.');if(v.openLectures!==undefined&&(!Array.isArray(v.openLectures)||v.openLectures.length>200||v.openLectures.some(x=>typeof x!=='string'||!x||x.length>60)))throw Error('이 강 문제 더 풀기 설정이 올바르지 않습니다.');if(v.scheduleVersion!==undefined&&!Number.isInteger(v.scheduleVersion))throw Error('일정 버전이 올바르지 않습니다.');if(v.dailyGoal!==undefined&&!(Number.isInteger(v.dailyGoal)&&v.dailyGoal>=1&&v.dailyGoal<=500))throw Error('하루 목표가 올바르지 않습니다.');}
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
function openLectureSet(){const o=data.openLectures;if(!openCache||openCache.src!==o)openCache={src:o,set:new Set(openLectureKeys(o))};return openCache.set;}
// 핵심 밖 문제면 그 문제를 펴는 열쇠들(첫째 = 강, 단원 id), 핵심이거나 접는 단원 밖이면 null.
// v386: 접기를 끄면서 '더 풀기' 단추와 수도 함께 사라진다(접힌 문제가 없다).
function foldKeys(id){return null;}
// 접힌 문제면 그 강, 단원 id, 아니면 null.
// v386(사용자 2026-10-18 "기본적으로 문제는 항상 전부 보여지게"): 핵심 20 접기를 끈다. 핵심 표시(core-units, 카탈로그 core)는 남아 있지만 접지 않는다.
function foldedLecture(id){return null;}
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
function sequentialScope(scope){return true;}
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
// 특정 강의, 범위에서만 보이는 "외운 문제도 풀기" 옵션. 그 범위의 외운 문제 수를 함께 보여 준다.
function renderMasteredToggle(scope){const ranged=rangedScope(scope)&&!sequentialScope(scope),n=ranged?data.cards.filter(c=>inScope(c,scope)&&isMastered(c)).length:0;
 $('#masteredLabel').hidden=!ranged||!n;$('#includeMastered').checked=data.includeMastered===true;$('#masteredCount').textContent=n?'('+n+'문제)':'';}
// '이 강 문제 더 풀기'(v179): 핵심 20 밖의 문제가 있는 한국사 강 범위와 그 강의 파트 범위에서만 보인다.
// 수 = 켜면 지금 범위에 더해지는 문제 수(켜 둔 동안에도 같은 수). 켜고 끄는 것은 강 단위(data.openLectures).
// v199 영어, 국어: 단원 범위(Day, 장)와 그 단원의 파트 범위는 단원 열쇠, 문법 공식 범위는 그 공식 열쇠('이 단원 문제 더 풀기', '이 공식 문제 더 풀기').
function moreScope(scope){const s=scope.subject||'';if(s!=='한국사'){if(!TOPIC_SUBJECTS.has(s))return null;const t=scope.topic||'',part=partScope(scope.round||''),unit=part?PARTS.unitOf(part):t?PARTS.units.find(u=>u.subject===s&&u.scope?.topic===t):null,key=t.startsWith('formula:')&&!part?t:unit?.id;return key&&hasFold(key)?key:null;}
 const r=scope.round||'',part=partScope(r),lecture=lectureScope(r)||(part?lectureScope(PARTS.unitOf(part)?.scope?.round):null);return lecture&&hasFold(lecture)?lecture:null;}
// 수 = 그 열쇠를 켜면 이 범위에 더해지는 문제 수(다른 열쇠로 이미 보이는 문제는 빼고, 켜 둔 동안에도 같은 수).
function moreCount(scope,lecture){const o=openLectureSet();return data.cards.filter(c=>{const k=foldKeys(c.id);return !!k&&k.includes(lecture)&&!k.some(x=>x!==lecture&&o.has(x))&&inScope(c,scope,true);}).length;}
function renderMoreToggle(scope){const lecture=moreScope(scope),n=lecture?moreCount(scope,lecture):0;$('#moreLabel').hidden=!n;$('#moreLecture').checked=!!lecture&&openLectureSet().has(lecture);$('#moreText').textContent=lecture?foldLabel(lecture):'이 강 문제 더 풀기';$('#moreCount').textContent=n?'('+n+'문제)':'';}
// 범위 목록 한 줄에 붙이는 말(v179 강 줄과 같은 모양): '더 풀기 N문제' / '이 단원 문제 더 풀기 켬'.
function moreNote(sc){const k=moreScope(sc),n=k?moreCount(sc,k):0;return n?(openLectureSet().has(k)?foldLabel(k)+' 켬':'더 풀기 '+n+'문제'):'';}
function setLectureOpen(lecture,open){
 const next=structuredClone(data),list=openLectureKeys(next.openLectures).filter(x=>x!==lecture);if(open)list.push(lecture);
 if(list.length)next.openLectures=list;else delete next.openLectures;delete next.quizFeedback;delete next.activePractice;
 const kind=foldKind(lecture),title=foldTitle(lecture);
 if(commit(next)){sessionDirty=true;notify(kind==='lecture'?(open?title+' — 이 강의 나머지 문제도 함께 풀어요.':title+' — 핵심 '+coreSize(lecture)+'문제만 풀어요. 푼 기록은 그대로 남아요.'):kind==='unit'?(open?title+' — 이 단원의 나머지 문제도 함께 풀어요.':title+' — 핵심 '+coreSize(lecture)+'문제만 풀어요. 푼 기록은 그대로 남아요.'):(open?title+' — 이 공식의 나머지 문제도 함께 풀어요.':title+' — 단원마다 고른 핵심 문제만 풀어요. 푼 기록은 그대로 남아요.'));render();}
}
function renderScopeStatus(scope){renderMasteredToggle(scope);renderMoreToggle(scope);
 const r=hasRanges(scope.subject)?scope.round||'':'',numeric=Number(r),isRound=!!r&&Hanneung.rounds.includes(numeric),el=$('#roundScore');el.hidden=true;el.textContent='';
 if(isRound){const s=Hanneung.stats(numeric,data.history);el.textContent='첫 시도 '+s.answered+'/'+s.total+'문제, '+(s.complete?'점수 ':'현재 획득 ')+s.points+'/100점'+(s.bonus?' (공식 오류 문제 2점 포함)':'')+(s.complete?', '+(s.points>=60?'3급 이상 기준 도달':'3급 기준 60점 미만'):'');el.hidden=false;}
 else if(orderedScope(r)){const ids=new Set(data.cards.filter(c=>inScope(c,scope)).map(c=>c.id)),p=firstPass(ids);el.textContent='첫 시도 '+p.answered+'/'+ids.size+'문제, 정답 '+p.correct+'개';el.hidden=false;
  // 파트 하나 범위(v184): 복습 판정(하루 이상 지나 다시 푼 문제)과 한국사면 그 파트 기출 첫 풀이.
  const part=partScope(r);if(part){const byId=new Map(data.cards.filter(c=>isPlayable(c)&&c.subject===scope.subject).map(c=>[c.id,c])),x=partStats(PARTS.part(part),byId);el.textContent+=', '+reviewLine(x)+(x.weak?', ⚠ 약함':'')+(x.gichul?', '+gichulLine(x.gichul):'');}}
 const cancelled=$('#annulledQuestion');cancelled.hidden=!(isRound&&numeric===63);if(!cancelled.hidden&&!cancelled.querySelector('img'))appendPaper(cancelled,Hanneung.get('hanneung-63-42'));
}
function saveDraft(){if(!storageOK)return;persist();}
function setQueueMode(value){
 if(queueMode()===value)return;
 // 파트별 점검을 다시 고르면: 이 범위의 판이 이미 끝났으면 새 판, 하던 판이면 이어서.
 const r=value==='parts'?partRound(scopeOf(),data.cards.filter(inCurrent)):null;
 const next=withQueueMode(structuredClone(data),scopeOf().subject,value);delete next.quizFeedback;delete next.activePractice;
 if(r?.done)withPartMark(next,scopeOf(),{at:partStart()});
 if(commit(next)){sessionDirty=true;render();window.scrollTo(0,0);}
}
// BEGIN PAPER ORDER — 기출 회차에서는 앱이 문제를 고르지 않는다. 1번부터 마지막 번호까지 원문 순서대로만
// 내고, 마지막 문항을 풀면 멈춘다. 복습 일정, 재시도 대기(retryAt), 형제 간격(ReviewPolicy.separate)
// 어느 것도 회차 안에서는 적용하지 않는다. 어제 맞힌 문제도 제자리에 다시 나온다.
// 답안 기록과 복습 일정 갱신은 평소와 똑같다 — 바뀌는 것은 "다음에 무엇을 낼지"뿐이다.
// v274: 위치는 푼 기록에서 찾는다. 이 회차에서 마지막으로 푼 문제의 다음 번호부터 이어진다(기록은 기기끼리 맞춰지므로 다른 기기에서 열어도 같다).
// 마지막 번호까지 푼 회차를 다시 열면 1번부터다. 이어 풀기는 어제나 오늘 푼 기록만 본다(v276: 한 달 전에 1번만 풀어 둔 회차가 2번부터 열려 1번을 건너뛰었다). 번호를 골라 옮기면(paperJump) 새 답이 기록될 때까지 그 자리를 지킨다.
let paperCursor=null;
// v491: 이 화면에서만 오답 이력과 찍음 표시를 합쳐 번호 순서로 거른다. 기본은 꺼짐.
let paperWrongOnly=false;
function everWrongIds(){const ids=new Set();for(const h of data.history)if(h.mode==='quiz'&&h.result==='wrong')ids.add(h.cardId);return ids;}
function wrongOrGuessedIds(){const ids=everWrongIds();for(const row of data.guessMarks||[])if(row.guess)ids.add(row.cardId);return ids;}
function toggleGuess(id){if(!data.cards.some(c=>c.id===id))return false;const rows=data.guessMarks||[],prev=rows.find(r=>r.cardId===id),row={cardId:id,guess:!prev?.guess,at:Math.max(Date.now(),(prev?.at||0)+1)};return commit({...data,guessMarks:ProgressSync.unionGuesses(rows,[row])});}
function paperLast(list){const at=new Map(list.map((c,i)=>[c.id,i]));for(let i=data.history.length-1;i>=0;i--){const k=at.get(data.history[i].cardId);if(k!==undefined)return data.history[i].date>=plus(day(),-1)?{row:data.history[i].id,index:k}:null;}return null;}
function paperIndex(scope,list){const last=paperLast(list),seen=last?last.row:'';if(!paperCursor||!sameScope(paperCursor.scope,scope)||paperCursor.seen!==seen){
  // v386: 회차가 아닌 범위는 안 푼 첫 문제부터(다 풀었으면 회차처럼 마지막 푼 다음, 없으면 1번).
  const fresh=paperRoundScope(scope)?-1:list.findIndex(c=>!historyStats().seen.has(c.id));
  let index=fresh>=0?fresh:last&&last.index<list.length-1?last.index+1:0;
  if(paperWant){const k=list.findIndex(c=>c.id===paperWant);paperWant=null;if(k>=0)index=k;}
  paperCursor={scope:{subject:scope.subject||'',topic:scope.topic||'',round:scope.round||''},index,seen};}
 return paperCursor.index;}
function paperAdvance(){if(paperCursor)paperCursor={...paperCursor,index:paperCursor.index+1,seen:data.history.at(-1)?.id||''};}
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
function paperRestart(){if(paperCursor)paperCursor={...paperCursor,index:0};}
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
// END PAPER ORDER
// A wrong answer today also brings back the other questions on the same concept (still after the sibling gap).
// BEGIN QUEUE MODES — 무엇을 먼저 낼지만 고른다. 채점, 기록, 복습 일정은 어느 모드에서도 평소와 똑같다.
// 늘 고른 범위 안에서만 돈다(호출부가 이미 inScope로 거른 카드를 넘긴다). 낼 게 없으면 없다고 말한다.
// 목록은 함수 선언으로 둔다: 저장 데이터를 읽는 validateBackup(파일 위쪽, 이 줄보다 먼저 실행)도 부른다.
// v144까지는 여기 const 배열만 있어서, 모드를 한 번이라도 바꾼 뒤 새로고침하면 초기화 전 참조(TDZ)로 저장소 읽기가 실패하고 저장이 멈췄다.
function queueModeList(){return [['default','기본(복습 주기 순)'],['wrong','틀린 문제 위주'],['fresh','안 푼 문제 먼저'],['parts','파트별 점검(5문제씩)']];}
const QUEUE_MODES=queueModeList();
// 과목별 모드(v148, 사용자: "문제 대기열 만드는 옵션 … 과목별로 분리하자"). data.queueModes = {과목: 모드}, 기본 모드는 적지 않는다.
// 옛 data.queueMode(모든 과목 공통)는 과목별 선택이 하나도 없을 때만 읽고, 처음 과목별로 고를 때 지운다.
const validQueueMode=m=>QUEUE_MODES.some(([v])=>v===m);
function queueMode(subject=scopeOf().subject){const m=data.queueModes;if(m&&typeof m==='object')return validQueueMode(m[subject])?m[subject]:'default';return validQueueMode(data.queueMode)?data.queueMode:'default';}
function withQueueMode(state,subject,value){const modes={...(state.queueModes&&typeof state.queueModes==='object'?state.queueModes:{})};delete state.queueMode;if(value==='default')delete modes[subject];else modes[subject]=value;state.queueModes=modes;return state;}
let queueModeFilled=false,partsOption=null;
let historyStatsCache=null;
// 문제별 오답 횟수, 푼 횟수와 시도 여부를 기존 history에서만 읽는다. 새 저장 필드가 없어 기기 간 동기화에도 그대로 남는다.
function historyStats(){
 if(historyStatsCache?.rows===data.history)return historyStatsCache.value;
 const wrong=new Map(),seen=new Set(),solves=new Map();
 for(const h of data.history){seen.add(h.cardId);solves.set(h.cardId,(solves.get(h.cardId)||0)+1);if(h.result==='wrong')wrong.set(h.cardId,(wrong.get(h.cardId)||0)+1);}
 const value={wrong,seen,solves};historyStatsCache={rows:data.history,value};return value;
}
// 많이 푼 문제는 뒤로(v195, 2026-09-30 사용자 "이미 풀었던거는 푼횟수가 많을수록 덜나오게"): 풀던 문제, 5분 재시도는 그대로 앞에 두고,
// 나머지 복습일이 된 문제는 푼 횟수가 적은 것부터(같으면 원래 순서 — 복습일 순). 빠지는 문제는 없고 순서만 바뀐다.
function fewerSolvesFirst(list){
 const {solves}=historyStats(),head=c=>c.pendingAttempt?0:c.retryAt?1:2,rank=new Map(list.map((c,i)=>[c.id,i]));
 return [...list].sort((a,b)=>head(a)-head(b)||(head(a)===2?(solves.get(a.id)||0)-(solves.get(b.id)||0):0)||rank.get(a.id)-rank.get(b.id));
}
function waitingRetry(c){return !!c.retryAt&&Date.parse(c.retryAt)>Date.now();}
// 형제 간격은 다른 문제가 있을 때만 사이를 벌린다. 풀 문제가 그것뿐이면 막지 않고 먼저 풀린 순서대로 낸다.
function settle(order){
 const queue=ReviewPolicy.separate(order,data.history);
 if(!queue.ready.length&&queue.waiting.length){const promoted=[...queue.waiting].sort((a,b)=>a.until-b.until).map(w=>w.card);return {ready:promoted,waiting:[],nextAt:null};}
 return queue;
}
// 틀린 문제 위주: 오답 이력이 있는 문제를 복습 주기와 무관하게 많이 틀린 순으로 낸다.
// 주기를 기다리면 대개 0문제가 되어 모드가 무의미해지기 때문이다. 5분 재시도 대기만은 그대로 지킨다.
function wrongQueue(cards){
 const {wrong}=historyStats();
 const pool=cards.filter(c=>c.pendingAttempt||(wrong.has(c.id)&&!waitingRetry(c)));
 const rank=new Map(cards.map((c,i)=>[c.id,i]));
 pool.sort((a,b)=>Number(!!b.pendingAttempt)-Number(!!a.pendingAttempt)||(wrong.get(b.id)||0)-(wrong.get(a.id)||0)||rank.get(a.id)-rank.get(b.id));
 return settle(pool);
}
// 외운 문제(v131): 제때 네 번 맞힌 문제(7, 14, 30일 통과). 특정 강의, 범위를 풀 때는 옵션을 켜지 않으면 안 나오고,
// 과목 전체로 풀 때는 복습일이 지난 것 중 하루 7분의 1 정도만 무작위로 섞인다(날짜로 고정된 무작위라 하루 안에서는 같다). 모의고사에서는 나온다(계획서).
const isMastered=c=>(c.streak||0)>=ReviewSchedule.MASTER_STREAK;
const rangedScope=sc=>!!(sc&&(sc.topic||sc.round));
function dailyPick(id){let h=2166136261;for(const ch of day()+id)h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;return h%7===0;}
function withoutMastered(cards,ranged){return cards.filter(c=>!isMastered(c)||c.pendingAttempt||(ranged?data.includeMastered===true:dailyPick(c.id)));}
// 모드는 과목마다 다르다: 호출부가 과목을 주지 않으면 카드들의 과목(여럿이 섞였으면 지금 범위의 과목)으로 고른다.
const cardsSubject=cards=>cards.length&&cards.every(c=>c.subject===cards[0].subject)?cards[0].subject:scopeOf().subject;
function reviewQueue(cards,ranged=false,subject=cardsSubject(cards)){
 cards=withoutMastered(cards.filter(isPlayable),ranged);
 // 파트별 점검은 풀이 화면에서만 따로 고른다(partRound). 수 세기, 목록 화면에서는 기본 대기열과 같다.
 const mode=queueMode(subject)==='parts'?'default':queueMode(subject);
 if(mode==='wrong')return wrongQueue(cards);
 const due=fewerSolvesFirst(ReviewLearning.queue(cards)),ids=new Set(due.map(c=>c.id)),today=day(),missed=new Map(),last=new Map();
 for(const h of data.history){const at=h.at||h.date;if((last.get(h.cardId)||'')<at)last.set(h.cardId,at);if(h.mode==='quiz'&&h.result==='wrong'&&h.date===today){const k=ReviewPolicy.concept(h.cardId);if((missed.get(k)||'')<at)missed.set(k,at);}}
 const extra=missed.size?cards.filter(c=>{if(ids.has(c.id))return false;const at=missed.get(ReviewPolicy.concept(c.id));return !!at&&(last.get(c.id)||'')<at;}):[];
 const queue=settle(ReviewPolicy.skipTwins([...due,...extra],data.history).cards);
 // 안 푼 문제 먼저: 대기열을 그대로 두고 한 번도 안 푼 문제만 앞으로 당긴다. 빠지는 카드는 없다.
 let out=queue;
 if(mode==='fresh'&&queue.ready.length){const {seen}=historyStats(),fresh=queue.ready.filter(c=>!seen.has(c.id));
  if(fresh.length&&fresh.length<queue.ready.length)out={...queue,ready:[...fresh,...queue.ready.filter(c=>seen.has(c.id))]};}
 // 오늘 틀린 문제는 맨 뒤로(v227, 2026-10-06 사용자 "틀린문제가 왜 몇분만에 또나오는거냐"): 5분 대기가 끝나도 앞으로 끼어들지 않고
 // 남은 다른 문제를 다 푼 뒤에 나온다. 빠지는 문제는 없다 — 그것뿐이면 바로 낸다(막다른 화면 없음).
 const later=c=>!c.pendingAttempt&&!!c.retryAt&&day(new Date(c.retryAt))===today;
 const now=out.ready.filter(c=>!later(c)),after=out.ready.filter(later);
 return now.length&&after.length?{...out,ready:[...now,...after]}:out;
}
// END QUEUE MODES
// BEGIN PART CHECK — 파트별 점검(대기열 모드 'parts', 규칙은 part-check.js). 고른 범위(강, Day, 장, 파트 하나, 과목 전체)의 파트를
// 진도 순서대로 하나씩: 5문제 → 틀리면 3문제씩 더 → 통과하거나 파트 문제가 바닥나면 다음 파트. 채점, 기록, 복습 일정은 다른 모드와 똑같다.
// 판의 표시는 범위마다 시작 시각 하나(data.partChecks, 이 기기에만)이고, 진행은 그 뒤의 풀이 기록에서 다시 계산한다(새로고침해도 이어진다).
// 막다른 화면 없음: 파트에 낼 문제가 남아 있으면 언제나 한 문제를 낸다(재시도 대기, 같은 개념 간격을 기다리지 않는다).
function scopeUnits(scope){
 const s=scope.subject||'';if(!s)return null;const units=PARTS.unitsFor(s);if(!units.length)return null;
 const topic=TOPIC_SUBJECTS.has(s)?scope.topic||'':'',round=hasRanges(s)?scope.round||'':'';
 const part=partScope(round);if(part)return [{...PARTS.unitOf(part),parts:[PARTS.part(part)]}];
 if(!topic&&!round)return units;
 const lecture=lectureScope(round),unit=units.find(u=>u.scope.topic===topic&&u.scope.round===(lecture?'lecture-'+lecture:round));
 return unit?[unit]:null;
}
function partKey(scope){return [scope.subject||'',scope.topic||'',scope.round||''].join('|');}
function partMarks(){const m=data.partChecks;return m&&typeof m==='object'&&!Array.isArray(m)?m:{};}
function partMark(scope){const x=partMarks()[partKey(scope)];return x&&Number.isSafeInteger(x.at)&&x.at>0?{at:x.at,only:Array.isArray(x.only)?x.only.filter(id=>typeof id==='string'):null}:null;}
// 범위 20개까지만 남긴다(오래된 것부터 지움).
function withPartMark(state,scope,mark){const marks={...(state.partChecks&&typeof state.partChecks==='object'?state.partChecks:{})};delete marks[partKey(scope)];marks[partKey(scope)]=mark;
 const keys=Object.keys(marks).sort((a,b)=>(marks[a]?.at||0)-(marks[b]?.at||0));while(keys.length>20)delete marks[keys.shift()];state.partChecks=marks;return state;}
function partLog(at,byId){const log=new Map();for(const h of data.history){if(h.mode!=='quiz'||!byId.has(h.cardId))continue;const t=Date.parse(h.at||'');if(!(t>=at))continue;const prev=log.get(h.cardId);if(!prev||h.at<prev.at)log.set(h.cardId,{result:h.result,at:h.at});}return log;}
const partKeyOf=id=>PARTS.spreadKey(id)||ReviewPolicy.concept(id);
// 새 판의 시작 시각: 지금, 단 이미 남은 풀이 기록보다는 늦게(같은 밀리초에 끝난 앞 판의 답이 새 판에 섞이지 않게).
// 다른 기기의 시계가 많이 앞선 기록은 무시한다(시작이 미래로 가면 지금 푼 답이 판에 안 잡힌다).
function partStart(){const now=Date.now();let last=0;for(const h of data.history){const t=Date.parse(h.at||'');if(t>last&&t<now+1000)last=t;}return Math.max(now,last+1);}
// inside: 이 범위에서 풀 수 있는 카드. 파트가 없는 범위면 null.
function partRound(scope,inside){
 const units=scopeUnits(scope);if(!units)return null;
 const byId=new Map(inside.map(c=>[c.id,c])),ranged=rangedScope(scope);
 let mark=partMark(scope);
 const all=units.flatMap(u=>u.parts.map(p=>({id:p.id,title:p.title,unit:u,ids:p.ids.filter(id=>byId.has(id))}))).filter(p=>p.ids.length);
 if(!all.length)return null;
 const eligible=id=>{const c=byId.get(id);return !!c&&(!isMastered(c)||!!c.pendingAttempt||(ranged&&data.includeMastered===true));};
 const compute=m=>{let parts=all;if(m.only){const only=all.filter(p=>m.only.includes(p.id));if(only.length)parts=only;}const log=partLog(m.at,byId);return {log,...PartCheck.round(parts,log,eligible)};};
 let r=mark&&compute(mark);
 // 표시가 없거나, 끝난 판이 어제 이전에 시작됐으면 새 판을 연다.
 if(!mark||(r.done&&day(new Date(mark.at))<day())){mark={at:partStart()};withPartMark(data,scope,mark);saveDraft();r=compute(mark);}
 let card=null;
 if(!r.done){
  const cur=r.parts[r.current],{seen}=historyStats(),today=day();
  const cands=cur.pool.filter(id=>!r.log.has(id)).map(id=>byId.get(id));
  card=cands.find(c=>c.id===data.activePractice?.cardId)||null;
  if(!card){const used=new Map();for(const id of cur.answeredIds){const k=partKeyOf(id);used.set(k,(used.get(k)||0)+1);}
   const last=[...r.log].sort((a,b)=>b[1].at.localeCompare(a[1].at))[0];
   const solves=historyStats().solves,pickId=PartCheck.pick(cands.map(c=>({id:c.id,fresh:!seen.has(c.id),due:!!c.due&&c.due<=today,solves:solves.get(c.id)||0})),used,last?partKeyOf(last[0]):null,partKeyOf)?.id;
   card=cands.find(c=>c.id===pickId)||cands[0]||null;}
 }
 return {...r,units,mark,card,multi:units.length>1};
}
function partName(r,p){return (r.multi?p.unit.short+' ':'')+p.title;}
function partRoundTitle(scope,r){const part=partScope(scope.round);return part?r.units[0].short+' '+PARTS.part(part).title:r.multi?scope.subject+' 전체':r.units[0].short;}
// 문제 화면, 해설 화면 위의 한 줄: 파트 3/7 / 직전법~녹봉 / 4/5
function partProgressLine(r,feedbackId){
 const n=r.parts.length,at=p=>r.parts.indexOf(p)+1;
 if(feedbackId){const p=r.parts.find(x=>x.pool.includes(feedbackId));if(p){const head='파트 '+at(p)+'/'+n+': '+partName(r,p)+' — ',next=r.done?'. 다음: 점검 결과':r.parts[r.current]!==p?'. 다음 파트: '+partName(r,r.parts[r.current]):'';
  if(p.status==='pass')return head+'✓ 통과'+next;
  if(p.status==='weak')return head+'문제를 다 풀었어요. 다시 볼 파트로 표시'+next;
  if(p.inBatch===0&&p.batch>1)return head+'틀린 문제가 있어 '+p.batchSize+'문제 더 풀어요';
  return head+p.inBatch+'/'+p.batchSize+(p.batch>1?' (추가 '+p.batchSize+'문제)':'');}}
 if(r.done)return '';const p=r.parts[r.current];
 return '파트 '+at(p)+'/'+n+': '+partName(r,p)+' — '+(p.inBatch+1)+'/'+p.batchSize+(p.batch>1?' (틀린 문제가 있어 '+p.batchSize+'문제 더)':'');
}
function startPartRound(scope,only){
 const next=structuredClone(data);withPartMark(next,scope,only?{at:partStart(),only}:{at:partStart()});withQueueMode(next,scope.subject||'','parts');delete next.quizFeedback;delete next.activePractice;
 if(commit(next)){sessionDirty=true;render();window.scrollTo(0,0);}
}
function renderPartSummary(root,scope,r){
 const title=partRoundTitle(scope,r),counted=r.parts.filter(p=>p.status!=='skip'),skipped=r.parts.length-counted.length;
 root.append(elem('h2',title+' 파트 점검 끝'));
 root.append(elem('p',counted.length+'파트 중 통과 '+r.passed.length+(r.weak.length?'. 다시 볼 파트: '+r.weak.map(p=>partName(r,p)).join(', '):'. 모두 통과했어요')+(skipped?'. 모두 외운 문제라 건너뛴 파트 '+skipped:'')));
 const solved=r.parts.reduce((n,p)=>n+p.answered,0),right=r.parts.reduce((n,p)=>n+p.correct,0);
 root.append(elem('p','이번 점검에서 푼 문제 '+solved+'개, 맞힌 문제 '+right+'개','status'));
 const list=elem('ul',undefined,'part-result');
 for(const p of counted)list.append(elem('li',(p.status==='pass'?'✓ ':'다시 보기: ')+partName(r,p)+' — '+p.answered+'문제 중 '+p.correct+'개 정답, '+reviewLine(reviewJudge(p.ids)),p.status==='pass'?'is-pass':'is-weak'));
 root.append(list);
 root.append(elem('p','정답 수는 이번 점검의 첫 답이에요. 복습 판정은 하루 이상 지나 다시 푼 문제만 센 파트 전체 기록이고(같은 날 해설 보고 푼 건 연습이라 안 넣어요), 파트별 상태의 ⚠ 약함은 이것으로 정해요.','status part-judge-note'));
 if(r.weak.length)root.append(btn('다시 볼 파트만 다시 점검하기 ('+r.weak.length+'파트)',()=>startPartRound(scope,r.weak.map(p=>p.id)),'primary'));
 root.append(btn('나머지 문제는 기본 순서로 이어 풀기',()=>setQueueMode('default'),r.weak.length?'':'primary'));
 root.append(btn('처음부터 다시 점검하기',()=>startPartRound(scope,null)));
 root.append(btn('파트별 상태 보기',()=>go('parts',scope.subject)));
 if(scope.subject)root.append(btn('다른 범위 고르기',()=>go('range',scope.subject)));
}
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
function currentPartUnit(subject){const s=scopeOf();if(s.subject!==subject)return null;const part=partScope(s.round);if(part)return PARTS.unitOf(part).id;const u=scopeUnits(s);return u&&u.length===1?u[0].id:null;}
function renderParts(){
 const s=viewSubject,units=PARTS.unitsFor(s),body=$('#partsBody');$('#partsTitle').textContent=s+' 파트별 상태';body.replaceChildren();
 const byId=new Map(data.cards.filter(c=>isPlayable(c)&&c.subject===s).map(c=>[c.id,c])),open=currentPartUnit(s)||units[0]?.id;
 body.append(partLegend(s));
 for(const u of units){
  const rows=u.parts.map(p=>[p,partStats(p,byId)]).filter(([,x])=>x.n),weak=rows.filter(([,x])=>x.weak).length,total=rows.reduce((n,[,x])=>n+x.n,0);if(!rows.length)continue;
  const fold=elem('details',undefined,'range-fold part-unit'),g=elem('div',undefined,'menu-list');fold.open=u.id===open;fold.dataset.unit=u.id;
  fold.append(elem('summary',u.title+': '+rows.length+'파트, '+total+'문제'+(weak?', 약한 파트 '+weak:''),'range-heading'),g);
  for(const [p,x] of rows){const item=menuItem(p.title+(x.weak?' ⚠ 약함':''),x.n+'문제, 외움 '+x.mastered+', '+reviewLine(x)+', 안 푼 문제 '+x.fresh+(x.gichul?', '+gichulLine(x.gichul):''),()=>openScope({subject:s,topic:'',round:'part-'+p.id}),'menu-item part-item'+(x.weak?' is-weak':''));item.dataset.part=p.id;g.append(item);if(partBasics(p).length){const b=menuItem('기초 개념 보기',p.title+': 외울 말, 표, 규칙만 한 화면에',()=>openBasics(p.id),'menu-item part-basics');b.dataset.basics=p.id;g.append(b);}}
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
 if(view==='quiz'&&!subjectVisible(scopeOf().subject)){view='subject';viewSubject=subjectsList()[0]||'';}

 syncMemorizeShown();
 const before=foldSig(),keep=new Map(),y=window.scrollY||0;foldEach((d,k)=>keep.set(k,d.open));
 timerSeen=false;renderView();if(!timerSeen)timerStop();
 if(keep.size&&before&&foldSig()===before){foldEach((d,k)=>{const o=keep.get(k);if(o!==undefined&&d.open!==o)d.open=o;});if(window.scrollY!==y)window.scrollTo(0,y);}{const f=$('#siteFooter');if(f)f.textContent=footerText(footerSubject());}if(sessionDirty&&!contentWait){sessionDirty=false;stampSession();}}
// Screens: home (subjects) → subject (resume / choose range) → range → quiz (question, then explanation). Progress is separate.
const VIEWS=['home','subject','range','quiz','progress','memorize','parts','basics','concepts'];
let view='home',viewSubject='';
function go(name,subject=viewSubject,replace=false){closeBadgeInfo();view=name;viewSubject=subject;const depth=(history.state?.depth||0)+(replace?0:1);try{history[replace?'replaceState':'pushState']({view:name,subject,depth,...(name==='basics'?{part:basicsPart,from:basicsFrom}:{})},'');}catch{}notify('');render();window.scrollTo(0,0);}
function upView(){return view==='basics'?(basicsFrom==='concepts'?'concepts':'parts'):view==='quiz'||view==='range'||view==='parts'||view==='concepts'?'subject':'home';}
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
function countLine(cards){const {seen}=historyStats();return '안 푼 문제 '+questionCount(cards.filter(c=>!seen.has(c.id)))+'/'+questionCount(cards);}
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
 const units=PARTS.unitsFor(s),partsBtn=$('#openParts');partsBtn.hidden=!units.length;
 if(units.length){const byId=new Map(cards.map(c=>[c.id,c])),weak=units.reduce((n,u)=>n+u.parts.filter(p=>partStats(p,byId).weak).length,0);$('#partsHint').textContent=units.length+'개 단원, '+units.reduce((n,u)=>n+u.parts.length,0)+'파트: 외움, 복습 판정, 안 푼 문제'+(weak?' (약한 파트 '+weak+'개)':'');}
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
  const detail=sequentialScope(sc)?'전체 '+total+'문제, '+first+(paperRoundScope(sc)?', 순서대로 풀고 풀던 곳부터 이어짐':', 번호 순서로 안 푼 문제부터'):'풀어야 할 문제 '+questionCount(reviewQueue(inside,rangedScope(sc)).ready)+'/'+total+', '+first;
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
  const lectures=group('강별');for(const l of STUDY_LECTURES){const sc=scope('lecture-'+l.id),open=openLectureSet().has(l.id),more=hasFold(l.id)?moreCount(sc,l.id):0;option(lectures,l.title,sc,more?(open?'이 강 문제 더 풀기 켬':'더 풀기 '+more+'문제'):'');}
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
 const inside=playable.filter(c=>inScope(c,scope)),paperAll=catalogOrder(inside);
 // v491: 해당 범위에 오답 또는 찍음 표시가 있는 문제만 필터를 보인다.
 const wrongIds=wrongOrGuessedIds(),wrongN=wrongIds?paperAll.filter(c=>wrongIds.has(c.id)).length:0;if(!wrongN)paperWrongOnly=false;
 const chosen=paperWrongOnly?paperAll.filter(c=>wrongIds.has(c.id)):paperAll;
 $('#paperWrongLabel').hidden=!wrongN;$('#paperWrong').checked=paperWrongOnly;$('#paperWrongCount').textContent=wrongN?'('+wrongN+'문제)':'';
 const sequential=sequentialScope(scope)&&chosen.length>0,at=sequential?paperIndex(scope,chosen):-1;
 // 파트별 점검: 대기열 대신 지금 파트에서 한 문제(partRound). 파트가 없는 범위면 기본 대기열.
 const partMode=!sequential&&queueMode()==='parts',pr=partMode?partRound(scope,inside):null;
 const queue=pr?{ready:pr.card?[pr.card]:[],waiting:[],nextAt:null}:reviewQueue(chosen,rangedScope(scope),scope.subject),due=queue.ready;
 // 전부 풀기 모드에서는 복습 대기열(due, 재시도, 형제 간격)을 거치지 않고 드릴 순서만 따른다.
 // 기출 회차: 대기열을 거치지 않고 원문 순서 그대로 낸다. 드릴을 켜면 드릴이 우선한다(회차에서는 드릴 버튼을 감춘다).
 const feedback=data.quizFeedback&&chosen.find(c=>c.id===data.quizFeedback.cardId);
 const card=feedback||(sequential?chosen[at]:due.find(c=>c.id===data.activePractice?.cardId)||due[0]);
 if(sequential&&card&&scope.subject)quizSeat(scope,card.id);
 const waiting=chosen.filter(c=>c.retryAt&&Date.parse(c.retryAt)>Date.now());$('#retryStatus').textContent=sequential||pr?'':waiting.length?waiting.length+'문제 재시도 대기: '+new Date(Math.min(...waiting.map(c=>Date.parse(c.retryAt)))).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})+'부터 다시 풀 수 있어요.':'';
 if(!sequential&&queue.waiting.length)$('#retryStatus').textContent+=' 같은 개념의 문제 '+queue.waiting.length+'개는 '+new Date(queue.nextAt).toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})+'부터 풀 수 있어요.';
 // 대기열 모드는 대기열을 쓰는 화면에서만 고른다. 기출 회차와 전부 풀기는 대기열을 거치지 않는다.
 const modeBox=$('#queueModeLabel'),modeSel=$('#queueMode');
 modeBox.hidden=!chosen.length||sequential;
 if(!queueModeFilled){queueModeFilled=true;for(const [v,t] of QUEUE_MODES){const o=elem('option',t);o.value=v;if(v==='parts')partsOption=o;modeSel.append(o);}}
 if(partsOption)partsOption.disabled=!scopeUnits(scope);
 modeSel.value=queueMode();
 modeSel.onchange=()=>setQueueMode(modeSel.value);
 const place=card?chosen.findIndex(c=>c.id===card.id)+1:chosen.length;
 const partLine=pr?partProgressLine(pr,feedback?.id):partMode&&chosen.length?'이 범위는 파트가 없어 기본 순서로 풀어요':'';
 $('#orderStatus').textContent=sequential?place+'/'+chosen.length+(paperWrongOnly?' (틀렸거나 찍은 문제만, 원문 순서)':paperRoundScope(scope)?' (원문 순서 그대로)':' (번호 순서)'):partLine;$('#orderStatus').hidden=!sequential&&!partLine;
 const root=$('#card');root.replaceChildren();root.classList.toggle('paper-card',!!Hanneung.get(card?.id)&&!feedback);root.classList.toggle('gichul-card',!!Gichul.get(card?.id));root.classList.toggle('feedback-card',!!feedback);
 if(!card){
  if(sequentialScope(scope)&&chosen.length){
   const left=paperRoundScope(scope)||paperWrongOnly?-1:chosen.findIndex(c=>!historyStats().seen.has(c.id));
   if(left>=0){// 건너뛴 문제가 남았으면 끝까지 왔다고만 알리고 그 문제로 보낸다.
    const k=chosen.filter(c=>!historyStats().seen.has(c.id)).length;
    root.append(elem('h2','이 범위의 마지막 번호까지 왔어요'),elem('p',scopeLabel(scope)+' '+chosen.length+'문제 가운데 아직 안 푼 문제가 '+k+'개 남았어요.'));
    keyAct.enter=()=>paperJump(left);
    root.append(btn('안 푼 첫 문제로 ('+paperNumber(chosen[left],left)+')',keyAct.enter,'primary'),btn('처음부터 다시 풀기',()=>{paperRestart();render();window.scrollTo(0,0);}));
    if(scope.subject)root.append(btn('다른 범위 고르기',()=>go('range',scope.subject)));
    return;
   }
   root.append(elem('h2',paperWrongOnly?'틀렸거나 찍은 문제를 끝까지 풀었어요':paperRoundScope(scope)?'이 회차를 끝까지 풀었어요':'이 범위를 끝까지 풀었어요'),elem('p',paperWrongOnly?scopeLabel(scope)+'에서 틀렸거나 찍은 문제 '+chosen.length+'개를 원문 순서대로 모두 다시 풀었어요. 채점 기록과 복습 일정은 평소대로 남았어요.':scopeLabel(scope)+' '+chosen.length+'문제를 1번부터 순서대로 모두 풀었어요. 채점 기록과 복습 일정은 평소대로 남았어요.'));
   {const nb=conceptNextBtn(scope,chosen);if(nb){keyAct.enter=nb.onclick;root.append(nb);}}
   root.append(btn('처음부터 다시 풀기',()=>{paperRestart();render();window.scrollTo(0,0);},keyAct.enter?'':'primary'));
   if(scope.subject)root.append(btn('다른 범위 고르기',()=>go('range',scope.subject)));
   return;
  }
  if(pr?.done){renderPartSummary(root,scope,pr);return;}
  if(queueMode()==='wrong'&&chosen.length&&!waiting.length){
   root.append(elem('h2','틀렸거나 찍은 문제가 없어요'),elem('p',scopeLabel(scope)+'에서 아직 틀렸거나 찍은 문제가 없어요. 기본 모드로 돌아가면 평소 순서대로 이어서 풀 수 있어요.'));
   root.append(btn('기본 모드로 돌아가기',()=>setQueueMode('default'),'primary'));
   if(scope.subject)root.append(btn('다른 범위 고르기',()=>go('range',scope.subject)));
   return;
  }
  const more=moreScope(scope),moreN=more&&!openLectureSet().has(more)?moreCount(scope,more):0,kind=more?foldKind(more):'';
  root.append(elem('h2',moreN&&!chosen.length?(kind==='formula'?'이 공식 문제는 모두 더 풀기에 있어요':'이 범위 문제는 모두 더 풀기에 있어요'):queue.waiting.length?'비슷한 내용은 잠시 뒤 다시 풀어요':waiting.length?'잠시 뒤 틀린 문제를 다시 풀어요':data.cards.length&&!playable.length?'풀 수 있는 문제가 아직 없어요':'오늘 풀 문제를 마쳤어요'));
  const t=topicRange(scope.round),index=StudyTopics.list.findIndex(x=>x.id===t?.id),set=studyScope(scope.round);
  const nextTopic=t&&StudyTopics.list.slice(index+1).find(x=>data.cards.some(c=>isPlayable(c)&&inScope(c,{subject:'한국사',round:(t.papers?'papers-':'topic-')+x.id})));
  const lecture=STUDY_LECTURES.findIndex(l=>l.id===lectureScope(scope.round)),nextLecture=lecture>=0?STUDY_LECTURES[lecture+1]:null;
  if(moreN)root.append(elem('p',(kind==='lecture'?'이 강은 핵심 '+coreSize(more)+'문제만':kind==='unit'?'이 단원은 핵심 '+coreSize(more)+'문제만':'이 공식은 단원마다 고른 핵심 문제만')+' 보여 주고 있어요. 나머지 '+moreN+'문제도 풀려면 아래 버튼을 누르세요.','status'));
  if(nextTopic)root.append(btn('다음 주제 풀기: '+nextTopic.title,()=>openScope({subject:'한국사',round:(t.papers?'papers-':'topic-')+nextTopic.id}),'primary'));
  else if(nextLecture)root.append(btn('다음 강 풀기: '+nextLecture.title,()=>openScope({subject:'한국사',round:'lecture-'+nextLecture.id}),'primary'));
  else if(set>0&&set<STUDY_SETS.length)root.append(btn('다음 묶음 풀기',()=>openScope({subject:'한국사',round:'study-20260910-'+(set+1)}),'primary'));
  if(moreN)root.append(btn(foldLabel(more)+' ('+moreN+'문제)',()=>setLectureOpen(more,true)));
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
 Content.prefetch((sequential?chosen.slice(at+1,at+3):due.filter(c=>c.id!==card.id).slice(0,3)).map(c=>c.id));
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
function basicsTerm(t){const h=elem('div',undefined,'b-term');h.append(elem('span',t.word+(t.hanja?'('+t.hanja+')':''),'b-chip'));hitMark(h,t.id);if(t.origin)h.append(elem('small',t.origin,'b-origin'));const out=[h,basicsLines(t.mean,'b-mean')];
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
function renderConcepts(){
 const s=viewSubject,body=$('#conceptsBody'),xs=conceptItems(s);$('#conceptsTitle').textContent=s+' 기초 개념 공부';body.replaceChildren();
 if(!xs.length){body.append(elem('p','이 과목은 아직 기초 개념 공부가 없어요.','status'));return;}
 const read=xs.filter(x=>conceptRead(x.id)).length,next=conceptNext(s);
 body.append(elem('p','파트마다 그 파트에서 쓰는 말, 표, 규칙만 모았어요. 파트 아래 읽음 버튼을 누르면 읽음으로 표시돼요. 읽음 '+read+'/'+xs.length+'.','status'));
 const openUnit=(next||xs[xs.length-1]).unit.id;
 for(const u of conceptUnits(s)){const items=xs.filter(x=>x.unit===u),n=items.filter(x=>conceptRead(x.id)).length;
  const fold=elem('details',undefined,'range-fold concept-unit'),g=elem('div',undefined,'menu-list');fold.open=u.id===openUnit;fold.dataset.unit=u.id;
  fold.append(elem('summary',u.short+': 읽음 '+n+'/'+items.length,'range-heading'),g);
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
  if(g.lines){const ul=elem('ul',undefined,'b-sum-list');for(const t of g.lines)ul.append(basicsLines(t,'b-sum-line'+(/^✗/.test(t)?' b-sum-trap':''),'li'));d.append(ul);}
  if(g.table)d.append(basicsHistTable({head:g.table.head,rows:g.table.rows}));}
 return d;
}
function renderConceptPart(x,body){
 const u=x.unit,m=conceptUnitMap(u.id),box=BASICS.box(m.box),inUnit=conceptItems(u.subject).filter(y=>y.unit===u);
 $('#basicsTitle').textContent='기초 개념: '+x.title;
 body.append(conceptListBtn(u));
 body.append(elem('p',u.short+' — '+(inUnit.findIndex(y=>y.id===x.id)+1)+'/'+inUnit.length+(conceptRead(x.id)?', 읽음':''),'status'));
 if(u.subject==='정보보호론')body.append(gichulNote());
 // 요약(v501, 사용자 2026-12-08 "너무 상세하고마… 기초개념 블록을 요약으로 바꾸자. 기출에 나오는거 위주로"): 상자 칸 summaries[파트 id 또는 'rest:<단원>']가 있으면
 // 그 요약을 맨 위에 펼치고, 외울 것, 이 장 들어가기, 차근차근 설명, 기존 줄은 모두 닫아 '자세한 설명'으로 둔다(지우지 않음: 대입과 해설 화면은 그대로 기존 줄을 쓴다).
 const sum=box.summaries?.[x.id];
 {const first=inUnit[0]?.id===x.id,mb=mustBlock(box,{open:first&&!sum,again:!first});if(mb)body.append(mb);}
 if(sum)body.append(conceptSummary(x.title,sum));
 if(x.part&&u.parts[0]===x.part&&m.intro?.length){const s=conceptSection('이 장 들어가기',box,new Set(m.intro),'concept-intro');s.d.open=!sum;body.append(s.d);}
 const own=x.part?m.parts?.[x.id]?.own||[]:m.rest||[],also=x.part?m.parts?.[x.id]?.also||[]:[];
 const lesson=box.lessons?.[x.id];if(lesson)body.append(conceptLesson(lesson,!sum));
 const main=conceptSection(sum?'자세한 설명: '+x.title:lesson?'요약 정리: '+x.title:x.title,box,new Set(own));main.d.open=!lesson&&!sum;main.d.dataset.rule=m.box;
 if(!main.n)main.d.append(elem('p','이 파트만의 새 개념은 없어요. 아래 앞 파트에서 본 개념을 다시 확인해요.','status'));
 globalThis.StudyPrivateBook?.mount(main.d,m.box);body.append(main.d);
 if(also.length){const s=conceptSection('앞 파트에서 본 개념 '+also.length+'줄 다시 보기',box,new Set(also),'b-more concept-also');body.append(s.d);}
 conceptNav(x,body);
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
function conceptNav(x,body){
 const u=x.unit,xs=conceptItems(u.subject),i=xs.findIndex(y=>y.id===x.id),nav=elem('div',undefined,'concept-nav'),prev=xs[i-1],next=xs[i+1],done=conceptRead(x.id);
 const to=y=>{conceptVisit(y.id);basicsPart=y.id;go('basics',u.subject,true);};
 if(prev)nav.append(btn('← 이전: '+prev.title,()=>to(prev),'secondary concept-prev'));
 nav.append(btn(done?'읽음 ✓':'읽음',()=>{conceptMark(x.id,!conceptRead(x.id));render();},'secondary concept-read'+(done?' is-read':'')));
 nav.append(next?btn('다음: '+next.title+' →',()=>to(next),'primary concept-go'):btn('목록으로',()=>go('concepts',u.subject,true),'primary concept-go'));
 body.append(nav);
 if(x.part)body.append(btn('이 파트 문제 풀기',()=>openScope({subject:u.subject,topic:'',round:'part-'+x.id},false,x.id),'basics-solve'));
}
// 파트 하나의 기초 개념만 모은 화면(시험 직전 외우기용). 뒤로 가면 파트별 상태로 돌아가고, 아래에서 그 파트를 바로 풀 수 있다.
let basicsPart='',basicsFrom='parts';
// 들어온 곳(basicsFrom): 기초 개념 공부 목록이면 상자째 과목도 읽기 차례(앞 파트 상자 접기, 넘기기)로, 파트별 상태면 전처럼 상자를 모두 펼친다.
function openBasics(partId){basicsPart=partId;basicsFrom=view==='concepts'?'concepts':'parts';if(basicsFrom==='concepts')conceptVisit(partId);else basicsSeat(partId);go('basics',viewSubject);}
function renderBasics(){
 const body=$('#basicsBody');body.replaceChildren();
 const cx=conceptItem(basicsPart),cm=cx&&conceptUnitMap(cx.unit.id);
 if(cm){const names=Content.needBoxes([cm.box]);if(!Content.ready(names)){$('#basicsTitle').textContent='기초 개념: '+cx.title;renderContentLoad(body,'',names,null);return;}renderConceptPart(cx,body);timerShow('b:'+basicsPart,basicsLimit(body));return;}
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
// Explanation page after grading: result first, explanation folded (opening it earns +1 minute), skippable.
function renderFeedback(root,card,quiz,lesson,label,after){
 const f=data.quizFeedback,reviewId=feedbackReviewId(f),correct=quiz.type==='text'?quiz.answers.join(' / '):quiz.choices[quiz.correctIndex];
 root.append(elem('p','채점 결과와 해설','eyebrow'));
 const banner=elem('div',undefined,'result-banner result-'+f.result);
 banner.append(elem('strong',f.result==='correct'?'정답입니다':f.result==='unsure'?'정답이에요. 설명을 보고 풀어서 내일 다시 연습해요':'틀렸어요'));
 if(f.result==='wrong')banner.append(quiz.marks&&quiz.choices[f.selectedIndex]!==undefined?markedLine('내 답: ',quiz,f.selectedIndex):elem('p','내 답: '+(quiz.type==='text'?f.userAnswer:quiz.choices[f.selectedIndex]??'')));
 banner.append(quiz.marks?markedLine('정답: ',quiz,quiz.correctIndex):elem('p','정답: '+correct));root.append(banner);{const award=xpAwardNode(reviewId);if(award)root.append(award);}
 const guessBtn=btn('찍었음',()=>{if(toggleGuess(card.id))paintGuess();},'secondary guess-toggle');guessBtn.id='guessToggle';function paintGuess(){guessBtn.setAttribute('aria-pressed',String(!!data.guessMarks?.find(r=>r.cardId===card.id)?.guess));const ids=wrongOrGuessedIds(),n=data.cards.filter(c=>isPlayable(c)&&inCurrent(c)&&ids.has(c.id)).length;$('#paperWrongLabel').hidden=!n;$('#paperWrongCount').textContent=n?'('+n+'문제)':'';}paintGuess();root.append(guessBtn);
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
 const dueCard=data.cards.find(c=>c.id===card.id);
 root.append(elem('p','풀이 완료: 환산 시간 +1분','study-credit-award'),elem('small','다음 복습: '+dueCard.due,'next-review'));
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
 const sequential=sequentialScope(scopeOf());
 // 회차에서는 대기열이 아니라 "지금 차례인 문항인가"만 본다.
 const pr=!sequential&&queueMode()==='parts'?partRound(scopeOf(),data.cards.filter(inCurrent)):null;
 if(sequential){const all=catalogOrder(data.cards.filter(inCurrent)),wrongIds=paperWrongOnly?wrongOrGuessedIds():null,list=wrongIds?all.filter(c=>wrongIds.has(c.id)):all;if(list[paperIndex(scopeOf(),list)]?.id!==id){stale();return;}}
 // 파트별 점검: 지금 파트에서 낸 그 문제의 답만 받는다.
 else if(pr){if(pr.card?.id!==id){stale();return;}}
 // 같은 개념 간격으로 기다리던 문제는 화면이 앞당겨 보여 줄 수 있다. 그사이 다른 문제의 간격이 먼저 끝나도 보여 준 문제의 답은 받는다.
 // v247: 쌍둥이만 남아 그대로 내던 문제(ReviewPolicy.skipTwins — "남는 것이 쌍둥이뿐이면 그대로")가 화면에 있는 동안 다른 문제가 풀 차례가 되면
 // (앞서 틀린 문제의 5분 대기가 끝나는 순간 등) 화면의 문제는 대기열에서 다시 빠진다. 그때 누른 답이 '풀 차례가 바뀌어…'로 버려졌다(틀렸던 문제가 다시 나오는 순간 누름이 먹지 않던 일).
 // 보여 준 문제의 답은 받는다: 그 문제 하나만으로 대기열을 만들어도 풀 수 있는 문제이면 된다(다른 기기에서 이미 풀려 풀 차례가 아니게 된 문제는 지금처럼 다시 그린다).
 else{const pool=data.cards.filter(inCurrent),sc=scopeOf(),has=q=>q.ready.some(c=>c.id===id)||q.waiting.some(w=>w.card.id===id);if(!has(reviewQueue(pool,rangedScope(sc),sc.subject))&&!has(reviewQueue(pool.filter(c=>c.id===id),rangedScope(sc),sc.subject))){stale();return;}}
 if(quiz.type==='text'&&!String(input).trim()){notify('답을 입력한 다음 채점해 주세요.');return;}
 if(quiz.type==='choice'&&(!Number.isInteger(input)||input<0||input>=quiz.choices.length))return;
 const correct=quiz.type==='text'?Practice.grade(quiz,input):input===quiz.correctIndex;
 const next=structuredClone(data),c=next.cards.find(c=>c.id===id),result=correct?(active.assisted?'unsure':'correct'):'wrong';
 delete c.pendingAttempt;c.pendingAttempt=ReviewLearning.begin(c,data.history,result==='correct'?'remember':result==='unsure'?'partial':'none');
 // 같은 날 한 회차를 몰아서 풀어도 간격이 부풀지 않도록 드릴과 같은 assess 래퍼를 그대로 쓴다.
 const assessed=sequential?ReviewLearning.assessRepeat(c,data.history,result):ReviewLearning.assess(c,data.history,result);if(result==='unsure')delete assessed.card.retryAt;
 next.cards[next.cards.findIndex(c=>c.id===id)]=assessed.card;
 if(!quiz.exerciseId)quiz.exerciseId=id+'-'+Practice.fingerprint(JSON.stringify([quiz.type,quiz.question,quiz.answers||quiz.choices[quiz.correctIndex]]));
 let detail;try{detail=ReviewRecord.create(c,quiz,input,PRACTICE_BANK[id],ReviewPolicy.concept(id),active.assisted);}catch{notify('답안이나 문제 정보를 저장할 수 없어요. 입력 길이를 확인해 주세요.');return;}
 const reviewId=crypto.randomUUID();next.history.push({id:reviewId,...assessed.entry,mode:'quiz',detail});
 if(next.practiceDrafts)delete next.practiceDrafts[id];
 next.quizFeedback={cardId:id,reviewId,selectedIndex:quiz.type==='choice'?input:-1,userAnswer:quiz.type==='text'?String(input):'',result,exercise:quiz};
 delete next.activePractice;notify('');if(commit(next)){if(sequential)paperAdvance();sessionDirty=true;render();window.scrollTo(0,0);}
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
$('#paperWrong').onchange=e=>{paperWrongOnly=e.target.checked;paperCursor=null;render();paperRestart();render();window.scrollTo(0,0);};
$('#includeMastered').onchange=e=>{const next=structuredClone(data);if(e.target.checked)next.includeMastered=true;else delete next.includeMastered;delete next.quizFeedback;delete next.activePractice;if(commit(next)){notify(e.target.checked?'이 범위의 외운 문제도 복습일이 되면 나와요.':'외운 문제는 이 범위에서 빼요.');render();}};
$('#moreLecture').onchange=e=>{const lecture=moreScope(scopeOf());if(lecture)setLectureOpen(lecture,e.target.checked);else render();};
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
setInterval(()=>{if(view==='quiz'&&!document.hidden&&!$('#card .question')&&reviewQueue(data.cards.filter(inCurrent),rangedScope(scopeOf()),scopeOf().subject).ready.length)render();},15000);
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
