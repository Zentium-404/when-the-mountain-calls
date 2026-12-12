// Node 22, standard library only. Executes the actual inline browser script.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(script,'Inline game script exists');
const errors=[];
const context2d=new Proxy({}, {get:(target,name)=>target[name]??(()=>{}),set:(target,name,value)=>(target[name]=value,true)});
const elements=new Map();
function element(id){
 if(!elements.has(id))elements.set(id,{id,innerHTML:'',textContent:'',value:'',hidden:true,style:{},dataset:{},clientWidth:980,clientHeight:580,width:0,height:0,focus(){},getContext(){return context2d;},addEventListener(){}});
 return elements.get(id);
}
const sandbox={console:{log:console.log,warn:console.warn,error:(...args)=>errors.push(args.map(String).join(' '))},document:{getElementById:element,querySelectorAll:()=>[],addEventListener(){}},window:{devicePixelRatio:1,addEventListener(){}},crypto:{getRandomValues:a=>(a[0]=123456,a)}};
vm.createContext(sandbox);
vm.runInContext(script,sandbox,{filename:'index.html:inline',timeout:10000});
assert.equal(errors.length,0,'Initialization must not be caught by the browser error handler');
const api=sandbox.window.MountainDiagnostics;
assert.ok(api,'Diagnostics interface exists');
const press=(key,shiftKey=false)=>api.step({key,shiftKey,ctrlKey:false,metaKey:false,altKey:false,preventDefault(){}});
const snapshot=g=>JSON.stringify({map:g.map,spawn:g.spawn,exit:g.exit,goal:g.goal,charm:g.charmSpot,camp:g.camp,quest:g.quest,clue:g.clue,ground:g.ground,enemies:g.enemies});

// Independent BFS uses the game's legal step predicate, not its flood routine.
// In particular it respects one-way cliffs and disallows diagonal corner cuts.
function reachable(g){
 const seen=new Set([g.spawn.y*49+g.spawn.x]),queue=[g.spawn];
 const dirs=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]];
 for(let i=0;i<queue.length;i++){
  const p=queue[i];
  for(const [dx,dy] of dirs){const x=p.x+dx,y=p.y+dy,k=y*49+x;if(!seen.has(k)&&api.canStep(g.map,p.x,p.y,x,y)){seen.add(k);queue.push({x,y});}}
 }
 return seen;
}
function regionChecks(g,seed,region){
 const seen=reachable(g);
 for(const [name,p] of [['exit',g.exit],['goal',g.goal],['charm',g.charmSpot],['camp',g.camp]])assert.ok(seen.has(p.y*49+p.x),`${seed} region ${region+1}: spawn -> ${name}`);
 assert.equal(g.map[g.exit.y][g.exit.x],'>','Exit glyph survives placement');
 assert.ok(g.enemies.every(e=>seen.has(e.y*49+e.x)),'Every encounter starts reachable');
 assert.ok(g.ground.every(e=>seen.has(e.y*49+e.x)),'Every pickup starts reachable');
 assert.ok(g.enemies.every(e=>e.intent&&e.intent.symbol.length===1),'Every enemy has a one-character intent');
}
let maps=0;
for(let n=0;n<20;n++){
 const seed=`smoke-mountain-${n}`;
 const runs=[];
 for(let repetition=0;repetition<2;repetition++){
  api.start(seed);
  const states=[];
  for(let region=0;region<9;region++){
   if(region){api.state.region=region;api.generateRegion(region);}
   regionChecks(api.state,seed,region);states.push(snapshot(api.state));maps++;
  }
  runs.push(states);
 }
 assert.deepEqual(runs[0],runs[1],`${seed}: all maps, quests, clues, encounters and loot are deterministic`);
}
console.log(`PASS: 20 seeds × 9 regions × 2 generations = ${maps} checked maps; all exit, goal, charm and camp routes reachable.`);
console.log('PASS: matching seeds produce identical maps, quests, clues, starting enemies and pickups in all nine regions.');

const moveKeys=['w','a','s','d','y','u','b','n'];
let totalTurns=0,totalDeaths=0;
for(const seed of ['random-play-ice','random-play-crags','random-play-snow']){
 const rng=api.mulberry32(api.hashSeed(seed+'-controller'));
 api.start(seed);
 let turns=0,inputs=0,deaths=0,life=0;
 while(turns<500){
  assert.ok(++inputs<10000,`${seed}: random driver keeps taking real turns`);
  if(api.state.status!=='playing'){
   assert.equal(api.state.status,'dead');assert.equal(api.state.player.hp,0);assert.ok(api.state.cause);deaths++;api.start(`${seed}-life-${++life}`);
  }
  const before=api.state.turn,r=rng();
  if(r<.68)press(moveKeys[Math.floor(rng()*moveKeys.length)],rng()<.2);
  else if(r<.82)press('.');
  else if(r<.87)press('f');
  else if(r<.92){press('e');press(String(1+Math.floor(rng()*3)));press('Escape');}
  else if(r<.96){press('g');press('Escape');}
  else press('>');
  const g=api.state;
  assert.ok(Number.isFinite(g.player.hp),'HP remains finite');
  assert.ok(g.player.hp>=0,'Damage handling clamps HP to zero');
  if(g.player.hp===0){assert.equal(g.status,'dead','Zero HP ends the run');assert.ok(g.cause,'Death has a cause');}
  assert.ok(g.player.energy>=0&&g.player.energy<=12,'Energy bounds');
  assert.ok(g.pack.length<=6,'Pack capacity');
  assert.ok(g.player.hp<=24,'HP maximum');
  assert.ok(g.map[g.player.y][g.player.x]!=='#','Player never enters walls');
  turns+=g.turn-before;
 }
 totalTurns+=turns;totalDeaths+=deaths;
 console.log(`PASS: ${seed}: ${turns} simulated turns (${inputs} keyboard inputs; ${deaths} handled deaths and fresh lives).`);
}
assert.equal(totalTurns,1500);
assert.equal(errors.length,0,'No browser-safe wrappers caught errors');

