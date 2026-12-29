// Pictures of the moving parts at two moments, and of the roof.
import {open} from './shot.mjs'; import fs from 'fs';
const {p,log,close}=await open({viewport:{width:640,height:400}},'?test');await p.click('#enter');await p.waitForTimeout(600);
const V=[['belt0',[1.2,1.3,-8.3],[2.8,.6,-7.2],0],['belt1',[1.2,1.3,-8.3],[2.8,.6,-7.2],.12],['needle0',[-1.75,1.35,-7.7],[-2.5,1.05,-7.8],0],['needle1',[-1.75,1.35,-7.7],[-2.5,1.05,-7.8],1],['roof',[-3,11.8,42.6],[4.5,10.4,42.6],0],['view',[3.4,11.8,42.6],[0,1,0],0],['foot',[9,1.6,41],[4.9,3.5,42.6],0],['wallside',[5.15,1.8,42.6],[4,2.6,42.6],0]];
for(const [n,f,t,s] of V){const d=await p.evaluate(([f,t,s])=>{const c=carrier,T=c.T;c.renderer.setAnimationLoop(null);const cam=new T.PerspectiveCamera(60,1.6,.05,400);cam.position.set(...f);cam.lookAt(...t);c.world.sky.position.copy(cam.position);c.world.animate(s);c.renderer.setPixelRatio(1);c.renderer.setSize(640,400,false);c.renderer.render(c.world.scene,cam);return c.renderer.domElement.toDataURL('image/jpeg',.9)},[f,t,s]);fs.writeFileSync(`build/m_${n}.jpg`,Buffer.from(d.split(',')[1],'base64'))}
console.log(log.filter(l=>!/ReadPixels|parallel_shader/.test(l)).join('\n'));await close();
