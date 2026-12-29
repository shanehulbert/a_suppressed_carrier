// The wall's ladder and roof. With --pretend, uses stand-in ladder marks.
import {open} from './shot.mjs'; import fs from 'fs';
const pretend=process.argv.includes('--pretend'); const file='web/models/solids.json', keep=fs.readFileSync(file);
if(pretend){const j=JSON.parse(keep);j.wall.marks={Climb_Start:[-5.02,.2,0],Climb_Exit:[-4.05,10.2,0]};const s=[];for(let k=0;k<33;k++)s.push({name:'CLIMB_R'+k,points:[-4.75,.5+k*.3,-.22,-4.7,.5+k*.3,.22,-4.7,.52+k*.3,.22]});j.wall.solids.push(...s);fs.writeFileSync(file,JSON.stringify(j));}
try{const {p,log,close}=await open({viewport:{width:320,height:200}});await p.click('#enter');await p.waitForTimeout(700);
const walk=(at,dir,secs)=>p.evaluate(([at,dir,secs])=>{const {body,T}=carrier;carrier.renderer.setAnimationLoop(null);if(at){body.feet.set(...at);body.onLadder=false}const w=new T.Vector3(...dir);let lo=99;for(let i=0;i<secs*72;i++){body.update(1/72,w);lo=Math.min(lo,body.feet.y)}return{feet:body.feet.toArray().map(v=>+v.toFixed(2)),ladder:body.onLadder,lowest:+lo.toFixed(2)}},[at,dir,secs]);
const T=async(n,...a)=>console.log(n,JSON.stringify(await walk(...a)));
console.log(await p.evaluate(()=>carrier.world.ladders.map(l=>[l.foot,l.top,l.into,l.holds.length].map(x=>JSON.stringify(x)))));
await T('walk to ladder and climb',[5.6,.17,42.6],[-1,0,0],12);
for(const d of [[-1,0,0],[0,0,1],[1,0,1],[1,0,-1],[-1,0,-1],[0,0,-1]]) await T('roof edge '+d,null,d,4);
await T('to ladder head',[4.1,10.17,42.6],[1,0,0],1);
await T('all the way down',null,[1,0,0],10);
await T('bunker ladder still works',[-1.95,0,-7.5],[0,0,1],5);
for(const d of [[0,0,-.3],[-.5,0,-.3],[.5,0,-.3],[-.2,0,-.2]]){await T('walkway edge, gentle '+d,[-1.95,2.86,-5.05],d,4);await T(' roof edge, gentle '+d,[4,10.17,42.6],[-d[2],0,d[0]],4)}
await T('walkway head on',[-1.95,2.86,-5.05],[0,0,-1],1);await T('horn side still solid',[7,0,-7],[-1,0,0],3);
const lv=()=>p.evaluate(()=>Object.fromEntries(Object.entries(carrier.sound.level).map(([k,g])=>[k,+g.gain.value.toFixed(2)])));
console.log(await p.evaluate(()=>({ctx:carrier.sound.context.state,fail:carrier.sound.failed,playing:Object.entries(carrier.sound.players).map(([k,a])=>k+' '+!a.paused+' '+a.currentTime.toFixed(1))})),await lv());
console.log(log.filter(l=>!/ReadPixels|parallel_shader/.test(l)).join('\n'));await close();}finally{fs.writeFileSync(file,keep)}
