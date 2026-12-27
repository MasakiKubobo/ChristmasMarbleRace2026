// Run from the repository root: node tests/physics.cjs
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
const code = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const game = {exports:{}};
// Execute only the project's own inline script in Node, without a document.
new Function('module','exports',code)(game,game.exports);
const {makeRace,stepRace,startBowl,stepBowl,HOLE} = game.exports;
let count=0,trackMin=Infinity,trackMax=0,bowlMin=Infinity,bowlMax=0,upsets=0;
for(const teams of [2,6,12,24]){
 for(let seed=1;seed<=30;seed++){
  let x=(seed*2654435761)>>>0;
  const rng=()=>((x=(1664525*x+1013904223)>>>0)/4294967296);
  const r=makeRace(Array.from({length:teams},(_,i)=>'Team '+(i+1)),rng);
  while(r.arrivals.length<teams&&r.time<120){stepRace(r);r.events.length=0;}
  assert.equal(r.arrivals.length,teams,'All teams arrive');
  assert.equal(new Set(r.arrivals.map(b=>b.id)).size,teams);
  assert.ok(r.arrivals.every((b,i)=>b.arrivalRank===i+1));
  trackMin=Math.min(trackMin,r.time);trackMax=Math.max(trackMax,r.time);
  startBowl(r);
  while(r.falls.length<teams&&r.bowlTime<100){stepBowl(r);r.events.length=0;}
  assert.equal(r.falls.length,teams,'Every marble falls through the hole');
  assert.equal(new Set(r.falls.map(b=>b.id)).size,teams);
  assert.ok(r.order.every((b,i)=>b.rank===i+1&&b.done&&Number.isFinite(b.bx)&&Number.isFinite(b.by)&&Math.hypot(b.bx,b.by)<=HOLE+1));
  assert.ok(r.order.every((b,i)=>i===0||b.finish<=r.order[i-1].finish),'Last ball to fall wins');
  assert.equal(r.order[0],r.falls.at(-1));
  if(r.order[0].arrivalRank!==1)upsets++;
  bowlMin=Math.min(bowlMin,r.bowlTime);bowlMax=Math.max(bowlMax,r.bowlTime);count++;
 }
}
console.log(`PASS: ${count} races, track ${trackMin.toFixed(1)}–${trackMax.toFixed(1)}s, final ${bowlMin.toFixed(1)}–${bowlMax.toFixed(1)}s, ${upsets} non-first-arrival winners.`);
