const historyVm=(source,...args)=>vm.runInContext(source.replace("const HIDDEN_SUBJECTS=new Set(['한국사']);","const HIDDEN_SUBJECTS=new Set();"),...args);
// History regression coverage runs with HIDDEN_SUBJECTS empty; default hiding is checked in hide-history.test.cjs.
// app.js를 가짜 DOM 위에서 실제로 돌려, 화면, 기록, 복습 일정이 어떻게 맞물리는지 확인한다.
// 문제 하나가 카드 하나다. v502부터 범위 안의 핵심 문제 중 한 번도 안 푼 문제만 번호 순서로 낸다(기출 회차는 원문 순서). 푼 문제는 다시 나오지 않는다.
// 건너뛰기, 이전, 번호 고르기로 자리만 옮긴다. 화면의 모든 수는 "문제" 한 단위다.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function el(tag='div'){
 const node={tag,children:[],attrs:{},dataset:{},classes:new Set(),_text:'',hidden:false,disabled:false,open:false,
  get ownerDocument(){return doc;},
  get textContent(){return node._text;},set textContent(v){node._text=String(v);node.children=[];},
  append(...k){node.children.push(...k);},replaceChildren(...k){node.children=k;},
  classList:{add:c=>node.classes.add(c),remove:c=>node.classes.delete(c),toggle:(c,on)=>on?node.classes.add(c):node.classes.delete(c),contains:c=>node.classes.has(c)},
  setAttribute(k,v){node.attrs[k]=v;},getAttribute(k){return node.attrs[k];},focus(){},setSelectionRange(){},addEventListener(){},
  querySelector(sel){return sel==='summary'?el('summary'):null;},querySelectorAll(){return [];},
  get all(){const out=[];(function walk(n){for(const c of n.children){out.push(c);walk(c);}})(node);return out;}};
 return node;
}
const nodes=new Map(),store=new Map();
const doc={createElement:tag=>el(tag),createTextNode(t){const n=el('#text');n._text=String(t);return n;},body:el('body'),activeElement:null,
 querySelector(sel){if(!nodes.has(sel))nodes.set(sel,el(sel));return nodes.get(sel);},querySelectorAll(){return [];},addEventListener(){}};
const ctx={document:doc,console,
 localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},
 crypto:{randomUUID:()=>'id-'+(store.size+Math.random()).toString(16).replace('.','-')},
 history:{state:{depth:0},pushState(s){this.state=s;},replaceState(s){this.state=s;}},
 navigator:{},setInterval:()=>1,clearInterval(){},clearTimeout(){},structuredClone,addEventListener(){},dispatchEvent(){},scrollTo(){},
 Date,JSON,Math,Set,Map,Number,String,Object,Array,Error,RegExp,Intl,Promise,Event:class{constructor(t){this.type=t;}}};
ctx.window=ctx;ctx.self=ctx;
vm.createContext(ctx);
// 기출 회차 파일은 앱이 필요할 때 fetch로 받는다. 가짜 fetch는 저장소의 gichul/<id>.json을 돌려주고, 받은 주소를 모두 남긴다.
const fetched=[];let failNextFetch=false;
ctx.fetch=url=>{fetched.push(url);if(failNextFetch){failNextFetch=false;return Promise.resolve({ok:false,status:503,json:()=>Promise.reject(Error('no body'))});}
 const m=/^gichul\/([a-z0-9-]+)\.json$/.exec(url);if(!m)return Promise.reject(Error('unexpected fetch '+url));
 return Promise.resolve({ok:true,status:200,json:()=>Promise.resolve(require('./gichul-files.cjs').read(m[1]))});};
const flush=()=>new Promise(r=>setImmediate(r));
function checkFeedback(id){
 const root=nodes.get('#card'),has=(n,c)=>n.classes.has(c)||String(n.className||'').split(' ').includes(c);
 const summaries=root.children.filter(n=>n.tag==='details').map(n=>n.children[0]._text);
 for(const name of ['해설 보기','문제 다시 보기'])assert.equal(summaries.filter(s=>s===name).length,1,id+' '+name);
 assert.ok(!root.all.some(n=>has(n,'b-must')||has(n,'basics')||has(n,'concept-open')),id+' 채점 화면에 단원 자료가 없어야 한다');
 assert.ok(!summaries.some(s=>/반드시 외울 것|기초 개념|규칙과 비교 예문/.test(s)),id+' 중복 펼침 없음');
 assert.equal(root.children.filter(n=>n.id==='nextQuestion').length,1,id+' 다음 문제');
}
for(const f of ['scheduler.js','learning.js','core-review-pack.js','quiz-options.js','hanneung-data.js','hanneung-explanations.js','hanneung.js','gichul-index.js','gichul.js','practice-bank.js','practice.js','word-order.js','content-corrections.js','review-record.js','review-policy.js','sync-core.js','study-credit.js','xp.js','score.js','study-review-catalog.js','hanneung-topics.js','topics.js','parts.js','concept-map.js','part-check.js','memorize.js','basics.js','core-units.js','gichul-hits.js','content-store.js','app.js'])
 historyVm(fs.readFileSync(__dirname+'/'+f,'utf8'),ctx,{filename:f});
const run=code=>historyVm(code,ctx);
// 시작할 때는 회차 파일을 하나도 받지 않는다. 그래도 카드, 과목 문항 수는 색인으로 모든 기출 문항을 센다.
assert.deepEqual(fetched,[],'앱을 열 때 기출 회차 파일을 받지 않는다');
const indexedComputer=run("Gichul.forSubject('컴퓨터일반').reduce((n,p)=>n+p.numbers.length,0)");
assert.equal(run("questionCount(data.cards.filter(c=>isPlayable(c)&&c.subject==='컴퓨터일반'))"),indexedComputer+/*COMQ-VISIBLE*/512/*END-COMQ-VISIBLE*/,'받지 않은 회차의 문항도 과목 문항 수에 들어간다(+ 보이는 자체 제작 문제)');
assert.equal(run("Object.keys(QUIZ_OPTIONS).filter(id=>id.startsWith('gichul-')).length"),0,'받기 전에는 기출 보기가 없다');
const screen=()=>nodes.get('#card').all.map(n=>n._text).filter(Boolean).join(' | ');
// 채점 뒤 해설 화면에서 "다음 문제"를 누른 것과 같다.
const next=()=>run("(()=>{const s=structuredClone(data);delete s.quizFeedback;delete s.activePractice;commit(s);render();})()");
const answerCurrent=wrong=>{
 const quiz=run('data.activePractice.exercise'),id=run('data.activePractice.cardId');
 const input=quiz.type==='choice'?(wrong?(quiz.correctIndex+1)%quiz.choices.length:quiz.correctIndex):(wrong?'zzz not the answer':quiz.answers[0]);
 run('answerPractice('+JSON.stringify(id)+','+JSON.stringify(input)+')');
 assert.equal(run('data.quizFeedback.result'),wrong?'wrong':'correct','채점 결과가 의도와 다르다');
 next();
};