// Controlled arenas exercise the actual keyboard turn resolver.
function arena(){
 api.start('combat-fixture');const g=api.state;
 g.map=Array.from({length:29},(_,y)=>Array.from({length:49},(_,x)=>x===0||y===0||x===48||y===28?'#':'.'));
 g.enemies=[];g.ground=[];g.player.x=10;g.player.y=10;g.player.hp=24;g.player.energy=12;g.tool=null;g.weapon=null;return g;
}
function foe(g,overrides){
 const e={x:8,y:10,hp:9,maxHP:9,damage:5,name:'Fixture warden',glyph:'w',color:'#ffffff',kind:'warden',boss:false,awake:true,stun:0,snowRest:0,facing:[1,0],intent:null,...overrides};g.enemies.push(e);return e;
}
{
 const g=arena();const e=foe(g,{x:9,intent:{type:'windup',symbol:'?',label:'wind-up',target:{x:10,y:10}}});
 press('.');assert.equal(e.intent.type,'slam');press('s');assert.equal(g.player.hp,24,'Locked-square heavy hit can be dodged');assert.equal(e.intent.type,'recover');
}
{
 const g=arena();const e=foe(g,{x:7,kind:'ram',name:'Fixture ram',intent:{type:'charge',symbol:'!',label:'charge',dx:1,dy:0}});
 g.map[10][14]='#';press('s');assert.equal(g.player.hp,24,'Sidestep avoids charge');assert.equal(e.stun,2,'Wall collision stuns for two turns');press('.');assert.equal(e.stun,1);press('.');assert.equal(e.stun,0);
}
{
 const g=arena();foe(g,{x:11,y:11,kind:'wolf',intent:{type:'attack',symbol:'x',label:'attack'}});g.map[10][11]='#';g.map[11][10]='#';
 press('.');assert.equal(g.player.hp,24,'No enemy attacks through a blocked diagonal');
 const before=g.turn;press('n');assert.equal(g.turn,before,'Player cannot attack through a blocked diagonal');
}
{
 const g=arena();g.map[10][11]='~';press('d');assert.equal(g.player.x,12,'Ice slides one additional tile');
}
{
 const g=arena();g.map[10][11]='"';const before=g.player.energy;press('d');assert.equal(g.player.energy,before-2,'Snow costs two energy');
}
{
 const g=arena();g.tool='buckler';foe(g,{x:11,kind:'wolf',intent:{type:'attack',symbol:'x',label:'attack'}});press('.');assert.equal(g.player.hp,24,'Buckler blocks the first hit');
}
{
 const g=arena();g.player.hp=1;foe(g,{x:11,kind:'wolf',intent:{type:'attack',symbol:'x',label:'attack'}});press('.');assert.equal(g.status,'dead');assert.equal(g.player.hp,0);assert.ok(g.cause);
}
console.log('PASS: targeted combat checks: delayed strike dodge, ram collision and two-turn stun, blocked-corner melee, ice, snow, buckler, and lethal damage.');
{
 const g=arena();const e=foe(g,{x:7,intent:{type:'move',symbol:':',dx:1,dy:0}});
 g.map[10][8]='"';press('.');assert.equal(e.x,8);assert.equal(e.intent.type,'snowrest');
 press('.');assert.equal(e.x,8,'Enemy spends its next beat recovering in deep snow');
}
{
 const g=arena();g.weapon='staff';g.player.x=9;g.player.y=9;
 const e=foe(g,{x:11,y:11,awake:false,intent:{type:'sleep',symbol:'z'}});
 g.map[10][11]='#';const before=e.hp;press('n');
 assert.equal(e.hp,before,'Staff cannot reach through the blocked second diagonal corner');
}
console.log('PASS: enemy deep-snow recovery and staff range-two corner blocking.');
assert.equal(errors.length,0);
console.log(`ALL SMOKE TESTS PASSED: ${maps} maps, ${totalTurns} random-play turns, ${totalDeaths} handled random-play deaths; no exceptions.`);
