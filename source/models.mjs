// Makes web/models/*.glb: the finished pieces without their pictures, and the invisible solid shapes.
import fs from 'fs'; import * as T from 'three';
import {Document,NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {meshopt,prune,dedup,weld} from '@gltf-transform/functions'; import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
const P='/mnt/project-files/'; await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
for (const [i,o] of [['models-v2/dadeng_quest_v2.glb','horn'],['models-v2/wall_quest_v2.glb','wall']]){
  const d=await io.read(P+i);
  d.getRoot().listNodes().filter(n=>n.getName()==='Ground').forEach(n=>n.dispose());
  // moving parts sit inside an empty node, so shrinking the file cannot shift the point they turn about
  for (const n of d.getRoot().listNodes().filter(n=>/^(Compressor_|Radio_Needle)/.test(n.getName()))) {
    const inner=d.createNode(n.getName()+'_Shape').setMesh(n.getMesh()); n.setMesh(null).addChild(inner);
  }
  d.getRoot().listTextures().forEach(t=>t.dispose());
  await d.transform(prune({keepAttributes:true}),dedup({propertyTypes:['Accessor','Mesh']}),weld(),meshopt({encoder:MeshoptEncoder,level:'high',quantizePosition:16,quantizeTexcoord:16}));
  await io.write(`web/models/${o}.glb`,d);
}
globalThis.window=globalThis; globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){}})};
const out={};
for (const f of ['horn','wall']){
  const b=fs.readFileSync(P+'models-v2/'+f+'_quest_v2_collision.fbx');
  const g=new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),''); g.updateMatrixWorld(true);
  const solids=[],marks={},r=v=>+v.toFixed(3);
  g.traverse(o=>{ if(o.isMesh){const q=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();q.applyMatrix4(o.matrixWorld);solids.push({name:o.name,points:[...q.attributes.position.array].map(r)})} else if(o.name&&o!==g) marks[o.name]=o.getWorldPosition(new T.Vector3()).toArray().map(r)});
  out[f]={solids,marks};
}
fs.writeFileSync('web/models/solids.json',JSON.stringify(out));
