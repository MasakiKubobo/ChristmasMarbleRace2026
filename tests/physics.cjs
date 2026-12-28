// Run from the repository root: node tests/physics.cjs
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync(process.argv[2] || 'index.html','utf8');
const code = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const game = {exports:{}};
new Function('module','exports',code)(game,game.exports);
const {makeRace,stepGame,COURSE,DT,HOLE,BR,surfaceHeight} = game.exports;
let count=0,min=Infinity,max=0,immediate=0,earlyDrops=0,clashes=0,lateWins=0,firstWins=0,maxSpeed=0,rolls=0,rollSeconds=0,rollDistance=0,rollBalls=0,totalBalls=0;
assert.ok(COURSE.length>=120,'Dense obstacle course');
assert.equal(COURSE.filter(o=>o.type==='ramp').length,7,'Seven physical rolling slopes');
assert.ok(surfaceHeight(BR)>surfaceHeight(HOLE),'Actual 3D slope');
for(const teams of [2,6,12,24]){
 for(let seed=1;seed<=30;seed++){
  let x=(seed*2654435761)>>>0;
  const rng=()=>((x=(1664525*x+1013904223)>>>0)/4294967296);
  const r=makeRace(Array.from({length:teams},(_,i)=>'Team '+(i+1)),rng);
  let movedDuringTrack=false,prev=null;
  while(r.falls.length<teams&&r.time<180){
   const before=r.time,{arrivals,drops}=stepGame(r);
   assert.ok(Math.abs(r.time-before-DT)<1e-8,'Shared fixed-step clock');
   if(r.arrivals.length>0&&r.arrivals.length<teams){
    const first=r.arrivals[0];
    if(prev&&Math.hypot(first.bx-prev.x,first.by-prev.y)>.001&&first.bowlAge>0)movedDuringTrack=true;
    prev={x:first.bx,y:first.by};
   }
   if(drops.length&&r.arrivals.length<teams)earlyDrops+=drops.length;
   clashes+=r.events.filter(e=>e.kind==='clash').length;r.events.length=0;
   for(const b of r.balls)if(b.arrived&&!b.done)maxSpeed=Math.max(maxSpeed,Math.hypot(b.bvx,b.bvy,b.bvz));
  }
  assert.equal(r.arrivals.length,teams,'All balls arrive');
  assert.equal(r.falls.length,teams,'All balls fall');
  assert.equal(new Set(r.arrivals.map(b=>b.id)).size,teams);
  assert.equal(new Set(r.falls.map(b=>b.id)).size,teams);
  assert.ok(r.order.every((b,i)=>b.rank===i+1&&b.done&&Number.isFinite(b.bx)&&Number.isFinite(b.by)&&Number.isFinite(b.bz)&&Math.hypot(b.bx,b.by)<=HOLE+1));
  assert.ok(r.order.every((b,i)=>i===0||b.finish>=r.order[i-1].finish),'First ball to finish wins');
  assert.equal(r.order[0],r.falls[0]);
  assert.ok(r.arrivals.every(b=>b.finish>=b.arrival));
  for(const b of r.balls){totalBalls++;rollSeconds+=b.rollTime;rollDistance+=b.rollDistance;if(b.rollTime>.3)rollBalls++;}if(r.balls.some(b=>b.rollTime>.3))rolls++;
  if(movedDuringTrack)immediate++;
  if(r.order[0].arrivalRank===teams)lateWins++;
  if(r.order[0].arrivalRank===1)firstWins++;
  min=Math.min(min,r.time);max=Math.max(max,r.time);count++;
 }
}
assert.ok(immediate>=count*.95,'First entrants move while others race');
assert.ok(earlyDrops>0,'Some balls fall while others are still on track');
assert.ok(clashes>0,'3D sphere collision events detected');
assert.ok(rollBalls>totalBalls*.7,'Most balls have sustained ramp contact');
assert.ok(rollSeconds/totalBalls>.7,'Rolling is substantial, not just isolated hits');
assert.ok(maxSpeed>700,'High-speed spiral reaches its intended speed range');
console.log(`PASS: ${count} races, ${min.toFixed(1)}–${max.toFixed(1)}s, immediate overlap ${immediate}/${count}, ${earlyDrops} pre-last-arrival drops, ${clashes} energetic sphere impacts, peak speed ${maxSpeed.toFixed(1)}, first/last entrants won ${firstWins}/${lateWins} races, ramp contact ${rollBalls}/${totalBalls} balls, mean ${(rollSeconds/totalBalls).toFixed(2)}s / ${(rollDistance/totalBalls).toFixed(0)} units.`);
