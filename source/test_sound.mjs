// What reaches the ears at each spot, in decibels, measured from the real output (left ear, right ear).
import {open} from './shot.mjs';const {p,log,close}=await open({viewport:{width:320,height:200}});await p.click('#enter');await p.waitForTimeout(8000);
await p.evaluate(()=>{const s=carrier.sound,c=s.context;const sp=c.createChannelSplitter(2);s.master.connect(sp);window.an=[0,1].map(i=>{const a=c.createAnalyser();a.fftSize=32768;sp.connect(a,i);return a})});
for(const [n,x,y,z,yaw] of [['start, facing horn',0,0,20.6,0],['near wall, left side',3,.17,37.5,Math.PI],['near wall, middle',0,.17,37.5,Math.PI],['near wall, right side',-3,.17,37.5,Math.PI],['horn mouth',0,0,3,0],['inside bunker',0,0,-7.5,Math.PI],['wall roof',0,10.17,42.6,0]]){
 await p.evaluate(([x,y,z,w])=>{carrier.body.feet.set(x,y,z);carrier.body.safe.set(x,y,z);carrier.body.onLadder=false;carrier.look(w)},[x,y,z,yaw]);await p.waitForTimeout(3200);
 console.log(n.padEnd(24),await p.evaluate(()=>{const r=an.map(a=>{const b=new Float32Array(a.fftSize);a.getFloatTimeDomainData(b);return (10*Math.log10(b.reduce((s,v)=>s+v*v,1e-12)/b.length)).toFixed(0)});return r.join(' / ')+'  '+Object.entries(carrier.sound.level).map(([k,g])=>k+' '+g.gain.value.toFixed(2)).join(', ')}))}
console.log('failed:',await p.evaluate(()=>carrier.sound.failed),log.filter(l=>!/ReadPixels|parallel_shader/.test(l)).join('\n'));await close();
