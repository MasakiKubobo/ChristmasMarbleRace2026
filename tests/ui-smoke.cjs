// Lightweight DOM/Canvas contract test; not a substitute for visual browser QA.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2]||'index.html','utf8');
const code=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
class Element {
 constructor(tagName='DIV'){this.tagName=tagName.toUpperCase();this.children=[];this.style={setProperty(){}};this.listeners={};this.hidden=false;this.disabled=false;this.textContent='';this.value='';this.scrollTop=0;}
 append(...nodes){for(const n of nodes)this.children.push(...(n.tagName==='FRAGMENT'?n.children:[n]))}
 replaceChildren(...nodes){this.children=[];this.append(...nodes)}
 setAttribute(){} addEventListener(name,fn){this.listeners[name]=fn} click(){if(!this.disabled)this.onclick?.()} getBoundingClientRect(){return {width:1120,height:760}}
}
const els={};for(const m of html.matchAll(/\bid="([^"]+)"/g))els[m[1]]=new Element();
els.canvas.getContext=()=>new Proxy({}, {get(o,key){
 if(key in o)return o[key];if(key==='createRadialGradient'||key==='createLinearGradient')return(...a)=>{assert.ok(a.every(Number.isFinite),'gradient coordinates');return{addColorStop(){}}};
 if(key==='measureText')return t=>({width:String(t).length*7});return(...args)=>{assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite),String(key));};
}});
const lookup=id=>{assert.ok(els[id],'Missing DOM id: '+id);return els[id]};
let now=0,frame,x=13579;
const document={getElementById:lookup,createElement:t=>new Element(t),createDocumentFragment:()=>new Element('fragment'),addEventListener(){},activeElement:null,documentElement:{}};
const sandbox={document,window:{},localStorage:{getItem(){return null},setItem(){}},crypto:{getRandomValues(a){for(let i=0;i<a.length;i++){x=(1664525*x+1013904223)>>>0;a[i]=x;}return a}},performance:{now:()=>now},devicePixelRatio:1,ResizeObserver:class{constructor(fn){this.fn=fn}observe(){this.fn()}},requestAnimationFrame:fn=>{frame=fn},clearTimeout(){},setTimeout(){},confirm:()=>true,console};
vm.runInNewContext(code,sandbox,{filename:'index.html'});
const tick=(ms=1000/60)=>{now+=ms;frame(now)};
assert.equal(els.teamFields.children.length,6);
els.plus.click();assert.equal(els.teamFields.children.length,7);
els.teamFields.children[0].children[1].value='QA Team';els.teamFields.children[0].children[1].listeners.input();
els.startBtn.click();for(let i=0;i<240;i++)tick();assert.equal(els.status.textContent,'LIVE RACE');
els.pauseBtn.click();tick();const frozen=els.clock.textContent;for(let i=0;i<60;i++)tick();assert.equal(els.clock.textContent,frozen);
els.pauseBtn.click();els.cameraBtn.click();assert.match(els.cameraBtn.textContent,/全体/);
let sawTransition=false,sawFinal=false,sawDuel=false,sawOverlap=false;
for(let i=0;i<15000;i++){tick();if(els.status.textContent==='SPIRAL OPEN')sawTransition=true;if(els.status.textContent==='SPIRAL LIVE'||els.status.textContent==='FINAL DUEL')sawFinal=true;if(sawTransition&&els.sideStatus.textContent.includes('前半コースに'))sawOverlap=true;if(els.status.textContent==='FINAL DUEL')sawDuel=true;if(els.resultOverlay.hidden===false&&els.resultList.children.length===7)break}
assert.ok(sawTransition,'Seamless final transition reached');assert.ok(sawOverlap,'Track and bowl overlap visibly');assert.ok(sawFinal,'Survival stage reached');assert.ok(sawDuel,'Duel state reached');
assert.equal(els.resultList.children.length,7);
assert.equal(els.resultList.children[0].children[0].textContent,'1番');assert.ok(els.winnerName.textContent);
assert.equal(els.status.textContent,'COMPLETE');
els.newBtn.click();assert.equal(els.setup.hidden,false);assert.equal(els.teamFields.children[0].children[1].value,'QA Team');
console.log('PASS: team configuration, start, pause/resume, overview camera, continuous transition, overlapping 3D final, duel, results, return to setup (mock DOM / canvas).');
