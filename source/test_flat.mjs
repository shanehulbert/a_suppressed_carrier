import {open} from './shot.mjs';
const filt=l=>l.filter(x=>!/ReadPixels|parallel_shader/.test(x)).join('\n');
const st=p=>p.evaluate(()=>({feet:carrier.body.feet.toArray().map(v=>+v.toFixed(2)),yaw:+carrier.rig.rotation.y.toFixed(2),pitch:+carrier.camera.rotation.x.toFixed(2),steps:carrier.sound.steps,ctx:carrier.sound.context?.state,levels:carrier.sound.ends.map(e=>+e.level?.gain.value.toFixed(3)),fail:carrier.sound.failed,mute:carrier.sound.muted}));
await Promise.all([(async()=>{const {p,log,close}=await open({viewport:{width:640,height:360}});
 await p.click('#enter');await p.waitForTimeout(2500);console.log('desk start',await st(p));
 await p.keyboard.down('KeyW');await p.waitForTimeout(3000);await p.keyboard.up('KeyW');console.log('W',await st(p));
 await p.keyboard.press('KeyM');console.log(await p.textContent('#mute'),(await st(p)).mute);
 await p.mouse.move(400,200);await p.mouse.move(300,150);console.log('look',await st(p),await p.evaluate(()=>!!document.pointerLockElement));
 await p.evaluate(()=>document.exitPointerLock());await p.waitForTimeout(400);await p.click('#leave');await p.waitForTimeout(1500);console.log('title back',await p.isVisible('#title'),(await st(p)).ctx);
 await p.click('#enter');await p.waitForTimeout(1500);console.log('again',await st(p));console.log(filt(log));await close();})(),
(async()=>{const {p,log,close}=await open({viewport:{width:390,height:780},isMobile:true,hasTouch:true},'?test');
 await p.screenshot({path:'build/phone_title.png'});await p.tap('#enter');await p.waitForTimeout(2000);
 const c=await p.context().newCDPSession(p);const t=(type,pts)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:pts});
 await t('touchStart',[{x:90,y:600,id:1}]);await t('touchMove',[{x:90,y:540,id:1}]);await p.waitForTimeout(1500);
 await t('touchStart',[{x:90,y:540,id:1},{x:300,y:400,id:2}]);await t('touchMove',[{x:90,y:540,id:1},{x:240,y:380,id:2}]);await p.waitForTimeout(600);await p.screenshot({path:'build/phone_walk.png'});
 await t('touchEnd',[]);const a=await st(p);await p.waitForTimeout(500);const b=await st(p);console.log('phone',a,'stopped',b.feet, await p.isVisible('#stick'));
 console.log(await p.evaluate(()=>performance.getEntriesByType('resource').filter(r=>/ktx2/.test(r.name))[0].name));console.log(filt(log));await close();})()]);
