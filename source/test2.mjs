// Compares with the headset version's six pictures, then walks, bumps and climbs.
import {open} from './shot.mjs'; const {p,log,close}=await open({},'?test'); await p.screenshot({path:'build/title.png'});
await p.click('#enter'); await p.waitForTimeout(700);
const views=[['1',[0,1.6,20.6],[0,1.6,0]],['2',[0,1.6,20.6],[0,4,42.6]],['3',[-3,1.6,30],[0,4.5,42.6]],['4',[.35,1.6,-15],[.35,2.2,-8]],['5',[.8,1.6,-9.7],[-.6,1.7,-5]],['6',[-38,24,20],[0,0,19]]];
for(const [n,f,t] of views){ await p.evaluate(([f,t])=>{const c=carrier,T=c.T;c.renderer.setAnimationLoop(null);const cam=new T.PerspectiveCamera(65,1.6,.05,400);cam.position.set(...f);cam.lookAt(...t);c.world.sky.position.copy(cam.position);c.renderer.setSize(960,600,false);c.renderer.render(c.world.scene,cam)},[f,t]);
 const d=await p.evaluate(([f,t])=>{const c=carrier,T=c.T;const cam=new T.PerspectiveCamera(65,1.6,.05,400);cam.position.set(...f);cam.lookAt(...t);c.renderer.render(c.world.scene,cam);return c.renderer.domElement.toDataURL('image/jpeg',.9)},[f,t]);(await import('fs')).writeFileSync(`build/v${n}.jpg`,Buffer.from(d.split(',')[1],'base64'));}
console.log(await p.evaluate(()=>({calls:carrier.renderer.info.render.calls,tris:carrier.renderer.info.render.triangles})));
// simulated walking, without drawing
const walk=(at,dir,secs)=>p.evaluate(([at,dir,secs])=>{const {body,T}=carrier;const st=carrier.sound.steps;if(at){body.feet.set(...at);body.onLadder=false}const w=new T.Vector3(...dir);let maxy=-9,miny=9;for(let i=0;i<secs*72;i++){body.update(1/72,w);maxy=Math.max(maxy,body.feet.y);miny=Math.min(miny,body.feet.y)}return{feet:body.feet.toArray().map(v=>+v.toFixed(2)),ladder:body.onLadder,steps:carrier.sound.steps-st,maxy:+maxy.toFixed(2)}},[at,dir,secs]);
const T=async(n,...a)=>console.log(n,JSON.stringify(await walk(...a)));
await T('start->horn (stops at mouth)',[0,0,20.6],[0,0,-1],12);
await T('start->wall 5s = 14m',[0,0,20.6],[0,0,1],5);
await T('start->wall stops at face z40.6',[0,0,20.6],[0,0,1],12);
await T('into bunker through broken wall',[.35,0,-15],[0,0,1],1.8);
await T('through side door',[-6,0,-6.3],[1,0,0],2);
await T('outside wall blocks',[7,0,-7],[-1,0,0],3);
await T('climb up',[-1.95,0,-7.5],[0,0,1],5);
await T('along walkway',null,[1,0,0],3);
await T('rail holds',null,[0,0,-1],2);
await T('back to ladder end',null,[-1,0,0],3);
await T('climb down (1.5s)',null,[0,0,-1],1.5);
await T('stay put on ladder',null,[0,0,0],2);
await T('climb down rest',null,[0,0,-1],4);
await T('run around: bunker corner',[-5,0,-12],[.7,0,.7],3);
console.log(log.filter(l=>!/ReadPixels|parallel_shader/.test(l)).join('\n')); await close();
