// Lightweight DOM/Canvas/Web Audio contract test; not a substitute for visual/audio QA.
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
let imageDraws=0,largeImageDraws=0;
const makeContext=()=>new Proxy({}, {get(o,key){
 if(key in o)return o[key];if(key==='createRadialGradient'||key==='createLinearGradient')return(...a)=>{assert.ok(a.every(Number.isFinite),'gradient coordinates');return{addColorStop(){}}};
 if(key==='drawImage')return(...args)=>{imageDraws++;if(args.at(-1)>180)largeImageDraws++;assert.ok(args.slice(1).every(Number.isFinite));};
 if(key==='measureText')return t=>({width:String(t).length*7});return(...args)=>{assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite),String(key));};
}});
els.canvas.getContext=makeContext;
const lookup=id=>{assert.ok(els[id],'Missing DOM id: '+id);return els[id]};
let now=0,frame,x=13579;
const audio={osc:0,noise:0,landing:0,rolling:0,comp:0,masterChanges:[],musicStarts:[],groundStarts:0,musicStops:[]};
const param=(freq=false)=>({value:0,last:0,setValueAtTime(v,t){assert.ok(Number.isFinite(v)&&Number.isFinite(t));this.last=v},exponentialRampToValueAtTime(v,t){assert.ok(v>0&&Number.isFinite(t));if(freq&&this.last===100&&v===31)audio.landing++},setTargetAtTime(v,t,k){assert.ok(Number.isFinite(v)&&Number.isFinite(t)&&k>0);audio.masterChanges.push(v);}});
const node=()=>({connect(){},start(){},stop(){}});
class AudioContextMock {
 constructor(){this.sampleRate=8000;this.destination={};this.state='running'}
 get currentTime(){return now/1000} resume(){this.state="running";return Promise.resolve()} suspend(){this.state="suspended";return Promise.resolve()}
 decodeAudioData(bytes){return Promise.resolve({key:bytes.key})}
 createGain(){return {...node(),gain:param()}}
 createDynamicsCompressor(){audio.comp++;return {...node(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}}
 createBuffer(ch,length){const data=new Float32Array(length);return {getChannelData(){return data}}}
 createBufferSource(){const result={...node(),loop:false,start(){if(this.buffer?.key==='ground')audio.groundStarts++;else if(this.buffer?.key)audio.musicStarts.push(this.buffer.key);else{audio.noise++;if(this.loop)audio.rolling++}},stop(){if(this.buffer?.key&&this.loop&&!this.stopped){audio.musicStops.push(this.buffer.key);this.stopped=true;}this.onended?.()}};return result}
 createBiquadFilter(){return {...node(),frequency:param(),Q:param()}}
 createOscillator(){audio.osc++;return {...node(),frequency:param(true)}}
}
const fakeData='data:image/webp;base64,dGVzdA==',storage={};
class ImageMock {constructor(){this.complete=true;this.naturalWidth=256;this.naturalHeight=256}set src(value){this._src=value;this.onload?.()}get src(){return this._src}}
const document={getElementById:lookup,createElement:t=>{const el=new Element(t);if(t==='canvas'){el.getContext=makeContext;el.toDataURL=()=>fakeData}return el},createDocumentFragment:()=>new Element('fragment'),addEventListener(){},activeElement:null,documentElement:{}};
const sandbox={document,fetch:path=>Promise.resolve({ok:true,arrayBuffer:()=>Promise.resolve({key:path.includes('fiast')?'first':path.includes('final')?'final':'ground',slice(){return this}})}),window:{AudioContext:AudioContextMock},Image:ImageMock,URL:{createObjectURL(){return 'blob:test'},revokeObjectURL(){}},localStorage:{getItem(k){return storage[k]||null},setItem(k,v){storage[k]=v}},crypto:{getRandomValues(a){for(let i=0;i<a.length;i++){x=(1664525*x+1013904223)>>>0;a[i]=x;}return a}},performance:{now:()=>now},devicePixelRatio:1,ResizeObserver:class{constructor(fn){this.fn=fn}observe(){this.fn()}},requestAnimationFrame:fn=>{frame=fn},clearTimeout(){},setTimeout(){},confirm:()=>true,console};
vm.runInNewContext(code,sandbox,{filename:'index.html'});
const tick=(ms=1000/60)=>{now+=ms;frame(now)};
async function main(){
assert.equal(els.teamFields.children.length,6);
els.plus.click();assert.equal(els.teamFields.children.length,7);
els.teamFields.children[0].children[1].value='QA Team';els.teamFields.children[0].children[1].listeners.input();
const uploader=els.teamFields.children[0].children[2].children[0];uploader.files=[{name:'team.png',size:1024,type:'image/png'}];uploader.listeners.change();assert.equal(els.startBtn.disabled,true);await new Promise(resolve=>setImmediate(resolve));
assert.equal(els.startBtn.disabled,false);assert.equal(JSON.parse(storage['marble-race-2026-icons'])[0],fakeData);assert.equal(els.teamFields.children[0].children[0].children[0].src,fakeData);
// Equip every team to exercise leader rendering independent of randomized order.
for(let i=1;i<7;i++){const upload=els.teamFields.children[i].children[2].children[0];upload.files=[{name:'team.png',size:1024,type:'image/png'}];upload.listeners.change();await new Promise(resolve=>setImmediate(resolve));}
els.startBtn.click();await new Promise(resolve=>setImmediate(resolve));for(let i=0;i<240;i++)tick();assert.deepEqual(audio.musicStarts,['first']);assert.equal(els.status.textContent,'LIVE RACE');assert.equal(els.leaderBadge.hidden,false);assert.match(els.leaderLabel.textContent,/暫定1位/);assert.ok(largeImageDraws>0,'Large custom leader backdrop drawn');assert.equal(audio.comp,1);assert.equal(audio.rolling,1);assert.ok(audio.osc>3);els.soundBtn.click();assert.match(els.soundBtn.textContent,/OFF/);els.soundBtn.click();assert.match(els.soundBtn.textContent,/ON/);
els.pauseBtn.click();tick();const frozen=els.clock.textContent;for(let i=0;i<60;i++)tick();assert.equal(els.clock.textContent,frozen);
els.pauseBtn.click();els.cameraBtn.click();assert.match(els.cameraBtn.textContent,/全体/);
let sawTransition=false,sawFinal=false,sawDuel=false,sawOverlap=false,sawWinner=false,leaderSet=new Set(),announcedRanks=new Map();
for(let i=0;i<15000;i++){tick();for(const notice of els.goalFeed.children){const main=notice.children[1],title=main.children[0].textContent,name=main.children[1].textContent;assert.match(title,/^\d+位 ゴール！$/);announcedRanks.set(Number(title.match(/^\d+/)[0]),name)}leaderSet.add(els.leaderName.textContent);if(!els.leaderBadge.hidden)assert.equal(els.leaderName.textContent,els.leaderboard.children[0].children[2].textContent,'Backdrop leader matches standings');if(els.leaderLabel.textContent.includes('1位確定'))sawWinner=true;if(els.status.textContent==='SPIRAL OPEN')sawTransition=true;if(els.status.textContent==='SPIRAL LIVE'||els.status.textContent==='FINAL DUEL')sawFinal=true;if(sawTransition&&els.sideStatus.textContent.includes('前半コースに'))sawOverlap=true;if(els.status.textContent==='FINAL DUEL')sawDuel=true;if(els.resultOverlay.hidden===false&&els.resultList.children.length===7)break}
assert.ok(sawTransition,'Seamless final transition reached');assert.ok(sawOverlap,'Track and bowl overlap visibly');assert.ok(sawFinal,'Goal race stage reached');assert.ok(sawDuel,'Duel state reached');
assert.ok(sawWinner,'First finisher immediately establishes winner');assert.ok(leaderSet.size>1,'Leader changes during race');assert.equal(els.resultList.children.length,7);
assert.equal(announcedRanks.size,7,'Every ball announces its goal');for(let i=0;i<7;i++){const result=els.resultList.children[i],live=els.leaderboard.children[i];assert.equal(result.children[0].textContent,`${i+1}位`);assert.equal(result.children[2].textContent,announcedRanks.get(i+1));assert.equal(live.children[3].textContent,'ゴール！');assert.equal(live.children[2].textContent,announcedRanks.get(i+1));}assert.match(els.winnerTime.textContent,/1位ゴール！/);assert.ok(els.winnerName.textContent);assert.equal(els.winnerIcon.children[0].children[0].src,fakeData);assert.equal(els.leaderName.textContent,els.winnerName.textContent);
assert.equal(els.status.textContent,'COMPLETE');assert.equal(audio.groundStarts,7,'One supplied landing clip for each ball');assert.equal(audio.landing,0,'No duplicate synthesized landing sound');assert.deepEqual(audio.musicStarts,['first','final'],'Each stage starts exactly once');assert.deepEqual(audio.musicStops,['first','final'],'BGM stops on stage switch and results');assert.ok(audio.osc>50&&audio.noise>30,'Layered impacts and rolling audio scheduled');
els.newBtn.click();assert.equal(els.setup.hidden,false);assert.equal(els.teamFields.children[0].children[1].value,'QA Team');assert.equal(els.teamFields.children[0].children[0].children[0].src,fakeData);els.teamFields.children[0].children[3].click();assert.equal(JSON.parse(storage['marble-race-2026-icons'])[0],'');
console.log('PASS: all 7 goal notices, chronological finish order, image upload/cache/clear, custom marble and leader backdrop, leader changes, first-finisher winner; team configuration, start, pause/resume, overview camera, continuous transition, overlapping 3D final, duel, results, return to setup (mock DOM / canvas); '+audio.groundStarts+' supplied landing clips, '+audio.osc+' oscillator layers and '+audio.noise+' noise sources scheduled.');

}
main().catch(e=>{console.error(e);process.exitCode=1});