// v502(사용자 2026-12-09 "핵심 문제만"): 핵심 밖 문제는 접혀 있고 펴는 길이 없다(v386 '모두 보이기' 검사는 지웠다).
assert.ok(run("data.cards.filter(playableRaw).length")>run("data.cards.filter(isPlayable).length"),'핵심 밖 문제는 접혀 있다');
assert.equal(run("typeof setLectureOpen"),'undefined','v502: 더 풀기(setLectureOpen)는 지웠다');
assert.equal(run("openLectureSet().size"),0,'v502: 펼친 강은 늘 없다');
// 1) 번호 순서: 영어 Day 1 범위를 1번부터 끝까지 푼다(전부 맞힌다).
run("openScope({subject:'영어',topic:'Day 1'})");
const total=run("questionCount(data.cards.filter(c=>isPlayable(c)&&inCurrent(c)))");
const cardCount=run("data.cards.filter(c=>isPlayable(c)&&inCurrent(c)).length");
assert.equal(total,20,'Day 1 범위는 핵심 20문제(v502)');
assert.equal(cardCount,total,'문제 하나가 카드 하나: 카드 '+cardCount+'장, 문제 '+total+'개');
const countNow=()=>run("countLine(data.cards.filter(c=>isPlayable(c)&&inCurrent(c)))");
assert.equal(countNow(),'안 푼 핵심 문제 20/20','처음에는 20문제가 모두 안 푼 문제');
assert.equal(nodes.get('#orderStatus')._text,'1/20 (안 푼 문제만, 번호 순서)','진행 줄: 번호 순서의 1번');
const day1Order=Array.from(run("catalogOrder(data.cards.filter(c=>isPlayable(c)&&inCurrent(c))).map(c=>c.id)"));
const points=run("new Set(data.cards.filter(c=>isPlayable(c)&&inCurrent(c)).map(c=>ReviewPolicy.concept(c.id))).size");
assert.equal(points,20,'Day 1 핵심 문제의 문법 포인트 20개');
let normal=0;const day1Served=[];while(run('data.activePractice')&&normal<total){day1Served.push(run('data.activePractice.cardId'));answerCurrent(false);normal++;}
// v56까지는 카드 12장이 129문항을 돌려 내서 8문제 만에 막혔다. v386부터는 같은 개념 간격도 없이 번호 순서 그대로 60문제가 이어서 나온다.
assert.equal(normal,total,'번호 순서로 20문제가 막힘 없이 모두 나온다 ('+normal+'문제)');
assert.deepEqual(day1Served,day1Order,'Day 1은 번호 순서 그대로 한 번씩');
assert.equal(countNow(),'안 푼 핵심 문제 0/20','다 풀면 안 푼 문제 0');
assert.ok(screen().includes('이 범위 문제를 모두 풀었어요'),'끝까지 푼 범위 화면: '+screen().slice(0,60));
assert.ok(!/비슷한 내용은 잠시 뒤/.test(screen()),'같은 개념 간격 때문에 막힌 화면이 뜨지 않는다: '+screen().slice(0,60));
assert.ok(!nodes.get('#retryStatus')._text.includes('같은 개념의 문제'),'같은 개념 대기 안내가 남지 않는다: '+nodes.get('#retryStatus')._text);
// 첫 화면, 과목, 범위, 진행상황의 수도 같은 단위("문제")다. 어느 화면에도 "문항", "카드"라는 말이 나오지 않는다.
{
 const texts=sel=>[nodes.get(sel)._text,...nodes.get(sel).all.map(n=>n._text)].filter(Boolean).join(' | ');
 const menuDetail=(sel,title)=>{const b=nodes.get(sel).all.find(n=>n.tag==='button'&&n.children[0]?._text===title);return b?.children[1]?._text;};
 const en="data.cards.filter(c=>isPlayable(c)&&c.subject==='영어')";
 const enTotal=run('questionCount('+en+')'),enLine='안 푼 핵심 문제 '+(enTotal-20)+'/'+enTotal;
 run("go('home')");assert.equal(menuDetail('#subjectList','영어'),enLine,'첫 화면 과목 줄');
 run("go('subject','영어')");assert.equal(nodes.get('#subjectSummary')._text,enLine+', 오늘 푼 문제 20개','과목 화면 요약(오늘 푼 문제는 서로 다른 문제 수)');
 run("go('range','영어')");assert.equal(menuDetail('#rangeList','Day 1 문장의 구조와 동사 유형'),'1회독 완료, 다시 풀기, 첫 시도 20/20, 정답 20','범위 줄(v502 핵심 20문제만)');
 // 영어 범위 화면의 '학습 진도'는 Day 순서대로 나온다: Day 1 바로 다음이 Day 2이고, Day 2는 아직 풀지 않은 60문제다.
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text),d1=rows.indexOf('Day 1 문장의 구조와 동사 유형'),d2=rows.indexOf('Day 2 동사의 형태, 명사, 일치');
  assert.ok(d1>=0&&d2===d1+1,'학습 진도는 Day 1 다음에 Day 2: '+rows.slice(0,4).join(' / '));
  assert.equal(menuDetail('#rangeList','Day 2 동사의 형태, 명사, 일치'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 2 범위 줄');}
 // Day 3은 Day 2 바로 다음에 나오고, 아직 풀지 않은 178문제다.
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text),d2=rows.indexOf('Day 2 동사의 형태, 명사, 일치'),d3=rows.indexOf('Day 3 분사, 준동사, 관사와 도치');
  assert.ok(d2>=0&&d3===d2+1,'학습 진도는 Day 2 다음에 Day 3: '+rows.slice(0,5).join(' / '));
  assert.equal(menuDetail('#rangeList','Day 3 분사, 준동사, 관사와 도치'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 3 범위 줄');}
 // Day 4는 Day 3 바로 다음에 나오고, 아직 풀지 않은 152문제다.
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text),d3=rows.indexOf('Day 3 분사, 준동사, 관사와 도치'),d4=rows.indexOf('Day 4 형용사, 부사와 비교 구문');
  assert.ok(d3>=0&&d4===d3+1,'학습 진도는 Day 3 다음에 Day 4: '+rows.slice(0,6).join(' / '));
  assert.equal(menuDetail('#rangeList','Day 4 형용사, 부사와 비교 구문'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 4 범위 줄');}
 // Day 5는 Day 4 바로 다음에 나오고, 아직 풀지 않은 196문제다.
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text),d4=rows.indexOf('Day 4 형용사, 부사와 비교 구문'),d5=rows.indexOf('Day 5 접속사, 관계사, 가정법과 도치');
  assert.ok(d4>=0&&d5===d4+1,'학습 진도는 Day 4 다음에 Day 5: '+rows.slice(0,7).join(' / '));
  assert.equal(menuDetail('#rangeList','Day 5 접속사, 관계사, 가정법과 도치'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 5 범위 줄');}
 // Day 6, 7(v151)은 Day 5 바로 다음에 차례로 나오고, 아직 풀지 않은 220, 240문제다.
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text),d5=rows.indexOf('Day 5 접속사, 관계사, 가정법과 도치'),d6=rows.indexOf('Day 6 무작위 문법 포인트 찾기 훈련'),d7=rows.indexOf('Day 7 무작위 문법 포인트 찾기 훈련');
  assert.ok(d5>=0&&d6===d5+1&&d7===d6+1,'학습 진도는 Day 5 다음에 Day 6, 7: '+rows.slice(0,9).join(' / '));
  assert.equal(menuDetail('#rangeList','Day 6 무작위 문법 포인트 찾기 훈련'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 6 범위 줄');assert.equal(menuDetail('#rangeList','Day 7 무작위 문법 포인트 찾기 훈련'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 7 범위 줄');}
 // Day 8, 9, 10(v204)은 Day 7 바로 다음, 89, 88, 86문제(v386부터 접지 않아 전체 수가 보인다).
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text),d7=rows.indexOf('Day 7 무작위 문법 포인트 찾기 훈련');
  assert.deepEqual(rows.slice(d7+1,d7+4),["Day 8 무작위 문법 포인트 찾기 훈련","Day 9 무작위 문법 포인트 찾기 훈련","Day 10 무작위 문법 포인트 찾기 훈련"],'Day 7 다음에 Day 8, 9, 10');
  for(const n of ["Day 8 무작위 문법 포인트 찾기 훈련","Day 9 무작위 문법 포인트 찾기 훈련","Day 10 무작위 문법 포인트 찾기 훈련"]){const k=20;assert.equal(menuDetail('#rangeList',n),'안 푼 핵심 문제 '+k+'/'+k+', 첫 시도 0/'+k,n+' 범위 줄');}}
 // Day 11(WEEK 03 실전문제 연습, 2026-10-07): Day 10 바로 다음, 83문제(v386부터 접지 않아 전체 수가 보인다).
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text);assert.equal(rows.indexOf('Day 11 실전문제 연습'),rows.indexOf('Day 10 무작위 문법 포인트 찾기 훈련')+1,'Day 10 다음에 Day 11');
  assert.equal(menuDetail('#rangeList','Day 11 실전문제 연습'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 11 범위 줄');}
 // Day 12(WEEK 03 실전문제 연습, 2026-10-07): Day 11 바로 다음, 83문제(v386부터 접지 않아 전체 수가 보인다).
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text);assert.equal(rows.indexOf('Day 12 실전문제 연습'),rows.indexOf('Day 11 실전문제 연습')+1,'Day 11 다음에 Day 12');
  assert.equal(menuDetail('#rangeList','Day 12 실전문제 연습'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 12 범위 줄');}
 // Day 13(WEEK 03 실전문제 연습, 2026-10-07): Day 12 바로 다음, 80문제(v386부터 접지 않아 전체 수가 보인다).
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text);assert.equal(rows.indexOf('Day 13 실전문제 연습'),rows.indexOf('Day 12 실전문제 연습')+1,'Day 12 다음에 Day 13');
  assert.equal(menuDetail('#rangeList','Day 13 실전문제 연습'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 13 범위 줄');}
 // Day 14(WEEK 03 실전문제 연습, 2026-10-07): Day 13 바로 다음, 91문제(v386부터 접지 않아 전체 수가 보인다).
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text);assert.equal(rows.indexOf('Day 14 실전문제 연습'),rows.indexOf('Day 13 실전문제 연습')+1,'Day 13 다음에 Day 14');
  assert.equal(menuDetail('#rangeList','Day 14 실전문제 연습'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 14 범위 줄');}
 // Day 15(WEEK 03 실전문제 연습, 2026-10-07): Day 14 바로 다음, 93문제(v386부터 접지 않아 전체 수가 보인다).
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text);assert.equal(rows.indexOf('Day 15 실전문제 연습'),rows.indexOf('Day 14 실전문제 연습')+1,'Day 14 다음에 Day 15');
  assert.equal(menuDetail('#rangeList','Day 15 실전문제 연습'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','Day 15 범위 줄');}
 // 문법 공식 훈련(v98): 마지막 Day(v115부터 Day 5, v151부터 Day 7, v204부터 Day 10) 다음에 ‘공식 훈련 새 문제 전체’ 범위, 그 아래 영역별로 접힌 공식 범위가 나온다. 공식 범위는 그 공식의 Day 문제와 새 문제를 함께 담는다.
 {const rows=nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text),d7=rows.indexOf('Day 15 실전문제 연습'),f=rows.indexOf('공식 훈련 새 문제 전체');
  assert.ok(d7>=0&&f===d7+1,'Day 15 다음에 공식 훈련');
  assert.ok(!texts('#rangeList').includes('영작 연습'));
  assert.equal(menuDetail('#rangeList','공식 훈련 새 문제 전체'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','공식 훈련 새 문제 범위 줄');
  assert.equal(rows.filter(t=>run('ENGLISH_FORMULAS.areas.flatMap(a=>a.rules.map(r=>r.title))').includes(t)).length,66,'공식 범위 66개(v502: 핵심 문제가 없는 공식 범위는 줄이 없다)');}
 run("go('progress')");assert.equal(nodes.get('#total')._text,String(run('questionCount(data.cards.filter(isPlayable))')),'진행상황의 전체 문제');
 assert.equal(nodes.get('#done')._text,'20','진행상황의 오늘 푼 문제');
 for(const sel of ['#subjectList','#subjectSummary','#rangeList','#subjectStats','#card','#retryStatus'])assert.ok(!/문항|카드/.test(texts(sel)),sel+'에 문항/카드라는 말이 보인다: '+texts(sel).slice(0,120));
 run("go('quiz')");
}
{
 const before=run('JSON.stringify(data.history)');
 nodes.get('#card').all.find(n=>n.tag==='button'&&n._text==='Day 1 다시 풀기').onclick();
 assert.equal(run('data.activePractice.cardId'),day1Order[0]);
 assert.equal(nodes.get('#orderStatus')._text,'2회독, 1/20');
 answerCurrent(true);
 run("dayStart=null;openScope({subject:'영어',topic:'Day 1'})");
 assert.equal(run('data.activePractice.cardId'),day1Order[1]);
 assert.equal(run('JSON.stringify(data.history.slice(0,-1))'),before);
 assert.equal(nodes.get('#orderStatus')._text,'2회독, 2/20');
 run("go('subject','영어')");
 assert.match(nodes.get('#memorizeHint')._text,/^1개 목록/);
 run("go('memorize','english-writing-day1')");
 assert.equal(run("viewSubject"),'과목:영어');
 assert.ok(!nodes.get('#memorizeBody').all.some(n=>n._text?.includes('영작 연습')));
}
// 영어 파트도 완주 후 다시 풀고, 이번 회독의 마지막 답 뒤에만 다음 개념으로 간다.
{
 ctx.partReviewSaved=run('structuredClone({data,dayStart,paperCursor,view,viewSubject,conceptSolve})');
 try{
  const scope={subject:'영어',topic:'',round:'part-en1-3'},open=()=>run('openScope('+JSON.stringify(scope)+')');
  const button=text=>nodes.get('#card').all.find(n=>n.tag==='button'&&n._text===text);
  const conceptButtons=()=>nodes.get('#card').all.filter(n=>String(n.className||'').split(' ').includes('concept-after'));
  const answer=()=>{const q=run('data.activePractice.exercise');run('answerPractice(data.activePractice.cardId,'+JSON.stringify(q.type==='choice'?q.correctIndex:q.answers[0])+')');};
  open();
  const ids=Array.from(run('catalogOrder(data.cards.filter(c=>isPlayable(c)&&inCurrent(c))).map(c=>c.id)'));
  assert.ok(ids.length>1,'영어 준동사 파트에는 여러 문제가 있다');
  for(let i=0;i<ids.length&&run('!!data.activePractice');i++)answerCurrent(false);
  assert.ok(!run('data.activePractice'),'영어 파트의 첫 회독을 마쳤다');
  assert.ok(button('이 파트 다시 풀기'),'다 푼 영어 파트에 다시 풀기 단추가 있다');
  assert.ok(screen().includes(run('scopeLabel(scopeOf())')+' 1회독 완료.'),'완료 안내는 파트 이름을 쓴다');
  const before=run('JSON.stringify(data.history)'),beforeCount=run('data.history.length'),first=run('JSON.stringify(firstPass(new Set('+JSON.stringify(ids)+')))');
  run("conceptOpen(conceptItem('en1-3'))");
  nodes.get('#basicsBody').all.find(n=>String(n.className||'').split(' ').includes('basics-solve')).onclick();
  assert.ok(button('이 파트 다시 풀기'),'기초 개념에서 연 완료 파트에도 다시 풀기가 있다');
  button('이 파트 다시 풀기').onclick();
  assert.equal(run('data.activePractice.cardId'),ids[0],'다시 풀기는 그 파트 첫 문제부터');
  assert.equal(nodes.get('#orderStatus')._text,'2회독, 1/'+ids.length);
  run("openScope({subject:'영어',topic:'',round:'part-en1-2'})");
  assert.ok(!run('data.activePractice'),'다른 파트에 시작 선택이 섞이지 않는다');
  open();
  assert.equal(run('data.activePractice.cardId'),ids[0],'원래 파트의 시작 선택은 유지된다');
  answer();
  assert.equal(conceptButtons().length,0,'2회독 첫 답 뒤에는 다음 개념으로가 없다');
  run('keyAct.enter()');
  assert.equal(run('view'),'quiz','첫 답 뒤 Enter는 풀이 화면에 남는다');
  assert.equal(run('data.activePractice.cardId'),ids[1],'첫 답 뒤 Enter는 둘째 문제로');
  run('dayStart=null');open();
  assert.equal(run('data.activePractice.cardId'),ids[1],'파트를 다시 열면 풀이 기록으로 둘째 문제부터 이어진다');
  assert.equal(nodes.get('#orderStatus')._text,'2회독, 2/'+ids.length);
  for(let i=1;i<ids.length;i++){
   assert.equal(run('data.activePractice.cardId'),ids[i],'이번 회독도 파트 순서대로');
   answer();
   assert.equal(conceptButtons().length,i===ids.length-1?1:0,'이번 회독의 마지막 답 뒤에만 다음 개념으로');
   if(i<ids.length-1)next();
  }
  assert.equal(run('JSON.stringify(data.history.slice(0,'+beforeCount+'))'),before,'다시 풀어도 이전 풀이 기록은 바뀌지 않는다');
  assert.equal(run('data.history.length'),beforeCount+ids.length,'이번 회독의 답만 기록에 더한다');
  assert.equal(run('JSON.stringify(firstPass(new Set('+JSON.stringify(ids)+')))'),first,'첫 시도 점수도 그대로');
  next();
  assert.ok(!run('data.activePractice'),'2회독을 마치면 다음 회독을 자동으로 시작하지 않는다');
  assert.ok(button('이 파트 다시 풀기'),'2회독 완료 뒤에도 다시 풀 수 있다');
  const other=run("conceptItems('정보보호론').find(x=>x.part&&data.cards.filter(c=>isPlayable(c)&&inScope(c,{subject:'정보보호론',round:'part-'+x.id})).length>=2)");
  assert.ok(other,'다른 과목의 파트도 확인한다');
  run('openScope('+JSON.stringify({subject:'정보보호론',topic:'',round:'part-'+other.id})+')');
  const otherTotal=run('data.cards.filter(c=>isPlayable(c)&&inCurrent(c)).length');
  for(let i=0;i<otherTotal&&run('!!data.activePractice');i++)answerCurrent(false);
  assert.ok(screen().includes('푼 문제는 다시 나오지 않아요'),'다른 과목의 완료 안내는 그대로');
  assert.ok(!button('이 파트 다시 풀기'),'다른 과목의 다 푼 파트에는 다시 풀기가 없다');
 }finally{
  run('commit(partReviewSaved.data);dayStart=partReviewSaved.dayStart;paperCursor=partReviewSaved.paperCursor;conceptSolve=partReviewSaved.conceptSolve;syncMemorizeShown();go(partReviewSaved.view,partReviewSaved.viewSubject);delete globalThis.partReviewSaved;');
 }
}
// 5) 기출 회차는 앱이 문제를 고르지 않는다 — 켜야 하는 모드가 아니라 회차의 기본 동작이다.
//    복습 일정, 재시도 대기, 형제 간격 어느 것도 회차 안에서는 걸리지 않고,
//    1번부터 마지막 번호까지 원문 순서 그대로 나온 뒤 멈춘다.
(async()=>{
const paperId=run("Gichul.forSubject('컴퓨터일반')[0].id");
const openPaper=()=>run("openScope({subject:'컴퓨터일반',round:'paper-"+paperId+"'})");
openPaper();
// 처음 여는 회차: 그 회차 파일 하나만 받는다. 받는 동안에는 문제 대신 안내가 나오고 답을 받지 않는다.
assert.ok(screen().includes('기출 문제를 불러오는 중입니다'),'회차 파일을 받는 동안의 화면: '+screen().slice(0,60));
assert.deepEqual(fetched,['gichul/'+paperId+'.json'],'회차를 열면 그 회차 파일 하나만 받는다');
assert.ok(!run('data.activePractice'),'받기 전에는 풀이 중인 문항이 없다');
await flush();
assert.equal(run("Gichul.state("+JSON.stringify(paperId)+")"),'ready');
assert.equal(run("Object.keys(QUIZ_OPTIONS).filter(id=>id.startsWith('gichul-'+"+JSON.stringify(paperId)+"+'-')).length"),run("Gichul.paper("+JSON.stringify(paperId)+").numbers.length"),'받은 회차의 보기가 모두 채워진다');
assert.deepEqual(Array.from(run("Gichul.papers.filter(p=>p.questions).map(p=>p.id)")),[paperId],'다른 회차는 받지 않았다');
const paperOrder=Array.from(run("catalogOrder(data.cards.filter(c=>isPlayable(c)&&inCurrent(c))).map(c=>c.id)"));
assert.equal(paperOrder.length,20,'2026 지방직 9급 컴퓨터일반 수록 문항 수(2026-10-16 표 문제 16번을 실어 20)');
assert.deepEqual(paperOrder,[...paperOrder].sort(),'회차 순서는 원문 문항 번호 순이다');
assert.equal(nodes.get('#retryStatus')._text,'','회차에서는 재시도, 형제 대기 안내가 뜨지 않는다');
assert.equal(nodes.get('#orderStatus')._text,'1/20 (안 푼 문제만, 원문 순서)');
const firstQuiz=run('data.activePractice.exercise');
assert.equal(firstQuiz.fixedOrder,true,'공식 보기는 순서를 섞지 않는다');
assert.deepEqual(Array.from(firstQuiz.choices),Array.from(run("QUIZ_OPTIONS["+JSON.stringify(paperOrder[0])+"].choices")),'보기는 원문 그대로 나온다');
assert.ok(Array.from(firstQuiz.choices).every((c,i)=>c.startsWith(['①','②','③','④'][i])),'보기는 원문 번호를 달고 있다');
// 한 번에 끝까지: 5분 재시도 대기도 순서를 막지 못한다.
const paperServed=[];
while(run('data.activePractice')&&paperServed.length<40){paperServed.push(run('data.activePractice.cardId'));answerCurrent(paperServed.length%4===0);}
assert.deepEqual(paperServed,paperOrder,'1번부터 마지막 번호까지 한 번씩, 원문 순서 그대로');
assert.ok(screen().includes('이 회차를 모두 풀었어요'),'회차 끝 화면: '+screen().slice(0,60));
// v502(사용자 2026-12-09 "문제 풀엇던거는 다시 안나오게"): 다 푼 회차를 다시 열면 문제를 내지 않고 다 풀었다고만 알린다.
openPaper();
assert.equal(fetched.length,1,'이미 받은 회차는 다시 받지 않는다');
assert.ok(!run('data.activePractice'),'다 푼 회차를 다시 열어도 푼 문제는 다시 나오지 않는다');
assert.ok(screen().includes('이 회차를 모두 풀었어요'),'다시 연 회차의 끝 화면');
// 답안은 평소와 똑같이 기록된다(약점 분석이 그대로 돌아간다).
const paperState=run('structuredClone(data)'),todayStamp=run('day()'),nextDay=run('plus(day(),1)');
const paperRows=paperState.history.filter(h=>paperOrder.includes(h.cardId));
assert.equal(paperRows.length,paperOrder.length,'한 바퀴가 평소와 같은 기록으로 남는다');
assert.ok(paperRows.every(h=>h.mode==='quiz'&&h.detail&&h.detail.exerciseId),'기록에는 평소처럼 채점 상세가 들어 있다');
assert.ok(paperRows.every(h=>h.date===todayStamp));
for(const c of paperState.cards.filter(c=>paperOrder.includes(c.id))){
 // v131: 맞히면 7일(틀리면 1일), 같은 날 두 번째 바퀴는 단계를 올리지 않는다.
 assert.ok([1,7].includes(c.interval),'같은 날 회차 반복이 간격을 늘리지 않았다: '+c.id+' → '+c.interval);
 assert.equal(c.due,run("plus(day(),"+c.interval+")"));
}
{const live=new Map(paperState.cards.map(c=>[c.id,c]));for(const c of run('ProgressSync.merge(data,[])').cards.filter(c=>paperOrder.includes(c.id)))assert.equal(c.interval,live.get(c.id).interval,'동기화 재계산도 같다: '+c.id);}

// 6) 한능검 회차도 같은 규칙이다. 점수 계산(첫 시도 공식 배점)은 그대로 남는다.
run("openScope({subject:'한국사',round:'79'})");
const roundOrder=Array.from(run("catalogOrder(data.cards.filter(c=>isPlayable(c)&&inCurrent(c))).map(c=>c.id)"));
assert.deepEqual(roundOrder,Array.from({length:50},(_,i)=>'hanneung-79-'+String(i+1).padStart(2,'0')),'한능검 79회도 1번부터 50번까지 원문 순서');
assert.equal(run('data.activePractice.cardId'),'hanneung-79-01');
// 원문 이미지가 뜬 뒤에만 답을 받는 규칙은 그대로다. 가짜 DOM에서 이미지가 준비된 상태를 만든다.
const paperImg=doc.querySelector('#card .paper-image img');paperImg.complete=true;paperImg.naturalWidth=1;
const roundServed=[];
while(run('data.activePractice')&&roundServed.length<5){roundServed.push(run('data.activePractice.cardId'));answerCurrent(roundServed.length===2);}
assert.deepEqual(roundServed,roundOrder.slice(0,5),'한능검 회차도 순서대로 나온다');
assert.equal(nodes.get('#orderStatus')._text,'1/45 (안 푼 문제만, 원문 순서)','푼 5문제는 빠지고 남은 45문제의 첫째');
const roundStats=run("Hanneung.stats(79,data.history)");
assert.equal(roundStats.answered,5,'회차 점수는 첫 시도 기준으로 그대로 계산된다');
assert.equal(roundStats.total,50);
assert.ok(roundStats.points>0&&roundStats.points<100,'맞힌 문항만큼의 공식 배점: '+roundStats.points);
run("openScope({subject:'한국사',round:'79'})");
assert.equal(run('data.activePractice.cardId'),'hanneung-79-06','풀던 회차를 다시 열면 마지막으로 푼 다음 번호부터(v274)');
assert.equal(nodes.get('#orderStatus')._text,'1/45 (안 푼 문제만, 원문 순서)');
// 다른 기기에서 처음 여는 것과 같다: 세션 위치가 없어도 푼 기록만으로 같은 자리를 찾는다.
run('paperCursor=null');run('render()');assert.equal(run('data.activePractice.cardId'),'hanneung-79-06','세션 위치 없이도 기록에서 자리를 찾는다');
// 번호 고르기, 건너뛰기, 이전: 답을 기록하지 않고 자리만 옮긴다.
{const nav=()=>nodes.get('#card').all.find(n=>n.className==='paper-nav'),rowsBefore=run('data.history.length');
 assert.ok(nav(),'회차 문제 화면에는 번호 이동 줄이 있다');
 const [prevB,pick,skipB]=nav().children;assert.equal(pick.children.length,45,'번호 고르기에도 안 푼 문제만');assert.equal(pick.children[16]._text,'22번');assert.equal(pick.value,'0');
 skipB.onclick();assert.equal(run('data.activePractice.cardId'),'hanneung-79-07','건너뛰기는 다음 번호로');
 nav().children[0].onclick();assert.equal(run('data.activePractice.cardId'),'hanneung-79-06','이전은 앞 번호로');
 {const p=nav().children[1];p.value='16';p.onchange();}assert.equal(run('data.activePractice.cardId'),'hanneung-79-22','번호를 고르면 그 번호로');
 assert.equal(nodes.get('#orderStatus')._text,'17/45 (안 푼 문제만, 원문 순서)');
 assert.equal(run('data.history.length'),rowsBefore,'자리만 옮기면 기록은 늘지 않는다');
 const img=doc.querySelector('#card .paper-image img');img.complete=true;img.naturalWidth=1;answerCurrent(true);
 assert.equal(run('data.activePractice.cardId'),'hanneung-79-23','옮긴 자리에서 풀면 그다음 번호로 이어진다');
 {const p=nav().children[1];p.value='0';p.onchange();}assert.equal(run('data.activePractice.cardId'),'hanneung-79-06','안 푼 첫 문제로 돌아갈 수 있다');
 assert.equal(nav().children[0].disabled,true,'첫 문제에서는 이전을 누를 수 없다');}
// 회차 파일을 받지 못하면(오프라인, 서버 오류) 문제 대신 다시 불러오기 버튼을 보여 주고, 누르면 다시 받는다.
const englishPaper=run("Gichul.forSubject('영어')[0].id");
failNextFetch=true;
run("openScope({subject:'영어',round:'paper-"+englishPaper+"'})");
await flush();
assert.equal(run("Gichul.state("+JSON.stringify(englishPaper)+")"),'error');
assert.ok(screen().includes('기출 문제를 불러오지 못했어요'),'받기 실패 화면: '+screen().slice(0,60));
const retry=nodes.get('#card').all.find(n=>n._text==='다시 불러오기');
assert.ok(retry&&typeof retry.onclick==='function','다시 불러오기 버튼이 있다');
retry.onclick();
assert.ok(screen().includes('기출 문제를 불러오는 중입니다'));
await flush();
assert.equal(run("Gichul.state("+JSON.stringify(englishPaper)+")"),'ready');
assert.equal(run('data.activePractice.cardId'),'gichul-'+englishPaper+'-'+String(run("Gichul.paper("+JSON.stringify(englishPaper)+").numbers[0]")).padStart(2,'0'),'다시 받은 뒤 1번 문항부터 나온다');
assert.equal(fetched.filter(u=>u.includes(englishPaper)).length,2,'실패한 회차만 한 번 더 받았다');
// 전공 파트의 정답과 오답 모두 간결한 채점 화면을 쓴다.
for(const [SUBJ,PRE] of [['정보보호론','sec'],['컴퓨터일반','com']]){const units=run("STUDY_PARTS.unitsFor('"+SUBJ+"').length");
 if(units){const pid=run("STUDY_PARTS.unitsFor('"+SUBJ+"')[0].parts[0].id");
  run("openScope({subject:'"+SUBJ+"',topic:'',round:'part-"+pid+"'})");
  for(const wrong of [true,false]){
   for(let i=0;i<5&&!run('data.activePractice');i++)await flush();
   const id=run('data.activePractice.cardId'),quiz=run('data.activePractice.exercise');
   assert.equal(run('STUDY_PARTS.partOf('+JSON.stringify(id)+')'),pid,'파트 범위의 기출: '+id);
   assert.ok(run('BASICS.forQuestion('+JSON.stringify(id)+')?.box===\''+PRE+'-\'+'+JSON.stringify(pid)),'기출의 상자 = 그 파트 상자: '+id);
   run('answerPractice('+JSON.stringify(id)+','+(wrong?(quiz.correctIndex+1)%quiz.choices.length:quiz.correctIndex)+')');
   assert.equal(run('data.quizFeedback.result'),wrong?'wrong':'correct',SUBJ+' 답 채점');
   checkFeedback(id);
   assert.ok(!/문항|카드|변형/.test(screen().replace(/스마트 ?카드|신용 ?카드|IC ?카드|카드 ?결제|카드 ?번호|카드사|랜카드|천공 ?카드|그래픽 ?카드|인터페이스 ?카드|확장 ?카드|메모리 ?카드|LAN ?카드|사운드 ?카드|비디오 ?카드/g,'')),SUBJ+' 해설 화면에 문항/카드/변형 없음');
   next();}}}
// 나머지 과목 기출도 같은 채점 화면을 쓴다.
for(const [SUBJ,round] of [['국어','paper-national9-2026-korean'],['영어','paper-local9-2021-english'],['한국사','paper-local9-2026-history'],['한국사','79']]){
 run("openScope({subject:'"+SUBJ+"',round:'"+round+"'})");await flush();await flush();
 const seen={wrong:0,right:0};
 for(let step=0;step<60&&run('data.activePractice')&&!(seen.wrong&&seen.right);step++){
  const img=doc.querySelector('#card .paper-image img');if(img){img.complete=true;img.naturalWidth=1;}
  const id=run('data.activePractice.cardId'),a=run('BASICS.forQuestion('+JSON.stringify(id)+')');
  if(!a){answerCurrent(true);continue;}
  const wrong=!seen.wrong,quiz=run('data.activePractice.exercise');
  run('answerPractice('+JSON.stringify(id)+','+(wrong?(quiz.correctIndex+1)%quiz.choices.length:quiz.correctIndex)+')');
  assert.equal(run('data.quizFeedback.result'),wrong?'wrong':'correct',SUBJ+' 기출 채점: '+id);
  checkFeedback(id);
  assert.ok(!/문항|카드|변형/.test(screen().replace(/스마트 ?카드|신용 ?카드|IC ?카드|카드 ?결제|카드 ?번호|카드사|랜카드|천공 ?카드|그래픽 ?카드|인터페이스 ?카드|확장 ?카드|메모리 ?카드|LAN ?카드|사운드 ?카드|비디오 ?카드/g,'')),SUBJ+' 기출 해설 화면에 문항/카드/변형 없음: '+id);
  seen[wrong?'wrong':'right']++;next();}
 assert.ok(seen.wrong&&seen.right,SUBJ+' '+round+': 대입이 있는 기출을 틀리고 맞혀 봤다');}
// 회차가 아닌 범위도 v386부터 번호 순서다(아래 Day 2 검사).
run("openScope({subject:'한국사',round:'lecture-02'})");
// 국어 범위 화면: 논리 독해 묶음이 맨 위에 1장 → 2장 → 3장 → 4장 → 5장 → 6장 → 제2편 독해 1장 순서로 나오고, 모두 아직 풀지 않은 4지선다 문제다.
// 2장을 열면 국어 문제만 나오고, 틀린 뒤 해설 화면에 정리, 출처, 같은 개념 안내가 나오며 문항/카드라는 말은 없다.
{
 const rangeRows=()=>nodes.get('#rangeList').all.filter(n=>n.tag==='button').map(n=>n.children[0]?._text);
 const rowDetail=title=>nodes.get('#rangeList').all.find(n=>n.tag==='button'&&n.children[0]?._text===title)?.children[1]?._text;
 run("go('range','국어')");
 const heads=nodes.get('#rangeList').all.filter(n=>String(n.className||'').split(' ').includes('range-heading')).map(n=>n._text);
 assert.equal(heads[0],'논리 독해','국어 범위 화면의 첫 묶음: '+heads.slice(0,3).join(' / '));
 const rows=rangeRows();
 assert.deepEqual(rows.slice(0,6),['1장 논증의 개념과 유형','2장 명제 논리','3장 정언 논리','4장 술어 논리','5장 귀납 논증','6장 논리의 오류'],'논리 독해는 1장부터 6장까지 차례로: '+rows.slice(0,7).join(' / '));
 assert.equal(rowDetail('1장 논증의 개념과 유형'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','1장 범위 줄');
 assert.equal(rowDetail('2장 명제 논리'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','2장 범위 줄');
 assert.equal(rowDetail('3장 정언 논리'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','3장 범위 줄');
 assert.equal(rowDetail('4장 술어 논리'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','4장 범위 줄');
 assert.equal(rowDetail('5장 귀납 논증'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','5장 범위 줄');
 assert.equal(rowDetail('6장 논리의 오류'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','6장 범위 줄');
 assert.equal(rows[6],'독해 1장 독해의 원리','제2편 독해 1장은 논리 6장 바로 다음 줄: '+rows.slice(0,8).join(' / '));
 assert.equal(rowDetail('독해 1장 독해의 원리'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','독해 1장 범위 줄');
 assert.equal(rows[7],'독해 2장 독해와 논증','독해 2장은 독해 1장 바로 다음 줄');assert.equal(rows[8],'독해 3장 실전 독해 훈련','독해 3장은 독해 2장 바로 다음 줄');
  // 국어 문법: 독해 3장 다음 '국어 문법' 묶음에 장 순서대로. 89, 91문제(v386부터 접지 않아 전체 수가 보인다).
  assert.equal(rows[9],'국어 문법 1장 음운론','문법 1장은 독해 3장 다음');assert.equal(rows[10],'국어 문법 2장 형태론','문법 2장은 문법 1장 다음');
  assert.equal(rowDetail('국어 문법 1장 음운론'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','문법 1장 범위 줄');assert.equal(rowDetail('국어 문법 2장 형태론'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','문법 2장 범위 줄');
  // 2026-10-07 국어 묶음: 문법 2장 다음 줄부터 문법 3장('국어 문법' 묶음), 공문서 수정 1~3장('국어 공문서 수정'), 어휘 1~2장('국어 어휘').
  {const at=rows.indexOf('국어 문법 2장 형태론');assert.deepEqual(rows.slice(at+1,at+7),["국어 문법 3장 통사론","국어 공문서 수정 1장 올바른 문장 쓰기","국어 공문서 수정 2장 문장 부호 바로 쓰기","국어 공문서 수정 3장 〈한글 맞춤법〉 바로 쓰기","국어 어휘 1장 구별해서 써야 하는 주요 어휘","국어 어휘 2장 독해에 필요한 주요 한자 어휘"],'문법 2장 다음에 새 단원 여섯');
   for(const [t,k] of [["국어 문법 3장 통사론",20],["국어 공문서 수정 1장 올바른 문장 쓰기",20],["국어 공문서 수정 2장 문장 부호 바로 쓰기",20],["국어 공문서 수정 3장 〈한글 맞춤법〉 바로 쓰기",20],["국어 어휘 1장 구별해서 써야 하는 주요 어휘",20],["국어 어휘 2장 독해에 필요한 주요 한자 어휘",20]])assert.equal(rowDetail(t),'안 푼 핵심 문제 '+k+'/'+k+', 첫 시도 0/'+k,t+' 범위 줄');
   assert.ok(heads.includes('국어 공문서 수정')&&heads.includes('국어 어휘'),'새 범위 묶음 둘');}
 assert.equal(rowDetail('독해 2장 독해와 논증'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','독해 2장 범위 줄');assert.equal(rowDetail('독해 3장 실전 독해 훈련'),'안 푼 핵심 문제 20/20, 첫 시도 0/20','독해 3장 범위 줄');
 assert.ok(rows.includes('국어 전체')&&heads.some(h=>h.startsWith('기출: 회차별')),'국어 기출과 국어 전체 범위는 그대로 있다');
 const rangeText=[...nodes.get('#rangeList').all.map(n=>n._text)].join(' | ');assert.ok(!/문항|카드/.test(rangeText),'국어 범위 화면에 문항/카드라는 말이 없다');
 run("openScope({subject:'국어',topic:'논리 2장'})");
 assert.equal(nodes.get('#scopeLabel')._text,'국어 논리 독해 2장 명제 논리','범위 이름');
 assert.equal(run("data.cards.filter(c=>isPlayable(c)&&inCurrent(c)).length"),20,'2장 범위는 핵심 20문제(v502, 문제 하나 = 카드 하나)');
 assert.ok(run("data.cards.filter(c=>isPlayable(c)&&inCurrent(c)).every(c=>c.subject==='국어'&&PRACTICE_BANK[c.id].topic==='논리 2장')"),'2장 범위에는 국어 2장 문제만 있다');
 const koId=run('data.activePractice.cardId'),koQuiz=run('data.activePractice.exercise');
 assert.ok(koId.startsWith('ko-logic2-'),'2장 범위의 첫 문제: '+koId);assert.equal(koQuiz.type,'choice');assert.equal(koQuiz.choices.length,4);
 run('answerPractice('+JSON.stringify(koId)+','+((koQuiz.correctIndex+1)%4)+')');
 assert.equal(run('data.quizFeedback.result'),'wrong','일부러 틀린 답');
 const shown=screen(),lesson=run('PRACTICE_BANK['+JSON.stringify(koId)+']');
 assert.ok(shown.includes('국어 '+lesson.title+' (객관식)'),'문제 머리말: 과목 정리 제목 (객관식)');
 checkFeedback(koId);
 assert.ok(!shown.includes(lesson.hook),'단원의 암기 문구를 채점 화면에서 반복하지 않는다');
 assert.ok(shown.includes('국어 논리 자체 제작 문제'),'출처 줄이 자체 제작임을 밝힌다');
 assert.ok(!/다시 나와요|이어서 나와요/.test(shown),'v386: 틀려도 다시 끼어들지 않으므로 다시 나온다는 안내가 없다');
 assert.ok(!/문항|카드/.test(shown),'국어 해설 화면에 문항/카드라는 말이 없다: '+shown.slice(0,120));
 next();
 // 3장 정언 논리: 181문제가 모두 국어 3장이고, 맞힌 답의 해설 화면에도 정리, 출처가 나오며 문항/카드라는 말은 없다.
 run("openScope({subject:'국어',topic:'논리 3장'})");
 assert.equal(nodes.get('#scopeLabel')._text,'국어 논리 독해 3장 정언 논리','3장 범위 이름');
 assert.equal(run("data.cards.filter(c=>isPlayable(c)&&inCurrent(c)).length"),20,'3장 범위는 핵심 20문제(v502, 문제 하나 = 카드 하나)');
 assert.ok(run("data.cards.filter(c=>isPlayable(c)&&inCurrent(c)).every(c=>c.subject==='국어'&&PRACTICE_BANK[c.id].topic==='논리 3장')"),'3장 범위에는 국어 3장 문제만 있다');
 const k3Id=run('data.activePractice.cardId'),k3Quiz=run('data.activePractice.exercise');
 assert.ok(k3Id.startsWith('ko-logic3-'),'3장 범위의 첫 문제: '+k3Id);assert.equal(k3Quiz.type,'choice');assert.equal(k3Quiz.choices.length,4);
 run('answerPractice('+JSON.stringify(k3Id)+','+k3Quiz.correctIndex+')');
 assert.equal(run('data.quizFeedback.result'),'correct','맞힌 답');
 const shown3=screen(),lesson3=run('PRACTICE_BANK['+JSON.stringify(k3Id)+']');
 assert.ok(shown3.includes('국어 '+lesson3.title+' (객관식)'),'3장 문제 머리말');checkFeedback(k3Id);
 assert.ok(shown3.includes('국어 논리 자체 제작 문제'),'3장 출처 줄');assert.ok(!/문항|카드/.test(shown3),'3장 해설 화면에 문항/카드라는 말이 없다');
 next();
 // 정보보호론 법령 문제(research/security-20261011, 2026-10-15): 해설 화면의 출처 줄은 조문 인용(「법령명」 제N조 (시행 날짜), 국가법령정보센터 현행 법령)이다.
 run("openScope({subject:'정보보호론',topic:'정보 is21'})");
 {const id=run('data.activePractice.cardId'),q=run('data.activePractice.exercise');assert.ok(id.startsWith("secq-is21-"),'법령 단원 범위의 첫 문제: '+id);
  run('answerPractice('+JSON.stringify(id)+','+q.correctIndex+')');assert.equal(run('data.quizFeedback.result'),'correct');
  const src=run('PRACTICE_BANK['+JSON.stringify(id)+'].srcLine'),s=screen();assert.match(src,/\(「[^」]+」 (제\d+조(의\d+)?|별표 \d+) \(시행 \d{4}-\d{2}-\d{2}\), 국가법령정보센터 현행 법령\) 기반 자체 제작 문제/,'법령 문제의 출처 줄은 조문 인용: '+id);
  assert.ok(s.includes(src),'해설 화면에 조문 인용 출처 줄이 그대로: '+id);assert.ok(!/문항|카드/.test(s),'정보보호론 해설 화면에 문항/카드라는 말이 없다');}
 next();
 // 4장 술어 논리 147문제 / 5장 귀납 논증 128문제: 범위 이름, 문제 수가 맞고, 범위 안의 첫 문제가 그 장의 4지선다다.
 for(const [topic,title,n,prefix] of [['논리 4장','4장 술어 논리',20,'ko-logic4-'],['논리 5장','5장 귀납 논증',20,'ko-logic5-'],['논리 6장','6장 논리의 오류',20,'ko-logic6-'],['독해 1장','독해 1장 독해의 원리',20,'ko-read1-'],['독해 2장','독해 2장 독해와 논증',20,'ko-read2-'],['독해 3장','독해 3장 실전 독해 훈련',20,'ko-read3']]){
  run('openScope({subject:\'국어\',topic:'+JSON.stringify(topic)+'})');
  assert.equal(nodes.get('#scopeLabel')._text,'국어 논리 독해 '+title,topic+' 범위 이름');
  assert.equal(run('data.cards.filter(c=>isPlayable(c)&&inCurrent(c)).length'),n,topic+' 범위 문제 수');
  assert.ok(run('data.cards.filter(c=>isPlayable(c)&&inCurrent(c)).every(c=>c.subject===\'국어\'&&PRACTICE_BANK[c.id].topic==='+JSON.stringify(topic)+')'),topic+' 범위에는 그 장 문제만 있다');
  const id=run('data.activePractice.cardId'),quiz=run('data.activePractice.exercise');
  assert.ok(id.startsWith(prefix),topic+' 범위의 첫 문제: '+id);assert.equal(quiz.type,'choice');assert.equal(quiz.choices.length,4);
  // 독해 1~3장 정오답 검사
  if(prefix.startsWith('ko-read')){
   const wrong=prefix!=='ko-read2-';
   run('answerPractice('+JSON.stringify(id)+','+(wrong?(quiz.correctIndex+1)%4:quiz.correctIndex)+')');
   assert.equal(run('data.quizFeedback.result'),wrong?'wrong':'correct',topic+' 답 채점');
   const shownR=screen(),lessonR=run('PRACTICE_BANK['+JSON.stringify(id)+']');
   assert.ok(/^reading-read[1-3]-/.test(lessonR.ruleId||''),topic+' 독해 규칙 id: '+lessonR.ruleId);
   checkFeedback(id);
   assert.ok(!/문항|카드|변형/.test(shownR),topic+' 해설 화면에 문항/카드/변형이라는 말이 없다');
   next();
  }
 }
 // 한국사 02~05강 정오답 검사
 run("openScope({subject:'한국사',round:'lecture-02'})");
 for(const wrong of [true,false]){
  const id=run('data.activePractice.cardId'),quiz=run('data.activePractice.exercise');
  assert.ok(run('(p=>BASICS.forQuestion('+JSON.stringify(id)+')?.box===(p.box||\'hist-\'+p.id))(PARTS.part(PARTS.partOf('+JSON.stringify(id)+')))'),'02~05강 문제의 상자 = 그 파트 상자: '+id);
  run('answerPractice('+JSON.stringify(id)+','+(wrong?(quiz.correctIndex+1)%quiz.choices.length:quiz.correctIndex)+')');
  assert.equal(run('data.quizFeedback.result'),wrong?'wrong':'correct','한국사 답 채점');
  const shownH=screen();checkFeedback(id);
  assert.ok(!/문항|카드|변형/.test(shownH),'한국사 해설 화면에 문항/카드/변형이라는 말이 없다');
  next();
 }
}
// 보기별 틀린 곳(v100): 옳은 보기의 꼬리표는 문제 유형을 따른다. 우리말→영어 옮기기는 뜻까지 보므로 ‘옳게 옮김’, 어법 문제는 그대로 ‘어법상 옳음’.
{
 const flat=n=>(n._text||'')+n.children.map(flat).join('');
 const shown=(id,i)=>{const v=run('PRACTICE_BANK['+JSON.stringify(id)+'].variants[0]');return {v,node:run('markedChoice(PRACTICE_BANK['+JSON.stringify(id)+'].variants[0].choices['+i+'],PRACTICE_BANK['+JSON.stringify(id)+'].variants[0].marks['+i+'],okLabel(PRACTICE_BANK['+JSON.stringify(id)+'].variants[0]))')};};
 const ok=shown('en-day3-009',0);assert.equal(ok.v.correctIndex,0);assert.ok(flat(ok.node).endsWith(' (옳게 옮김)'),'옮기기 문제의 옳은 보기: '+flat(ok.node));assert.ok(!flat(ok.node).includes('어법상 옳음'));
 const bad=shown('en-day3-009',1),marks=bad.node.all.filter(n=>n.className==='choice-error choice-struck').map(n=>n._text),fixes=bad.node.all.filter(n=>n.className==='choice-fix').map(n=>n._text);
 assert.deepEqual(marks,['participated']);assert.deepEqual(fixes,['participating']);assert.ok(!flat(bad.node).includes('옳'),'틀린 보기에는 꼬리표가 없다');
 const old=shown('en-day3-006',2);assert.equal(old.v.correctIndex,2);assert.ok(flat(old.node).endsWith(' (어법상 옳음)'),'어법 문제의 옳은 보기는 그대로: '+flat(old.node));
 const bracket=shown('en-formula-071',0);assert.ok(flat(bracket.node).endsWith(' (어법상 옳음)'),'옮길 때 대괄호 문제는 어법 꼬리표: '+flat(bracket.node));
 assert.ok(flat(run('markedChoice("A b.",null)')).endsWith(' (어법상 옳음)'),'꼬리표를 넘기지 않은 옛 호출도 그대로');
 // v412(10/29 사용자 "let 을 삭제하면 안되자나"): 넣기만 하는 고침은 지울 낱말 없이 들어갈 자리에 ∨ 하나.
 {const q='PRACTICE_BANK["en-day6-005"].variants[0]',struck=i=>run('markedChoice('+q+'.choices['+i+'],'+q+'.marks['+i+'],okLabel('+q+'),true)'),cls=(n,c)=>n.all.filter(x=>String(x.className||'').split(' ').includes(c));
  for(const [i,before] of [[2,'He opened the window ∨ let in'],[1,'The report, ∨ contains many']]){const n=struck(i);assert.equal(cls(n,'choice-struck').length,0,'지우는 표시 없음: '+flat(n));assert.equal(cls(n,'choice-gap').length,1);assert.ok(flat(n).startsWith(before),'자리 표시: '+flat(n));}
  const inline=run('markedChoice('+q+'.choices[2],'+q+'.marks[2])');assert.ok(flat(inline).startsWith('He opened the window to let in'),'내 답 줄은 들어갈 낱말을 그 자리에 초록으로: '+flat(inline));assert.equal(cls(inline,'choice-struck').length,0);assert.deepEqual(cls(inline,'choice-fix').map(n=>n._text),['to']);
  // 빼기(approached to our → approached our)는 to만 긋고, 자리 바꾸기(why is the printer jammed)는 is를 긋고 jammed 앞에 ∨.
  const words=(w,f,inl)=>run('strikeNodes('+JSON.stringify(w)+','+JSON.stringify(f)+','+inl+').map(n=>n.className?(n.className.includes("gap")?"∨":"["+n._text+"]"):n._text).join("")');
  assert.equal(words('approached to our','approached our',false),'approached [to] our');
  assert.equal(words('why is the printer jammed','why the printer is jammed',false),'why [is] the printer ∨ jammed');
  assert.equal(words('why is the printer jammed','why the printer is jammed',true),'why [is] the printer [is] jammed');
  assert.equal(words('tourists visited','tourists visiting',false),'tourists [visited]','바꾸는 고침은 그은 낱말만(∨ 없음)');
  assert.equal(words('it','it is',false),'it ∨','끝에 넣기');}
}
// 새로 만든 문제가 '이미 쓰던 기기'에 들어오는지. 예전에는 팩 이름이 바뀔 때만 들어와서, 이름을 안 올린 배포의
// 문항은 영영 안 들어왔다(2026-09-17 뒤 158문항). 이름이 그대로여도 기기에 없는 문제는 채워 넣어야 한다.
{
 const missing=['joseonearly-hist-20260919-001','joseonearly-hist-20260919-080','joseonphoto-hist-20260919-008','heritagephoto-hist-20260919-070'];
 const has=()=>run('['+JSON.stringify(missing).slice(1,-1)+'].filter(id=>data.cards.some(c=>c.id===id)).length');
 assert.equal(has(),missing.length,'새 문제는 기본으로 들어 있다');
 run("(()=>{const s=structuredClone(data);s.cards=s.cards.filter(c=>!"+JSON.stringify(missing)+".includes(c.id));s.installedPacks=['core-2026-09-17-v37'];commit(s);})()");
 assert.equal(has(),0,'대조군: 지운 상태');
 const before=run('data.cards.length');
 run('installCorePack()');
 assert.equal(has(),missing.length,'팩 이름이 그대로여도 기기에 없는 새 문제가 들어온다');
 assert.equal(run('data.cards.length'),before+missing.length,'없던 문제만 들어온다');
 run('installCorePack()');
 assert.equal(run('data.cards.length'),before+missing.length,'다시 불러도 같은 문제를 두 번 넣지 않는다');
}
// 외울 것은 과목 안에 있다(2026-09-19 사용자: "외울것들은 과목별로 분류해서 정리해라"). 과목 화면에 그 과목 목록만 세고, 눌러 연 목록에도 그 과목만 나온다.
{
 const titles=()=>nodes.get('#memorizeBody').all.map(n=>n._text).filter(Boolean);
 run("go('subject','국어')");
 assert.equal(run("$('#openMemorize').hidden"),false,'국어 화면에 외울 것이 보인다');
 const koSets=run("MEMORIZE.sets.filter(s=>s.subject==='국어').length");
 assert.equal(koSets,3,'국어 외울 것 목록 3개');
 assert.ok(run("$('#memorizeHint').textContent").startsWith(koSets+'개 목록, 61칸'),'설명줄: '+run("$('#memorizeHint').textContent"));
 run("$('#openMemorize').onclick()");
 assert.equal(run('view'),'memorize');assert.equal(run("$('#memorizeTitle').textContent"),'국어 외울 것');
 const shown=titles();
 assert.ok(shown.includes('정언 논리 용어 뜻')&&shown.includes('정언 논리 핵심'),'국어 목록이 나온다: '+shown.join(' | '));
 assert.ok(!shown.some(t=>/왕 순서|어법 공식|외울 값/.test(t)),'다른 과목 목록은 섞이지 않는다: '+shown.join(' | '));
 assert.ok(!shown.some(t=>t.includes('국어, ')),'과목 화면 안이라 과목 이름을 되풀이하지 않는다');
 run("go('subject','영어')");run("$('#openMemorize').onclick()");
 const en=titles();assert.ok(en.includes('영어 어법 공식')&&!en.some(t=>t.startsWith('정언')),'영어 화면은 영어 목록만: '+en.join(' | '));
 run("go('home','')");
}
// v502(사용자 2026-12-09 "문제 풀엇던거는 다시 안나오게 … 기존 코드 옵션 다 걷어내고"): 한 번이라도 푼 문제(맞힘, 틀림 모두)는 다시 내지 않는다.
// 안 푼 문제만 번호 순서로 낸다. 대기열 모드, 외운 문제도 풀기, 틀렸거나 찍은 문제만 옵션은 지웠다. 건너뛰기, 이전, 번호 고르기는 안 푼 문제 사이에서 자리만 옮긴다.
{
 run("openScope({subject:'영어',topic:'Day 2'})");
 const inside=Array.from(run("catalogOrder(data.cards.filter(c=>isPlayable(c)&&inCurrent(c))).map(c=>c.id)"));
 assert.ok(inside.length>=6,'Day 2 범위 카드 수: '+inside.length);
 const outside=run("data.cards.filter(c=>isPlayable(c)&&!inCurrent(c)).map(c=>c.id)[0]");
 // 1, 2, 5번에 옛 오답 기록을 심는다(범위 밖 기록도 하나). 안 푼 문제는 3, 4, 6번 ….
 const rows=[[inside[0],2],[inside[4],3],[inside[1],1],[outside,5]],history=[];
 for(const [cardId,n] of rows)for(let i=0;i<n;i++)history.push({id:'wq-'+history.length,cardId,date:'2026-01-05',at:'2026-01-05T03:00:00.000Z',result:'wrong',mode:'quiz'});
 run("(()=>{const s=structuredClone(data);s.history="+JSON.stringify(history)+";commit(s);paperCursor=null;render();})()");
 const fresh=inside.filter(id=>![inside[0],inside[1],inside[4]].includes(id));
 assert.equal(run('data.activePractice.cardId'),inside[2],'안 푼 첫 문제(3번)부터');
 assert.equal(nodes.get('#orderStatus')._text,'1/'+fresh.length+' (안 푼 문제만, 번호 순서)','진행 줄: 안 푼 문제 안의 차례');
 assert.equal(run("countLine(data.cards.filter(c=>isPlayable(c)&&inCurrent(c)))"),'안 푼 핵심 문제 '+(inside.length-3)+'/'+inside.length,'안 푼 문제 수는 기록이 한 번도 없는 문제');
 assert.equal(nodes.get('#moreLabel').hidden,true,'더 풀기 줄은 숨김');
 {const html=fs.readFileSync(__dirname+'/index.html','utf8');for(const id of ['queueModeLabel','masteredLabel','paperWrongLabel'])assert.ok(!html.includes('id="'+id+'"'),id+' 옵션은 지웠다');}
 for(const name of ['setQueueMode','queueMode','reviewQueue','paperWrongOnly','paperRestart','partRound'])assert.equal(run('typeof '+name),'undefined',name+'는 지웠다');
 const nav=()=>nodes.get('#card').all.find(n=>n.className==='paper-nav'),rowsBefore=run('data.history.length');
 assert.ok(nav(),'번호 이동 줄이 있다');
 {const [prevB,pick,skipB]=nav().children;assert.equal(prevB._text,'← 이전');assert.equal(skipB._text,'건너뛰기 →');assert.equal(pick.children.length,fresh.length,'번호 고르기에도 안 푼 문제만');assert.equal(pick.value,'0');assert.equal(prevB.disabled,true);
  skipB.onclick();}
 assert.equal(run('data.activePractice.cardId'),fresh[1],'건너뛰기는 다음 안 푼 문제로');
 nav().children[0].onclick();assert.equal(run('data.activePractice.cardId'),fresh[0],'이전은 앞의 안 푼 문제로');
 assert.equal(run('data.history.length'),rowsBefore,'자리만 옮기면 기록은 늘지 않는다');
 assert.ok(nodes.get('#card').all.some(n=>n.className==='past-record past-new'&&n._text==='처음 푸는 문제'),'처음 푸는 문제 줄');
 answerCurrent(false);assert.equal(run('data.activePractice.cardId'),fresh[1],'풀면(틀려도) 다음 안 푼 문제로');
 // 방금 푼 문제와 옛 기록이 있는 문제는 범위를 다시 열어도, 끝까지 풀어도 다시 나오지 않는다.
 const solved=new Set([inside[0],inside[1],inside[4],fresh[0]]);
 run("openScope({subject:'영어',topic:'Day 2'})");assert.equal(run('data.activePractice.cardId'),fresh[1],'다시 열면 안 푼 첫 문제');
 {const served=[];while(run('data.activePractice')&&served.length<inside.length+5){served.push(run('data.activePractice.cardId'));answerCurrent(served.length%2===0);}
  assert.deepEqual(served,fresh.slice(1),'남은 안 푼 문제만 번호 순서로 한 번씩');assert.ok(served.every(id=>!solved.has(id)),'푼 문제는 다시 나오지 않는다');}
 assert.ok(screen().includes('이 범위 문제를 모두 풀었어요'),'다 풀면 끝 화면: '+screen().slice(0,60));
 run("openScope({subject:'영어',topic:'Day 2'})");assert.ok(!run('data.activePractice'),'다 푼 범위를 다시 열어도 문제를 내지 않는다');
 // 파트 고르기(part-picker)는 문제가 있는 범위에서: Day 3로 확인한다.
 run("openScope({subject:'영어',topic:'Day 3'})");
 const picker=nodes.get('#card').all.find(n=>n.className==='part-picker');
 assert.ok(picker,'파트 고르기가 있다');{const sel=picker.children[1];assert.match(sel.children[0]._text,/^범위 전체 \(\d+파트\)$/,'파트 고르기 첫 줄');
  const pid=sel.children[1].value;sel.value=pid;sel.onchange();assert.equal(run('scopeOf().round'),'part-'+pid,'파트를 고르면 그 파트 범위');
  const back=nodes.get('#card').all.find(n=>n.className==='part-picker').children[1];assert.equal(back.children[0]._text,'← 파트 고르기 전 범위로');back.value='';back.onchange();
  assert.equal(run('scopeOf().topic'),'Day 3','파트 고르기 전 범위로 돌아온다');}
 // 옛 저장에 남은 모드 칸은 읽지 않는다(백업 읽기도 거절하지 않는다).
 run("(()=>{const s=structuredClone(data);s.queueModes={'영어':'wrong'};s.includeMastered=true;commit(s);paperCursor=null;render();})()");
 assert.ok(/ \(안 푼 문제만, 번호 순서\)$/.test(nodes.get('#orderStatus')._text),'옛 모드가 남아 있어도 안 푼 문제만: '+nodes.get('#orderStatus')._text);
 run("(()=>{const s=structuredClone(data);delete s.queueModes;delete s.includeMastered;commit(s);})()");
 assert.doesNotThrow(()=>run("validateBackup({version:3,cards:[],history:[],queueModes:{'영어':'nope'},includeMastered:5})"),'옛 옵션 칸이 있는 백업도 읽는다');
 // 화면 아래 출처 줄은 과목을 따른다(2026-09-24 신고: 국어를 푸는데 국사편찬위원회가 떠 있었다).
 assert.equal(run("footerText('국어')"),'자체 제작 복습 문제, 인사혁신처 공개 9급 기출');assert.equal(run("footerText('영어')"),'자체 제작 복습 문제, 인사혁신처 공개 9급 기출');
 assert.equal(run("footerText('컴퓨터일반')"),'자체 제작 복습 문제, 인사혁신처 공개 9급 기출');assert.match(run("footerText('한국사')"),/국사편찬위원회/);assert.equal(run("footerText('정보보호론')"),'자체 제작 복습 문제, 인사혁신처 공개 9급 기출');
}
// v281: 문화유산 이름이 첫 칸인 줄 아래에 사진 줄이 붙는다. 요약 정리 표와 이름이 없는 줄에는 붙지 않는다. 대응표의 파일은 모두 있다.
{const t=run("basicsHistTable({title:'탑',head:['탑','단서'],rows:[['익산 미륵사지 석탑','돌'],['없는 탑','돌'],['공주 무령왕릉','벽돌']]})");
 assert.equal(t.children.length,6,'머리 1 + 줄 3 + 사진 줄 2');assert.ok(t.classes.has('b-photos'),'사진이 있는 표 표시');const p=t.children[2];assert.equal(p.className,'b-photo','둘째 줄 아래가 사진 줄');
 const img=p.all.find(n=>n.tag==='img');assert.equal(img.src,'assets/heritage/iksan-mireuksaji-seoktap-6256170.webp');assert.equal(img.alt,'익산 미륵사지 석탑 사진');assert.equal(p.children[0].colSpan,2);
 const two=t.children[5];assert.ok(two.classes.has('b-photo-many'),'사진이 둘이면 나란히');assert.equal(two.all.filter(n=>n.tag==='img').length,2);assert.equal(two.all.find(n=>n.tag==='figcaption')._text,'▲ 무령왕릉 지석');assert.equal(p.all.find(n=>n.tag==='figcaption')._text,'▲ 익산 미륵사지 석탑','설명이 없으면 첫 칸 이름');assert.ok(t.children[1].classes.has('b-has-photo')&&!t.children[3].classes.has('b-has-photo'),'사진이 딸린 줄 표시');
 assert.equal(run("basicsHistTable({title:'요약 정리 — 탑',head:['탑','단서'],rows:[['익산 미륵사지 석탑','돌']]})").children.length,2,'요약 정리 표에는 사진 없음');assert.ok(!run("basicsHistTable({title:'탑',head:['탑','단서'],rows:[['없는 탑','돌']]})").classes.has('b-photos'),'사진이 없는 표는 그대로');
 const files=Object.values(run('HERITAGE_PHOTOS')).flat().map(x=>x[0]);assert.ok(files.length>=70);for(const f of files)assert.ok(fs.existsSync(__dirname+'/assets/heritage/'+f+'.webp'),'사진 파일: '+f);}
// v403: 컴퓨터일반 기계 사진은 줄 id와 첫 칸 글이 맞는 표의 줄, 용어 id와 낱말이 맞는 용어에만 붙는다(새 줄을 만들지 않는다). 일부 줄만 그린 표도 줄 id를 맞춰 넘긴다.
{const cls=(n,c)=>String(n.className||'').split(' ').includes(c);
 const t=run("basicsHistTable({title:'초기 계산 도구',head:['도구','원리'],rows:[['주판','수동'],['파스칼의 계산기','톱니']],rowIds:['nba1','nba2']})");
 assert.equal(t.children.length,5,'머리 1 + 줄 2 + 사진 줄 2');const img=t.children[2].all.find(n=>n.tag==='img');assert.equal(img.src,'assets/computer/abacus.webp');assert.equal(img.loading,'lazy');assert.equal(img.alt,'주판 사진');
 const link=t.children[2].all.find(n=>n.tag==='a');assert.equal(link.href,'assets/computer/abacus.webp','누르면 크게');assert.equal(link.target,'_blank');
 assert.ok(t.children[2].all.some(n=>cls(n,'b-credit')&&/^사진: HB, 퍼블릭 도메인$/.test(n._text)),'출처 줄');
 assert.equal(run("basicsHistTable({title:'x',head:['도구','원리'],rows:[['주판','수동']],rowIds:['zz1']})").children.length,2,'줄 id가 다르면 사진 없음');
 assert.equal(run("basicsHistTable({title:'x',head:['도구','원리'],rows:[['주판','수동']]})").children.length,2,'줄 id가 없는 표는 그대로');
 const part=run("basicsRowsOf({title:'t',head:['a','b'],rows:[['주판','1'],['파스칼의 계산기','2']],rowIds:['nba1','nba2']},(r,i)=>i===1)");assert.deepEqual([...part.rowIds],['nba2']);assert.equal(part.rows.length,1);
 const term=run("basicsTerm({id:'t3',word:'아날로그, 디지털 컴퓨터',mean:'뜻'})"),ph=term.find(n=>cls(n,'b-cphotos'));assert.ok(ph,'용어 아래 사진');assert.equal(ph.all.filter(n=>n.tag==='img').length,3,'계산자, 미분 해석기, 사격 통제 계산기');
 assert.equal(ph.all.find(n=>n.tag==='figcaption')._text,'▲ 계산자: 가운데 자를 밀어 길이로 곱셈을 한다(아날로그)');
 assert.ok(!run("basicsTerm({id:'t3',word:'다른 낱말',mean:'뜻'})").some(n=>cls(n,'b-cphotos')),'낱말이 다르면 사진 없음');}
// v361: 9급 기출의 [그림:<파일>.webp] 자리는 원문 그림(assets/gichul-fig/)이 되고, 앞의 발문과 뒤의 글, 자료 상자는 전처럼 보인다.
{const NL=String.fromCharCode(10),q='다음 회로의 출력은?'+NL+NL+'[그림:national9-2024-computer-02-0123456789.webp]'+NL+NL+'(단, 입력은 0 또는 1이다)'+NL+NL+'[자료]'+NL+'X | Y'+NL+'0 | 1';
 const ns=run('questionNodes('+JSON.stringify(q)+')');
 assert.equal(ns.map(n=>n.tag+'.'+n.className).join(' '),'div.question figure.question-figure div.question div.question-clue mono','발문, 그림, 뒤 글, 자료 상자 순서');
 assert.equal(ns[0]._text,'다음 회로의 출력은?');assert.equal(ns[2]._text,'(단, 입력은 0 또는 1이다)');assert.equal(ns[3]._text,'[자료]'+NL+'X | Y'+NL+'0 | 1');
 const img=ns[1].all.find(n=>n.tag==='img');assert.equal(img.src,'assets/gichul-fig/national9-2024-computer-02-0123456789.webp');assert.ok(img.alt&&img.loading==='lazy','그림에 대체 글, 늦게 받기');
 assert.equal(ns[1].all.find(n=>n.tag==='a').href,img.src,'누르면 크게 본다');
 const two=run('questionNodes('+JSON.stringify('보기 중 옳은 것은?'+NL+NL+'[그림:local9-2019-computer-19-0123456789.webp]')+')');assert.equal(two.map(n=>n.tag).join(' '),'div figure','글 끝의 그림');
 assert.equal(run('questionNodes('+JSON.stringify('그림 없는 문제'+NL+NL+'[그림]'+NL+'  A'+NL+' / '+NL+'B')+')').length,2,'글자 그림 상자([그림])는 전처럼 자료 상자');
 const css=fs.readFileSync(__dirname+'/style.css','utf8');assert.match(css,/\.question-figure img \{[^}]*max-width:100%[^}]*background:var\(--image-paper\)/,'그림은 폰 폭을 넘지 않고 흰 바탕');}
// 2026-10-16: 9급 기출의 밑줄 친 글자(글자마다 U+0332)는 이어진 덩어리가 밑줄(u.q-ul)이 되고 결합 문자는 화면 글에서 사라진다. 밑줄 없는 글은 전처럼 글 그대로.
{const NL=String.fromCharCode(10),U=String.fromCharCode(0x332),ul=s=>[...s].map(c=>c+U).join(''),q='밑줄 친 부분 중 어법상 옳지 않은 것은?'+NL+NL+'Fire served humans besides ①'+ul('cooking')+'. They began ③'+ul('to have been')+' there.';
 const ns=run('questionNodes('+JSON.stringify(q)+')');assert.equal(ns.length,1);const kids=ns[0].children;
 assert.deepEqual(kids.map(n=>n.tag),['#text','u','#text','u','#text'],'글, 밑줄, 글, 밑줄, 글');assert.deepEqual(kids.filter(n=>n.tag==='u').map(n=>n._text),['cooking','to have been'],'밑줄 덩어리(빈칸 포함)');
 assert.ok(kids.filter(n=>n.tag==='u').every(n=>n.className==='q-ul'));assert.ok(!kids.some(n=>n._text.includes(U)),'결합 문자는 화면 글에 없다');assert.equal(kids[0]._text,'밑줄 친 부분 중 어법상 옳지 않은 것은?'+NL+NL+'Fire served humans besides ①');
 const b=run('underlineButton(btn('+JSON.stringify('① I '+ul('should have gone')+' home.')+',()=>{}),'+JSON.stringify('① I '+ul('should have gone')+' home.')+')');assert.deepEqual(b.children.map(n=>n.tag+':'+n._text),['#text:① I ','u:should have gone','#text: home.'],'네 문장 꼴 보기 단추의 밑줄');
 assert.equal(run('underlinedElem("div","밑줄 없음","question")')._text,'밑줄 없음','밑줄 없는 글은 글 그대로');
 const css=fs.readFileSync(__dirname+'/style.css','utf8');assert.match(css,/.q-ul {[^}]*text-decoration:underline/,'밑줄 꼴');}
// v387: 기초 개념 읽음은 저장된 data.memorizeShown에서 읽는다. 새로 연 앱(화면 기억이 빈 상태)에서도 읽음이 보이고, 읽음을 누르면 다른 확인 표시를 지우지 않는다.
{run("(()=>{const s=structuredClone(data);s.memorizeShown=['concept:sq01-1','urgent:test-cell'];s.memorizeAt=Date.now();commit(s);memorizeShown=new Set();})()");
 run("go('concepts','정보보호론')");assert.equal(run("conceptRead('sq01-1')"),true,'새로 연 앱에서도 저장된 읽음이 보인다');
 {const t=[nodes.get('#conceptsBody')._text,...nodes.get('#conceptsBody').all.map(n=>n._text)].filter(Boolean).join(' | ');assert.match(t,/읽음 1\//,'목록의 읽음 수: '+t.slice(0,120));}
 run("memorizeShown=new Set();conceptMark('sq01-2',true)");
 assert.equal(run("JSON.stringify([...data.memorizeShown].sort())"),JSON.stringify(['concept:sq01-1','concept:sq01-2','urgent:test-cell']),'읽음을 눌러도 다른 표시는 남는다');}
// v391: 기초 개념 이어가기(2번안). '기초 개념 공부'는 목록을 거치지 않고 이어 읽을 파트를 바로 연다. 마지막으로 본 파트는 같은 저장 칸에 과목마다 하나('conceptAt:<파트>').
// 읽음 버튼은 화면 그대로 켜고 끄고, 다음 버튼은 읽음 표시 없이 넘긴다. 문제 이어하기(lastScopes)는 그대로.
{const S='정보보호론',xs=run("conceptItems('정보보호론').map(x=>({id:x.id,title:x.title}))"),scopes=run("JSON.stringify(Object.fromEntries(Object.entries(data.lastScopes||{}).map(([k,v])=>{const {basics,basicsAt,...r}=v;return [k,r];})))");assert.ok(xs.length>3);
 const by=(sel,c)=>nodes.get(sel).all.filter(n=>String(n.className||'').split(' ').includes(c)),keys=()=>JSON.parse(run('JSON.stringify([...data.memorizeShown].sort())')),hint=()=>nodes.get('#conceptsHint')._text;
 run("(()=>{const s=structuredClone(data);s.memorizeShown=['urgent:test-cell'];s.memorizeAt=Date.now();commit(s);syncMemorizeShown();})()");
 run("go('subject','정보보호론')");assert.equal(hint(),'파트 목록, 읽음 0/'+xs.length,'v420: 기초 개념 공부는 목록(이어 읽기는 이어하기 하나로)');
 nodes.get('#openConcepts').onclick();assert.equal(run('view'),'concepts','v420: 늘 파트 목록');assert.equal(by('#conceptsBody','concept-next').length,0,'목록 안 이어 읽기 단추 없음');
 run("openBasics("+JSON.stringify(xs[0].id)+")");assert.equal(run('view'),'basics');assert.equal(run('basicsPart'),xs[0].id);assert.equal(run('basicsFrom'),'concepts');
 assert.deepEqual(keys(),['conceptAt:'+xs[0].id,'urgent:test-cell'],'연 파트를 자리로 적고 다른 표시는 남긴다');
 assert.equal(by('#basicsBody','concept-list').length,1,'파트 화면 안 목록 버튼');
 {const r=()=>by('#basicsBody','concept-read')[0];assert.equal(r()._text,'읽음');r().onclick();assert.equal(run("conceptRead("+JSON.stringify(xs[0].id)+")"),true,'읽음 버튼은 읽음 표시');assert.equal(run('basicsPart'),xs[0].id,'화면 그대로');
  assert.equal(r()._text,'읽음 ✓');r().onclick();assert.equal(run("conceptRead("+JSON.stringify(xs[0].id)+")"),false,'다시 누르면 읽음을 푼다');r().onclick();}
 {const g=by('#basicsBody','concept-go');assert.equal(g.length,1);assert.equal(g[0]._text,'다음: '+xs[1].title+' →');g[0].onclick();}
 assert.equal(run('basicsPart'),xs[1].id,'다음 버튼은 넘기기만');assert.equal(run("conceptRead("+JSON.stringify(xs[1].id)+")"),false,'넘겨도 읽음 아님');
 assert.deepEqual(keys(),['concept:'+xs[0].id,'conceptAt:'+xs[1].id,'urgent:test-cell'],'자리는 과목마다 하나');
 by('#basicsBody','concept-list')[0].onclick();assert.equal(run('view'),'concepts','목록 버튼은 목록으로');
 run("go('subject','정보보호론')");assert.equal(hint(),'파트 목록, 읽음 1/'+xs.length);assert.equal(run("conceptLast('정보보호론').id"),xs[1].id,'마지막으로 본 파트');
 run("conceptMark("+JSON.stringify(xs[1].id)+",true);conceptMark("+JSON.stringify(xs[0].id)+",false);render()");assert.equal(hint(),'파트 목록, 읽음 1/'+xs.length);
 {const c=run("conceptItems('컴퓨터일반')[0].id");run("conceptVisit("+JSON.stringify(c)+")");assert.ok(keys().includes('conceptAt:'+c)&&keys().includes('conceptAt:'+xs[1].id),'다른 과목 자리는 따로');}
 assert.doesNotThrow(()=>run('ProgressSync.memo(StudyProgress.memo())'),'자리 열쇠도 동기화 글자 제한 안');
 run("StudyProgress.mergeMemo({at:data.memorizeAt+5,shown:[...data.memorizeShown.filter(k=>!k.startsWith('conceptAt:')),'conceptAt:"+xs[3].id+"']})");assert.equal(run("conceptLast('정보보호론').id"),xs[3].id,'다른 기기에서 본 파트도 받는다');
 run("(()=>{const s=structuredClone(data);s.memorizeShown=[...s.memorizeShown,'x:1'];commit(s);syncMemorizeShown();memorizeShown=new Set([...memorizeShown].filter(conceptKey));})()");assert.ok(JSON.parse(run('JSON.stringify([...memorizeShown])')).some(k=>k.startsWith('conceptAt:'))&&!JSON.parse(run('JSON.stringify([...memorizeShown])')).includes('urgent:test-cell'),'외울 것 초기화는 자리와 읽음을 남긴다');
 run("for(const x of conceptItems('정보보호론'))conceptMark(x.id,true);render()");assert.equal(hint(),'파트 목록, 읽음 '+xs.length+'/'+xs.length);nodes.get('#openConcepts').onclick();assert.equal(run('view'),'concepts','다 읽었어도 목록');
 assert.equal(run("JSON.stringify(Object.fromEntries(Object.entries(data.lastScopes||{}).map(([k,v])=>{const {basics,basicsAt,...r}=v;return [k,r];})))"),scopes,'문제 이어하기 자리는 그대로(v420부터 기초 개념 자리 basics만 덧붙음)');}
// v405 키보드로 풀기(research/keyboard-nav-20261024/SPEC.md). 키는 화면이 적어 둔 단추 함수(keyAct)만 부른다.
// 숫자 = 화면 번호 그대로의 보기(섞인 순서) / Enter = 채점 뒤 다음 문제 / ← → = 이전, 건너뛰기 단추 / 칸 안에서는 꺼짐 / Esc = 뒤로.
// 기초 개념의 '이 파트 문제 풀기'로 들어온 파트를 다 풀면(안 푼 문제 0) 끝 화면에 '다음 개념으로: <다음 파트>' 하나, Enter나 누르면 다음 파트의 기초 개념.
{run("globalThis.press=(key,o={})=>{let stopped=false;appKey({target:document.body,...o,key,preventDefault(){stopped=true;}});return stopped;}");
 const S='정보보호론',press=(k,o)=>run('press('+JSON.stringify(k)+(o?','+o:'')+')'),by=(sel,c)=>nodes.get(sel).all.filter(n=>String(n.className||'').split(' ').includes(c));
 const inPart=id=>"data.cards.filter(c=>isPlayable(c)&&inScope(c,{subject:'"+S+"',topic:'',round:'part-"+id+"'}))";
 const partCards=id=>run(inPart(id)+'.length'),fresh=id=>run(inPart(id)+'.every(c=>!historyStats().seen.has(c.id))');
 const xs=run("conceptItems('"+S+"').map((x,i,a)=>({id:x.id,title:x.title,part:!!x.part,next:a[i+1]?a[i+1].id:'',nextTitle:a[i+1]?a[i+1].title:''}))");
 const picks=xs.filter(x=>x.part&&x.next&&partCards(x.id)>=3&&partCards(x.id)<=40&&fresh(x.id));assert.ok(picks.length>=2,'안 푼 작은 파트 둘: '+picks.length);
 const [A,B]=picks;assert.equal(run('kbdSeen'),false);assert.equal(nodes.get('#quizKeys').hidden,true,'키를 누르기 전에는 키 안내가 없다');
 run("conceptOpen(conceptItem("+JSON.stringify(A.id)+"))");assert.equal(run('view'),'basics');
 {const b=by('#basicsBody','basics-solve');assert.equal(b.length,1,'이 파트 문제 풀기');b[0].onclick();}
 assert.equal(run('view'),'quiz');assert.equal(run('conceptSolve'),A.id,'기초 개념에서 들어온 파트를 기억한다');
 const n=partCards(A.id),at=()=>run('paperCursor.index'),choiceTexts=()=>{const box=nodes.get('#card').children.find(c=>String(c.className||'').split(' ').includes('quiz-choices'));return box?box.children.map(b=>b._text):[];};
 // 칸 안, 조합 키, 설명 창: 아무것도 안 한다(Esc만 칸에서 빠져나오기, 창 닫기).
 for(const t of ["{target:{tagName:'INPUT'}}","{target:{tagName:'TEXTAREA'}}","{target:{tagName:'SELECT'}}","{target:{tagName:'DIV',isContentEditable:true}}","{ctrlKey:true}","{altKey:true}","{metaKey:true}"])
  for(const k of ['1','ArrowRight','Enter'])assert.equal(press(k,t),false,k+' '+t);
 assert.equal(run('!!data.quizFeedback'),false,'칸 안, 조합 키로는 답하지 않는다');assert.equal(at(),0);
 run("globalThis.blurred=0");press('Escape',"{target:{tagName:'INPUT',blur(){blurred++;}}}");assert.equal(run('blurred'),1,'칸 안 Esc는 칸에서 빠져나오기');assert.equal(run('view'),'quiz','칸 안 Esc는 뒤로 가지 않는다');
 assert.equal(run('kbdSeen'),false,'칸 안의 키는 키보드를 쓴 것으로 치지 않는다');
 run("badgeInfoOpen={subject:'"+S+"',kind:'score'}");assert.equal(press('1'),false);assert.equal(press('ArrowRight'),false);assert.equal(run('!!data.quizFeedback'),false,'설명 창이 열려 있으면 숫자 키도 안 먹는다');press('Escape');assert.equal(run('badgeInfoOpen'),null,'Esc는 설명 창을 닫는다');assert.equal(run('view'),'quiz');
 assert.equal(run('kbdSeen'),true);assert.equal(nodes.get('#quizKeys').hidden,false,'키를 쓰면 키 안내 한 줄');
 // ← →: 첫 문제에서 ←는 없음, →는 건너뛰기, ←는 이전(단추와 같은 자리 옮기기).
 assert.equal(press('ArrowLeft'),false,'첫 문제에서 ←는 아무것도 안 한다');assert.equal(at(),0);
 const first=run('data.activePractice.cardId');assert.equal(press('ArrowRight'),true);assert.equal(at(),1,'→ = 건너뛰기');assert.notEqual(run('data.activePractice.cardId'),first);
 assert.equal(press('ArrowLeft'),true);assert.equal(at(),0,'← = 이전');assert.equal(run('data.activePractice.cardId'),first);
 // 숫자 + Enter로 끝까지. 숫자는 화면에 적힌 번호의 보기다(섞인 순서 그대로). 첫 문제는 일부러 틀린다.
 let shuffled=0,solved=0;
 while(run('!!data.activePractice')&&solved<n){
  const q=run('data.activePractice.exercise'),id=run('data.activePractice.cardId');
  if(q.type!=='choice')run('answerPractice('+JSON.stringify(id)+','+JSON.stringify(q.answers[0])+')');
  else{const shown=choiceTexts();if(!q.fixedOrder)shown.forEach((t,i)=>assert.ok(t.startsWith((i+1)+'. '),'화면 번호 = 보기 순서: '+t));
   if(JSON.stringify(run('QUIZ_OPTIONS['+JSON.stringify(id)+']?.choices||null'))!==JSON.stringify(q.choices))shuffled++;
   const pick=solved===0?(q.correctIndex+1)%q.choices.length:q.correctIndex;
   assert.equal(press(String(q.choices.length+1)),false,'없는 번호는 아무것도 안 한다');assert.equal(run('!!data.quizFeedback'),false);
   assert.equal(press(String(pick+1)),true);assert.equal(run('data.quizFeedback.selectedIndex'),pick,(pick+1)+'번 키 = 화면의 '+(pick+1)+'번 보기');assert.equal(run('data.quizFeedback.result'),solved===0?'wrong':'correct');
   assert.equal(press('1'),false,'채점 뒤 숫자 키는 아무것도 안 한다');assert.equal(run('data.quizFeedback.selectedIndex'),pick);}
  solved++;
  assert.equal(by('#card','concept-after').length,solved===n?1:0,'다음 개념으로는 안 푼 문제가 0일 때만 ('+solved+'/'+n+')');
  assert.equal(press('Enter',"{repeat:true}"),true);assert.equal(run('!!data.quizFeedback'),true,'누르고 있는 Enter는 넘기지 않는다');
  assert.equal(press('Enter'),true);assert.equal(run('!!data.quizFeedback'),false,'채점 뒤 Enter = 다음 문제');}
 assert.equal(solved,n,'파트 '+n+'문제를 키로 모두 풀었다');assert.ok(shuffled>0,'섞인 보기도 화면 번호대로: '+shuffled);
 assert.ok(screen().includes('이 범위 문제를 모두 풀었어요'),'끝 화면: '+screen().slice(0,80));
 {const g=by('#card','concept-after');assert.equal(g.length,1,'끝 화면에 다음 개념으로 하나');assert.equal(g[0]._text,'다음 개념으로: '+A.nextTitle);}
 run("history.back=()=>{globalThis.backed=(globalThis.backed||0)+1;}");
 assert.equal(press('Enter'),true);assert.equal(run('view'),'basics','끝 화면 Enter = 다음 개념으로');assert.equal(run('basicsPart'),A.next,'다음 파트(이어 읽기와 같은 차례)');assert.equal(run('basicsFrom'),'concepts');
 // Esc = 앱의 뒤로 단추(goBack): 쌓인 기록이 있으면 history.back, 없으면 위 화면.
 press('Escape');assert.equal(run('backed'),1,'Esc = 뒤로(history.back)');
 run("history.replaceState({view:'basics',subject:'"+S+"',depth:0},'')");press('Escape');assert.equal(run('view'),'concepts','쌓인 기록이 없으면 Esc는 위 화면');
 run("go('home','',true)");run("history.replaceState({view:'home',subject:'',depth:0},'')");assert.equal(press('Escape'),false,'첫 화면에서 Esc는 아무것도 안 한다');
 // v417 같은 파트를 범위로 열어도(기초 개념에서 온 것이 아님, 새로 고친 뒤 포함) 다 풀었으면 단추가 있다(10/31 사용자 "버튼이 사라졌네").
 // v502: 다 푼 파트는 문제를 내지 않는다(→로 다음 개념 가는 것은 아래 B 파트로 확인).
 run("openScope({subject:'"+S+"',topic:'',round:'part-"+A.id+"'})");run('paperJump(99999)');
 assert.ok(screen().includes('이 범위 문제를 모두 풀었어요'));{const g=by('#card','concept-after');assert.equal(g.length,1,'범위로 연 파트도 다 풀면 다음 개념으로');assert.equal(g[0]._text,'다음 개념으로: '+A.nextTitle);}
 // 기초 개념에서 들어왔어도 건너뛴 문제가 남으면 단추 대신 '안 푼 첫 문제로'(Enter도 그것).
 run("conceptOpen(conceptItem("+JSON.stringify(B.id)+"))");by('#basicsBody','basics-solve')[0].onclick();assert.equal(run('conceptSolve'),B.id);
 {const q=run('data.activePractice.exercise');if(q.type==='choice')press(String(q.correctIndex+1));else run('answerPractice(data.activePractice.cardId,'+JSON.stringify(q.answers?.[0])+')');press('Enter');}
 for(let k=0;k<200&&run('!!data.activePractice')&&run('view')==='quiz';k++)if(!press('ArrowRight'))run('paperJump(paperCursor.index+1)');
 // v433 안 푼 문제가 남아도 마지막 문제의 →는 다음 기초 개념(막지 않음). 끝 화면은 번호를 넘겨 확인.
 assert.equal(run('view'),'basics','안 푼 문제가 남아도 마지막 → = 다음 개념');
 run("openScope({subject:'"+S+"',topic:'',round:'part-"+B.id+"'})");run('conceptSolve='+JSON.stringify(B.id));run('paperJump(99999)');
 assert.ok(run('!!data.activePractice'),'번호를 넘기면 안 푼 첫 문제로 돌아온다(v502: 끝 화면 대신)');assert.equal(at(),0);assert.equal(by('#card','concept-after').length,0,'안 푼 문제가 남으면 다음 개념으로가 없다');}
// v422 이어하기 = 가장 최근에 본 위치 하나(11/2 사용자 설계). ① 본 기초 개념 ② 보고 답 안 한 문제 ③ 답했으면 다음 번호 ④ 파트 마지막 번호를 답했으면 다음 기초 개념.
{const S='정보보호론',keep=run('JSON.stringify({lastScopes:data.lastScopes||null,practiceScope:data.practiceScope||null,history:data.history,memo:data.memorizeShown||null,memoAt:data.memorizeAt||null})');
 const xs=run("conceptItems('"+S+"').map(x=>({id:x.id,part:!!x.part}))"),inPart=id=>"catalogOrder(data.cards.filter(c=>isPlayable(c)&&inScope(c,{subject:'"+S+"',topic:'',round:'part-"+id+"'})))";
 const i=xs.findIndex((x,k)=>x.part&&xs[k+1]&&run(inPart(x.id)+'.length')>=3&&run(inPart(x.id)+'.every(c=>!historyStats().seen.has(c.id))')),C=xs[i],N=xs[i+1];assert.ok(C,'문제가 셋 이상인 파트');
 const ids=run(inPart(C.id)+'.map(c=>c.id)'),resume=()=>{run("go('subject','"+S+"')");nodes.get('#resumeStudy').onclick();};
 const away=()=>run("openScope({subject:'컴퓨터일반',topic:'',round:''})"),cur=()=>run('scopeOf().round')+'#'+run('paperCursor&&paperCursor.index');
 const answer=(id,dt)=>run("(()=>{const s=structuredClone(data);s.history=[...s.history,{id:'t-v422-"+dt+"',cardId:"+JSON.stringify(id)+",date:day(),result:'correct',mode:'quiz',at:new Date(Date.now()+"+dt+").toISOString()}];delete s.activePractice;delete s.quizFeedback;commit(s);})()");
 run("conceptOpen(conceptItem("+JSON.stringify(C.id)+"))");away();resume();assert.equal(run('view'),'basics');assert.equal(run('basicsPart'),C.id,'① 본 기초 개념');
 run("openScope({subject:'"+S+"',topic:'',round:'part-"+C.id+"'})");run('paperJump(1)');away();resume();assert.equal(run('view'),'quiz');assert.equal(cur(),'part-'+C.id+'#1','② 보고 답 안 한 문제');
 answer(ids[1],100000);away();resume();assert.equal(cur(),'part-'+C.id+'#1','③ 답했으면 다음 번호(v502: 푼 문제가 빠져 같은 자리)');assert.equal(run('data.activePractice.cardId'),ids[2],'③ 다음 번호의 문제');
 answer(ids.at(-1),200000);away();resume();assert.equal(run('view'),'basics');assert.equal(run('basicsPart'),N.id,'④ 파트 마지막 번호를 답했으면 다음 기초 개념');
 // v423 다른 기기에서 본 것: 세션 문서로 온 기초 개념, 문제도 이어하기 자리가 된다.
 run("StudyProgress.mergeSession({at:Date.now()+300000,subject:'"+S+"',topic:'',round:'',basics:"+JSON.stringify(C.id)+"})");away();resume();assert.equal(run('view'),'basics');assert.equal(run('basicsPart'),C.id,'다른 기기에서 본 기초 개념');
 run("StudyProgress.mergeSession({at:Date.now()+400000,subject:'"+S+"',topic:'',round:'part-"+C.id+"',cardId:null})");run("(()=>{const s=structuredClone(data);s.lastScopes['"+S+"']={...s.lastScopes['"+S+"'],card:"+JSON.stringify(ids[0])+",cardAt:Date.now()+400000};commit(s);})()");
 assert.equal(run("resumeTarget('"+S+"').card"),ids[0],'다른 기기에서 본 문제(자리의 card, cardAt)');
 run("(()=>{const o=JSON.parse("+JSON.stringify(keep)+"),s=structuredClone(data);if(o.lastScopes)s.lastScopes=o.lastScopes;else delete s.lastScopes;if(o.practiceScope)s.practiceScope=o.practiceScope;else delete s.practiceScope;s.history=o.history;if(o.memo)s.memorizeShown=o.memo;else delete s.memorizeShown;if(o.memoAt)s.memorizeAt=o.memoAt;else delete s.memorizeAt;delete s.activePractice;delete s.quizFeedback;commit(s);syncMemorizeShown();paperCursor=null;go('home');})()");}
// v427 카운트다운: 문제(60초)와 기초 개념(글자 수 비례 + 30초) 화면에서 남은 시간을 보여 주고, 채점 화면이나 다른 화면에서는 숨긴다.
{assert.equal(run('timerText(47)'),'0:47');assert.equal(run('timerText(65)'),'1:05');assert.equal(run('timerText(0)'),'0:00');assert.equal(run('timerText(-23)'),'+0:23');assert.equal(run('timerText(-65)'),'+1:05');
 const S='정보보호론',keep=run('JSON.stringify({lastScopes:data.lastScopes||null,practiceScope:data.practiceScope||null,history:data.history,memo:data.memorizeShown||null,memoAt:data.memorizeAt||null})');
 const pid=run("conceptItems('"+S+"').find(x=>x.part&&data.cards.some(c=>isPlayable(c)&&inScope(c,{subject:'"+S+"',topic:'',round:'part-'+x.id})&&!historyStats().seen.has(c.id))).id")/* v502: 다 푼 파트는 문제를 내지 않으므로 안 푼 문제가 있는 파트 */,box=doc.querySelector('#countdown');
 run("openScope({subject:'"+S+"',topic:'',round:'part-"+pid+"'})");
 assert.equal(box.hidden,false,'문제 화면에서 카운트다운 표시');assert.equal(run('timerLimit'),60);assert.equal(run('timerKey'),'q:'+run('data.activePractice.cardId'));
 const t0=run('timerStart')-5000;run('timerStart='+t0+';render()');
 assert.equal(run('timerStart'),t0,'같은 문제로 다시 그려도 시작 시각 그대로');assert.equal(box.textContent,'0:55');assert.equal(box.classes.has('over'),false);
 run('timerStart=Date.now()-83000;timerTick()');assert.equal(box.textContent,'+0:23');assert.equal(box.classes.has('over'),true);
 {const q=run('data.activePractice.exercise'),id=run('data.activePractice.cardId');run('answerPractice('+JSON.stringify(id)+','+JSON.stringify(q.type==='choice'?q.correctIndex:q.answers[0])+')');}
 assert.equal(run('!!data.quizFeedback'),true);assert.equal(box.hidden,true,'채점 화면에서는 숨김');assert.equal(run('timerKey'),'');
 run('openBasics('+JSON.stringify(pid)+')');assert.equal(run('view'),'basics');assert.equal(box.hidden,false,'기초 개념 화면에서 표시');assert.equal(run('timerKey'),'b:'+pid);assert.equal(run('timerLimit'),30);
 run("go('home')");assert.equal(box.hidden,true,'홈으로 가면 숨김');assert.equal(run('timerKey'),'');
 run("(()=>{const o=JSON.parse("+JSON.stringify(keep)+"),s=structuredClone(data);if(o.lastScopes)s.lastScopes=o.lastScopes;else delete s.lastScopes;if(o.practiceScope)s.practiceScope=o.practiceScope;else delete s.practiceScope;s.history=o.history;if(o.memo)s.memorizeShown=o.memo;else delete s.memorizeShown;if(o.memoAt)s.memorizeAt=o.memoAt;else delete s.memorizeAt;delete s.activePractice;delete s.quizFeedback;commit(s);syncMemorizeShown();paperCursor=null;go('home');})()");}
// 컴퓨터일반은 단원별 용어를 쓰고, 검색용 표제어는 원래 용어 번호를 보존한다.
{
 const units=run("conceptUnits('컴퓨터일반').map(u=>conceptUnitMap(u.id).box)");
 assert.ok(units.length>=26);
 for(const rule of units){
  const idx=run('computerIndex('+JSON.stringify(rule)+')');
  for(const t of run('BASICS.box('+JSON.stringify(rule)+').terms')){
   assert.equal(idx.labels.get(t.id)?.title,run('displayedTerm('+JSON.stringify(t)+').word'),rule+' '+t.id);
  }
 }
 const match=(id,text)=>Array.from(run('computerMatches('+JSON.stringify(text)+',computerIndex(computerRule("'+id+'")),"'+id+'").map(m=>m.row.title)'));
 assert.deepEqual(match('cq03-2','3상 게이트와 임피던스, 고임피던스 Z'),['3상 게이트','임피던스','고임피던스','고임피던스']);
 assert.deepEqual(match('cq03-1','NAND NOR XNOR AND OR XOR NOT'),['NAND','NOR','XNOR','AND','OR','XOR','NOT']);
 assert.deepEqual(match('cq03-1','XOR와 LAND, Z'),['XOR']);
 assert.deepEqual(match('cq07-15','3-상태 버퍼와 3상태 버퍼'),['3상 버퍼','3상 버퍼']);
 assert.deepEqual(match('cq21-1','AND OR NAND Z'),[]);
 const lab=run('threeStateLab()'),[data,enable]=lab.children.filter(n=>n.tag==='button');
 const output=()=>lab.all.find(n=>n.tag==='strong').textContent;
 assert.equal(output(),'출력 Y = 0');
 enable.onclick();assert.equal(output(),'출력 Y = Z');
 data.onclick();assert.equal(output(),'출력 Y = Z');
 enable.onclick();assert.equal(output(),'출력 Y = 1');
}
// NOR형 R-S 래치에서 두 입력을 모두 놓으면 직전 상태가 남는다.
{
 const lab=run("computerExample('cq03-8')");
 const [set,release,reset]=lab.all.filter(n=>n.tag==='button');
 const output=lab.all.find(n=>n.tag==='output');
 const circuit=lab.all.find(n=>n.tag==='img');
 const state=()=>output.children[1].textContent;
 assert.equal(state(),'Q = 0 꺼짐');
 set.onclick();assert.equal(state(),'Q = 1 켜짐');assert.equal(circuit.src,run("latchDiagram(1,0,1)"));
 release.onclick();assert.equal(state(),'Q = 1 켜짐');assert.equal(circuit.src,run("latchDiagram(0,0,1)"));
 reset.onclick();assert.equal(state(),'Q = 0 꺼짐');assert.equal(circuit.src,run("latchDiagram(0,1,0)"));
 release.onclick();assert.equal(state(),'Q = 0 꺼짐');assert.equal(circuit.src,run("latchDiagram(0,0,0)"));
}
// JK의 네 경우와 입력 이름, 현재 상태에 따른 반전 이유를 설명한다.
{
 const example=run("computerExample('cq03-9')"),tables=example.all.filter(n=>n.tag==='table');
 const text=example.all.map(n=>n.textContent).join('');
 const rows=tables[1].all.filter(n=>n.tag==='tr').map(row=>row.children.map(n=>n.textContent));
 assert.deepEqual(rows,[['J','K','하는 일','다음 값'],
  ['0','0','아무도 일하지 않음','그대로 Q'],['0','1','K가 끔','0'],
  ['1','0','J가 켬','1'],['1','1','뒤집음','반대 값 Q′']]);
 assert.match(text,/공식 약자가 아니에요/);assert.match(text,/Jump와 Kill은 실제 약자가 아니에요/);
 assert.match(text,/J는 꺼져 있을 때\(Q = 0\)만, K는 켜져 있을 때\(Q = 1\)만 일해요/);
 assert.match(text,/꺼져 있으면 J만 일해서 켜져요/);assert.match(text,/켜져 있으면 K만 일해서 꺼져요/);
 assert.match(text,/Q = 0이고 J = K = 1이면 다음 값은 1/);
 assert.equal(example.all.some(n=>n.tag==='button'),false);
 assert.deepEqual(tables[0].all.filter(n=>n.tag==='th').map(n=>n.textContent),['D=0','T=1','J=K=0']);
 assert.match(run("PART_STARTS['cq03-9'][1]"),/00 유지, 01은 0, 10은 1, 11은 반전/);
 assert.equal(run("PART_STARTS['cq03-9'][2]"),'T 하나, JK 둘이면 뒤집어! D는 그대로.');
}
// 컴퓨터일반의 쉬운 설명은 자료 순서대로 그리고, 표의 수치도 직접 검산한다.
{
 const expected={
  'cq04-3':[['덧셈 네 가지의 C와 V',4,5]],
  'cq04-10':[['주소 수에 따른 프로그램',4,3]],
  'cq04-18':[['수평형과 수직형 비교',5,3]],
  'cq05-6':[['플린 분류 네 가지',4,4]],
  'cq06-14':[['캐시 사상 세 가지',3,3],['사상 방식별 주소 비트',3,4]],
  'cq09-7':[['스케줄링 기법의 선점과 기아',7,4]],
  'cq09-14':[['P와 V 연산',2,2],['세마포어 값 따라가기',4,3]],
  'cq11-10':[['촘스키 언어 계층',4,4]],
  'cq14-4':[['오버로딩과 오버라이딩 비교',4,3],['선언 타입과 실제 객체',3,2]],
  'cq16-19':[['AVL 회전 네 가지',4,3]],
  'cq17-11':[['라우팅 프로토콜 비교',3,4]],
  'cq18-5':[['왕복마다 커지는 혼잡 창',6,3],['혼잡 신호에 따른 대응',2,3]],
  'cq18-10':[['CRC 나눗셈 과정',4,4]],
  'cq18-12':[['검사 비트 구하기',3,4],['틀린 자리 찾기',3,4]],
  'cq22-3':[['정규형마다 없애는 것',6,2]],
  'cq22-9':[['충돌 직렬 가능성 판정',2,3]],
  'cq23-10':[['응집도 일곱 가지',7,3]],
  'cq23-14':[['순환 복잡도 계산',2,4],['커버리지 비교',3,2]]
 };
 assert.equal(Object.keys(expected).length,18);
 assert.deepEqual(Array.from(run('Object.keys(COMPUTER_EXPLAINS)')).sort(),Object.keys(expected).sort(),'18개 설명 모두 검사');
 const hasClass=(n,c)=>String(n.className||'').split(' ').includes(c);
 const text=n=>n.textContent+n.children.map(text).join('');
 const tablesById={};
 for(const [id,specs]of Object.entries(expected)){
  const example=run('computerExample('+JSON.stringify(id)+')');
  const explanations=example.all.filter(n=>hasClass(n,'jk-explanation'));
  assert.equal(explanations.length,1,id+' 설명 하나');
  const explanation=explanations[0];
  assert.equal(explanation.tag,'div');
  assert.equal(example.children.at(-1),explanation,id+' 예시 끝의 설명');
  const tables=explanation.all.filter(n=>n.tag==='table');tablesById[id]=tables;
  assert.equal(tables.length,specs.length,id+' 표 수');
  assert.equal(explanation.all.some(n=>n.tag==='caption'),false,id+' 표 이름은 aria-label');
  const blocks=run('COMPUTER_EXPLAINS['+JSON.stringify(id)+']');
  assert.equal(tables.length,blocks.filter(block=>typeof block!=='string').length,id+' 자료와 같은 표 수');
  assert.equal(explanation.children.length,blocks.length,id+' 덩어리 수');
  blocks.forEach((block,i)=>{
   const node=explanation.children[i];
   if(typeof block==='string'){
    const heading=block.startsWith('# ');
    assert.equal(node.tag,heading?'strong':'p');
    assert.equal(text(node),heading?block.slice(2):block.replace(/\*\*/g,''),id+' 문구와 순서');
    if(!heading)assert.equal(node.all.filter(n=>n.tag==='b').length,(block.match(/\*\*(.+?)\*\*/g)||[]).length,id+' 굵게 표시');
   }else{
    assert.equal(node.tag,'table');
    for(const row of [block.head,...block.rows])assert.equal(row.length,block.head.length,id+' 자료의 행마다 머리와 같은 칸 수');
    for(const row of node.all.filter(n=>n.tag==='tr'))assert.equal(row.children.length,block.head.length,id+' 화면의 행마다 머리와 같은 칸 수');
    assert.deepEqual(node.all.filter(n=>n.tag==='tr').map(row=>row.children.map(text)),
     Array.from([block.head,...block.rows],row=>Array.from(row)),id+' 표 문구와 순서');
   }
  });
  tables.forEach((table,i)=>{
   const [label,count,columns]=specs[i];
   assert.ok(hasClass(table,'cg-explain'));
   assert.equal(table.getAttribute('aria-label'),label);
   assert.deepEqual(table.children.map(n=>n.tag),['thead','tbody']);
   const [head,body]=table.children;
   assert.equal(head.children.length,1);
   assert.equal(body.children.length,count,label+' 본문 행 수');
   for(const cell of head.children[0].children){assert.equal(cell.tag,'th');assert.equal(cell.scope,'col');}
   for(const row of [head.children[0],...body.children])assert.equal(row.children.length,columns,label+' 열 수');
   for(const row of body.children){
    assert.equal(row.children[0].tag,'th');assert.equal(row.children[0].scope,'row');
    for(const cell of row.children.slice(1))assert.equal(cell.tag,'td');
   }
  });
  assert.doesNotMatch(text(explanation),/[\u00b7\u2027\u30fb\u318d\u2194\u21d4]|\uad50\uc7ac|\uce74\ub4dc|\ubb38\ud56d/);
 }
 const signed=n=>n<8?n:n-16;
 for(const row of tablesById['cq04-3'][0].children[1].children){
  const [calculation,result,carry,overflow]=row.children.map(text);
  const [a,b]=calculation.split(' + ').map(bits=>parseInt(bits,2)),sum=a+b;
  const signedSum=signed(a)+signed(b);
  assert.equal(result,(sum&15).toString(2).padStart(4,'0'),calculation+' 남는 네 비트');
  assert.equal(Number(carry),Number(sum>15),calculation+' C');
  assert.equal(Number(overflow),Number(signedSum< -8||signedSum>7),calculation+' V');
 }
 for(const row of tablesById['cq06-14'][1].children[1].children){
  const [name,...bits]=row.children.map(text);
  const total=bits.reduce((sum,part)=>sum+Number(part.match(/\d+/)?.[0]||0),0);
  assert.equal(total,16,name+' 주소 비트 합');
 }
 const rowsOf=(id,index=0)=>tablesById[id][index].children[1].children.map(row=>row.children.map(text));
 const bits=n=>n.toString(2).padStart(7,'0'),divisor=parseInt('1011',2);
 let remainder=parseInt('1101000',2);
 rowsOf('cq18-10').forEach(([step,current,aligned,result],i)=>{
  const shift=Math.floor(Math.log2(remainder))-3,mask=divisor<<shift;
  assert.ok(shift>=0,'CRC 나눌 자리가 남음');
  assert.equal(Number(step),i+1);
  assert.equal(current,bits(remainder),'CRC 이전 결과에서 이어짐');
  assert.equal(aligned,bits(mask),'CRC 맨 왼쪽 1에 생성식 맞춤');
  remainder^=mask;
  assert.equal(result,bits(remainder),'CRC XOR 결과');
 });
 assert.equal(remainder,1,'CRC 나머지 001');
 const crc=value=>{while(value>=8)value^=divisor<<(Math.floor(Math.log2(value))-3);return value;};
 assert.equal(crc(parseInt('1101001',2)),0,'보낸 부호의 CRC 나머지 000');
 const positions=[1,2,4],dataPositions=[3,5,6,7],dataBits='1011',encoded=Array(7).fill(0);
 dataPositions.forEach((position,i)=>{encoded[position-1]=Number(dataBits[i]);});
 const covered=p=>Array.from({length:7},(_,i)=>i+1).filter(position=>position&p);
 const countOnes=(code,places)=>places.reduce((sum,position)=>sum+Number(code[position-1]),0);
 const parityRows=rowsOf('cq18-12');
 positions.forEach((p,i)=>{
  const places=covered(p),ones=countOnes(encoded,places.filter(position=>position!==p));
  encoded[p-1]=ones%2;
  assert.deepEqual(parityRows[i],[p+'번',places.join(', '),ones+'개',String(encoded[p-1])],'해밍 검사 비트 직접 계산');
 });
 assert.equal(encoded.join(''),'0110011','자료 1011을 직접 부호화');
 const received='0110001'.split('').map(Number),errorRows=rowsOf('cq18-12',1);
 let syndrome=0;
 positions.forEach((p,i)=>{
  assert.equal(countOnes(encoded,covered(p))%2,0,'0110011 짝수 패리티');
  const places=covered(p),ones=countOnes(received,places),wrong=ones%2===1;
  assert.deepEqual(errorRows[i],[p+'번',places.map(position=>received[position-1]).join(', '),ones+'개',wrong?'틀림':'맞음'],'0110001 패리티 직접 계산');
  if(wrong)syndrome+=p;
 });
 assert.equal(syndrome,6,'틀린 검사 자리의 합은 오류 자리');
 received[syndrome-1]^=1;
 assert.equal(received.join(''),encoded.join(''),'6번 비트를 고치면 0110011');
 for(const [code,edges,nodes,calculation]of rowsOf('cq23-14')){
  const [shownEdges,shownNodes,constant,result]=calculation.match(/\d+/g).map(Number);
  assert.equal(shownEdges,Number(edges),code+' 간선');
  assert.equal(shownNodes,Number(nodes),code+' 노드');
  assert.equal(constant,2,code+' 상수');
  assert.equal(result,Number(edges)-Number(nodes)+2,code+' 간선 − 노드 + 2');
 }
 assert.equal(run("computerExample('cq04-1')").all.some(n=>hasClass(n,'jk-explanation')),false,'다른 예시에는 설명이 없다');
 assert.equal(run("PART_STARTS['cq05-6'][1]"),'플린 분류는 명령과 데이터가 각각 하나인지 여럿인지로 나눈다. 둘 다 하나면 SISD, 데이터만 여럿이면 SIMD, 명령만 여럿이면 MISD, 둘 다 여럿이면 MIMD다.');
 assert.ok(run("PART_STARTS['cq06-14'][1]").endsWith(' 집합 연관은 정해진 세트 안에서 아무 칸이나 쓴다.'));
 assert.ok(run("PART_STARTS['cq09-7'][1]").endsWith(" FCFS, SJF, HRN은 비선점이고 RR, SRT는 선점이다."));
 assert.ok(run("PART_STARTS['cq16-19'][1]").endsWith(" 균형 인수는 왼쪽 높이 − 오른쪽 높이다."));
 assert.ok(run("PART_STARTS['cq18-5'][1]").endsWith(" 임계값에 닿으면 두 배에서 하나씩으로 바꾼다."));
 assert.ok(run("PART_STARTS['cq18-12'][1]").endsWith(" 틀린 검사 자리 번호를 더하면 오류 자리다."));
 assert.ok(run("PART_STARTS['cq22-3'][1]").endsWith(" 모든 결정자가 후보키면 BCNF다."));
 assert.deepEqual(Array.from(run("COMPUTER_EXAMPLES['cq04-18'].slice(1,3).map(s=>s.split('~')[0])")),['수평형(직접 표시)','수직형(번호 표시)']);
}
// 산술 오른쪽 이동의 두 부호를 비교하고 논리, 순환과 구분한다.
{
 const rows=run("computerExample('cq02-19')").all.filter(n=>n.tag==='tr');
 const table=rows.map(row=>row.children.map(c=>c.textContent+c.all.map(n=>n.textContent).join('')));
 assert.deepEqual(table,[
  ['처음','0001','1100'],
  ['산술','0000','1110'],
  ['논리','0000','0110'],
  ['순환','1000','0110']
 ]);
}
// 정보보호론 사전에서 복합 용어를 먼저 찾고 문맥에 맞는 뜻을 연다.
{
 const lookup=(key,id)=>run('securityLookup('+JSON.stringify(key)+','+JSON.stringify(id)+')?.title');
 const sentence='역할 계층을 두고 정적 직무 분리와 동적 직무 분리를 비교한다.';
 assert.deepEqual(Array.from(run(JSON.stringify(sentence)+'.match(securityIndex().pattern)')),['역할 계층','정적 직무 분리','동적 직무 분리']);
 for(const [key,title] of [['정적','정적 직무 분리'],['동적','동적 직무 분리'],['SSD','정적 직무 분리'],['DSD','동적 직무 분리']])assert.equal(lookup(key,'sq08-4'),title);
 assert.equal(lookup('정적','sq09-8'),undefined);
 assert.equal(lookup('정적 분석','sq13-11'),'정적, 동적 분석');
 assert.equal(lookup('동적 분석','sq13-11'),'정적, 동적 분석');
 assert.equal(run("partNames('sq08-4','SSD').get('SSD')"),'Static Separation of Duty');
 assert.equal(run("partNames('cq07-1','SSD').get('SSD')"),'Solid-State Drive');
 const matches=(id,text)=>Array.from(run('securityMatches('+JSON.stringify(text)+','+JSON.stringify(id)+').map(x=>x.row.title)'));
 for(const [id,text,titles] of [
  ['sq08-4','정적 직무 분리와 동적직무분리',['정적 직무 분리','동적 직무 분리']],
  ['sq08-4','동적 요인',[]],
  ['sq01-2','로그인 후 로그아웃하면 로그가 남는다',['로그인','로그아웃','로그']],
  ['sq06-1','공개키로 그 값을 확인한다',['공개키']],
  ['sq20-1','기술 적용',[]],
  ['sq13-1','기술적 공격',['기술적 공격']],
  ['sq16-6','핫과 웜, 콜드',['핫 사이트','웜 사이트','콜드 사이트']],
  ['sq13-1','웜',['웜']],
  ['sq07-7','영역(realm)',['영역']],
  ['sq07-4','곡선 아래 영역의 면적',[]],
  ['sq10-7','인증자와 인증 서버',['무선망 인증자','네트워크 인증 서버']],
  ['sq07-7','인증자와 인증 서버',['인증자','인증 서버']],
  ['sq07-5','단말 상태 검사',['단말 상태 검사']],
  ['sq12-7','상태 검사',['상태 검사']],
  ['sq10-7','MAC 주소와 CBC-MAC',['네트워크 주소의 MAC','CBC-MAC']],
  ['sq10-7','MAC 주소. 여기서 MAC은 Message Authentication Code이다.',['네트워크 주소의 MAC','메시지 인증 코드']],
  ['sq09-9','TCP/IP',['TCP/IP']],
  ['sq08-2','MAC(강제적)과 암호의 MAC',['강제적 접근제어','메시지 인증 코드']],
  ['sq10-8','객체 푸시 프로파일',['객체 푸시 프로파일']],
  ['sq18-5','EAL4',['EAL(평가보증등급)']],
  ['sq12-9','오탐과 미탐',['오탐과 미탐']],
  ['sq12-9','오탐은 울림, 미탐은 조용함',['오탐','미탐']],
  ['sq12-9','False Positive, False Negative',['오탐','미탐']],
  ['sq14-9','장치 파일',['장치 파일']],
  ['sq06-10','운영기준 준수 표시나',['운영기준 준수 표시']],
  ['sq15-1','301 Moved Permanently다',['301 Moved Permanently']],
  ['sq20-7','기본계획과 시행계획',['기본계획과 시행계획']],
  ['sq21-1','기본계획',[]],
  ['sq20-16','평가기관과 대상기관, 대상시스템',['평가기관','대상기관','대상시스템']],
  ['sq21-6','관계중앙행정기관의 정보보호책임관',['관계 중앙행정기관','정보보호책임관']]
 ])assert.deepEqual(matches(id,text),titles,id+' '+text);
 for(const [id,key,full] of [
  ['sq03-2','IP','Initial Permutation'],['sq12-1','IP','Internet Protocol'],
  ['sq19-4','BCP','Best Current Practice'],['sq16-7','BCP','Business Continuity Plan'],
  ['sq08-2','MAC','Mandatory Access Control'],['sq05-5','MAC','Message Authentication Code'],
  ['sq12-1','MAC','Media Access Control'],['sq06-1','RA','Registration Authority'],['sq18-3','RA','Recognition Arrangement']
 ]){
  assert.equal(run("securityLookup('"+key+"','"+id+"').full.get('"+key+"')"),full);
  assert.equal(run("partNames('"+id+"','"+key+"').get('"+key+"')"),full);
 }
}
// 정보보호론 연습 해설 화면에서 보기와 설명을 모두 포함해 연결할 용어가 남아 있어야 한다.
{
 const missing=run(`(()=>{
  const missing=[];
  for(const [id,lesson] of Object.entries(PRACTICE_BANK)){
   if(!id.startsWith('secq-'))continue;
   const part=PARTS.partOf(id);
   for(const q of lesson.variants){
    const by=Practice.explainByChoice(q);
    const nodes=by?[choiceExplanations(q,by,0)]:explanationParts(q.explanation||'');
    if(!/^sq\\d/.test(part)||!nodes.some(node=>node.all.some(n=>n._text&&securityMatches(n._text,part).length)))missing.push(id);
   }
  }
  return missing;
 })()`);
 assert.deepEqual(Array.from(missing),[],'정보보호론 사전 링크가 없는 연습 해설');
}
// v428 정보보호론 기초 개념: 9급 기출에 나온 줄만 노랗게(b-gichul) + '기출 N' 칩, 위에 안내 한 줄. 다른 과목 상자는 칠하지 않는다.
{const has=(n,c)=>n.classes.has(c)||String(n.className||'').split(' ').includes(c),marks=()=>{const all=doc.querySelector('#basicsBody').all;return {hit:all.filter(n=>has(n,'b-gichul')).length,chips:all.filter(n=>has(n,'b-gichul-n')).map(n=>n.textContent),note:all.some(n=>has(n,'b-gichul-note'))};};
 const cx=run("conceptItems('정보보호론').find(x=>x.part).id"),part=run("conceptItems('정보보호론').find(x=>x.part).part.id");
 run('openBasics('+JSON.stringify(cx)+')');let m=marks();assert.ok(m.hit>0&&m.chips.length>0&&m.chips.every(t=>/^기출 \d+$/.test(t))&&m.note,'기초 개념 공부(정보보호론): 기출 줄 '+m.hit);
 run('openBasics('+JSON.stringify(part)+')');m=marks();assert.ok(m.hit>0&&m.note,'파트 기초 개념(정보보호론): 기출 줄 '+m.hit);
 const ccx=run("conceptItems('컴퓨터일반').find(x=>x.part).id");run('openBasics('+JSON.stringify(ccx)+')');m=marks();assert.equal(m.hit,0,'컴퓨터일반은 칠하지 않음');assert.equal(m.note,false);
 assert.equal(run('hitNow'),null,'그린 뒤 횟수표를 비움');run("go('home')");}
// v432 반드시 외울 것: must가 있는 상자의 단원 첫 파트는 펼친 블록(v501부터 요약이 있으면 닫힘)(줄마다 '기출 N: 2017 국가 10' 꼴 출처), 다음 파트는 닫힌 블록.
{const has=(n,c)=>n.classes.has(c)||String(n.className||'').split(' ').includes(c),blocks=()=>doc.querySelector('#basicsBody').all.filter(n=>has(n,'b-must'));
 const xs=run("conceptItems('정보보호론').filter(x=>x.unit===conceptItems('정보보호론').find(y=>conceptUnitMap(y.unit.id).box==='sec-is04').unit).map(x=>x.id)");assert.ok(xs.length>=2,'sec-is04 파트');
 run('openBasics('+JSON.stringify(xs[0])+')');let b=blocks();assert.equal(b.length,1,'첫 파트에 블록 하나');assert.equal(b[0].open,false,'요약이 있는 단원은 첫 파트도 닫힘(v501)');
 const all=doc.querySelector('#basicsBody').all,src=all.filter(n=>has(n,'b-must-src')).map(n=>n.textContent);
 assert.equal(src.length,run("BASICS.box('sec-is04').must.lines.length"),'줄마다 출처');assert.ok(src.every(t=>/^기출 \d+: \d{4} (국가|지방|지방 추가) \d+/.test(t)),'출처 꼴: '+src[0]);
 assert.ok(all.some(n=>has(n,'b-must-scope'))&&all.some(n=>has(n,'b-must-drop')),'범위와 버릴 것');
 run('openBasics('+JSON.stringify(xs[1])+')');b=blocks();assert.equal(b.length,1);assert.equal(b[0].open,false,'다음 파트는 닫힘');run("go('home')");}
// 고리는 본문 바로 아래, 출처 앞에 표시하며 고리가 없는 줄은 빈 요소를 만들지 않는다.
{
 const block=run("mustBlock(BASICS.box('sec-is05'))"),lists=block.children.filter(n=>n.tag==='ol'),items=lists.flatMap(n=>n.children);
 const lines=run("BASICS.box('sec-is05').must.lines"),groups=run("BASICS.box('sec-is05').must.groups");
 assert.equal(items.length,lines.length);
 // v500: 소제목마다 머리 줄 하나와 목록 하나, 번호는 이어진다(두 번째 목록부터 start).
 const heads=block.children.filter(n=>n.classes?.has('b-must-group')||String(n.className||'').split(' ').includes('b-must-group')).map(n=>n.textContent);
 assert.equal(JSON.stringify(heads),JSON.stringify(groups),'소제목 머리 줄');assert.equal(lists.length,groups.length,'소제목마다 목록');
 {let c=0;for(const [k,ol]of lists.entries()){if(k)assert.equal(String(ol.getAttribute('start')),String(c+1),'번호 이어짐');c+=ol.children.length;}}
 for(const [i,li]of items.entries()){
  const hooks=li.children.filter(n=>n.className==='b-must-hook');
  assert.equal(hooks.length,lines[i].hook?1:0,'고리 유무: '+i);
  if(hooks.length){assert.equal(hooks[0].textContent,'고리: '+lines[i].hook);assert.equal(li.children.at(-2),hooks[0]);assert.equal(li.children.at(-1).className,'b-must-src');}
 }
 const literal=run("mustBlock({must:{lines:[{text:'본문',hook:'<b>고리</b>',src:[]}]}})");
 assert.equal(literal.children[1].children[0].children[1].textContent,'고리: <b>고리</b>','고리는 HTML이 아닌 문자열로 표시');
}
// v508: 파트 강의는 펼치고 단원 전체 요약과 기존 줄은 참고 자료로 접는다.
{
 const has=(n,c)=>String(n.className||'').split(' ').includes(c)||n.classes.has(c);
 for(const pid of ['sq06-1','sq06-2','sq06-3']){
  run('openBasics('+JSON.stringify(pid)+')');
  const body=nodes.get('#basicsBody'),start=body.children.find(n=>has(n,'part-start')),reference=body.children.find(n=>has(n,'course-reference'));
  assert.ok(start?.open&&start.dataset.part===pid,pid+' 해당 파트 강의만 펼침');
  assert.ok(start.all.some(n=>has(n,'course-review')),pid+' 시험 기준과 보기 비교');
  assert.ok(!body.children.some(n=>has(n,'first-lesson')&&n!==start),'다른 단원 강의 섞임');
  assert.ok(has(body.children[body.children.indexOf(start)+1],'basics-solve'),'강의 다음에 정규 문제 풀기');
  assert.ok(reference&&!reference.open,pid+' 기존 자료 접힘');
  const details=reference.children.filter(n=>n.tag==='details');
  const sum=details.find(n=>has(n,'b-summary')),lesson=details.find(n=>has(n,'b-steps')),main=details.find(n=>n.children[0]?._text.startsWith('자세한 설명: '));
  assert.ok(sum&&!sum.open,pid+' 요약은 참고 자료에 접힘');assert.ok(sum.children[0]._text.startsWith('요약: '),pid+' 요약 제목');
  assert.ok(sum.children.some(n=>n.tag==='h4'),pid+' 요약 소제목');
  assert.ok(main&&!main.open,pid+' 자세한 설명은 접힘');assert.ok(details.indexOf(sum)<details.indexOf(main),'요약이 먼저');
  const must=details.find(n=>has(n,'b-must'));assert.ok(!must||!must.open,pid+' 외울 것은 접힘');
  if(pid!=='sq06-3'){assert.ok(lesson&&!lesson.open,pid+' 차근차근 설명은 접힘');assert.equal(lesson.children[0]._text,'차근차근 설명');}
  else assert.ok(!lesson,'다른 파트에 설명 없음');
 }
 const feedback=run("basicsDetails('기초 개념',BASICS.box('sec-is06'),null,'skip')");
 assert.ok(!feedback.all.some(n=>has(n,'b-steps')||has(n,'b-summary')),'해설의 기초 개념에는 추가하지 않음');run("go('home')");
}
// v491: '찍었음' 표시는 학습 기록을 바꾸지 않고 저장, 병합에도 남는다.
// v502: 틀렸거나 찍은 문제만 풀기(paperWrongOnly, wrongOrGuessedIds, #paperWrongLabel)는 지웠다. 그 필터 검사는 지웠다.
{
 run("data.history=[];delete data.quizFeedback;delete data.activePractice;openScope({subject:'영어',topic:'Day 2'})");
 assert.equal(run('typeof paperWrongOnly'),'undefined','v502: 틀렸거나 찍은 문제만 옵션은 지웠다');assert.equal(run('typeof wrongOrGuessedIds'),'undefined');
 const id=run('data.activePractice.cardId'),quiz=run('data.activePractice.exercise');
 run('answerPractice('+JSON.stringify(id)+','+JSON.stringify(quiz.type==='choice'?quiz.correctIndex:quiz.answers[0])+')');
 const before=run('JSON.stringify({cards:data.cards,history:data.history,session:data.session,views:data.explanationViews})');
 const toggle=()=>nodes.get('#card').all.find(n=>n.id==='guessToggle');
 assert.equal(toggle()._text,'찍었음');assert.equal(toggle().attrs['aria-pressed'],'false');toggle().onclick();
 assert.equal(toggle().attrs['aria-pressed'],'true');
 assert.equal(run('JSON.stringify({cards:data.cards,history:data.history,session:data.session,views:data.explanationViews})'),before,'표시는 일정, 점수 원본, 이어하기 불변');
 assert.equal(run('readLegacy(localStorage.getItem(KEY),KEY,false).guessMarks.find(r=>r.cardId==='+JSON.stringify(id)+').guess'),true,'저장 후 불러와도 유지');
 assert.equal(run('foldIn({...data,guessMarks:[]},data).guessMarks.find(r=>r.cardId==='+JSON.stringify(id)+').guess'),true,'저장소 병합 보존');
 toggle().onclick();assert.equal(toggle().attrs['aria-pressed'],'false');
}
// v494: en-day hides the rule title only before answering; notes retain the original full title.
{
 const header=()=>nodes.get('#card').all.find(n=>n.tag==='small')._text;
 const saveOpinion=(id,stage,expected)=>{
  nodes.get('#card').all.find(n=>n.className==='note-toggle').onclick();
  run('data.noteDraft.text="제목 회귀 검사";render()');
  nodes.get('#card').all.find(n=>n.tag==='button'&&n._text==='보내기').onclick();
  const note=run('data.notes.at(-1)');
  assert.equal(note.cardId,id);assert.equal(note.stage,stage);assert.equal(note.question,expected,'의견에는 숨기기 전 제목과 문제 원문 보존');
 };
 const cases=[
  {subject:'영어',topic:'Day 1'},
  {subject:'영어',topic:'Day 7',id:'en-day7-026',wrong:true},
  {subject:'영어',topic:'Day 15'},
  {subject:'영어',prefix:'en-formula-'},
  {subject:'영어',round:'paper-'+englishPaper},
  {subject:'한국사',round:'lecture-02'},
  {subject:'컴퓨터일반'},
  {subject:'정보보호론'},
  {subject:'국어',topic:'논리 1장'}
 ];
 for(const {id:target,prefix,wrong,...scope} of cases){
  run('data.history=[];delete data.quizFeedback;delete data.activePractice;openScope('+JSON.stringify(scope)+')');
  for(let i=0;i<8&&!run('data.activePractice');i++)await flush();
  if(target||prefix){
   const ids=Array.from(run('catalogOrder(data.cards.filter(c=>isPlayable(c)&&inCurrent(c))).map(c=>c.id)'));
   const index=target?ids.indexOf(target):ids.findIndex(id=>id.startsWith(prefix));
   assert.ok(index>=0,'제목 검사 대상: '+(target||prefix));run('paperJump('+index+')');
  }
  const id=run('data.activePractice.cardId'),quiz=run('data.activePractice.exercise');
  const format=quiz.type==='text'?'직접 쓰기':quiz.choiceImages?'사진 객관식':'객관식';
  const full=run(`(()=>{const card=data.cards.find(c=>c.id===${JSON.stringify(id)}),lesson=PRACTICE_BANK[card.id],paper=Gichul.get(card.id),summary=STUDY_REVIEW_CATALOG.questions[card.id];return card.subject+' '+(lesson?.title||(paper?Gichul.title(paper):summary?StudyTopics.title(studyTopic(card.id))+' 복습 '+summary.number+'번, 자체 제작':'개념 복습'))+' (${format})';})()`);
  const hidden=id.startsWith('en-day');
  assert.equal(header(),hidden?'영어 ('+format+')':full,'답변 전 제목: '+id);
  if(hidden){
   saveOpinion(id,'question',full+'\n'+quiz.question);
   run('render()');assert.equal(header(),'영어 ('+format+')','다시 그려도 규칙 제목 숨김');
  }
  const answer=quiz.type==='choice'?(wrong?(quiz.correctIndex+1)%quiz.choices.length:quiz.correctIndex):quiz.answers[0];
  run('answerPractice('+JSON.stringify(id)+','+JSON.stringify(answer)+')');
  assert.equal(run('data.quizFeedback.result'),wrong?'wrong':'correct');
  assert.ok(nodes.get('#card').all.some(n=>n.tag==='small'&&n._text===full),'답변 후 원래 제목: '+id);
  if(hidden)saveOpinion(id,'explanation',full+'\n'+quiz.question);
 }
 console.log('PASS app v494: en-day question titles hidden, feedback titles and note questions preserved; other subjects, English formulas and past papers unchanged');
}
console.log('PASS app: every card is one question (Day 1 핵심 '+total+'; 영어 Day, 국어 장 범위 줄은 "안 푼 핵심 문제 M/N, 첫 시도 …", 홈/과목 "안 푼 핵심 문제 M/N", 문항/카드 말 없음), v502 핵심 문제 중 안 푼 문제만 번호 순서로('+normal+'/'+total+'), 푼 문제(맞힘, 틀림, 기출 회차 포함)는 다시 나오지 않고 다 푼 범위와 회차는 끝 화면만, 이전/건너뛰기/번호 고르기는 안 푼 문제 사이에서; 대기열 모드, 외운 문제, 더 풀기, 오답/찍음 필터는 지웠다(찍음 표시는 기록 불변); 기출 회차는 '+paperOrder.length+'문항, 한능검 79회는 원문 순서, 회차 점수와 기록은 그대로; 기출 회차 파일은 시작 때 0개, 열 때 그 회차 하나만 받고, 받기 실패는 다시 불러오기로 복구; 채점 화면에 해설과 문제 다시 보기 유지, 단원 자료 제외');
})().catch(e=>{console.error(e);process.exit(1);});
