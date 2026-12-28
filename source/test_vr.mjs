import {open} from './shot.mjs'; import fs from 'fs';
const src=fs.readFileSync('node_modules/iwer/build/iwer.min.js','utf8')+`;window.dev=new IWER.XRDevice(IWER.metaQuest3);dev.installRuntime({forceInstall:true});dev.position.set(0.4,1.7,0.6);dev.quaternion.set(0,Math.sin(.5),0,Math.cos(.5));dev.controllers.left.position.set(.2,1.2,.3);dev.controllers.right.position.set(.6,1.2,.3);`;
const {p,log,close}=await open({viewport:{width:480,height:300},init:src});
console.log('vr button',await p.isVisible('#enter-vr'),await p.textContent('#how'));await p.screenshot({path:'build/vr_title.png'});
console.log(log.join('\n').slice(0,1500));console.log(await p.evaluate(async()=>[typeof IWER,typeof window.dev,typeof navigator.xr,await navigator.xr?.isSessionSupported('immersive-vr')]));await p.click('#enter-vr',{timeout:4000});await p.waitForTimeout(2500);
const st=()=>p.evaluate(()=>{const h=new carrier.T.Vector3().setFromMatrixPosition(carrier.camera.matrixWorld),f=new carrier.T.Vector3(0,0,-1).transformDirection(carrier.camera.matrixWorld);return{feet:carrier.body.feet.toArray().map(v=>+v.toFixed(2)),head:h.toArray().map(v=>+v.toFixed(2)),facing:f.toArray().map(v=>+v.toFixed(2)),ladder:carrier.body.onLadder,ctx:carrier.sound.context.state,pres:carrier.renderer.xr.isPresenting}});
const L=async(n)=>console.log(n,JSON.stringify(await st()));
await L('start');
const stick=(h,x,y)=>p.evaluate(([h,x,y])=>dev.controllers[h].updateAxes('thumbstick',x,y),[h,x,y]);
await p.screenshot({path:'build/in_vr.png'});await stick('left',0,-1);await p.waitForTimeout(1500);await stick('left',0,0);await p.waitForTimeout(150);await L('left stick fwd');
await stick('right',1,0);await p.waitForTimeout(400);await stick('right',0,0);await p.waitForTimeout(200);await L('snap right 45');
await p.evaluate(()=>{dev.position.x+=.5});await p.waitForTimeout(300);await L('real step .5');
// stand at ladder foot facing it, using the hands
await p.evaluate(()=>{const c=carrier,b=c.body;const h=new c.T.Vector3().setFromMatrixPosition(c.camera.matrixWorld);const d=new c.T.Vector3(-1.95,0,-6.15).sub(h);c.rig.position.x+=d.x;c.rig.position.z+=d.z;b.feet.y=0;c.rig.position.y=0});await p.waitForTimeout(400);await L('at foot');
const hand=(y,z=0)=>p.evaluate(([y])=>{const c=carrier;const w=new c.T.Vector3(-1.95,y,-5.72);const l=c.rig.worldToLocal(w);dev.controllers.right.position.set(l.x,l.y,l.z)},[y]);
for(let i=0;i<8;i++){const y0=(await st()).feet[1];if(y0>2.8)break;await hand(y0+1.6);await p.waitForTimeout(200);await p.evaluate(()=>dev.controllers.right.updateButtonValue('squeeze',1));await p.waitForTimeout(200);
 for(let k=0;k<5;k++){await p.evaluate(()=>{dev.controllers.right.position.y-=.12});await p.waitForTimeout(90)}
 await p.evaluate(()=>dev.controllers.right.updateButtonValue('squeeze',0));await p.waitForTimeout(250);await L('pull '+i);}
await stick('left',0,-1);await p.waitForTimeout(100);await stick('left',0,0);await L('on walkway');
// stick only: down, then up again. facing the ladder
await p.evaluate(()=>{dev.quaternion.set(0,Math.sin(.5+Math.PI/8+Math.PI/2),0,Math.cos(.5+Math.PI/8+Math.PI/2))});await p.waitForTimeout(300);await L('turned round');
await stick('left',0,1);await p.waitForTimeout(4200);await stick('left',0,0);await L('stick down');
await p.evaluate(()=>carrier.renderer.xr.getSession().end());await p.waitForTimeout(1200);console.log('ended, title',await p.isVisible('#title'),(await st()).ctx);await p.screenshot({path:'build/after_vr.png'});
console.log(await p.evaluate(()=>[document.getElementById('view').parentElement.outerHTML.slice(0,200),document.getElementById('view').style.cssText]));await p.click('#enter-vr',{timeout:5000});await p.waitForTimeout(1500);await L('second time');
console.log(log.filter(x=>!/ReadPixels|parallel_shader/.test(x)).slice(0,20).join('\n'));await close();
