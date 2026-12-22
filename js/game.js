/* VOIDDECK — FPS pixel-art dans un vaisseau. Three.js r158, scripts classiques.
   Tous les assets sont procéduraux (textures canvas pixel + géométrie low-poly) :
   repli garanti, aucun fichier externe requis. */
(function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=(a,b)=>a+Math.random()*(b-a);
const randi=(a,b)=>Math.floor(rand(a,b+1));
const TAU=Math.PI*2;

/* ============================== RENDU ============================== */
const canvas=document.getElementById('game');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
renderer.setPixelRatio(0.6); // rendu basse résolution -> look pixel
renderer.setSize(window.innerWidth,window.innerHeight);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.shadowMap.enabled=false;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x060d0a);
scene.fog=new THREE.Fog(0x020403,6,26); // visibilité courte : le noir effraie
const camera=new THREE.PerspectiveCamera(75,window.innerWidth/window.innerHeight,0.1,120);
camera.rotation.order='YXZ';
scene.add(camera);
scene.add(new THREE.HemisphereLight(0x8fa89a,0x0c1712,0.22)); // quasi obscurité
const sun=new THREE.DirectionalLight(0xbfffd9,0.12); sun.position.set(10,20,8); scene.add(sun);
/* Lampe torche : projecteur fixé à la caméra, touche F / LB manette */
const flashlight=new THREE.SpotLight(0xfff2cc,60,26,0.62,0.45,1.6);
flashlight.position.set(.25,-.18,-.35);
const flashTarget=new THREE.Object3D(); flashTarget.position.set(.25,-.12,-8);
camera.add(flashlight); camera.add(flashTarget); flashlight.target=flashTarget;
const flashCone=new THREE.Mesh(new THREE.ConeGeometry(1.6,6,16,1,true),
  new THREE.MeshBasicMaterial({color:0xfff2cc,transparent:true,opacity:.06,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
flashCone.rotation.x=-Math.PI/2; flashCone.position.set(.25,-.12,-3.3); camera.add(flashCone);
let flashOn=true;
function setFlash(on){
  if(on&&player.flashBattery<=0) return;
  flashOn=on; G.flashOn=on; flashlight.visible=on; flashCone.visible=on; if(on) SFX.click();
}
/* Poussière flottante : visible surtout dans le faisceau de la lampe */
const dustGeo=new THREE.BufferGeometry();
{ const n=250, arr=new Float32Array(n*3);
  for(let i=0;i<n;i++){ arr[i*3]=rand(-40,40); arr[i*3+1]=rand(.2,4.8); arr[i*3+2]=rand(-40,40); }
  dustGeo.setAttribute('position',new THREE.BufferAttribute(arr,3)); }
const ambient={color:0xbfd8c8,size:.06,opacity:.45,mode:'drift',speed:.1};
const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xbfd8c8,size:.06,transparent:true,opacity:.45,depthWrite:false,blending:THREE.AdditiveBlending}));
scene.add(dust);
let steamTimer=2;
window.addEventListener('resize',()=>{
  camera.aspect=window.innerWidth/window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth,window.innerHeight);
});

/* ============================== TEXTURES PIXEL ============================== */
function pixTex(size,draw,rx,ry){
  const c=document.createElement('canvas'); c.width=size; c.height=size;
  draw(c.getContext('2d'),size);
  const t=new THREE.CanvasTexture(c);
  t.magFilter=THREE.NearestFilter; t.minFilter=THREE.NearestFilter;
  t.colorSpace=THREE.SRGBColorSpace;
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx||1,ry||1);
  return t;
}
function px(g,x,y,w,h,col){ g.fillStyle=col; g.fillRect(x,y,w,h); }
const TEX={};
TEX.metal=pixTex(32,(g,s)=>{
  px(g,0,0,s,s,'#3d4a44'); px(g,0,0,s,2,'#5a6b62'); px(g,0,s-2,s,2,'#232b27');
  px(g,0,0,2,s,'#5a6b62'); px(g,s-2,0,2,s,'#232b27');
  for(let i=0;i<6;i++) px(g,4+i*5,6,2,2,'#222a26');
  px(g,16,16,8,6,'#48584f'); px(g,18,18,4,2,'#6b7f72');
},6,2);
TEX.metal2=pixTex(32,(g,s)=>{
  px(g,0,0,s,s,'#4a4238'); px(g,0,0,s,2,'#6b5f4d'); px(g,0,s-2,s,2,'#2b2620');
  px(g,0,0,2,s,'#6b5f4d'); px(g,24,8,6,6,'#c98a2b'); px(g,24,20,6,2,'#c0392b');
  for(let i=0;i<4;i++) px(g,4+i*7,26,2,2,'#2b2620');
},6,2);
TEX.floor=pixTex(32,(g,s)=>{
  px(g,0,0,s,s,'#2b3630'); px(g,0,0,s,1,'#4a5c52'); px(g,0,0,1,s,'#4a5c52');
  px(g,15,15,2,2,'#22d67e'); px(g,7,23,3,1,'#44554b'); px(g,20,7,3,1,'#44554b');
},12,9);
TEX.hazard=pixTex(32,(g,s)=>{
  px(g,0,0,s,s,'#c9a227');
  for(let i=-2;i<5;i++){ g.fillStyle='#151515'; g.beginPath();
    g.moveTo(i*10,32); g.lineTo(i*10+8,0); g.lineTo(i*10+16,0); g.lineTo(i*10+8,32); g.fill(); }
},3,1);
TEX.screen=pixTex(32,(g,s)=>{
  px(g,0,0,s,s,'#062a22');
  for(let y=0;y<8;y++) for(let x=0;x<8;x++) if(Math.random()<0.55) px(g,x*4+1,y*4+1,3,3,['#22d67e','#22d3ee','#4ade80'][randi(0,2)]);
  px(g,0,0,s,2,'#22d3ee'); px(g,0,s-2,s,2,'#22d67e');
},1,1);
TEX.crate=pixTex(32,(g,s)=>{
  px(g,0,0,s,s,'#6b5527'); px(g,0,0,s,3,'#8a7139'); px(g,0,s-3,s,3,'#453711');
  px(g,0,0,3,s,'#8a7139'); px(g,s-3,0,3,s,'#453711');
  g.strokeStyle='#3f3215'; g.lineWidth=2; g.strokeRect(5,5,22,22);
},1,1);
function shade(hex,f){
  const n=parseInt(hex.slice(1),16);
  const r=Math.min(255,Math.round(((n>>16)&255)*(1+f))), g=Math.min(255,Math.round(((n>>8)&255)*(1+f))), b=Math.min(255,Math.round((n&255)*(1+f)));
  return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
}
function alienTex(base,dark,glow){
  const light=shade(base,.45);
  return pixTex(16,(g)=>{
    px(g,0,0,16,16,base);
    px(g,0,0,16,3,light);            // reflet pixel sur le haut
    px(g,0,13,16,3,dark);            // ombre en bas
    px(g,0,0,2,16,dark); px(g,14,0,2,16,dark); // bords
    for(let i=0;i<5;i++) px(g,randi(2,12),randi(3,11),2,2,dark);
    px(g,4,6,2,2,glow); px(g,11,9,2,2,glow); px(g,8,12,2,1,glow); // taches lumineuses
  },1,1);
}
const MAT={
  metal:new THREE.MeshStandardMaterial({map:TEX.metal,roughness:.85}),
  metal2:new THREE.MeshStandardMaterial({map:TEX.metal2,roughness:.9}),
  floor:new THREE.MeshStandardMaterial({map:TEX.floor,roughness:.95}),
  hazard:new THREE.MeshStandardMaterial({map:TEX.hazard,roughness:.9}),
  screen:new THREE.MeshBasicMaterial({map:TEX.screen}),
  crate:new THREE.MeshStandardMaterial({map:TEX.crate,roughness:.9}),
  dark:new THREE.MeshStandardMaterial({color:0x1c2622,roughness:.9}),
  glowGreen:new THREE.MeshBasicMaterial({color:0x22d67e}),
  glowCyan:new THREE.MeshBasicMaterial({color:0x22d3ee}),
  glowRed:new THREE.MeshBasicMaterial({color:0xf87171}),
  glowYellow:new THREE.MeshBasicMaterial({color:0xfbbf24}),
  barrel:new THREE.MeshStandardMaterial({color:0xb45309,roughness:.6,metalness:.4}),
};
const GEO={
  box:new THREE.BoxGeometry(1,1,1), cyl:new THREE.CylinderGeometry(.5,.5,1,10),
  sphere:new THREE.SphereGeometry(.5,10,8), cone:new THREE.ConeGeometry(.5,1,8),
  torus:new THREE.TorusGeometry(.55,.09,6,14),
};

/* ============================== MONDE ============================== */
const colliders=[]; // {minX,maxX,minZ,maxZ,h}
const fans=[], zoneLights=[], zonePanels=[], beacons=[], holograms=[]; // animations d'ambiance (remplis par buildWorld)
const decals=[], corpses=[]; // traces de combat et cadavres persistants
let worldRoot=null; // groupe du monde regenerable a chaque run
function addCollider(cx,cz,w,d,h){ colliders.push({minX:cx-w/2,maxX:cx+w/2,minZ:cz-d/2,maxZ:cz+d/2,h}); }
function addBox(cx,cz,w,d,h,mat,y){
  const m=new THREE.Mesh(GEO.box,mat);
  m.scale.set(w,h,d); m.position.set(cx,(y!==undefined?y:h/2),cz); (worldRoot||scene).add(m); return m;
}
function addWall(cx,cz,w,d,h,mat){
  const m=addBox(cx,cz,w,d,h,mat||MAT.metal);
  addCollider(cx,cz,w,d,h); return m;
}
function wallH(x1,x2,z,mat){ addWall((x1+x2)/2,z,Math.abs(x2-x1),1.2,5,mat); }
function wallV(z1,z2,x,mat){ addWall(x,(z1+z2)/2,1.2,Math.abs(z2-z1),5,mat); }
/* ============================== MONDE GÉNÉRÉ ============================== */
/* Grille 8×8 de salles de 10 m (80×80, 4× la surface de l'ancienne 58×42).
   Connectivité GARANTIE : un arbre couvrant (Kruskal) ouvre au moins une porte
   entre chaque paire de salles adjacentes, puis des portes de boucle en bonus.
   Aucune salle fermée n'est possible par construction. */
let MAP_HALF=40, CELL=10, GRID=8;
const BIOMES=[
  {key:'cargo',name:'CARGO',tintMetal:0xd8c9a8,tintFloor:0xcbbfa5,fog:0x0d0906,crateProb:.85,kenney:6,barrels:8,terminals:2,zoneCols:[0xf59e0b,0xfbbf24,0xfb923c,0xe0b020,0xf59e0b,0xfbbf24],life:{color:0xcbbfa5,size:.06,opacity:.45,mode:'drift',speed:.1},sound:{freq:55,wave:'sawtooth',filter:180,vol:.05,lfo:.3,depth:60},hazard:{key:'rafale',label:'RAFALES DE VENTILATION',interval:5}},
  {key:'reactor',name:'RÉACTEUR',tintMetal:0xffb27a,tintFloor:0xe8a35c,fog:0x120604,crateProb:.5,kenney:2,barrels:13,terminals:3,zoneCols:[0xff6b35,0xf87171,0xf59e0b,0xff8c42,0xef4444,0xfbbf24],life:{color:0xff8c42,size:.09,opacity:.7,mode:'rise',speed:.55},sound:{freq:82.4,wave:'sawtooth',filter:320,vol:.06,lfo:.8,depth:120},hazard:{key:'rayonnement',label:'RAYONNEMENT',interval:3}},
  {key:'lab',name:'LABORATOIRE',tintMetal:0xa8e8dc,tintFloor:0x9fd8ce,fog:0x04100e,crateProb:.4,kenney:2,barrels:6,terminals:4,zoneCols:[0x2ee6d6,0x22d98a,0x67e8f9,0x34d399,0x2ee6d6,0x22d98a],life:{color:0x67e8f9,size:.07,opacity:.5,mode:'drift',speed:.12},sound:{freq:220,wave:'sine',filter:900,vol:.025,lfo:.5,depth:200},hazard:{key:'magnetisme',label:'CHAMP MAGNETIQUE',interval:0}},
  {key:'cryo',name:'CRYO',tintMetal:0xbfe3f2,tintFloor:0xd6eef8,fog:0x06141c,crateProb:.35,kenney:2,barrels:4,terminals:3,zoneCols:[0x67e8f9,0xa5f3fc,0x38bdf8,0x7dd3fc,0x67e8f9,0xa5f3fc],life:{color:0xdff4ff,size:.1,opacity:.8,mode:'fall',speed:.35},sound:{freq:880,wave:'sine',filter:2400,vol:.015,lfo:.25,depth:400},hazard:{key:'givre',label:'GIVRE',interval:4,dur:2.5}},
  {key:'medical',name:'MÉDECINE',tintMetal:0xd2f2e0,tintFloor:0xe2f7ea,fog:0x07140d,crateProb:.3,kenney:1,barrels:3,terminals:4,zoneCols:[0x6ee7b7,0xa7f3d0,0x34d399,0x86efac,0x6ee7b7,0xa7f3d0],life:{color:0xa7f3d0,size:.12,opacity:.35,mode:'drift',speed:.08},sound:{freq:330,wave:'sine',filter:1200,vol:.03,lfo:.4,depth:250},hazard:{key:'sterilisation',label:'STERILISATION UV',interval:8}},
  {key:'quarantine',name:'QUARANTAINE',tintMetal:0xd8b4fe,tintFloor:0xc9a3e8,fog:0x12061a,crateProb:.45,kenney:2,barrels:9,terminals:2,zoneCols:[0xe879f9,0xc084fc,0xf0abfc,0xd946ef,0xe879f9,0xc084fc],life:{color:0xe879f9,size:.09,opacity:.6,mode:'drift',speed:.15},sound:{freq:110,wave:'triangle',filter:500,vol:.05,lfo:2.2,depth:200},hazard:{key:'acide',label:'ACIDE AU SOL',interval:0}},
  {key:'bridge',name:'PONT DE COMMANDE',tintMetal:0x9fb4d8,tintFloor:0xb8c6de,fog:0x060a14,crateProb:.25,kenney:2,barrels:5,terminals:5,zoneCols:[0x60a5fa,0x93c5fd,0x3b82f6,0x7dd3fc,0x60a5fa,0x93c5fd],life:{color:0x93c5fd,size:.07,opacity:.55,mode:'drift',speed:.18},sound:{freq:440,wave:'square',filter:1400,vol:.012,lfo:1.4,depth:300},hazard:{key:'interferences',label:'INTERFERENCES',interval:8,dur:3}},
  {key:'atelier',name:'ATELIER',tintMetal:0xd89a6a,tintFloor:0xc98d5e,fog:0x140b06,crateProb:.6,kenney:4,barrels:12,terminals:2,zoneCols:[0xfb923c,0xf59e0b,0xffedd5,0xea580c,0xfb923c,0xf59e0b],life:{color:0xffb020,size:.08,opacity:.7,mode:'rise',speed:.7},sound:{freq:69.3,wave:'sawtooth',filter:260,vol:.055,lfo:1.1,depth:90},hazard:{key:'etincelles',label:'ETINCELLES',interval:4}},
  {key:'serre',name:'SERRE',tintMetal:0xa8d8a0,tintFloor:0xbfe8b0,fog:0x08120a,crateProb:.3,kenney:1,barrels:3,terminals:3,zoneCols:[0x4ade80,0xa3e635,0x22c55e,0x84cc16,0x4ade80,0xa3e635],life:{color:0xd9f99d,size:.09,opacity:.6,mode:'drift',speed:.12},sound:{freq:392,wave:'sine',filter:1000,vol:.022,lfo:.35,depth:180},hazard:{key:'pollen',label:'POLLEN',interval:5,dur:3}},
  {key:'stockage',name:'STOCKAGE',tintMetal:0xb89a78,tintFloor:0xa8896a,fog:0x0f0a05,crateProb:.95,kenney:8,barrels:10,terminals:1,zoneCols:[0xd6a45a,0xb07d3a,0xe0b020,0xcd853f,0xd6a45a,0xb07d3a],life:{color:0xd6a45a,size:.07,opacity:.5,mode:'fall',speed:.18},sound:{freq:49,wave:'sine',filter:150,vol:.06,lfo:.2,depth:40},hazard:{key:'poussiere',label:'POUSSIERE',interval:7,dur:4}},
  {key:'observatoire',name:'OBSERVATOIRE',tintMetal:0xa8a4e8,tintFloor:0xbcb8f0,fog:0x08081a,crateProb:.3,kenney:2,barrels:4,terminals:3,zoneCols:[0x818cf8,0xc4b5fd,0x6366f1,0x93c5fd,0x818cf8,0xc4b5fd],life:{color:0xc4b5fd,size:.08,opacity:.6,mode:'drift',speed:.1},sound:{freq:523.25,wave:'sine',filter:1800,vol:.014,lfo:.3,depth:350},hazard:{key:'cosmique',label:'RAYONNEMENT COSMIQUE',interval:6,dur:4}},
];
let MAP=null;
let SPAWN_POINTS=[];
const barrels=[];
function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function spawnAcidPools(){ if(!MAP||!worldRoot) return;
  for(let t=0;t<3;t++){ const c=MAP.cells[randi(0,MAP.cells.length-1)];
    const m=new THREE.Mesh(new THREE.CircleGeometry(1.3,20),new THREE.MeshBasicMaterial({color:0x7CFC00,transparent:true,opacity:.5,depthWrite:false}));
    m.rotation.x=-Math.PI/2; m.position.set(c.x,0.05,c.z); worldRoot.add(m); G.acidPools.push({mesh:m,x:c.x,z:c.z,life:14}); }
}
function applyBiome(biome,record){
  MAT.metal.color.set(biome.tintMetal); MAT.metal2.color.set(biome.tintMetal); MAT.floor.color.set(biome.tintFloor);
  scene.fog.color.set(biome.fog); if(scene.background) scene.background.set(biome.fog);
  zoneLights.forEach((z,k)=>{ if(biome.zoneCols[k]) z.light.color.set(biome.zoneCols[k]); });
  zonePanels.forEach((m,k)=>{ const c=biome.zoneCols[Math.floor(k/2)]; if(c) m.color.set(c); });
  if(biome.life){ Object.assign(ambient,biome.life); G.ambient=ambient; G.dustMat=dust.material; const dm=dust.material; dm.color.set(biome.life.color); dm.size=biome.life.size; dm.opacity=biome.life.opacity; }
  if(biome.hazard){ G.hazard={...biome.hazard,cd:rand(1.5,3)}; G.hazardDur=0; G.hazardSlow=1; G.hazardNoSprint=false; G.hazardMinimap=false;
    scene.fog.near=6; scene.fog.far=26;
    if(G.acidPools) for(const p of G.acidPools) if(p.mesh.parent) p.mesh.parent.remove(p.mesh);
    G.acidPools=[];
    if(biome.hazard.key==='acide') spawnAcidPools();
  }
  setBiomeSound(biome);
  holograms.forEach(h=>h.mesh.material.color.set(biome.zoneCols[0]));
  if(record&&MAP){ MAP.biome=biome.key; if(G.map) G.map.biome=biome.key; }
}
function rotateBiomeAndMission(){
  const cur=BIOMES.find(b=>b.key===MAP.biome);
  const others=BIOMES.filter(b=>b!==cur);
  const next=others[randi(0,others.length-1)];
  applyBiome(next,true);
  placeBiomeDecor(next);
  announce('BIOME','NOUVEAU SECTEUR — '+MAP.biome.toUpperCase());
  assignMission(); // nouvelle mission pour le nouveau secteur (l'annonce de la mission prend le relais)
}
let decorGroup=null;
function placeBiomeDecor(biome){
  if(decorGroup&&decorGroup.parent) decorGroup.parent.remove(decorGroup);
  decorGroup=new THREE.Group(); worldRoot.add(decorGroup); G.decorGroup=decorGroup;
  const spots=[];
  const used=[];
  for(let tries=0;tries<200&&spots.length<14;tries++){
    const c=MAP.cells[randi(0,MAP.cells.length-1)];
    const x=c.x+rand(-3,3), z=c.z+rand(-3,3);
    if(MAP.doors.some(d=>Math.hypot(d.x-x,d.z-z)<3.6)) continue;
    if(used.some(p=>Math.hypot(p[0]-x,p[1]-z)<3)) continue;
    used.push([x,z]); spots.push({x,z});
  }
  const M=(color,opts)=>new THREE.MeshStandardMaterial(Object.assign({color,roughness:.85},opts||{}));
  const B=(m,sx,sy,sz,x,y,z,rx,ry,rz)=>{ const o=new THREE.Mesh(GEO.box,m); o.scale.set(sx,sy,sz); o.position.set(x,y,z); if(rx)o.rotation.x=rx; if(ry)o.rotation.y=ry; if(rz)o.rotation.z=rz; decorGroup.add(o); return o; };
  const C=(m,sx,sy,sz,x,y,z,rx,ry,rz)=>{ const o=new THREE.Mesh(GEO.cyl,m); o.scale.set(sx,sy,sz); o.position.set(x,y,z); if(rx)o.rotation.x=rx; if(ry)o.rotation.y=ry; if(rz)o.rotation.z=rz; decorGroup.add(o); return o; };
  const S=(m,sx,sy,sz,x,y,z)=>{ const o=new THREE.Mesh(GEO.sphere,m); o.scale.set(sx,sy,sz); o.position.set(x,y,z); decorGroup.add(o); return o; };
  const K=(m,sx,sy,sz,x,y,z,rx)=>{ const o=new THREE.Mesh(GEO.cone,m); o.scale.set(sx,sy,sz); o.position.set(x,y,z); if(rx)o.rotation.x=rx; decorGroup.add(o); return o; };
  const leaf=M(0x2e8b3a,{emissive:0x22d98a,emissiveIntensity:.15}), leaf2=M(0x4ade80,{emissive:0x22d98a,emissiveIntensity:.3});
  const stem=M(0x3b2f1d), ice=M(0x9fd8f0,{emissive:0x67e8f9,emissiveIntensity:.35,transparent:true,opacity:.85});
  const shroom=M(0x7c3aed,{emissive:0xe879f9,emissiveIntensity:.5}), shroomStem=M(0xd8b4fe);
  const metalD=M(0x55606e,{metalness:.6,roughness:.5}), glowC=M(0x22d3ee,{emissive:0x22d3ee,emissiveIntensity:.8});
  const glowO=M(0xff8c42,{emissive:0xff8c42,emissiveIntensity:.9}), white=M(0xd8dee6), red=M(0xe8452c);
  const k=biome.key;
  for(const s of spots){
    if(k==='serre'){ // plantes : tige + feuillage + fleur lumineuse
      C(stem,.08,rand(.5,1.1),.08,s.x,.45,s.z); S(leaf,rand(.4,.7),rand(.4,.6),rand(.4,.7),s.x,rand(1,1.4),s.z);
      if(Math.random()<.6) S(leaf2,.12,.12,.12,s.x+rand(-.3,.3),rand(1.3,1.7),s.z+rand(-.3,.3));
      C(stem,.06,.5,.06,s.x+.5,.25,s.z+.3); K(leaf2,.25,.5,.25,s.x+.5,.7,s.z+.3);
    } else if(k==='cryo'){ // cristaux de glace + tas de neige
      K(ice,.16,rand(.7,1.4),.16,s.x,.5,s.z,rand(-.15,.15)); K(ice,.1,.6,.1,s.x+.4,.3,s.z+.2,rand(-.2,.2));
      S(white,rand(.5,.8),.18,rand(.5,.8),s.x-.5,.1,s.z+.4);
    } else if(k==='quarantine'){ // champignons toxiques + biomasse
      C(shroomStem,.1,rand(.3,.6),.1,s.x,.25,s.z); S(shroom,rand(.35,.55),.25,rand(.35,.55),s.x,rand(.55,.85),s.z);
      S(M(0x4a1d6b,{emissive:0x9b5de5,emissiveIntensity:.4}),rand(.3,.5),rand(.2,.35),rand(.3,.5),s.x+.6,.2,s.z-.3);
    } else if(k==='observatoire'){ // télescope + antenne
      C(metalD,.1,1.1,.1,s.x,.55,s.z); C(metalD,.12,.5,.12,s.x,.5,s.z,1.1,0,0);
      S(glowC,.16,.16,.16,s.x,.95,s.z); C(metalD,.06,.4,.06,s.x+.7,.2,s.z+.3,1.2,0,0);
    } else if(k==='bridge'){ // consoles + pilier de données
      B(metalD,1.4,1.0,.6,s.x,.5,s.z,0,rand(0,3),0); B(glowC,1.1,.5,.05,s.x,.95,s.z+.31);
      C(glowC,.08,2.2,.08,s.x+.9,1.1,s.z-.4);
    } else if(k==='atelier'){ // établi + étincelle
      B(metalD,1.6,.8,.8,s.x,.4,s.z,0,rand(0,3),0); B(M(0x8a5a2a),1.4,.1,.6,s.x,.85,s.z);
      S(glowO,.1,.1,.1,s.x+rand(-.5,.5),1.0,s.z+rand(-.2,.2));
    } else if(k==='stockage'){ // palettes empilées
      B(M(0x8a6a3a),1.4,.15,1.2,s.x,.08,s.z,0,rand(0,3),0); B(M(0x9a7a4a),1.3,.9,1.1,s.x,.6,s.z,0,rand(0,3),0);
      B(M(0x8a6a3a),1.2,.9,1.0,s.x+.1,1.55,s.z+.1,0,rand(0,3),0);
    } else if(k==='cargo'){ // conteneurs
      B(M([0xb45309,0x2e6b8a,0x4a7a3a][randi(0,2)]),2.6,1.1,1.3,s.x,.55,s.z,0,Math.random()<.5?0:Math.PI/2,0);
    } else if(k==='reactor'){ // cuve + noyau lumineux
      C(metalD,.8,1.8,.8,s.x,.9,s.z); S(glowO,.35,.5,.35,s.x,.9,s.z);
      C(glowO,.12,1.2,.12,s.x+.9,.6,s.z+.3,1.4,0,0);
    } else if(k==='lab'){ // cuve d'échantillon + microscope
      C(M(0xbfe8f2,{transparent:true,opacity:.45,roughness:.2}),.45,1.2,.45,s.x,.6,s.z);
      S(glowC,.3,.3,.3,s.x,.5,s.z); B(metalD,.5,.4,.5,s.x+.7,.2,s.z+.3,0,rand(0,3),0);
    } else if(k==='medical'){ // armoire + croix lumineuse
      B(white,1.0,1.4,.5,s.x,.7,s.z,0,rand(0,3),0);
      B(M(0x22d98a,{emissive:0x22d98a,emissiveIntensity:.8}),.3,.3,.08,s.x,.95,s.z+.28); B(M(0x22d98a,{emissive:0x22d98a,emissiveIntensity:.8}),.1,.6,.08,s.x,.95,s.z+.28);
      C(white,.05,1.6,.05,s.x+.6,.8,s.z-.3); S(red,.12,.12,.12,s.x+.6,1.65,s.z-.3);
    } else { // medical fallback / serre fallback
      C(stem,.08,.7,.08,s.x,.35,s.z); S(leaf,.4,.35,.4,s.x,.9,s.z);
    }
  }
}
function buildWorld(){
  if(worldRoot) scene.remove(worldRoot);
  worldRoot=new THREE.Group(); scene.add(worldRoot);
  colliders.length=0; barrels.length=0; fans.length=0; zoneLights.length=0; zonePanels.length=0; beacons.length=0; holograms.length=0;
  for(const d of decals) if(d.mesh.parent) d.mesh.parent.remove(d.mesh); decals.length=0;
  for(const c of corpses) if(c.mesh.parent) c.mesh.parent.remove(c.mesh); corpses.length=0;
  const seed=(Math.random()*2**31)|0;
  const rng=mulberry32(seed);
  const biome=BIOMES[Math.floor(rng()*BIOMES.length)];
  // Ambiance du biome : teintes des matériaux, brouillard, lumières de zone
  applyBiome(biome,false);
  const shuffle=a=>{ for(let i=a.length-1;i>0;i--){ const j=Math.floor(rng()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
  GRID=6+Math.floor(rng()*5); MAP_HALF=GRID*CELL/2; // grille 6x6 a 10x10 : jamais la meme taille
  const loopP=.25+rng()*.25; // densite des portes de boucle
  const cells=[]; for(let j=0;j<GRID;j++) for(let i=0;i<GRID;i++) cells.push({i,j,x:-MAP_HALF+CELL*i+CELL/2,z:-MAP_HALF+CELL*j+CELL/2});
  const idx=(i,j)=>j*GRID+i;
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(MAP_HALF*2,MAP_HALF*2),MAT.floor);
  floor.rotation.x=-Math.PI/2; worldRoot.add(floor);
  const ceil=new THREE.Mesh(new THREE.PlaneGeometry(MAP_HALF*2,MAP_HALF*2),MAT.dark);
  ceil.rotation.x=Math.PI/2; ceil.position.y=5; worldRoot.add(ceil);
  wallH(-MAP_HALF,MAP_HALF,-MAP_HALF); wallH(-MAP_HALF,MAP_HALF,MAP_HALF);
  wallV(-MAP_HALF,MAP_HALF,-MAP_HALF); wallV(-MAP_HALF,MAP_HALF,MAP_HALF);
  // Murs entre salles, avec porte (interstice de 6 m) ou non
  // Grandes salles : blocs 2x2 sans murs internes (1 a 3 par carte)
  const halls=[], hallTaken=new Set();
  const nhall=1+Math.floor(rng()*3);
  for(let t=0;t<nhall*6&&halls.length<nhall;t++){
    const hi=Math.floor(rng()*(GRID-1)), hj=Math.floor(rng()*(GRID-1));
    const ids=[idx(hi,hj),idx(hi+1,hj),idx(hi,hj+1),idx(hi+1,hj+1)];
    if(ids.some(id=>hallTaken.has(id))) continue;
    ids.forEach(id=>hallTaken.add(id)); halls.push(new Set(ids));
  }
  const sameHall=(a,b)=>halls.some(h=>h.has(a)&&h.has(b));
  const edges=[];
  for(let j=0;j<GRID;j++) for(let i=0;i<GRID-1;i++) edges.push({a:idx(i,j),b:idx(i+1,j),axis:'v',x:-MAP_HALF+CELL*(i+1),z:-MAP_HALF+CELL*j+CELL/2});
  for(let j=0;j<GRID-1;j++) for(let i=0;i<GRID;i++) edges.push({a:idx(i,j),b:idx(i,j+1),axis:'h',x:-MAP_HALF+CELL*i+CELL/2,z:-MAP_HALF+CELL*(j+1)});
  const parent=cells.map((_,k)=>k);
  const find=k=>{ while(parent[k]!==k){ parent[k]=parent[parent[k]]; k=parent[k]; } return k; };
  const doorEdges=new Set();
  for(const e of shuffle(edges.slice())){ const ra=find(e.a), rb=find(e.b); if(ra!==rb){ parent[ra]=rb; doorEdges.add(e); } }
  for(const e of edges) if(!doorEdges.has(e)&&!sameHall(e.a,e.b)&&rng()<loopP) doorEdges.add(e); // boucles
  const doors=[];
  for(const e of edges){
    if(sameHall(e.a,e.b)) continue; // grande salle : mur interne absent
    const isDoor=doorEdges.has(e);
    if(e.axis==='v'){ const z0=e.z-CELL/2, z1=e.z+CELL/2;
      if(isDoor){ wallV(z0,e.z-3,e.x); wallV(e.z+3,z1,e.x); }
      else wallV(z0,z1,e.x);
    } else { const x0=e.x-CELL/2, x1=e.x+CELL/2;
      if(isDoor){ wallH(x0,e.x-3,e.z); wallH(e.x+3,x1,e.z); }
      else wallH(x0,x1,e.z);
    }
    if(isDoor) doors.push({x:e.x,z:e.z,axis:e.axis,a:e.a,b:e.b});
  }
  for(const d of doors) addBox(d.x,d.z,4.4,1.6,0.06,MAT.hazard,0.03);
  const perim=cells.filter(c=>c.i===0||c.j===0||c.i===GRID-1||c.j===GRID-1);
  const spawnCell=perim[Math.floor(rng()*perim.length)]; // spawn aleatoire sur le perimetre
  // Placement des props : jamais sur une porte, jamais sur une autre prop
  const placed=[];
  const tryPlace=(cell,size)=>{
    for(const [ox,oz] of shuffle([[3,3],[-3,3],[3,-3],[-3,-3],[3,0],[-3,0],[0,3],[0,-3],[2.2,2.2],[-2.2,-2.2],[2.2,-2.2],[-2.2,2.2]])){
      const x=cell.x+ox, z=cell.z+oz;
      if(doors.some(d=>Math.hypot(d.x-x,d.z-z)<3.6)) continue;
      const r=size*0.75;
      if(placed.some(p=>Math.hypot(p.x-x,p.z-z)<r+p.r+0.4)) continue;
      placed.push({x,z,r}); return {x,z};
    }
    return null;
  };
  const kenneyCrates=[];
  for(const cell of shuffle(cells.filter(c=>c!==spawnCell))){
    if(kenneyCrates.length>=biome.kenney) break;
    const s=tryPlace(cell,1.4); if(s) kenneyCrates.push(s);
  }
  for(const cell of cells){
    if(rng()<biome.crateProb){ const s=tryPlace(cell,1.3); if(s){ const h=randi(1,2);
      addBox(s.x,0,s.z,1.3,1.3,1.3,MAT.crate,0.65); addCollider(s.x,s.z,1.3,1.3,1.3);
      if(h>1){ addBox(s.x+0.1,0,s.z+0.1,1.1,1.1,1.1,MAT.crate,1.9); addCollider(s.x,s.z,1.3,1.3,2.5); } } }
  }
  const terminalSpots=[]; const consoleCells=shuffle(cells.filter(c=>c!==spawnCell));
  for(const cell of consoleCells){
    if(terminalSpots.length>=8) break;
    const s=tryPlace(cell,1.7); if(!s) continue;
    const g=new THREE.Group(); g.position.set(s.x,0,s.z); g.rotation.y=Math.atan2(cell.x-s.x,cell.z-s.z); worldRoot.add(g);
    const base=new THREE.Mesh(GEO.box,MAT.metal2); base.scale.set(1.6,1.1,.6); base.position.y=.55; g.add(base);
    const scr=new THREE.Mesh(new THREE.PlaneGeometry(1.2,.7),MAT.screen); scr.position.set(0,1.0,.31); g.add(scr);
    const top=new THREE.Mesh(GEO.box,MAT.dark); top.scale.set(1.7,.12,.7); top.position.y=1.15; g.add(top);
    addCollider(s.x,s.z,1.7,1.2,1.2);
    if(terminalSpots.length<biome.terminals) terminalSpots.push(s);
  }
  let barrelCount=0;
  for(const cell of shuffle(cells)){
    if(barrelCount>=biome.barrels) break;
    const s=tryPlace(cell,1); if(!s) continue;
    const m=new THREE.Mesh(GEO.cyl,MAT.barrel); m.scale.set(1,1.1,1); m.position.set(s.x,.55,s.z); worldRoot.add(m);
    const band=new THREE.Mesh(GEO.cyl,MAT.hazard); band.scale.set(1.02,.22,1.02); band.position.set(s.x,.55,s.z); worldRoot.add(band);
    barrels.push({pos:new THREE.Vector3(s.x,0,s.z),hp:25,alive:true,mesh:m,band});
    addCollider(s.x,s.z,1,1,1.1); barrelCount++;
  }
  const zoneCols=biome.zoneCols;
  [[0,0],[GRID-1,0],[GRID-1,GRID-1],[0,GRID-1],[Math.floor(GRID/2),0],[Math.floor(GRID/2),GRID-1]].forEach(([i,j],k)=>{
    const cell=cells[idx(i,j)];
    const l=new THREE.PointLight(zoneCols[k],11,13,2.2); l.position.set(cell.x,4.2,cell.z); worldRoot.add(l);
    zoneLights.push({light:l,base:11,phase:rand(0,6.28),speed:rand(.6,1.4),flicker:0});
    const panel=new THREE.Mesh(new THREE.PlaneGeometry(3,.5),new THREE.MeshBasicMaterial({color:zoneCols[k]}));
    panel.rotation.x=Math.PI/2; panel.position.set(cell.x,4.95,cell.z); worldRoot.add(panel);
    const strip=new THREE.Mesh(new THREE.PlaneGeometry(4,.3),new THREE.MeshBasicMaterial({color:zoneCols[k]}));
    strip.position.set(cell.x,2.9,cell.z-4.4); worldRoot.add(strip);
    zonePanels.push(panel.material,strip.material);
  });
  // Ventilateurs de plafond (pales tournantes)
  for(const cell of shuffle(cells).slice(0,6)){
    const fan=new THREE.Group(); fan.position.set(cell.x,4.85,cell.z); worldRoot.add(fan);
    const hub=new THREE.Mesh(GEO.box,MAT.dark); hub.scale.set(.3,.12,.3); fan.add(hub);
    for(let k=0;k<3;k++){ const blade=new THREE.Mesh(GEO.box,MAT.metal2); blade.scale.set(1.5,.04,.28); blade.position.x=.85; const arm=new THREE.Group(); arm.rotation.y=k*Math.PI*2/3; arm.add(blade); fan.add(arm); }
    fans.push(fan);
  }
  // Balises d'avertissement : sphères clignotantes au-dessus des portes
  for(const d of doors.slice(0,14)){
    const mat=new THREE.MeshBasicMaterial({color:0xe0b020,transparent:true});
    const b=new THREE.Mesh(GEO.sphere,mat); b.scale.setScalar(.09);
    b.position.set(d.x,3.1,d.z); worldRoot.add(b);
    beacons.push({mesh:b,mat,phase:rand(0,6.28),speed:rand(1.5,3)});
  }
  // Hologrammes flottants au-dessus des terminaux
  for(const s of terminalSpots){
    const mat=new THREE.MeshBasicMaterial({color:0x2ee6d6,transparent:true,opacity:.75,blending:THREE.AdditiveBlending,depthWrite:false});
    const h=new THREE.Mesh(new THREE.OctahedronGeometry(.28),mat); h.position.set(s.x,1.9,s.z); worldRoot.add(h);
    holograms.push({mesh:h,phase:rand(0,6.28)});
  }
  MAP={seed,biome:biome.key,grid:GRID,half:MAP_HALF,cells,doors,spawn:spawnCell,terminalSpots,kenneyCrates};
  if(G.hazard&&G.hazard.key==='acide') spawnAcidPools();
  G.map={seed,biome:biome.key,grid:GRID,half:MAP_HALF,doorCount:doors.length,cellCount:cells.length,spawn:{x:spawnCell.x,z:spawnCell.z}};
  G.doors=doors;
  SPAWN_POINTS=cells.filter(c=>c!==spawnCell).map(c=>[c.x,c.z]);
  placeBiomeDecor(biome);
}

/* ============================== AUDIO (synthèse) ============================== */
let AC=null, master=null, muted=false, ambientStarted=false;
let ambientOsc=null, ambientFilter=null, ambientGain=null, ambientLFO=null, ambientLFOGain=null;
function setBiomeSound(biome){
  if(!AC||!biome||!biome.sound) return;
  const sd=biome.sound, t=AC.currentTime;
  if(!ambientOsc){
    ambientOsc=AC.createOscillator(); ambientFilter=AC.createBiquadFilter(); ambientFilter.type='lowpass';
    ambientGain=AC.createGain(); ambientGain.gain.value=0;
    ambientOsc.connect(ambientFilter); ambientFilter.connect(ambientGain); ambientGain.connect(master);
    ambientLFO=AC.createOscillator(); ambientLFOGain=AC.createGain();
    ambientLFO.connect(ambientLFOGain); ambientLFOGain.connect(ambientFilter.frequency);
    ambientOsc.start(); ambientLFO.start();
    G.AC=AC; G.ambientOsc=ambientOsc; G.ambientGain=ambientGain; G.ambientFilter=ambientFilter;
  }
  ambientOsc.type=sd.wave;
  ambientOsc.frequency.value=sd.freq; ambientFilter.frequency.value=sd.filter;
  ambientGain.gain.setTargetAtTime(sd.vol,t,.5);
  ambientLFO.frequency.value=sd.lfo; ambientLFOGain.gain.value=sd.depth;
}
function ensureAudio(){
  if(AC) return;
  try{ AC=new (window.AudioContext||window.webkitAudioContext)(); master=AC.createGain(); master.gain.value=.5; master.connect(AC.destination); loadSamples(); if(MAP) setBiomeSound(BIOMES.find(b=>b.key===MAP.biome)); }catch(e){}
}
function tone(f0,f1,dur,type,vol,delay){
  if(!AC||muted) return; const t=AC.currentTime+(delay||0);
  const o=AC.createOscillator(), g=AC.createGain();
  o.type=type; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(Math.max(1,f1),t+dur);
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t+dur+.02);
}
function noiseBurst(dur,vol){
  if(!AC||muted) return; const len=Math.floor(AC.sampleRate*dur);
  const buf=AC.createBuffer(1,len,AC.sampleRate), d=buf.getChannelData(0);
  for(let i=0;i<len;i++) d[i]=(Math.random()*2-1)*(1-i/len);
  const src=AC.createBufferSource(); src.buffer=buf;
  const g=AC.createGain(); g.gain.value=vol; src.connect(g); g.connect(master); src.start();
}
const SAMPLES={
  laserRetro:['laserRetro_000.ogg','laserRetro_001.ogg','laserRetro_002.ogg','laserRetro_003.ogg','laserRetro_004.ogg'],
  laserLarge:['laserLarge_000.ogg','laserLarge_001.ogg','laserLarge_002.ogg','laserLarge_003.ogg','laserLarge_004.ogg'],
  laserSmall:['laserSmall_000.ogg','laserSmall_001.ogg','laserSmall_002.ogg','laserSmall_003.ogg','laserSmall_004.ogg'],
  impactMetal:['impactMetal_000.ogg','impactMetal_001.ogg','impactMetal_002.ogg','impactMetal_003.ogg','impactMetal_004.ogg'],
  explosionCrunch:['explosionCrunch_000.ogg','explosionCrunch_001.ogg','explosionCrunch_002.ogg','explosionCrunch_003.ogg','explosionCrunch_004.ogg'],
  lowExplosion:['lowFrequency_explosion_000.ogg','lowFrequency_explosion_001.ogg'],
  pep:['pepSound1.mp3','pepSound2.mp3','pepSound3.mp3'],
  click:['click_001.ogg','click_002.ogg','click_003.ogg'],
  thruster:['thrusterFire_000.ogg','thrusterFire_001.ogg','thrusterFire_002.ogg','thrusterFire_003.ogg','thrusterFire_004.ogg'],
  slime:['slime_000.ogg','slime_001.ogg'],
  footstep:['footstep_concrete_000.ogg','footstep_concrete_001.ogg','footstep_concrete_002.ogg','footstep_concrete_003.ogg','footstep_concrete_004.ogg'],
  metalHeavy:['impactMetal_heavy_000.ogg','impactMetal_heavy_001.ogg','impactMetal_heavy_002.ogg','impactMetal_heavy_003.ogg','impactMetal_heavy_004.ogg'],
  glass:['impactGlass_light_000.ogg','impactGlass_light_001.ogg','impactGlass_light_002.ogg','impactGlass_light_003.ogg','impactGlass_light_004.ogg'],
  soft:['impactSoft_medium_000.ogg','impactSoft_medium_001.ogg','impactSoft_medium_002.ogg','impactSoft_medium_003.ogg','impactSoft_medium_004.ogg'],
  doorOpen:['doorOpen_000.ogg','doorOpen_001.ogg','doorOpen_002.ogg'],
  doorClose:['doorClose_000.ogg','doorClose_001.ogg','doorClose_002.ogg'],
  engine:['spaceEngineSmall_000.ogg','spaceEngineSmall_001.ogg','spaceEngineSmall_002.ogg','spaceEngineSmall_003.ogg','spaceEngineSmall_004.ogg'],
  computer:['computerNoise_000.ogg','computerNoise_001.ogg','computerNoise_002.ogg','computerNoise_003.ogg'],
  forceField:['forceField_000.ogg','forceField_001.ogg','forceField_002.ogg','forceField_003.ogg','forceField_004.ogg'],
  open:['open_001.ogg','open_002.ogg','open_003.ogg','open_004.ogg'],
  confirmation:['confirmation_001.ogg','confirmation_002.ogg','confirmation_003.ogg','confirmation_004.ogg'],
  error:['error_001.ogg','error_002.ogg','error_003.ogg','error_004.ogg'],
  glitch:['glitch_001.ogg','glitch_002.ogg','glitch_003.ogg','glitch_004.ogg'],
  switch:['switch_001.ogg','switch_002.ogg','switch_003.ogg','switch_004.ogg'],
};
const sampleBuffers={}; let samplesLoaded=false, samplesLoading=false, engineLoopStarted=false;
function loadSamples(){
  if(samplesLoaded||samplesLoading||!AC) return; samplesLoading=true;
  let pending=0;
  for(const name in SAMPLES) for(const f of SAMPLES[name]){
    pending++;
    fetch('assets/audio/'+f).then(r=>{ if(!r.ok) throw new Error('http '+r.status); return r.arrayBuffer(); })
      .then(buf=>AC.decodeAudioData(buf)).then(dec=>{ (sampleBuffers[name]=sampleBuffers[name]||[]).push(dec); })
      .catch(()=>{}).finally(()=>{ if(--pending===0){ samplesLoaded=true; G.samplesLoaded=true; console.info('[audio] échantillons Kenney CC0 chargés');
        if(!engineLoopStarted&&sampleBuffers.engine&&sampleBuffers.engine.length){ engineLoopStarted=true;
          const src=AC.createBufferSource(); src.buffer=sampleBuffers.engine[0]; src.loop=true;
          const f=AC.createBiquadFilter(); f.type='lowpass'; f.frequency.value=400;
          const g=AC.createGain(); g.gain.value=.05; src.connect(f); f.connect(g); g.connect(master); src.start(); } } });
  }
}
function playSample(name,vol,worldPos){
  if(!AC||muted||!sampleBuffers[name]||!sampleBuffers[name].length) return false;
  const src=AC.createBufferSource(); src.buffer=sampleBuffers[name][randi(0,sampleBuffers[name].length-1)];
  src.playbackRate.value=rand(.92,1.08);
  const g=AC.createGain(); g.gain.value=vol||.3; src.connect(g);
  if(worldPos&&AC.createStereoPanner){ const p=AC.createStereoPanner(); p.pan.value=panFor(worldPos); g.connect(p); p.connect(master); }
  else g.connect(master);
  src.start(); return true;
}
function panFor(worldPos){
  if(!worldPos) return 0;
  const dx=worldPos.x-player.pos.x, dz=worldPos.z-player.pos.z;
  const fwdX=-Math.sin(player.yaw), fwdZ=-Math.cos(player.yaw);
  const len=Math.hypot(dx,dz)||1;
  return Math.max(-1,Math.min(1,(dx*fwdZ-dz*fwdX)/len)); // >0 = source à droite
}
function playEnemyShot(worldPos){
  if(!AC||muted) return;
  if(playSample('laserSmall',.25,worldPos)) return;
  const o=AC.createOscillator(), g=AC.createGain(), p=AC.createStereoPanner?AC.createStereoPanner():null;
  o.type='sawtooth'; o.frequency.setValueAtTime(600,AC.currentTime); o.frequency.exponentialRampToValueAtTime(200,AC.currentTime+.18);
  g.gain.setValueAtTime(.1,AC.currentTime); g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+.18);
  o.connect(g); if(p){ p.pan.value=panFor(worldPos); g.connect(p); p.connect(master); } else g.connect(master);
  o.start(); o.stop(AC.currentTime+.2);
}
const SFX={
  shoot(){ if(!playSample('laserRetro',.32)) tone(880,240,.08,'square',.12); },
  scatter(){ if(!playSample('laserSmall',.3)) { noiseBurst(.14,.25); tone(220,60,.12,'sawtooth',.14); } },
  plasma(){ if(!playSample('laserLarge',.4)) tone(320,55,.28,'sawtooth',.2); },
  hit(){ if(!playSample('impactMetal',.16)) tone(180,120,.05,'square',.08); },
  die(){ if(!playSample('slime',.3)) { noiseBurst(.25,.22); tone(160,40,.25,'sawtooth',.16); } },
  hurt(){ tone(140,70,.15,'sawtooth',.22); },
  pickup(){ if(!playSample('pep',.35)) { tone(520,880,.12,'sine',.16); tone(880,1320,.1,'sine',.12,.07); } },
  reload(){ if(!playSample('click',.3)) { tone(300,200,.06,'square',.1); tone(500,700,.06,'square',.1,.12); } },
  dash(){ if(!playSample('thruster',.3)) { noiseBurst(.12,.12); tone(300,700,.12,'sine',.1); } },
  door(){ playSample('doorOpen',.4); },
  confirm(){ if(!playSample('confirmation',.35)) tone(660,990,.1,'sine',.15); },
  deny(){ if(!playSample('error',.35)) tone(220,110,.15,'square',.15); },
  computer(){ playSample('computer',.35); },
  shield(){ if(!playSample('forceField',.3)) tone(440,880,.12,'sine',.12); },
  glitch(){ playSample('glitch',.3); },
  heavy(){ playSample('metalHeavy',.4); },
  click(){ playSample('click',.25); },
  wave(){ tone(196,196,.25,'sawtooth',.18); tone(294,294,.3,'sawtooth',.18,.2); },
  boss(){ tone(65,40,.9,'sawtooth',.3); },
  explosion(){ playSample('explosionCrunch',.5); playSample('lowExplosion',.5); noiseBurst(.5,.3); tone(120,30,.5,'sawtooth',.25); },
};
function footstep(sprint){
  alertEnemies(sprint?11:4); // les pas alertent aussi
  if(!AC||muted) return;
  if(sampleBuffers.footstep&&sampleBuffers.footstep.length){
    const src=AC.createBufferSource(); src.buffer=sampleBuffers.footstep[randi(0,sampleBuffers.footstep.length-1)];
    src.playbackRate.value=rand(.9,1.1);
    const f=AC.createBiquadFilter(); f.type='lowpass'; f.frequency.value=600;
    const g=AC.createGain(); g.gain.value=sprint?.3:.22;
    src.connect(f); f.connect(g); g.connect(master); src.start();
  } else if(sampleBuffers.click&&sampleBuffers.click.length){
    const src=AC.createBufferSource(); src.buffer=sampleBuffers.click[randi(0,sampleBuffers.click.length-1)];
    src.playbackRate.value=rand(.5,.65);
    const f=AC.createBiquadFilter(); f.type='lowpass'; f.frequency.value=300;
    const g=AC.createGain(); g.gain.value=.14;
    src.connect(f); f.connect(g); g.connect(master); src.start();
  } else noiseBurst(.07,.08);
}
/* Musique d'ambiance générative : pads détunés + plucks écho + basse, progression Am-F-C-G */
let musicStarted=false;
function startMusic(){
  if(!AC||musicStarted) return; musicStarted=true; G.musicOn=true;
  const mg=AC.createGain(); mg.gain.value=.16; mg.connect(master);
  const dly=AC.createDelay(1); dly.delayTime.value=.38;
  const fb=AC.createGain(); fb.gain.value=.35; const wet=AC.createGain(); wet.gain.value=.3;
  dly.connect(fb); fb.connect(dly); dly.connect(wet); wet.connect(mg);
  const chords=[[110,164.81,220],[87.31,130.81,174.61],[130.81,196,261.63],[98,146.83,196]];
  let step=0; let nextTime=AC.currentTime+.1;
  const pad=(freq,t)=>{ for(const det of [-6,6]){ const o=AC.createOscillator(); o.type='sawtooth'; o.frequency.value=freq; o.detune.value=det;
    const f=AC.createBiquadFilter(); f.type='lowpass'; f.frequency.value=420;
    const g=AC.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.028,t+1.2); g.gain.setValueAtTime(.028,t+3.4); g.gain.linearRampToValueAtTime(0,t+4.2);
    o.connect(f); f.connect(g); g.connect(mg); o.start(t); o.stop(t+4.3); } };
  const pluck=(freq,t)=>{ const o=AC.createOscillator(); o.type='triangle'; o.frequency.value=freq;
    const g=AC.createGain(); g.gain.setValueAtTime(.12,t); g.gain.exponentialRampToValueAtTime(.001,t+1.4);
    o.connect(g); g.connect(mg); g.connect(dly); o.start(t); o.stop(t+1.5); };
  const bass=(freq,t)=>{ const o=AC.createOscillator(); o.type='sine'; o.frequency.value=freq/2;
    const g=AC.createGain(); g.gain.setValueAtTime(.14,t); g.gain.exponentialRampToValueAtTime(.001,t+1.8);
    o.connect(g); g.connect(mg); o.start(t); o.stop(t+1.9); };
  const tick=()=>{ if(!AC) return;
    while(nextTime<AC.currentTime+.6){ const chord=chords[Math.floor(step/8)%4];
      pad(chord[0],nextTime); pad(chord[1]/2,nextTime); bass(chord[0],nextTime);
      if(step%2===0&&Math.random()<.75){ const tones=chord.map(f=>f*2).concat(chord.map(f=>f*3)); pluck(tones[randi(0,tones.length-1)],nextTime); }
      nextTime+=.5; step++; } };
  tick(); setInterval(tick,300);
}
function startAmbient(){
  if(!AC||ambientStarted) return; ambientStarted=true;
  const o=AC.createOscillator(), g=AC.createGain();
  o.type='sine'; o.frequency.value=52; g.gain.value=.035; o.connect(g); g.connect(master); o.start();
  const o2=AC.createOscillator(), g2=AC.createGain();
  o2.type='triangle'; o2.frequency.value=104.5; g2.gain.value=.012; o2.connect(g2); g2.connect(master); o2.start();
  // Ventilation : bruit filtré en boucle, très bas
  const len=AC.sampleRate*2, buf=AC.createBuffer(1,len,AC.sampleRate), d=buf.getChannelData(0);
  for(let i=0;i<len;i++) d[i]=Math.random()*2-1;
  const vent=AC.createBufferSource(); vent.buffer=buf; vent.loop=true;
  const lp=AC.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=180;
  const vg=AC.createGain(); vg.gain.value=.045;
  vent.connect(lp); lp.connect(vg); vg.connect(master); vent.start();
  // Grognements distants aléatoires (ambiance alien)
  const groan=()=>{ if(!muted&&G.state==='playing'){ tone(55,38,1.3,'sawtooth',.05); tone(82,60,1.1,'sawtooth',.03,.2); } };
  setInterval(()=>{ if(Math.random()<.6) groan(); },9000);
  startMusic();
}

/* ============================== ÉTAT ============================== */
const WEAPON_DEFS=[
  {name:'FUSIL À PULSIONS',dmg:18,rof:.115,mag:30,reserve:200,reload:1.15,spread:.012,range:60,color:0x22d67e,pellets:1,pierce:0,gunLen:1.0,model:'blaster-d',modelLen:.91,targetLen:.95,kick:.55},
  {name:'ÉPARSEUR',dmg:9,rof:.62,mag:6,reserve:48,reload:1.9,spread:.07,range:26,color:0xf59e0b,pellets:8,pierce:0,gunLen:.75,model:'blaster-o',modelLen:.48,targetLen:.72,kick:1.2},
  {name:'PLASMA',dmg:70,rof:.9,mag:8,reserve:24,reload:2.2,spread:.004,range:80,color:0x22d3ee,pellets:1,pierce:5,gunLen:1.25,model:'blaster-f',modelLen:1.31,targetLen:1.12,kick:1.1},
  {name:'LANCE-FLAMMES',dmg:6,rof:.12,mag:60,reserve:240,reload:1.6,spread:.14,range:12,color:0xff6a00,pellets:10,pierce:0,gunLen:.8,model:'blaster-g',modelLen:1.0,targetLen:.85,kick:.3,kind:'flame'},
  {name:'RAILGUN',dmg:160,rof:3.0,mag:1,reserve:12,reload:3.2,spread:0,range:120,color:0xf0f9ff,pellets:1,pierce:99,gunLen:1.3,model:'blaster-k',modelLen:1.15,targetLen:1.1,kick:2.0,kind:'rail'},
  {name:'LANCE-MISSILES',dmg:45,rof:1.2,mag:4,reserve:16,reload:2.5,spread:0,range:45,color:0xff8c42,pellets:1,pierce:0,gunLen:1.15,model:'blaster-h',modelLen:1.05,targetLen:1.0,kick:1.4,kind:'missile'},
];
const ENEMY_DEFS={
  scuttler:{hp:35,speed:3.7,radius:.45,height:.95,dmg:8,range:1.35,score:100,color:0x7ed957,dark:0x2e6b34,glow:0xd4ff4f,tex:null},
  spitter:{hp:60,speed:2.2,radius:.55,height:1.3,dmg:12,range:14,score:200,color:0x9b5de5,dark:0x4a1d6b,glow:0x3ae0c8,tex:null},
  brute:{hp:240,speed:1.55,radius:.85,height:2.1,dmg:28,range:2.1,score:400,color:0xe8452c,dark:0x6b1d12,glow:0xffd166,tex:null},
  drone:{hp:45,speed:2.9,radius:.4,height:.6,dmg:10,range:16,score:250,color:0x2ec4e8,dark:0x144a5e,glow:0xaef4ff,tex:null},
  charger:{hp:85,speed:2.1,radius:.5,height:1.15,dmg:22,range:1.9,score:300,color:0xff4fb8,dark:0x6b1450,glow:0xffe14f,tex:null},
  boss:{hp:1500,speed:1.15,radius:1.35,height:2.7,dmg:35,range:2.8,score:5000,color:0x57e85a,dark:0x14532d,glow:0xfbbf24,tex:null},
};
for(const k in ENEMY_DEFS) ENEMY_DEFS[k].tex=alienTex('#'+ENEMY_DEFS[k].color.toString(16).padStart(6,'0'),'#'+ENEMY_DEFS[k].dark.toString(16).padStart(6,'0'),'#'+ENEMY_DEFS[k].glow.toString(16).padStart(6,'0'));

const G={ state:'menu', time:0, wave:0, score:0, kills:0, enemies:[], projectiles:[], pickups:[], particles:[], tracers:[], spawnQueue:[], spawnTimer:0, interTimer:0, combo:0, comboTimer:0, bossRef:null, barrels, ambient:{fans,zoneLights,beacons,holograms,decals,corpses}, best:+(localStorage.getItem('voiddeck_best')||0) };
const player={
  pos:new THREE.Vector3(5,0,35), vel:new THREE.Vector3(), yaw:0, pitch:0,
  hp:100, maxHp:100, shield:100, maxShield:100, lastHurt:-9, fireTimer:0, reloadTimer:0,
  dashCd:0, dashTime:0, iframes:0, overdrive:0, weaponIdx:0, aiming:false, grounded:true, bobPhase:0,
  weapons:WEAPON_DEFS.map(d=>({...d,mag:d.mag,reserve:d.reserve})),
};
function loadMeta(){ try{ return Object.assign({credits:0,dmg:0,hp:0,speed:0},JSON.parse(localStorage.getItem('voiddeck_meta')||'{}')); }catch(e){ return {credits:0,dmg:0,hp:0,speed:0}; } }
function saveMeta(){ try{ localStorage.setItem('voiddeck_meta',JSON.stringify(META)); }catch(e){} }
const META=loadMeta();
function resetPlayer(){
  player.maxHp=100+10*META.hp; player.maxShield=100;
  player.mods={dmgMul:1+.10*META.dmg, rofMul:1, speedMul:1+.08*META.speed, crit:0, dashMul:1, regen:0, magBonus:0, pierceBonus:0, pelletBonus:0};
  player.pos.set(MAP?MAP.spawn.x:0,0,MAP?MAP.spawn.z:35); player.vel.set(0,0,0); player.yaw=0; player.pitch=0; // yaw 0 = regard vers -Z (pont)
  player.hp=player.maxHp; player.shield=player.maxShield; player.lastHurt=-9;
  player.fireTimer=0; player.reloadTimer=0; player.dashCd=0; player.dashTime=0; player.iframes=0; player.overdrive=0; player.weaponIdx=0; player.stepTimer=0;
  player.recoil=0; player.flashTimer=0; player.flashBattery=100; player.flashWarned=false; player.heat=0;
  player.weapons=WEAPON_DEFS.map(d=>({...d,mag:d.mag,magMax:d.mag,reserve:d.reserve}));
  updateGun();
}
/* Modèle d'arme (viewmodel) : blasters Kenney CC0 en HTTP, repli procédural détaillé en file://.
   gunGroup (position/rotation/recoil) -> holders (échelle) -> GLB ou arme procédurale. */
let gunGroup=null, gunTip=null, flashMesh=null;
const gunHolders=[], gunLoaded={};
function buildProceduralGun(){
  const h=new THREE.Group();
  const gunMetal=new THREE.MeshStandardMaterial({color:0x2a1f5a,roughness:.45,metalness:.65}); // violet foncé (palette)
  const gunDark=new THREE.MeshStandardMaterial({color:0x14102a,roughness:.5,metalness:.7});
  const add=(geo,mat,sx,sy,sz,x,y,z,rx,ry,rz)=>{
    const m=new THREE.Mesh(geo,mat); m.scale.set(sx,sy,sz); m.position.set(x,y,z);
    if(rx) m.rotation.x=rx; if(ry) m.rotation.y=ry; if(rz) m.rotation.z=rz; h.add(m); return m;
  };
  add(GEO.box,gunMetal,.12,.16,1.0,0,0,-.35);                    // récepteur
  add(GEO.box,gunDark,.10,.11,.55,0,.01,-1.05);                   // garde-main
  add(GEO.cyl,gunDark,.45,.9,.45,0,.02,-1.45,Math.PI/2);          // canon
  add(GEO.cyl,gunMetal,.62,.22,.62,0,.02,-1.85,Math.PI/2);        // frein de bouche
  add(GEO.box,gunDark,.13,.05,.5,0,.10,-.55);                     // rail supérieur
  add(GEO.box,gunDark,.05,.09,.10,0,.17,-.85);                    // viseur holographique
  const sightGlow=new THREE.Mesh(GEO.box,new THREE.MeshBasicMaterial({color:0x22d67e}));
  sightGlow.scale.set(.03,.03,.03); sightGlow.position.set(0,.17,-.85); sightGlow.name='gunGlow'; h.add(sightGlow);
  add(GEO.box,gunDark,.08,.22,.12,0,-.15,-.15,.35);               // poignée
  add(GEO.box,gunDark,.08,.18,.12,0,-.12,-.95,.35);               // avant-poignée
  add(GEO.box,gunMetal,.09,.30,.14,0,-.20,-.45,.15);              // chargeur
  add(GEO.cyl,gunDark,.28,.5,.28,0,-.08,-1.15,Math.PI/2);         // tube sous-canon
  const cell=new THREE.Mesh(GEO.box,new THREE.MeshBasicMaterial({color:0x22d67e}));
  cell.scale.set(.13,.06,.35); cell.position.set(0,.06,-.5); cell.name='gunGlow'; h.add(cell);
  return h;
}
function buildGun(){
  gunGroup=new THREE.Group(); gunGroup.position.set(.28,-.26,-.55); camera.add(gunGroup);
  const proc=buildProceduralGun(); proc.name='procedural'; gunGroup.add(proc); gunHolders[0]=proc;
  gunTip=new THREE.Vector3(0,.02,-2.0);
  flashMesh=new THREE.Mesh(new THREE.ConeGeometry(.09,.28,6),
    new THREE.MeshBasicMaterial({color:0xffd166,transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false}));
  flashMesh.rotation.x=-Math.PI/2; flashMesh.position.set(0,.02,-2.05); flashMesh.visible=false;
  gunGroup.add(flashMesh);
  if(window.GLTFLoader){
    WEAPON_DEFS.forEach((def,i)=>{
      const holder=new THREE.Group(); holder.visible=false; gunGroup.add(holder); gunHolders[i+1]=holder;
      const glow=new THREE.Mesh(GEO.box,new THREE.MeshBasicMaterial({color:def.color}));
      glow.scale.set(.16,.04,.30); glow.position.set(0,.12,-.15); glow.name='gunGlow'; holder.add(glow);
      new window.GLTFLoader().load('assets/props/blaster/'+def.model+'.glb',(gltf)=>{
        const s=def.targetLen/def.modelLen;
        gltf.scene.scale.setScalar(s); gltf.scene.position.set(0,.02,-.12);
        holder.add(gltf.scene); gunLoaded[i]=true; updateGun();
      },undefined,(err)=>{ console.warn('[armes] '+def.model+' non chargé, repli procédural',err); });
    });
  }
}
function updateGun(){
  if(!gunGroup) return;
  const w=player.weapons[player.weaponIdx];
  gunHolders.forEach((h,idx)=>{
    const isProc=(idx===0 && !gunLoaded[player.weaponIdx]);
    const isModel=(idx===player.weaponIdx+1 && gunLoaded[player.weaponIdx]);
    h.visible=isProc||isModel;
    if(h.visible) h.children.forEach(c=>{ if(c.name==='gunGlow') c.material.color.set(w.color); });
  });
  gunTip.set(gunLoaded[player.weaponIdx]?0:0,.02,gunLoaded[player.weaponIdx]?-.12-w.targetLen/2-.08:-2.0);
  if(flashMesh){ flashMesh.position.set(gunTip.x,gunTip.y,gunTip.z+.1); flashMesh.material.color.set(w.color); }
}
/* ============================== ASSETS OPEN SOURCE (Kenney, CC0) ============================== */
/* GLB optionnels, chargés seulement en HTTP local (le file:// bloque les fetch).
   Échec de chargement = prop absent, le jeu procédural reste intact. */
G.assetManifest={gate:'assets/props/modular/gate.glb',cables:'assets/props/modular/cables.glb',
  'crate-medium':'assets/props/blaster/crate-medium.glb','crate-small':'assets/props/blaster/crate-small.glb',
  'blaster-a':'assets/props/blaster/blaster-a.glb',
  'mission-crate':'assets/props/missions/crate-medium.glb','console':'assets/props/missions/desk_computer.glb',
  'crystal':'assets/props/missions/rock_crystalsLargeA.glb','hangar':'assets/props/missions/hangar_smallA.glb',
  'rover':'assets/props/missions/rover.glb','turret':'assets/props/missions/turret_single.glb'};
G.assetStatus={};
function loadProp(name,x,z,y,scale,rotY,addColl){
  if(!window.GLTFLoader){ G.assetStatus[name]='no-loader'; return; }
  new window.GLTFLoader().load(G.assetManifest[name],(gltf)=>{
    const obj=gltf.scene; obj.position.set(x,y||0,z); obj.scale.setScalar(scale||1); obj.rotation.y=rotY||0;
    (worldRoot||scene).add(obj); G.assetStatus[name]='loaded';
  },undefined,(err)=>{ G.assetStatus[name]='failed'; console.warn('[assets] '+name+' non chargé (repli procédural)',err); });
  if(addColl) addCollider(x,z,addColl[0],addColl[1],addColl[2]);
}
function loadMissionModel(name,x,z,scale,rotY){
  const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=rotY||0; worldRoot.add(g);
  if(window.GLTFLoader){
    new window.GLTFLoader().load(G.assetManifest[name],(gltf)=>{
      gltf.scene.scale.setScalar(scale||1); g.add(gltf.scene); G.assetStatus[name]='loaded';
    },undefined,(err)=>{ G.assetStatus[name]='failed'; console.warn('[missions] '+name+' non chargé (repli procédural)',err); });
  }
  return g;
}
function clearMissionProps(){
  if(G.missionProps) for(const k in G.missionProps){ const p=G.missionProps[k]; if(Array.isArray(p)) p.forEach(g=>g.parent&&g.parent.remove(g)); else if(p&&p.parent) p.parent.remove(p); }
  G.missionProps={};
}
function placeMissionProps(){
  const m=G.mission; G.missionProps={};
  if(!m||!window.GLTFLoader) return;
  if(m.type==='transport') G.missionProps.crate=loadMissionModel('mission-crate',m.A.x,m.A.z,2.6,rand(0,6.28));
  if(m.type==='sabotage') G.missionProps.consoles=m.seq.map(s=>loadMissionModel('console',s.x,s.z,1.6,rand(0,6.28)));
  if(m.type==='samples') G.missionProps.crystals=m.samples.map(s=>{ const g=loadMissionModel('crystal',s.x,s.z,1.4,rand(0,6.28)); s._group=g; return g; });
  if(m.type==='defense'){ G.missionProps.console=loadMissionModel('console',m.terminal.x+1.6,m.terminal.z,1.6,Math.PI/2); G.missionProps.turret=loadMissionModel('turret',m.terminal.x-1.6,m.terminal.z,1.4,0); }
  if(m.type==='escort') G.missionProps.hangar=loadMissionModel('hangar',m.hangar.x,m.hangar.z,2.2,rand(0,6.28));
}
function loadAssets(){
  if(!MAP) return;
  // Gates Kenney sur les 2 premières portes générées (largeur 2,3 m < interstice 6 m)
  MAP.doors.slice(0,2).forEach(d=>loadProp('gate',d.x,d.z,0,.55,d.axis==='v'?Math.PI/2:0));
  for(const cell of MAP.cells.slice(0,3)) loadProp('cables',cell.x,cell.z,0.02,1.4,cell.i*.4);
  const kc=MAP.kenneyCrates;
  if(kc[0]) loadProp('crate-medium',kc[0].x,kc[0].z,0,2.6,0,[1.43,2.6,1]);
  if(kc[1]) loadProp('crate-medium',kc[1].x,kc[1].z,0,2.6,Math.PI/2,[2.6,1.43,1]);
  if(kc[2]) loadProp('crate-small',kc[2].x,kc[2].z,0,2.6,0,[1.43,2.08,1]);
  if(kc[0]) loadProp('blaster-a',kc[0].x,kc[0].z,1.0,1.6,.6); // posé sur la caisse
}
buildWorld(); loadAssets(); buildGun(); resetPlayer();

/* ============================== ENNEMIS ============================== */
function makeEnemy(type,x,z,bossKind){
  const def=ENEMY_DEFS[type];
  const g=new THREE.Group(); g.position.set(x,0,z); scene.add(g);
  const bodyMat=new THREE.MeshStandardMaterial({map:def.tex,roughness:.9,emissive:def.color,emissiveIntensity:.18});
  const darkMat=new THREE.MeshStandardMaterial({color:def.dark,roughness:.9});
  const blackMat=new THREE.MeshBasicMaterial({color:0x050505});
  const boneMat=new THREE.MeshStandardMaterial({color:0xd8d3c3,roughness:.6});
  const glowMat=new THREE.MeshBasicMaterial({color:def.glow});
  const add=(parent,geo,mat,sx,sy,sz,px,py,pz,rx,ry,rz)=>{
    const m=new THREE.Mesh(geo,mat); m.scale.set(sx,sy,sz); m.position.set(px,py,pz);
    if(rx) m.rotation.x=rx; if(ry) m.rotation.y=ry; if(rz) m.rotation.z=rz; parent.add(m); return m;
  };
  function makeLeg(px,pz,hipY,thick,up,down){
    const pivot=new THREE.Group(); pivot.position.set(px,hipY,pz); g.add(pivot);
    add(pivot,GEO.box,darkMat,thick,up,thick,0,-up/2,0);
    const knee=new THREE.Group(); knee.position.set(0,-up,0); pivot.add(knee);
    add(knee,GEO.box,darkMat,thick*.9,down,thick*.9,0,-down/2,0);
    add(knee,GEO.cone,boneMat,thick*1.1,.22,thick*1.1,0,-down-.05,.08,Math.PI/2);
    return {pivot,knee};
  }
  function makeArm(px,py,thick,up,down){
    const pivot=new THREE.Group(); pivot.position.set(px,py,0); g.add(pivot);
    add(pivot,GEO.box,bodyMat,thick,up,thick,0,-up/2,0);
    const elbow=new THREE.Group(); elbow.position.set(0,-up,0); pivot.add(elbow);
    add(elbow,GEO.box,bodyMat,thick*.85,down,thick*.85,0,-down/2,0);
    add(elbow,GEO.cone,boneMat,thick,down*.55,thick,0,-down-.08,.06,Math.PI/2);
    return {pivot,elbow};
  }
  function spike(px,py,pz,h,mat){
    return add(g,GEO.cone,mat||boneMat,.14,h,.14,px,py,pz,-.35);
  }
  const legs=[], arms=[]; let head=null, body=null, bodyBaseY=0, core=null, sac=null, tail=null;
  const rotors=[];
  const eye=(parent,px,py,pz,sx)=>{
    const s=sx||.13, tilt=px<0?.14:-.14;
    add(parent,GEO.box,glowMat,s*1.45,.17,.05,px,py,pz,0,0,tilt);        // liseré coloré
    add(parent,GEO.box,blackMat,s*1.15,.13,.07,px,py,pz+.01,0,0,tilt);  // amande noire
    add(parent,GEO.box,boneMat,.035,.035,.08,px-s*.28,py+.045,pz+.01);  // reflet blanc pixel
  };
  if(type==='scuttler'){
    body=add(g,GEO.box,bodyMat,.62,.42,.95,0,.48,0);
    bodyBaseY=.48;
    add(g,GEO.box,darkMat,.66,.07,.4,0,.72,-.2); add(g,GEO.box,darkMat,.66,.07,.4,0,.72,.28);
    head=add(g,GEO.box,bodyMat,.54,.42,.48,0,.5,.62);
    eye(g,-.14,.56,.88,.16); eye(g,.14,.56,.88,.16);
    add(g,GEO.cone,boneMat,.1,.34,.1,-.17,.38,.78,1.25); add(g,GEO.cone,boneMat,.1,.34,.1,.17,.38,.78,1.25);
    add(g,GEO.cone,boneMat,.09,.3,.09,-.28,.55,.55,0,0,-.7); add(g,GEO.cone,boneMat,.09,.3,.09,.28,.55,.55,0,0,.7);
    legs.push(makeLeg(-.38,.28,.42,.11,.25,.25),makeLeg(.38,.28,.42,.11,.25,.25),
              makeLeg(-.38,-.28,.42,.11,.25,.25),makeLeg(.38,-.28,.42,.11,.25,.25));
    spike(0,.78,-.3,.3); spike(0,.8,0,.36); spike(0,.78,.3,.3);
    core=add(g,GEO.sphere,glowMat,.3,.22,.3,0,.34,0);
    tail=add(g,GEO.cone,darkMat,.12,.4,.12,0,.45,-.58,-2.4);
  } else if(type==='spitter'){
    legs.push(makeLeg(-.22,0,.55,.13,.35,.3),makeLeg(.22,0,.55,.13,.35,.3));
    body=add(g,GEO.box,bodyMat,.6,.75,.45,0,.85,0); bodyBaseY=.85;
    sac=add(g,GEO.sphere,glowMat,.55,.55,.55,0,.82,.28);
    head=add(g,GEO.box,bodyMat,.52,.47,.52,0,1.38,.08);
    eye(g,-.14,1.48,.36,.15); eye(g,.14,1.48,.36,.15);
    add(g,GEO.box,darkMat,.3,.12,.1,0,1.28,.3);
    for(const tx of [-.1,-.03,.03,.1]) add(g,GEO.cone,boneMat,.05,.12,.05,tx,1.22,.35,Math.PI);
    arms.push(makeArm(-.38,1.15,.11,.3,.35),makeArm(.38,1.15,.11,.3,.35));
    add(g,GEO.box,bodyMat,.08,.55,.75,0,1.05,-.28,.2);
    spike(-.1,1.25,-.25,.25); spike(.1,1.25,-.25,.25);
  } else if(type==='brute'){
    legs.push(makeLeg(-.5,.35,.7,.18,.45,.45),makeLeg(.5,.35,.7,.18,.45,.45),
              makeLeg(-.5,-.35,.7,.18,.45,.45),makeLeg(.5,-.35,.7,.18,.45,.45));
    body=add(g,GEO.box,bodyMat,1.3,1.1,.9,0,1.25,0); bodyBaseY=1.25;
    add(g,GEO.box,darkMat,1.0,.7,.1,0,1.2,.48);
    add(g,GEO.box,bodyMat,.5,.3,.6,-.78,1.72,0,0,0,.25); add(g,GEO.box,bodyMat,.5,.3,.6,.78,1.72,0,0,0,-.25);
    head=add(g,GEO.box,bodyMat,.76,.58,.68,0,1.98,.1);
    eye(g,-.18,2.04,.46,.17); eye(g,.18,2.04,.46,.17);
    add(g,GEO.cone,boneMat,.16,.7,.16,-.35,2.15,-.05,-.55); add(g,GEO.cone,boneMat,.16,.7,.16,.35,2.15,-.05,-.55);
    arms.push(makeArm(-.88,1.55,.28,.5,.55),makeArm(.88,1.55,.28,.5,.55));
    core=add(g,GEO.box,glowMat,.3,.3,.1,0,1.25,.5);
    spike(0,1.85,-.45,.4); spike(-.35,1.8,-.45,.32); spike(.35,1.8,-.45,.32);
  } else if(type==='drone'){
    body=add(g,GEO.box,bodyMat,.7,.4,.7,0,0,0); bodyBaseY=0;
    add(g,GEO.torus,glowMat,.85,.1,.85,0,.18,0,Math.PI/2);
    const lens=add(g,GEO.sphere,glowMat,.5,.5,.4,0,0,.38); lens.name='lens';
    add(g,GEO.box,darkMat,.3,.12,.1,0,.12,.36);
    for(const [dx,dz] of [[-.45,-.45],[.45,-.45],[-.45,.45],[.45,.45]]){
      add(g,GEO.box,darkMat,.06,.06,.5,dx*.7,.3,dz*.7,0,Math.atan2(dx,dz),0);
      const disc=add(g,GEO.cyl,glowMat,.5,.05,.5,dx, .32,dz); rotors.push(disc);
    }
    for(const [dx,dz] of [[-.3,.2],[.3,.2],[-.3,-.2],[.3,-.2]])
      add(g,GEO.cyl,darkMat,.09,.55,.09,dx,-.35,dz,.25*dx,0,.25*dx);
    core=add(g,GEO.sphere,glowMat,.3,.3,.3,0,-.22,0);
    spike(0,.25,-.2,.2); spike(-.2,.22,-.2,.16); spike(.2,.22,-.2,.16);
  } else if(type==='charger'){
    body=add(g,GEO.box,bodyMat,.55,.42,1.05,0,.52,0); bodyBaseY=.52;
    head=add(g,GEO.box,bodyMat,.52,.42,.48,0,.52,.72);
    eye(g,-.14,.6,.98,.15); eye(g,.14,.6,.98,.15);
    add(g,GEO.cone,boneMat,.09,.5,.09,-.14,.5,1.0,1.3); add(g,GEO.cone,boneMat,.09,.5,.09,.14,.5,1.0,1.3); // cornes avant
    legs.push(makeLeg(-.36,.32,.42,.11,.26,.26),makeLeg(.36,.32,.42,.11,.26,.26),
              makeLeg(-.36,-.32,.42,.11,.26,.26),makeLeg(.36,-.32,.42,.11,.26,.26));
    core=add(g,GEO.sphere,glowMat,.28,.2,.28,0,.35,0);
    spike(0,.8,-.4,.3); spike(0,.82,0,.36); spike(0,.8,.4,.3);
    tail=add(g,GEO.cone,darkMat,.11,.45,.11,0,.5,-.62,-2.4);
  } else { // boss — la Reine
    legs.push(makeLeg(-.7,-.5,.75,.18,.45,.45),makeLeg(.7,-.5,.75,.18,.45,.45),
              makeLeg(-.7,0,.75,.18,.45,.45),makeLeg(.7,0,.75,.18,.45,.45),
              makeLeg(-.7,.5,.75,.18,.45,.45),makeLeg(.7,.5,.75,.18,.45,.45));
    body=add(g,GEO.box,bodyMat,1.9,1.5,1.2,0,1.35,0); bodyBaseY=1.35;
    add(g,GEO.box,darkMat,1.4,1.0,.12,0,1.3,.62);
    add(g,GEO.box,bodyMat,.65,.35,.75,-1.08,2.0,0,0,0,.3); add(g,GEO.box,bodyMat,.65,.35,.75,1.08,2.0,0,0,0,-.3);
    head=add(g,GEO.box,bodyMat,1.0,.74,.84,0,2.38,.15);
    eye(g,-.22,2.46,.6,.19); eye(g,.22,2.46,.6,.19);
    add(g,GEO.cone,boneMat,.2,.9,.2,-.45,2.55,-.05,-.6); add(g,GEO.cone,boneMat,.2,.9,.2,.45,2.55,-.05,-.6);
    add(g,GEO.cone,new THREE.MeshStandardMaterial({color:0xfbbf24,roughness:.35,metalness:.7}),.3,.55,.3,0,2.85,.1);
    for(const sx of [-1,1]){
      const sh=add(g,GEO.box,bodyMat,.45,.35,.45,sx*.85,1.9,.4);
      eye(g,sx*.85,1.97,.64,.11);
      sh.rotation.y=sx*-.25;
    }
    arms.push(makeArm(-1.22,1.85,.32,.6,.6),makeArm(1.22,1.85,.32,.6,.6));
    core=add(g,GEO.sphere,glowMat,.7,.7,.3,0,1.35,.62);
    spike(0,2.15,-.55,.5); spike(-.55,2.05,-.55,.4); spike(.55,2.05,-.55,.4);
    tail=add(g,GEO.cone,darkMat,.2,.8,.2,0,1.0,-.75,-2.3);
  }
  const coreBase=core?core.scale.clone():null;
  const e={type,def,pos:new THREE.Vector3(x,0,z),group:g,body,bodyMat,head,bodyBaseY,coreBase,
    legs:legs.map(l=>l.pivot),arms:arms.map(a=>a.pivot),
    legPairs:legs,armPairs:arms,core,sac,tail,rotors,rotor:rotors[0]||null,
    hp:def.hp,maxHp:def.hp,walkPhase:Math.random()*TAU,attackCd:0,shootCd:rand(1,2.5),
    speed:def.speed*Math.min(1.6,1+Math.max(0,G.wave-1)*.03), dmgMul:1+Math.max(0,G.wave-1)*.08,
    flash:0,knock:new THREE.Vector3(),alive:true,charge:0,chargeDir:new THREE.Vector3(),spawnCd:5,hitFlash:0,attackAnim:0,
    home:new THREE.Vector3(x,0,z),alertT:0,alertPos:null,wanderT:rand(1,3),wanderPt:new THREE.Vector3(x,0,z)};
  const hpMul=1+Math.max(0,G.wave-1)*.12+Math.floor(Math.max(0,G.wave-1)/6)*.6; // escalade par vague + cycle
  e.hp=e.maxHp=Math.round(def.hp*hpMul);
  // Boss : 3 variantes selon le cycle
  if(type==='boss'){
    e.bossKind=bossKind||'queen';
    if(e.bossKind==='charger') e.hp=e.maxHp=Math.round(e.hp*1.3);
    if(e.bossKind==='flyer') e.hp=e.maxHp=Math.round(e.hp*.85);
  }
  // Élites : plus gros, plus de PV, armure (dégâts réduits)
  if(type!=='boss'&&G.wave>=3&&Math.random()<.12){
    e.elite=true; e.hp=e.maxHp=Math.round(e.hp*2.2); e.speed*=1.15; e.dmgMul*=1.3;
    g.scale.setScalar(1.25);
    spike(-.22,def.height+.35,-.2,.5,glowMat); spike(.22,def.height+.35,-.2,.5,glowMat);
  }
  G.enemies.push(e); return e;
}
function damageEnemy(e,dmg,hitPoint){
  if(!e.alive) return;
  if(e.elite) dmg*=.6; // armure élite
  e.hp-=dmg; e.flash=.12; SFX.hit();
  spawnDmgNum(hitPoint||e.pos.clone().add(new THREE.Vector3(0,1.4,0)),dmg);
  if(hitPoint){ const dir=e.pos.clone().sub(hitPoint); dir.y=0; if(dir.lengthSq()>.001) e.knock.add(dir.normalize().multiplyScalar(.35)); }
  if(e.hp<=0) killEnemy(e);
}
function killEnemy(e){
  e.alive=false; G.kills++;
  G.comboTimer=3; G.combo=Math.min(4,G.combo+1);
  player.heat=Math.min(100,player.heat+6); // les kills échauffent le réacteur
  G.score+=Math.round(e.def.score*G.combo*(1+player.heat/150));
  burst(e.pos.clone().add(new THREE.Vector3(0,1,0)),e.def.color, e.type==='boss'?46:14, 3.2);
  SFX.die();
  // Cadavre persistant : flaque sombre qui reste 25 s
  const corpse=new THREE.Mesh(GEO.sphere,new THREE.MeshStandardMaterial({color:0x241a2e,roughness:1}));
  corpse.scale.set(.5,.09,.5); corpse.position.set(e.pos.x,.06,e.pos.z); scene.add(corpse);
  corpses.push({mesh:corpse,age:0});
  recordCodex(e.type);
  // Mission purge : compter les éliminations sur la zone cible
  if(G.mission&&!G.mission.done&&G.mission.type==='purge'&&Math.hypot(e.pos.x-G.mission.target.x,e.pos.z-G.mission.target.z)<8){
    if(++G.mission.got>=G.mission.need) completeMission();
  }
  if(e.type==='boss'){ burst(e.pos,0xfbbf24,40,4); SFX.explosion(); announce('REINE ABATTUE','Le vaisseau est à nouveau sûr'); }
  else if(Math.random()<.14) dropPickup(e.pos);
  scene.remove(e.group);
  if(e.type==='boss') G.bossRef=null;
  const i=G.enemies.indexOf(e); if(i>=0) G.enemies.splice(i,1);
}
function dropPickup(pos){
  const roll=Math.random();
  const kinds=player.hp<65&&roll<.14?[{kind:'health',color:0xf87171,prob:1}]
    : roll<.34?[{kind:'shield',color:0x22d3ee,prob:1}]
    : roll<.52?[{kind:'ammo',color:0xfbbf24,prob:1}]
    : roll<.58?[{kind:'overdrive',color:0xa78bfa,prob:1}]:[];
  if(!kinds.length) return;
  const k=kinds[0];
  const g=new THREE.Group(); g.position.copy(pos).add(new THREE.Vector3(0,.7,0)); scene.add(g);
  const core=new THREE.Mesh(GEO.box,new THREE.MeshBasicMaterial({color:k.color}));
  core.scale.set(.35,.35,.35); g.add(core);
  const ring=new THREE.Mesh(GEO.torus,new THREE.MeshBasicMaterial({color:k.color}));
  ring.scale.set(.7,.7,.7); g.add(ring);
  G.pickups.push({kind:k.kind,color:k.color,group:g,core,ring,life:25});
}
function enemyProjectile(from,dir,speed,dmg){
  const m=new THREE.Mesh(GEO.sphere,new THREE.MeshBasicMaterial({color:0xe879f9}));
  m.scale.set(.36,.36,.36); m.position.copy(from); scene.add(m);
  G.projectiles.push({mesh:m,vel:dir.clone().multiplyScalar(speed),dmg,life:4});
}
function alertEnemies(radius){
  for(const e of G.enemies) if(e.alive&&e.pos.distanceTo(player.pos)<radius){ e.alertT=3; e.alertPos=player.pos.clone(); }
}
function updateHazard(dt){
  if(G.state!=='playing'||!G.hazard) return;
  const hz=G.hazard;
  G.hazardDur=Math.max(0,(G.hazardDur||0)-dt);
  const active=G.hazardDur>0;
  G.hazardSlow=(active&&hz.key==='givre')?.75:1;
  G.hazardNoSprint=active&&hz.key==='pollen';
  G.hazardMinimap=active&&hz.key==='interferences';
  scene.fog.near=(active&&hz.key==='cosmique')?4:6;
  scene.fog.far=(active&&hz.key==='poussiere')?18:26;
  const el=document.getElementById('hazardLabel');
  const txt='⚠ '+hz.label+(active?' ('+G.hazardDur.toFixed(1)+' s)':'');
  if(el&&el.textContent!==txt) el.textContent=txt;
  if(hz.interval>0){ hz.cd=(hz.cd===undefined?rand(1.5,3):hz.cd)-dt;
    if(hz.cd<=0){ hz.cd=hz.interval;
      if(hz.dur) G.hazardDur=hz.dur;
      if(hz.key==='rayonnement') damagePlayer(2,player.pos);
      if(hz.key==='sterilisation') player.hp=Math.min(player.maxHp,player.hp+2);
      if(hz.key==='etincelles'&&Math.random()<.2) damagePlayer(3,player.pos);
      if(hz.key==='rafale'){ const a=Math.random()*Math.PI*2; player.pos.x+=Math.cos(a)*.5; player.pos.z+=Math.sin(a)*.5; }
    }
  }
  if(hz.key==='acide'){ // flaques d'acide persistantes
    G.acidTick=(G.acidTick||0)-dt;
    for(let i=(G.acidPools||[]).length-1;i>=0;i--){ const p=G.acidPools[i]; p.life-=dt;
      if(p.life<=0){ if(p.mesh.parent) p.mesh.parent.remove(p.mesh); G.acidPools.splice(i,1); continue; }
      p.mesh.material.opacity=.45+.2*Math.sin(G.time*3+i);
      if(Math.hypot(player.pos.x-p.x,player.pos.z-p.z)<1.3&&G.acidTick<=0){ damagePlayer(2,player.pos); G.acidTick=.25; }
    }
  }
}
function updateEnemies(dt){
  for(const e of [...G.enemies]){
    if(!e.alive) continue;
    if(e.burnT>0){ e.burnT-=dt; e.burnTick=(e.burnTick||0)-dt;
      if(e.burnTick<=0){ e.burnTick=.5; damageEnemy(e,2,e.pos); } }
    if(e.pull){ e.pull.t-=dt;
      const dx=e.pull.x-e.pos.x, dz=e.pull.z-e.pos.z, dd=Math.hypot(dx,dz);
      if(dd>.3){ e.pos.x+=dx/dd*Math.min(dd,7*dt); e.pos.z+=dz/dd*Math.min(dd,7*dt); }
      if(e.pull.t<=0){ if(!e.pull.hit){ e.pull.hit=true; damageEnemy(e,30,e.pos); } e.pull=null; } }
    e.flash=Math.max(0,e.flash-dt); e.attackCd-=dt; e.shootCd-=dt; e.alertT=Math.max(0,e.alertT-dt);
    e.walkPhase+=dt*(e.type==='scuttler'?11:e.type==='drone'?7:5);
    e.bodyMat.emissiveIntensity=e.flash>0?1.1:.12;
    const toPlayer=player.pos.clone().sub(e.pos); toPlayer.y=0;
    const dist=toPlayer.length(); const dir=dist>.001?toPlayer.normalize():new THREE.Vector3();
    // Séparation
    const sep=new THREE.Vector3();
    for(const o of G.enemies) if(o!==e && o.alive){
      const d=e.pos.distanceTo(o.pos); if(d<e.def.radius+o.def.radius+.3 && d>.001)
        sep.add(e.pos.clone().sub(o.pos).normalize().multiplyScalar((e.def.radius+o.def.radius+.3-d)*3));
    }
    let move=new THREE.Vector3();
    // Conscience : un ennemi ne chasse que s'il t'a vu (<10 m), t'a entendu (alerte),
    // ou s'il est un boss. Sinon il erre autour de son point d'apparition.
    const aware=e.type==='boss'||e.alertT>0||dist<10;
    let moveTarget=aware?player.pos:(e.alertPos||e.wanderPt);
    let distT=Math.hypot(moveTarget.x-e.pos.x,moveTarget.z-e.pos.z);
    let dirT=distT>.001?new THREE.Vector3((moveTarget.x-e.pos.x)/distT,0,(moveTarget.z-e.pos.z)/distT):new THREE.Vector3();
    if(!aware&&!e.alertPos){ e.wanderT-=dt; if(e.wanderT<=0){ e.wanderT=rand(2,4); e.wanderPt.set(e.home.x+rand(-6,6),0,e.home.z+rand(-6,6)); } }
    if(e.type==='boss'){
      if(e.bossKind==='flyer'){ // boss volant : survole et tire en rafales
        if(dist>12) move.copy(dir).multiplyScalar(e.speed*1.6);
        if(e.shootCd<=0&&dist<20){ e.shootCd=1.1;
          const from=e.pos.clone().add(new THREE.Vector3(0,.4,0));
          const aim=player.pos.clone().add(new THREE.Vector3(0,1.3,0)).sub(from).normalize();
          enemyProjectile(from,aim,15,e.def.dmg*e.dmgMul); playEnemyShot(e.pos); }
      } else {
        if(e.bossKind==='queen'){ e.spawnCd-=dt;
          if(e.spawnCd<=0 && G.enemies.filter(x=>x.type==='scuttler').length<4){ e.spawnCd=6; makeEnemy('scuttler',e.pos.x+rand(-2,2),e.pos.z+rand(-2,2)); } }
        if(e.charge>0){
          e.charge-=dt; move.copy(e.chargeDir).multiplyScalar(8.5);
          if(dist<1.6&&e.attackCd<=0){ e.attackCd=1.1; damagePlayer(e.def.dmg*e.dmgMul,e.pos); }
          if(e.charge<=0) burst(e.pos,0xef4444,12,3);
        } else if(dist<e.def.range+1.5&&e.attackCd<=0){
          e.attackCd=e.bossKind==='charger'?.7:1.1; e.charge=.55; e.chargeDir.copy(dir); tone(90,50,.4,'sawtooth',.25);
          burst(e.pos.clone().add(new THREE.Vector3(0,.3,0)),0xfca5a5,8,2);
        } else if(dist>3.5) move.copy(dir).multiplyScalar(e.speed);
        else if(e.attackCd<=0){ e.attackCd=1.1; e.attackAnim=.3; damagePlayer(e.def.dmg*e.dmgMul,e.pos); }
      }
    } else if(e.type==='charger'){
      if(e.charge>0){
        e.charge-=dt; move.copy(e.chargeDir).multiplyScalar(9);
        if(dist<1.2&&e.attackCd<=0){ e.attackCd=1.2; damagePlayer(e.def.dmg*e.dmgMul,e.pos); }
        if(e.charge<=0) burst(e.pos,0xe0b020,8,3);
      } else if(distT>e.def.range) move.copy(dirT).multiplyScalar(e.speed);
      else if(aware&&dist<=e.def.range&&e.attackCd<=0){ e.attackCd=1.1; e.charge=.5; e.chargeDir.copy(dir); tone(120,70,.35,'sawtooth',.2); }
    } else if(e.type==='spitter'||e.type==='drone'){
      if(distT>e.def.range) move.copy(dirT).multiplyScalar(e.speed);
      else if(aware&&dist<7) move.copy(dir).multiplyScalar(-e.speed*.8);
      if(e.shootCd<=0 && dist<e.def.range+2){
        e.shootCd=rand(2.2,3.2);
        const from=e.pos.clone().add(new THREE.Vector3(0,e.def.height*.7,0));
        const aim=player.pos.clone().add(new THREE.Vector3(0,1.3,0)).sub(from).normalize();
        enemyProjectile(from,aim,e.type==='drone'?13:10,e.def.dmg*e.dmgMul); playEnemyShot(e.pos);
      }
    } else { // corps à corps
      if(distT>e.def.range) move.copy(dirT).multiplyScalar(e.speed);
      else if(aware&&dist<=e.def.range&&e.attackCd<=0){ e.attackCd=.85; e.attackAnim=.25; damagePlayer(e.def.dmg*e.dmgMul,e.pos); e.attackCd=.85; }
    }
    move.add(sep); move.add(e.knock); e.knock.multiplyScalar(Math.max(0,1-dt*6));
    e.pos.add(move.multiplyScalar(dt));
    if(e.type==='drone') e.pos.y=1.5+Math.sin(G.time*2+e.walkPhase)*.15;
    if(e.type==='boss'&&e.bossKind==='flyer') e.pos.y=2.2+Math.sin(G.time*1.6+e.walkPhase)*.2;
    collide(e.pos,e.def.radius);
    e.group.position.copy(e.pos);
    if(e.charge>0) e.group.position.x+=Math.sin(G.time*45)*.05; // télégraphe de charge
    if(dist>.01) e.group.rotation.y=Math.atan2(dir.x,dir.z);
    // Animation : jambes articulées, bras, tête, cœur, sac, queue, rotors
    e.attackAnim=Math.max(0,(e.attackAnim||0)-dt);
    const moving=move.lengthSq()>.25;
    e.legPairs.forEach((l,i)=>{
      l.pivot.rotation.x=Math.sin(e.walkPhase+i*Math.PI/2)*(moving?.55:.1);
      l.knee.rotation.x=Math.max(0,Math.sin(e.walkPhase+i*Math.PI/2+Math.PI/2))*(moving?.7:.15);
    });
    e.armPairs.forEach((a,i)=>{
      a.pivot.rotation.x=Math.sin(e.walkPhase+i*Math.PI)*.3-(e.attackAnim>0?.85:0);
      a.elbow.rotation.x=.25+(e.attackAnim>0?.5:0);
    });
    if(e.body) e.body.position.y=e.bodyBaseY+(moving?Math.abs(Math.sin(e.walkPhase))*.045:Math.sin(G.time*2+e.walkPhase)*.015);
    if(e.head){ e.head.rotation.y=Math.sin(G.time*1.3+e.walkPhase)*.12; e.head.rotation.x=e.attackAnim>0?.3:Math.sin(G.time*1.7)*.04; }
    if(e.core && e.coreBase) e.core.scale.set(e.coreBase.x*(1+Math.sin(G.time*5+e.walkPhase)*.15),e.coreBase.y*(1+Math.sin(G.time*5+e.walkPhase)*.15),e.coreBase.z*(1+Math.sin(G.time*5+e.walkPhase)*.15));
    if(e.sac){ const charge=1-clamp(e.shootCd/3,0,1); e.sac.scale.setScalar(.55*(.9+charge*.5)*(1+Math.sin(G.time*6)*.06)); }
    if(e.tail) e.tail.rotation.y=Math.sin(G.time*2.2+e.walkPhase)*.3;
    e.rotors.forEach(r=>{ r.rotation.y+=dt*30; });
  }
}

/* ============================== COLLISION ============================== */
function collide(pos,r){
  pos.x=clamp(pos.x,-MAP_HALF+.8,MAP_HALF-.8); pos.z=clamp(pos.z,-MAP_HALF+.8,MAP_HALF-.8);
  for(let iter=0;iter<3;iter++) for(const c of colliders){
    if(pos.y>=c.h) continue;
    const cx=clamp(pos.x,c.minX,c.maxX), cz=clamp(pos.z,c.minZ,c.maxZ);
    let dx=pos.x-cx, dz=pos.z-cz; const d2=dx*dx+dz*dz;
    if(d2<r*r){
      if(d2<1e-6){ pos.x=c.maxX+r; continue; }
      const d=Math.sqrt(d2); pos.x=cx+dx/d*r; pos.z=cz+dz/d*r;
    }
  }
}
function rayWallT(origin,dir){
  let best=1e9;
  for(const c of colliders){
    let tmin=0,tmax=best;
    for(const [o,d,lo,hi] of [[origin.x,dir.x,c.minX,c.maxX],[origin.y,dir.y,0,c.h],[origin.z,dir.z,c.minZ,c.maxZ]]){
      if(Math.abs(d)<1e-8){ if(o<lo||o>hi) tmax=-1; }
      else { let t1=(lo-o)/d, t2=(hi-o)/d; if(t1>t2)[t1,t2]=[t2,t1];
        tmin=Math.max(tmin,t1); tmax=Math.min(tmax,t2); if(tmin>tmax){ tmax=-1; break; } }
    }
    if(tmax>=0) best=Math.min(best,tmin);
  }
  if(dir.y<0) best=Math.min(best,-origin.y/dir.y);
  if(dir.y>0) best=Math.min(best,(5-origin.y)/dir.y);
  return best;
}
function raySphere(origin,dir,center,r){
  const oc=origin.clone().sub(center);
  const b=oc.dot(dir), cc=oc.dot(oc)-r*r, disc=b*b-cc;
  if(disc<0) return Infinity;
  const t=-b-Math.sqrt(disc); return t>0?t:Infinity;
}

/* ============================== PARTICULES / TRACERS / NOMBRES ============================== */
function burst(pos,color,n,speed){
  for(let i=0;i<n && G.particles.length<240;i++){
    const m=new THREE.Mesh(GEO.box,new THREE.MeshBasicMaterial({color}));
    m.scale.setScalar(.09); m.position.copy(pos); scene.add(m);
    G.particles.push({mesh:m,vel:new THREE.Vector3(rand(-1,1),rand(-.2,1.2),rand(-1,1)).normalize().multiplyScalar(speed*rand(.5,1.3)),life:rand(.35,.7),grav:6});
  }
}
const tracerGeo=new THREE.CylinderGeometry(1,1,1,6);
function tracer(from,to,color,radius){
  const dir=new THREE.Vector3().subVectors(to,from); const len=dir.length(); if(len<.01) return;
  const mesh=new THREE.Mesh(tracerGeo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false}));
  mesh.scale.set(radius||.025,len,radius||.025);
  mesh.position.copy(from).addScaledVector(dir,.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
  scene.add(mesh); G.tracers.push({line:mesh,life:.06});
}
const dmgNumPool=[];
function initDmgNums(){
  for(let i=0;i<14;i++){ const d=document.createElement('div'); d.className='dmgNum'; d.style.display='none';
    document.body.appendChild(d); dmgNumPool.push({el:d,life:0,pos:new THREE.Vector3()}); }
}
function spawnDmgNum(worldPos,dmg){
  const slot=dmgNumPool.find(s=>s.life<=0); if(!slot) return;
  slot.life=.55; slot.pos.copy(worldPos); slot.el.textContent=Math.round(dmg); slot.el.style.display='block';
}
initDmgNums();

/* ============================== TIR ============================== */
function currentWeapon(){ return player.weapons[player.weaponIdx]; }
function capRes(w){ w.reserve=Math.min(500,w.reserve); }
function startReload(){
  const w=currentWeapon();
  if(player.reloadTimer>0||w.mag>=w.magMax||w.reserve<=0) return;
  player.reloadTimer=w.reload; SFX.reload();
}
function rayEnemyT(origin,dir,e){
  const sc=e.elite?1.25:1;
  const centers=(e.type==='drone'||(e.type==='boss'&&e.bossKind==='flyer'))?[[0,0,0,.85],[0,.5,0,.65]]:[[0,e.def.height*.55,0,Math.max(.65,e.def.radius+.3)],[0,1.15,0,.65]]; // volants : e.pos.y contient déjà l'altitude
  let best=Infinity;
  for(const [x,y,z,r] of centers) best=Math.min(best,raySphere(origin,dir,e.pos.clone().add(new THREE.Vector3(x*sc,y*sc,z*sc)),r*sc));
  return best;
}
function fireWeapon(){
  const w=currentWeapon();
  if(player.reloadTimer>0) return;
  if(w.mag<=0){ startReload(); return; }
  const rate=player.overdrive>0?.62:1;
  if(player.fireTimer>0) return;
  player.fireTimer=w.rof*rate*(player.mods?player.mods.rofMul:1);
  alertEnemies(13); // un tir alerte les ennemis proches
  const critRoll=Math.random()<(player.mods?player.mods.crit:0);
  const pellets=w.pellets+((w===player.weapons[1]&&player.mods)?player.mods.pelletBonus:0);
  const origin=camera.getWorldPosition(new THREE.Vector3());
  const baseDir=camera.getWorldDirection(new THREE.Vector3());
  const gunWorld=gunTip.clone().applyMatrix4(gunGroup.matrixWorld);
  if(w.kind==='missile'){ fireMissile(w,origin,baseDir,gunWorld);
    w.mag--; player.recoil=Math.max(player.recoil||0,w.kick||.6); player.flashTimer=.06;
    if(w.mag===0) startReload(); SFX.dash(); return; }
  let hitAny=false;
  for(let p=0;p<pellets;p++){
    const dir=baseDir.clone();
    dir.x+=rand(-w.spread,w.spread); dir.y+=rand(-w.spread,w.spread); dir.z+=rand(-w.spread,w.spread); dir.normalize();
    const wallT=rayWallT(origin,dir);
    const hits=[];
    for(const e of [...G.enemies]) if(e.alive){
      const t=rayEnemyT(origin,dir,e);
      if(t<wallT && t<w.range) hits.push({t,e});
    }
    hits.sort((a,b)=>a.t-b.t);
    const barrelHits=barrels.filter(b=>b.alive).map(b=>({t:raySphere(origin,dir,b.pos.clone().add(new THREE.Vector3(0,.55,0)),.6),b}))
      .filter(x=>x.t<wallT && x.t<w.range).sort((a,b)=>a.t-b.t);
    let endT=Math.min(wallT,w.range); let endPoint=origin.clone().add(dir.clone().multiplyScalar(endT));
    const nHit=Math.min(w.pierce+(player.mods?player.mods.pierceBonus:0)+1,hits.length);
    for(let i=0;i<nHit;i++){
      const h=hits[i]; if(barrelHits.length && barrelHits[0].t<h.t) break;
      damageEnemy(h.e,w.dmg*(player.mods?player.mods.dmgMul:1)*(critRoll?2:1),origin.clone().add(dir.clone().multiplyScalar(h.t))); hitAny=true;
      endT=h.t; endPoint=origin.clone().add(dir.clone().multiplyScalar(h.t));
    }
    if(barrelHits.length && (nHit===0 || barrelHits[0].t<hits[0]?.t || !hits.length)){
      damageBarrel(barrelHits[0].b); endPoint=origin.clone().add(dir.clone().multiplyScalar(barrelHits[0].t));
    }
    if(!hitAny && endT<w.range) burst(endPoint,w.color,3,1.4);
    // Trace d'impact sur le mur : l'arène garde l'archive du combat
    if(!hits.length && !barrelHits.length && endT<w.range && worldRoot){ // impact mural uniquement
      const d=new THREE.Mesh(new THREE.PlaneGeometry(.35,.35),
        new THREE.MeshBasicMaterial({color:0x05080a,transparent:true,opacity:.7,depthWrite:false}));
      d.position.copy(endPoint).add(dir.clone().multiplyScalar(-.03)); d.lookAt(origin); worldRoot.add(d);
      decals.push({mesh:d}); if(decals.length>80){ const old=decals.shift(); if(old.mesh.parent) old.mesh.parent.remove(old.mesh); }
    }
    tracer(gunWorld,endPoint,w.color,w.kind==='rail'?.06:undefined);
    if(w.kind==='flame') for(let i=0;i<nHit;i++) hits[i].e.burnT=3;
  }
  w.mag--;
  player.recoil=Math.max(player.recoil||0,w.kick||.6);
  player.flashTimer=.06;
  if(flashMesh){ flashMesh.visible=true; flashMesh.scale.set(rand(.8,1.3),rand(.8,1.3),rand(.8,1.3)); }
  if(w.mag===0) startReload();
  if(w.kind==='flame'){ noiseBurst(.1,.2); tone(180,60,.1,'sawtooth',.12); }
  else if(w.kind==='rail'){ tone(1400,120,.3,'sawtooth',.25); SFX.heavy(); }
  else if(w===player.weapons[0]) SFX.shoot(); else if(w===player.weapons[1]) SFX.scatter(); else SFX.plasma();
}
function fireMissile(w,origin,dir,gunWorld){
  let target=null,best=Infinity;
  for(const e of G.enemies) if(e.alive){
    const d=e.pos.clone().add(new THREE.Vector3(0,e.def.height*.5,0)).sub(origin);
    const dist=d.length(); if(dist<w.range&&dir.dot(d.clone().normalize())>.5&&dist<best){ best=dist; target=e; }
  }
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(.18,10,8),new THREE.MeshBasicMaterial({color:w.color}));
  mesh.position.copy(gunWorld); scene.add(mesh);
  (G.playerShots=G.playerShots||[]).push({mesh,vel:dir.clone().multiplyScalar(14),target,life:3.5,dmg:w.dmg});
  G.lastMissileTarget=target?target.type+'@'+target.pos.x.toFixed(0)+','+target.pos.z.toFixed(0):'aucune';
}
function explodeMissile(p){
  if(p.mesh.parent) p.mesh.parent.remove(p.mesh);
  burst(p.mesh.position,0xff8c42,24,5); SFX.explosion();
  for(const e of [...G.enemies]) if(e.alive){
    const d=Math.hypot(e.pos.x-p.mesh.position.x,e.pos.z-p.mesh.position.z);
    if(d<3.5) e.pull={x:p.mesh.position.x,z:p.mesh.position.z,t:.35,hit:false};
  }
  for(const b of barrels) if(b.alive&&Math.hypot(b.pos.x-p.mesh.position.x,b.pos.z-p.mesh.position.z)<3.5) explodeBarrel(b);
  if(p.target&&p.target.alive) damageEnemy(p.target,p.dmg,p.mesh.position);
}
function updatePlayerShots(dt){
  for(let i=(G.playerShots||[]).length-1;i>=0;i--){
    const p=G.playerShots[i]; p.life-=dt;
    if(p.target&&p.target.alive){
      const want=p.target.pos.clone().add(new THREE.Vector3(0,p.target.def.height*.5,0)).sub(p.mesh.position).normalize().multiplyScalar(16);
      p.vel.lerp(want,Math.min(1,dt*4));
    }
    const step=p.vel.clone().multiplyScalar(dt);
    p.mesh.position.add(step);
    const hitWall=rayWallT(p.mesh.position.clone().sub(step),p.vel.clone().normalize())<step.length()+.1;
    if(p.life<=0||hitWall||(p.target&&p.target.alive&&p.mesh.position.distanceTo(p.target.pos.clone().add(new THREE.Vector3(0,p.target.def.height*.5,0)))<1.2)){
      explodeMissile(p); G.playerShots.splice(i,1);
    }
  }
}
function damageBarrel(b){
  if(!b.alive) return; b.hp-=999; explodeBarrel(b);
}
function explodeBarrel(b){
  if(!b.alive) return; b.alive=false;
  // barils dans worldRoot : retirer via leur parent, pas via scene
  if(b.mesh.parent) b.mesh.parent.remove(b.mesh);
  if(b.band.parent) b.band.parent.remove(b.band);
  SFX.explosion(); SFX.heavy();
  burst(b.pos.clone().add(new THREE.Vector3(0,.7,0)),0xf59e0b,26,5);
  burst(b.pos.clone().add(new THREE.Vector3(0,.7,0)),0xf87171,18,4);
  const blast=new THREE.PointLight(0xffaa33,80,12,2); blast.position.copy(b.pos).add(new THREE.Vector3(0,1,0));
  scene.add(blast); setTimeout(()=>scene.remove(blast),120);
  for(const e of [...G.enemies]) if(e.pos.distanceTo(b.pos)<4.2) damageEnemy(e,90,b.pos);
  if(player.pos.distanceTo(b.pos)<4.2) damagePlayer(40,b.pos);
}
function damagePlayer(dmg,fromPos){
  if(player.iframes>0||G.state!=='playing') return;
  player.lastHurt=G.time; SFX.hurt();
  let rest=dmg;
  if(player.shield>0){ const absorbed=Math.min(player.shield,rest); player.shield-=absorbed; rest-=absorbed; SFX.shield(); }
  if(rest>0) player.hp-=rest;
  document.getElementById('dmgVignette').style.opacity=.9;
  if(fromPos){ const a=Math.atan2(player.pos.x-fromPos.x,player.pos.z-fromPos.z); player.hurtFrom=a; }
  if(player.hp<=0){ player.hp=0; endGame(false); }
}

/* ============================== VAGUES ============================== */
function waveComposition(n){
  const c=[];
  const add=(t,k)=>{ for(let i=0;i<k;i++) c.push(t); };
  if(n%6===0){
    const cycle=Math.floor((n-1)/6)%3; // 0 Reine, 1 Chargeur, 2 Volant
    c.push({type:'boss',kind:['queen','charger','flyer'][cycle]});
    add('scuttler',4+2*Math.floor((n-1)/6)); add('brute',1+Math.floor((n-1)/6)); add('drone',2+Math.floor((n-1)/6)); add('charger',2);
  }
  else {
    add('scuttler',3+n*2);
    if(n>=2) add('spitter',n);
    if(n>=4) add('drone',n-2);
    if(n>=3) add('brute',Math.ceil((n-1)/2));
    if(n>=3) add('charger',1+Math.floor((n-3)/3));
  }
  const boss=c.filter(t=>(typeof t==='string'?t:t.type)==='boss'), rest=c.filter(t=>(typeof t==='string'?t:t.type)!=='boss');
  for(let i=rest.length-1;i>0;i--){ const j=randi(0,i); [rest[i],rest[j]]=[rest[j],rest[i]]; }
  return [...boss,...rest];
}
function startEvent(){
  const ev=randi(0,4);
  if(ev===0){ player.weapons.forEach(w=>{ w.reserve=Math.round(w.reserve*1.3)+10; capRes(w); }); announce('ÉVÉNEMENT','DÉPÔT DE MUNITIONS : +30 % de réserve (max 500)'); }
  else if(ev===1){ player.hp=Math.min(player.maxHp,player.hp+40); player.shield=Math.min(player.maxShield,player.shield+40); announce('ÉVÉNEMENT','RÉPARATION D\'URGENCE : +40 PV / bouclier'); }
  else if(ev===2){ player.overdrive=8; announce('ÉVÉNEMENT','SURCHARGE : cadence doublée 8 s'); }
  else if(ev===3){ player.flashBattery=100; announce('ÉVÉNEMENT','BATTERIE DE LAMPE REMISE À NEUF'); }
  else { for(let i=0;i<3;i++){ const pt=SPAWN_POINTS[randi(0,SPAWN_POINTS.length-1)]; makeEnemy('scuttler',pt[0]+rand(-1,1),pt[1]+rand(-1,1)); }
         announce('ÉVÉNEMENT','EMBUSCADE : 3 scuttlers en approche !'); }
  SFX.pickup();
}
function startWave(n){
  G.wave=n;
  if(n>1) rotateBiomeAndMission(); // rotation du biome + nouvelle mission à chaque vague
  if(G.defenseFail){ G.spawnQueue=waveComposition(n).concat(['scuttler','scuttler','scuttler']); G.defenseFail=false; announce('VAGUE '+n,'LA DÉFENSE A ÉCHOUÉ — PRESSION ACCRUE'); }
  if(!G.spawnQueue.length) G.spawnQueue=waveComposition(n); G.spawnTimer=1.2;
  const zone=['PONT','MACHINES','LABORATOIRE','CARGO','HANGAR','STOCKAGE'][randi(0,5)];
  if(n%6===0){
    const name=['LA REINE','LE CHARGEUR','LA VAGUE VOLANTE'][Math.floor((n-1)/6)%3];
    announce('VAGUE '+n,name+' APPROCHE — PURIFIE LE VAISSEAU'); SFX.boss();
  } else {
    announce('VAGUE '+n,'POINTS DE FAILLE : '+zone); SFX.wave();
  }
  if(n>1&&Math.random()<.4) startEvent();
}
function updateWaves(dt){
  if(G.interTimer>0){
    G.interTimer-=dt;
    document.getElementById('subAnnounce').textContent='PROCHAINE VAGUE DANS '+Math.ceil(G.interTimer)+' S';
    if(G.interTimer<=0){ document.getElementById('subAnnounce').style.opacity=0; startWave(G.wave+1); }
    return;
  }
  if(G.spawnQueue.length){
    G.spawnTimer-=dt;
    if(G.spawnTimer<=0){
      G.spawnTimer=Math.max(.35,Math.max(.45,.95-G.wave*.06)*(1-player.heat/200)); // réacteur chaud = spawns plus rapides
      let pt=SPAWN_POINTS[randi(0,SPAWN_POINTS.length-1)];
      for(let tries=0;tries<6&&Math.hypot(pt[0]-player.pos.x,pt[1]-player.pos.z)<9;tries++)
        pt=SPAWN_POINTS[randi(0,SPAWN_POINTS.length-1)];
      const item=G.spawnQueue.shift();
      makeEnemy(typeof item==='string'?item:item.type,pt[0]+rand(-1.5,1.5),pt[1]+rand(-1.5,1.5),item.kind);
      tone(90,60,.2,'sawtooth',.12);
    }
  } else if(!G.enemies.length && G.wave>0){
    G.score+=G.wave*250;
    if(G.wave%6===0) announce('CYCLE '+(G.wave/6)+' TERMINÉ','+'+(G.wave*250)+' PTS — LES ALIENS RENTORCISSENT');
    else announce('SECTEUR PURIFIÉ','+'+(G.wave*250)+' PTS — CHOISIS UNE AMÉLIORATION');
    openDraft();
  }
}

/* ============================== DRAFT ROGUELITE ============================== */
const DRAFT_POOL=[
  {name:'CALIBRE SUPÉRIEUR',desc:'+15 % de dégâts',apply:()=>player.mods.dmgMul*=1.15},
  {name:'SERVOMOTEURS',desc:'+15 % de cadence de tir',apply:()=>player.mods.rofMul*=.85},
  {name:'JAMBES LÉGÈRES',desc:'+12 % de vitesse de déplacement',apply:()=>player.mods.speedMul*=1.12},
  {name:'ARMURE RÉPARÉE',desc:'+25 PV max et soin de 25',apply:()=>{player.maxHp+=25; player.hp=Math.min(player.maxHp,player.hp+25);}},
  {name:'BOUCLIER RENFORCÉ',desc:'+25 bouclier max',apply:()=>{player.maxShield+=25; player.shield=Math.min(player.maxShield,player.shield+25);}},
  {name:'NANITES',desc:'Régénération de bouclier et de vie',apply:()=>player.mods.regen+=6},
  {name:'POINT FAILLE',desc:'+12 % de chances de critique ×2',apply:()=>player.mods.crit=Math.min(.7,player.mods.crit+.12)},
  {name:'PROPULSEURS',desc:'Dash 30 % plus rapide à recharger',apply:()=>player.mods.dashMul*=.7},
  {name:'CHARGEUR EXTENDU',desc:'+30 % de capacité des chargeurs',apply:()=>{ for(const w of player.weapons){ w.magMax=Math.round(w.magMax*1.3); w.mag=w.magMax; w.reserve=Math.round(w.reserve*1.3); capRes(w); } }},
  {name:'PERCEUR',desc:'Les tirs traversent +1 ennemi',apply:()=>player.mods.pierceBonus++},
  {name:'CHARGE ÉPARSEUSE',desc:'Éparseur : +2 boulets par tir',apply:()=>player.mods.pelletBonus+=2},
  {name:'APPROVISIONNEMENT',desc:'+40 % de munitions de réserve (max 500)',apply:()=>player.weapons.forEach(w=>{ w.reserve=Math.round(w.reserve*1.4); capRes(w); })},
];
let draftChoices=[], draftSel=0, draftNavCd=0;
function buildDraftCards(){
  const wrap=document.getElementById('draftCards'); wrap.innerHTML='';
  draftChoices.forEach((u,i)=>{
    const b=document.createElement('button'); b.className='card';
    b.innerHTML='<div class="key">['+(i+1)+']</div><div class="name">'+u.name+'</div><div class="desc">'+u.desc+'</div>';
    b.onclick=()=>pickDraft(i); wrap.appendChild(b);
  });
  selectDraft(0);
}
function rerollDraft(){
  if(G.state!=='draft'||G.draftRerolls<=0) return;
  G.draftRerolls--; SFX.click();
  const pool=[...DRAFT_POOL]; draftChoices=[];
  while(draftChoices.length<3&&pool.length) draftChoices.push(pool.splice(randi(0,pool.length-1),1)[0]);
  G.draftChoices=draftChoices; buildDraftCards(); updateRerollBtn();
}
function updateRerollBtn(){ const b=document.getElementById('rerollBtn'); if(b){ b.disabled=G.draftRerolls<=0; b.textContent='↻ REROLL (R / Y) — '+(G.draftRerolls||0)+' restant'; } }
function selectDraft(i){
  draftSel=Math.max(0,Math.min(2,i)); G.draftSel=draftSel;
  document.querySelectorAll('#draftCards .card').forEach((c,k)=>c.classList.toggle('selected',k===draftSel));
}
function openDraft(){
  G.state='draft'; if(document.pointerLockElement===canvas) document.exitPointerLock();
  draftSel=0; draftNavCd=0; G.draftRerolls=1;
  const pool=[...DRAFT_POOL]; draftChoices=[];
  while(draftChoices.length<3&&pool.length) draftChoices.push(pool.splice(randi(0,pool.length-1),1)[0]);
  G.draftChoices=draftChoices; buildDraftCards(); updateRerollBtn();
  document.getElementById('draft').classList.remove('hidden'); SFX.wave();
}
function pickDraft(i){
  if(G.state!=='draft'||!draftChoices[i]) return;
  draftChoices[i].apply(); SFX.confirm();
  document.getElementById('draft').classList.add('hidden');
  G.state='playing'; startWave(G.wave+1);
}

/* ============================== TERMINAUX ============================== */
const terminals=(MAP?MAP.terminalSpots:[]).map(s=>({x:s.x,z:s.z,cd:0}));
function nearestTerminal(){
  for(const t of terminals) if(Math.hypot(t.x-player.pos.x,t.z-player.pos.z)<2.4) return t;
  return null;
}
function useTerminal(t){
  if(t.cd>0) return;
  t.cd=20; player.weapons.forEach(w=>{ w.reserve+=Math.round(w.reserve*.5)+20; capRes(w); });
  player.shield=Math.min(player.maxShield,player.shield+50);
  announce('TERMINAL','Munitions + bouclier restaurés'); SFX.computer(); SFX.confirm();
}

/* ============================== INPUT ============================== */
const keys={}; let mouseDown=false, mouseRight=false;
window.addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.code==='KeyM'){ muted=!muted; announce(muted?'SON COUPÉ':'SON ACTIVÉ',''); }
  if(e.code==='KeyF'&&G.state==='playing') setFlash(!flashOn);
  if(G.state==='playing'){
    if(e.code==='KeyP') pauseGame();
    if(e.code==='Digit1') switchWeapon(0);
    if(e.code==='Digit2') switchWeapon(1);
    if(e.code==='Digit3') switchWeapon(2);
    if(e.code==='Digit4') switchWeapon(3);
    if(e.code==='Digit5') switchWeapon(4);
    if(e.code==='Digit6') switchWeapon(5);
    if(e.code==='KeyQ') switchWeapon((player.weaponIdx+1)%player.weapons.length);
    if(e.code==='KeyR') startReload();
    if(e.code==='KeyE'){ if(!tryMissionInteract()){ const t=nearestTerminal(); if(t) useTerminal(t); } }
    if(e.code==='ShiftLeft'||e.code==='ShiftRight') tryDash();
    if(e.code==='Space') e.preventDefault();
  } else if(G.state==='draft'){
    if(e.code==='ArrowLeft') selectDraft(draftSel-1);
    if(e.code==='ArrowRight') selectDraft(draftSel+1);
    if(e.code==='KeyR') rerollDraft();
    if(e.code.startsWith('Digit')){ const i=+e.code.slice(5)-1; if(i>=0&&i<3) pickDraft(i); }
  }
  else if(G.state==='menu'&&(e.code==='Enter'||e.code==='Space')) startGame();
});
window.addEventListener('keyup',e=>{ keys[e.code]=false; });
canvas.addEventListener('mousedown',e=>{
  ensureAudio();
  if(G.state!=='playing') return;
  if(e.button===0) mouseDown=true; if(e.button===2) mouseRight=true;
});
window.addEventListener('mouseup',e=>{ if(e.button===0) mouseDown=false; if(e.button===2) mouseRight=false; });
canvas.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('mousemove',e=>{
  if(document.pointerLockElement!==canvas||G.state!=='playing') return;
  const s=player.aiming?.0012:.0022;
  player.yaw-=e.movementX*s; player.pitch=clamp(player.pitch-e.movementY*s,-1.45,1.45);
});
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement!==canvas && G.state==='playing') pauseGame();
});
function switchWeapon(i){
  if(i===player.weaponIdx) return;
  player.weaponIdx=i; player.reloadTimer=0; updateGun(); tone(400,600,.06,'square',.1);
}
function tryDash(){
  if(player.dashCd>0||G.state!=='playing') return;
  player.dashCd=2*(player.mods?player.mods.dashMul:1); player.dashTime=.18; player.iframes=Math.max(player.iframes,.35); SFX.dash();
  const mv=getMoveVector();
  if(mv.lengthSq()<.01) mv.set(-Math.sin(player.yaw),0,-Math.cos(player.yaw));
  player.dashDir=mv.normalize();
}
function getMoveVector(){
  const f=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw));
  const r=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw));
  const mv=new THREE.Vector3();
  if(keys['KeyW']) mv.add(f); if(keys['KeyS']) mv.sub(f);
  if(keys['KeyD']) mv.add(r); if(keys['KeyA']) mv.sub(r);
  if(gamepadMove.lengthSq()>.001) mv.add(gamepadMove);
  if(mv.lengthSq()>1) mv.normalize();
  return mv;
}
let gamepadMove=new THREE.Vector3();
let padPrev=[], padFound=false;
function pollGamepad(dt){
  const pads=navigator.getGamepads?navigator.getGamepads():[];
  let pad=null; for(const p of pads) if(p&&p.connected){ pad=p; break; }
  if(pad&&!padFound){ padFound=true; document.getElementById('padBadge').classList.remove('hidden');
    announce('MANETTE DÉTECTÉE','Xbox / standard mapping'); }
  gamepadMove.set(0,0,0);
  if(!pad) return;
  const dz=v=>Math.abs(v)<.12?0:v;
  const ax=dz(pad.axes[0]||0), ay=dz(pad.axes[1]||0);
  if(ax||ay){
    const f=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw));
    const r=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw));
    gamepadMove.add(f.multiplyScalar(-ay)).add(r.multiplyScalar(ax));
  }
  if(pad.axes.length>3 && G.state==='playing'){
    const lookS=(player.aiming?1.5:2.6)*dt;
    player.yaw-=dz(pad.axes[2]||0)*lookS;
    player.pitch=clamp(player.pitch-dz(pad.axes[3]||0)*lookS,-1.45,1.45);
  }
  const btn=i=>{ const b=pad.buttons[i]; return b?(b.pressed||b.value>.4):false; };
  const edge=i=>btn(i)&&!padPrev[i];
  if(G.state==='playing'){
    const rt=pad.buttons[7]; void rt; // RT analogique géré par padFiring ci-dessous
    player.aiming=!!(pad.buttons[6]&&pad.buttons[6].value>.3);
    if(edge(5)) tryDash();               // RB
    if(edge(4)) setFlash(!flashOn);       // LB -> lampe torche
    if(edge(0)) jumpPressed=true;        // A
    if(edge(2)) startReload();           // X
    if(edge(3)) switchWeapon((player.weaponIdx+1)%player.weapons.length); // Y
    if(edge(12)) switchWeapon(0); if(edge(13)) switchWeapon(1); if(edge(14)) switchWeapon(2); if(edge(15)) switchWeapon(3);
    if(edge(9)) pauseGame();             // Menu/Start
    if(edge(1)){ if(!tryMissionInteract()){ const t=nearestTerminal(); if(t) useTerminal(t); } } // B -> mission / terminal
  } else if(G.state==='menu'&&edge(0)){ startGame(); }
  else if(G.state==='paused'&&edge(9)){ resumeGame(); }
  else if(G.state==='draft'){
    draftNavCd-=dt;
    if(draftNavCd<=0){
      if(ax<-.5||edge(14)){ selectDraft((draftSel+2)%3); draftNavCd=.45; }
      else if(ax>.5||edge(15)){ selectDraft((draftSel+1)%3); draftNavCd=.45; }
    }
    if(edge(3)) rerollDraft(); // Y -> reroll
    if(edge(0)) pickDraft(draftSel); // A -> valider la sélection
  }
  // RT gère le tir, souris gardée si RT non pressé
  if(pad.buttons[7]&&pad.buttons[7].value>.25) padFiring=true; else padFiring=false;
  padPrev=pad.buttons.map(b=>b.pressed||b.value>.4);
}
let padFiring=false, jumpPressed=false;

/* ============================== JEU ============================== */
function damageAllForTest(dmg){ for(const e of [...G.enemies]) damageEnemy(e,dmg); }
function resetGame(){
  for(const e of [...G.enemies]) scene.remove(e.group); G.enemies.length=0;
  for(const p of G.projectiles) scene.remove(p.mesh); G.projectiles.length=0;
  for(const p of G.pickups) scene.remove(p.group); G.pickups.length=0;
  for(const p of G.particles) scene.remove(p.mesh); G.particles.length=0;
  for(const t of G.tracers) scene.remove(t.line); G.tracers.length=0;
  // Nouvelle partie = nouvelle carte (graine aléatoire, connectivité garantie)
  colliders.length=0; barrels.length=0;
  buildWorld(); loadAssets();
  terminals.length=0; for(const s of MAP.terminalSpots) terminals.push({x:s.x,z:s.z,cd:0});
  G.score=0; G.kills=0; G.wave=0; G.combo=0; G.comboTimer=0; G.bossRef=null; G.spawnQueue=[]; G.interTimer=0;
  resetPlayer();
  assignMission();
}
/* ============================== MISSIONS ============================== */
function farCells(n){
  const out=[];
  for(const c of MAP.cells) if(!out.length||out.every(o=>Math.hypot(o.x-c.x,o.z-c.z)>=25)) out.push(c);
  if(out.length<n){ while(out.length<n) out.push(MAP.cells[randi(0,MAP.cells.length-1)]); }
  return out.slice(0,n);
}
function assignMission(){
  clearMissionProps();
  if(G.missionMarker&&G.missionMarker.parent) G.missionMarker.parent.remove(G.missionMarker);
  if(G.missionDrone&&G.missionDrone.parent) G.missionDrone.parent.remove(G.missionDrone);
  const type=['transport','purge','samples','sabotage','defense','escort'][randi(0,5)];
  if(type==='transport'){
    const [a,b]=farCells(2);
    G.mission={type,stage:0,done:false,A:{x:a.x,z:a.z},B:{x:b.x,z:b.z}};
  } else if(type==='purge'){
    const [t]=farCells(1);
    G.mission={type,done:false,target:{x:t.x,z:t.z},need:8,got:0};
  } else if(type==='sabotage'){
    G.mission={type,done:false,seq:farCells(3).map(c=>({x:c.x,z:c.z})),idx:0};
  } else if(type==='defense'){
    const spot=(MAP.terminalSpots&&MAP.terminalSpots.length)?MAP.terminalSpots[0]:farCells(1)[0];
    G.mission={type,done:false,terminal:{x:spot.x,z:spot.z},timeLeft:30,hp:100};
  } else if(type==='escort'){
    const [h]=farCells(1);
    if(window.GLTFLoader){
      G.missionDrone=loadMissionModel('rover',player.pos.x,player.pos.z+2.5,1.2,0);
    } else {
      const mat=new THREE.MeshBasicMaterial({color:0x22d3ee,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false});
      const d=new THREE.Mesh(new THREE.OctahedronGeometry(.3),mat); d.position.set(player.pos.x,1.4,player.pos.z+2); worldRoot.add(d);
      G.missionDrone=d;
    }
    G.mission={type,done:false,hangar:{x:h.x,z:h.z},hp:40,maxHp:40};
  } else {
    G.mission={type,done:false,samples:farCells(4).map(c=>({x:c.x,z:c.z,taken:false})),got:0};
  }
  G.mission.carrying=false;
  const mat=new THREE.MeshBasicMaterial({color:0xfbbf24,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false});
  const m=new THREE.Mesh(new THREE.OctahedronGeometry(.35),mat); worldRoot.add(m); G.missionMarker=m;
  placeMissionProps();
  announce('MISSION','Biome '+MAP.biome.toUpperCase()+' — '+missionLabel());
}
function missionLabel(){
  const m=G.mission; if(!m||m.done) return '';
  if(m.type==='transport') return m.stage===0?'📦 Transporte la caisse : va au point A (E)':'📦 Caisse à bord : livre au point B (E)';
  if(m.type==='purge') return '☣️ Purge du secteur : '+m.got+'/'+m.need+' ennemis éliminés sur zone';
  if(m.type==='sabotage') return '💥 Sabotage : borne '+(m.idx+1)+'/3 — active dans l\'ordre (E)';
  if(m.type==='defense') return '🛡️ Défends le terminal : '+Math.ceil(m.timeLeft)+' s · intégrité '+Math.max(0,Math.round(m.hp))+'%';
  if(m.type==='escort') return '🛰️ Escorte le drone jusqu\'au hangar · intégrité '+Math.max(0,Math.round(m.hp))+'%';
  return '🧪 Échantillons : '+m.got+'/4 collectés';
}
function missionTarget(){
  const m=G.mission; if(!m||m.done) return null;
  if(m.type==='transport') return m.stage===0?m.A:m.B;
  if(m.type==='purge') return m.target;
  if(m.type==='sabotage') return m.seq[m.idx]||null;
  if(m.type==='defense') return m.terminal;
  if(m.type==='escort') return m.hangar;
  return m.samples.find(s=>!s.taken)||null;
}
function tryMissionInteract(){
  const m=G.mission; if(!m||m.done) return false;
  if(m.type==='transport'){
    const t=m.stage===0?m.A:m.B;
    if(Math.hypot(player.pos.x-t.x,player.pos.z-t.z)>2.5) return false;
    if(m.stage===0){ m.stage=1; m.carrying=true; if(G.missionProps&&G.missionProps.crate){ G.missionProps.crate.parent.remove(G.missionProps.crate); G.missionProps.crate=null; } announce('MISSION','Caisse à bord — rends-toi au point B'); SFX.pickup(); }
    else completeMission();
    return true;
  }
  if(m.type==='sabotage'){
    const cur=m.seq[m.idx];
    if(cur&&Math.hypot(player.pos.x-cur.x,player.pos.z-cur.z)<2.5){
      m.idx++; SFX.explosion();
      for(let i=0;i<3;i++) makeEnemy('drone',SPAWN_POINTS[randi(0,SPAWN_POINTS.length-1)][0],SPAWN_POINTS[randi(0,SPAWN_POINTS.length-1)][1]);
      announce('SABOTAGE','Borne '+(m.idx)+'/3 activée — DRONES EN APPROCHE !');
      if(m.idx>=m.seq.length) completeMission();
      return true;
    }
    if(m.seq.slice(m.idx+1).some(s=>Math.hypot(player.pos.x-s.x,player.pos.z-s.z)<2.5)){ announce('SABOTAGE','Mauvaise borne — suis l\'ordre indiqué'); return true; }
    return false;
  }
  return false;
}
function failMission(reason){
  const m=G.mission; if(!m||m.done) return; m.done=true; m.failed=true;
  if(G.missionMarker){ G.missionMarker.parent.remove(G.missionMarker); G.missionMarker=null; }
  if(G.missionDrone){ G.missionDrone.parent.remove(G.missionDrone); G.missionDrone=null; }
  announce('MISSION ÉCHOUÉE',reason); SFX.explosion(); SFX.deny();
}
function completeMission(){
  const m=G.mission; if(!m||m.done) return; m.done=true; m.carrying=false;
  META.credits+=10; saveMeta(); updateMetaUI();
  if(G.missionMarker){ G.missionMarker.parent.remove(G.missionMarker); G.missionMarker=null; }
  if(G.missionDrone){ G.missionDrone.parent.remove(G.missionDrone); G.missionDrone=null; }
  announce('MISSION ACCOMPLIE','+10 🧬 biomasse méta'); SFX.confirm();
}
function updateMission(dt){
  const m=G.mission; if(!m) return;
  const el=document.getElementById('missionLabel'); if(el) el.textContent=m.done?'✅ Mission accomplie':missionLabel();
  const t=missionTarget();
  if(G.missionMarker&&t){
    G.missionMarker.position.set(t.x,1.6+Math.sin(G.time*2)*.15,t.z);
    G.missionMarker.rotation.y+=dt*2;
  }
  if(!m.done&&m.type==='samples'){
    for(const s of m.samples) if(!s.taken&&Math.hypot(player.pos.x-s.x,player.pos.z-s.z)<2.2){ s.taken=true; m.got++; SFX.pickup(); if(s._group&&s._group.parent) s._group.parent.remove(s._group); if(m.got>=m.samples.length) completeMission(); }
  }
  if(!m.done&&m.type==='defense'){
    m.timeLeft-=dt;
    for(const e of G.enemies) if(e.alive&&Math.hypot(e.pos.x-m.terminal.x,e.pos.z-m.terminal.z)<3.5) m.hp-=6*dt;
    if(m.hp<=0){ m.hp=0; G.defenseFail=true; failMission('Terminal détruit — la prochaine vague sera plus dure'); }
    else if(m.timeLeft<=0) completeMission();
  }
  if(!m.done&&m.type==='escort'&&G.missionDrone){
    const d=G.missionDrone;
    // Suit le joueur à 2.5 m DERRIÈRE sa direction (l'avant = -sin/-cos)
    const bx=player.pos.x+Math.sin(player.yaw)*2.5, bz=player.pos.z+Math.cos(player.yaw)*2.5;
    d.position.x+=(bx-d.position.x)*Math.min(1,dt*3); d.position.z+=(bz-d.position.z)*Math.min(1,dt*3);
    d.position.y=0; d.rotation.y=player.yaw;
    for(const e of G.enemies) if(e.alive&&Math.hypot(e.pos.x-d.position.x,e.pos.z-d.position.z)<3) m.hp-=2.5*dt;
    if(m.hp<=0){ m.hp=0; failMission('Le drone a été détruit'); }
    else if(Math.hypot(player.pos.x-m.hangar.x,player.pos.z-m.hangar.z)<3&&Math.hypot(d.position.x-m.hangar.x,d.position.z-m.hangar.z)<5) completeMission();
  }
}
function startGame(){
  ensureAudio(); startAmbient();
  resetGame();
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('pause').classList.add('hidden');
  document.getElementById('end').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  G.state='playing'; startWave(1);
  try{ canvas.requestPointerLock&&canvas.requestPointerLock(); }catch(e){}
}
function pauseGame(){
  if(G.state!=='playing') return;
  G.state='paused'; document.getElementById('pause').classList.remove('hidden');
  if(document.pointerLockElement===canvas) document.exitPointerLock();
}
function resumeGame(){
  if(G.state!=='paused') return;
  document.getElementById('pause').classList.add('hidden'); G.state='playing';
  try{ canvas.requestPointerLock&&canvas.requestPointerLock(); }catch(e){}
}
function quitToMenu(){
  G.state='menu';
  document.getElementById('pause').classList.add('hidden');
  document.getElementById('end').classList.add('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('menu').classList.remove('hidden');
  document.getElementById('bestScore').textContent=G.best;
  updateCodex();
  if(document.pointerLockElement===canvas) document.exitPointerLock();
}
function endGame(won){
  G.state=won?'victory':'gameover';
  const earned=Math.floor(G.score/100)+G.kills*2; META.credits+=earned; saveMeta(); updateMetaUI();
  if(document.pointerLockElement===canvas) document.exitPointerLock();
  if(G.score>G.best){ G.best=G.score; localStorage.setItem('voiddeck_best',String(G.best)); }
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('endTitle').textContent=won?'VAISSEAU PURIFIÉ':'VAISSEAU PERDU';
  document.getElementById('endSub').textContent=(won?'La Reine est tombée. ':'Les aliens ont gagné le pont. ')+'Biomasse gagnée : +'+earned+' 🧬';
  document.getElementById('endScore').textContent=G.score;
  document.getElementById('endWave').textContent=G.wave;
  document.getElementById('endKills').textContent=G.kills;
  document.getElementById('endBest').textContent=G.best;
  document.getElementById('end').classList.remove('hidden');
}
/* Codex du bestiaire : rencontres persistantes, sans effet sur les stats */
const CODEX=[
  {type:'scuttler',name:'SCUTTLER',tip:'Rapide et faible. Termine-le vite, il fond en masse.'},
  {type:'spitter',name:'CRACHEUR',tip:'Tire de l\'acide à distance. Reste mobile, vise sa tête.'},
  {type:'brute',name:'BRUTE',tip:'Lent, blindé, gros dégâts. Attire-le près d\'un baril.'},
  {type:'drone',name:'DRONE',tip:'Volant, tire en rafales. Vise le lentille lumineuse.'},
  {type:'charger',name:'CHARGEUR',tip:'Télégraphe ses charges. Évite la trajectoire, contre-attaque à son retour.'},
  {type:'boss',name:'BOSS DU VAISSEAU',tip:'Reine, Chargeur ou Volant selon le cycle. Purifie ses escouades d\'abord.'},
];
let codexData={}; try{ codexData=JSON.parse(localStorage.getItem('voiddeck_codex')||'{}'); }catch(e){}
function recordCodex(type){ if(codexData[type]) codexData[type]++; else codexData[type]=1; try{ localStorage.setItem('voiddeck_codex',JSON.stringify(codexData)); }catch(e){} }
function updateCodex(){
  const el=document.getElementById('codex'); if(!el) return;
  el.innerHTML='<h3>📖 CODEX DU BESTIAIRE</h3>'+CODEX.map(c=>{
    const n=codexData[c.type]||0;
    return n?('<div><b>'+c.name+'</b> ×'+n+' — '+c.tip+'</div>'):('<div class="locked">??? — rencontre-moi pour débloquer</div>');
  }).join('');
}
document.getElementById('btnStart').addEventListener('click',startGame);
updateCodex();
document.getElementById('rerollBtn').addEventListener('click',rerollDraft);
document.getElementById('btnResume').addEventListener('click',resumeGame);
document.getElementById('btnRestart1').addEventListener('click',startGame);
document.getElementById('btnRestart2').addEventListener('click',startGame);
document.getElementById('btnQuit').addEventListener('click',quitToMenu);
document.getElementById('btnQuit2').addEventListener('click',quitToMenu);
document.getElementById('btnHelp').addEventListener('click',()=>{
  document.querySelector('.controls').classList.toggle('hidden');
});
function updateMetaUI(){
  document.getElementById('metaCredits').textContent=META.credits;
  document.getElementById('metaDmgLvl').textContent='niv. '+META.dmg;
  document.getElementById('metaHpLvl').textContent='niv. '+META.hp;
  document.getElementById('metaSpeedLvl').textContent='niv. '+META.speed;
  const set=(id,key)=>{ const b=document.getElementById(id); b.textContent='Acheter ('+(5*(META[key]+1))+' 🧬)'; b.disabled=META.credits<5*(META[key]+1); };
  set('buyDmg','dmg'); set('buyHp','hp'); set('buySpeed','speed');
}
function buyMeta(key){ const cost=5*(META[key]+1); if(META.credits<cost) return; META.credits-=cost; META[key]++; saveMeta(); updateMetaUI(); }
document.getElementById('buyDmg').addEventListener('click',()=>buyMeta('dmg'));
document.getElementById('buyHp').addEventListener('click',()=>buyMeta('hp'));
document.getElementById('buySpeed').addEventListener('click',()=>buyMeta('speed'));
updateMetaUI();
document.getElementById('bestScore').textContent=G.best;
WEAPON_DEFS.forEach(d=>{ d.magMax=d.mag; });

let announceTimer=null;
function announce(main,sub){
  const a=document.getElementById('announce'), s=document.getElementById('subAnnounce');
  a.textContent=main; s.textContent=sub||'';
  a.style.opacity=1; s.style.opacity=1;
  clearTimeout(announceTimer);
  announceTimer=setTimeout(()=>{ a.style.opacity=0; s.style.opacity=0; },2600);
}

/* ============================== HUD ============================== */
function updateHUD(){
  document.getElementById('hpFill').style.width=clamp(player.hp,0,100)+'%';
  document.getElementById('shFill').style.width=clamp(player.shield,0,100)+'%';
  document.getElementById('hpText').textContent=Math.ceil(player.hp);
  document.getElementById('shText').textContent=Math.ceil(player.shield);
  const w=currentWeapon();
  document.getElementById('ammoBig').innerHTML=(player.reloadTimer>0?'—':w.mag)+' <small>/ '+w.reserve+'</small>';
  document.getElementById('weaponName').textContent=w.name+(player.overdrive>0?' — SURCHARGE !':'');
  document.querySelectorAll('.slot').forEach((el,i)=>el.classList.toggle('active',i===player.weaponIdx));
  document.getElementById('waveLabel').textContent='VAGUE '+G.wave+(G.wave>=6?' — REINE':'');
  document.getElementById('scoreLabel').textContent='SCORE '+G.score+(G.combo>1?'  ×'+G.combo:'');
  document.getElementById('enemiesLeft').textContent='RESTANTS : '+(G.enemies.length+G.spawnQueue.length);
  document.getElementById('dashFill').style.width=clamp(100*(1-player.dashCd/2),0,100)+'%';
  document.getElementById('dashState').textContent=player.dashCd<=0?'[PRÊT]':'…';
  const term=nearestTerminal();
  const prompt=document.getElementById('prompt');
  if(term){ prompt.textContent=term.cd>0?'Terminal en recharge ('+Math.ceil(term.cd)+' s)':'[E] Activer le terminal'; prompt.style.opacity=1; }
  else prompt.style.opacity=0;
  document.getElementById('dmgVignette').style.opacity=Math.max(0,parseFloat(document.getElementById('dmgVignette').style.opacity||0)-.04);
  drawMinimap();
}
const mmCtx=document.getElementById('minimap').getContext('2d');
function drawMinimap(){
  const c=mmCtx; c.fillStyle='#04120b'; c.fillRect(0,0,148,106);
  if(G.hazardMinimap) return; // interferences du pont : minimap coupée
  const X=v=>(v+MAP_HALF)/(MAP_HALF*2)*148, Z=v=>(v+MAP_HALF)/(MAP_HALF*2)*106;
  c.fillStyle='#2c4a3a'; for(const col of colliders) c.fillRect(X(col.minX),Z(col.minZ),X(col.maxX)-X(col.minX),Z(col.maxZ)-Z(col.minZ));
  c.fillStyle='#fbbf24'; for(const p of G.pickups) c.fillRect(X(p.group.position.x)-2,Z(p.group.position.z)-2,4,4);
  c.fillStyle='#f87171'; for(const e of G.enemies) c.fillRect(X(e.pos.x)-2.5,Z(e.pos.z)-2.5,5,5);
  // Point mission : losange doré pulsant
  const mt=(typeof missionTarget==='function')?missionTarget():null;
  if(mt&&G.mission&&!G.mission.done){
    const r=5+Math.sin(G.time*5)*1.5;
    c.fillStyle='#fbbf24'; c.save(); c.translate(X(mt.x),Z(mt.z)); c.rotate(Math.PI/4); c.fillRect(-r/1.4,-r/1.4,r*1.4,r*1.4); c.restore();
  }
  if(G.mission&&G.mission.type==='escort'&&G.missionDrone){ c.fillStyle='#22d3ee'; c.fillRect(X(G.missionDrone.position.x)-2.5,Z(G.missionDrone.position.z)-2.5,5,5); }
  c.fillStyle='#22d67e'; c.save(); c.translate(X(player.pos.x),Z(player.pos.z));
  c.rotate(Math.atan2(-Math.sin(player.yaw),-Math.cos(player.yaw))+Math.PI);
  c.beginPath(); c.moveTo(0,-6); c.lineTo(4,5); c.lineTo(-4,5); c.closePath(); c.fill(); c.restore();
}

/* ============================== BOUCLE ============================== */
const clock=new THREE.Clock();
function animateAmbient(dt){
  for(const f of fans) f.rotation.y+=dt*7;
  for(const zl of zoneLights){
    if(Math.random()<dt*.15) zl.flicker=.1+rand(.1,.2);
    if(zl.flicker>0){ zl.flicker-=dt; zl.light.intensity=zl.base*.15; }
    else zl.light.intensity=zl.base*(0.88+0.12*Math.sin(G.time*zl.speed+zl.phase));
  }
  for(const b of beacons){ const v=Math.pow(Math.max(0,Math.sin(G.time*b.speed+b.phase)),8); b.mat.opacity=.15+.85*v; b.mesh.scale.setScalar(.09*(0.8+v*.5)); }
  for(const h of holograms){ h.mesh.rotation.y+=dt*1.2; h.mesh.position.y=1.9+Math.sin(G.time*1.5+h.phase)*.12; h.mesh.material.opacity=.55+.3*Math.sin(G.time*2+h.phase); }
  TEX.hazard.offset.x+=dt*.12;
  { const a=dustGeo.attributes.position.array;
    for(let i=0;i<a.length;i+=3){
      if(ambient.mode==='fall'){ a[i+1]-=ambient.speed*dt; a[i]+=Math.sin(G.time*.8+i)*dt*.06; if(a[i+1]<.1) a[i+1]=4.8; }
      else if(ambient.mode==='rise'){ a[i+1]+=ambient.speed*dt; a[i]+=Math.sin(G.time*.5+i)*dt*.05; if(a[i+1]>4.8) a[i+1]=.15; }
      else { a[i]+=Math.sin(G.time*.4+i)*dt*ambient.speed; a[i+2]+=Math.cos(G.time*.3+i)*dt*ambient.speed; a[i+1]=Math.max(.2,Math.min(4.8,a[i+1]+Math.sin(G.time*.7+i)*dt*.03)); if(a[i]>40)a[i]=-40; if(a[i]<-40)a[i]=40; if(a[i+2]>40)a[i+2]=-40; if(a[i+2]<-40)a[i+2]=40; }
    }
    dustGeo.attributes.position.needsUpdate=true; }
  steamTimer-=dt;
  if(steamTimer<=0&&MAP){ steamTimer=rand(1.5,3.5); const c=MAP.cells[randi(0,MAP.cells.length-1)];
    burst(new THREE.Vector3(c.x,0.3,c.z),ambient.color,8,1.2); }
}
function loop(){
  requestAnimationFrame(loop);
  const dt=Math.min(clock.getDelta(),.05); G.time+=dt;
  animateAmbient(dt);
  for(let i=corpses.length-1;i>=0;i--){ corpses[i].age+=dt; if(corpses[i].age>25){ scene.remove(corpses[i].mesh); corpses.splice(i,1); } }
  if(G.state==='playing') updateMission(dt);
  pollGamepad(dt);
  if(G.state==='menu'){
    camera.position.set(MAP?MAP.spawn.x:0,2.2,MAP?MAP.spawn.z:35); camera.rotation.set(-.05,Math.sin(G.time*.12)*.5,0);
  } else if(G.state==='playing'){
    // --- Mouvement ---
    const mv=getMoveVector();
    const sprint=(keys['ShiftLeft']||keys['ShiftRight'])&&!G.hazardNoSprint;
    const speed=(player.aiming?3.4:sprint?7.5:5.2)*(player.dashTime>0?1:1)*(player.mods?player.mods.speedMul:1)*(G.mission&&G.mission.carrying?.85:1)*(G.hazardSlow||1);
    if(player.dashTime>0){
      player.dashTime-=dt; player.vel.x=player.dashDir.x*15; player.vel.z=player.dashDir.z*15;
    } else {
      const target=mv.multiplyScalar(speed);
      const k=player.grounded?12:3;
      player.vel.x+=(target.x-player.vel.x)*Math.min(1,dt*k);
      player.vel.z+=(target.z-player.vel.z)*Math.min(1,dt*k);
    }
    if((keys['Space']||jumpPressed)&&player.grounded){ player.vel.y=7.6; player.grounded=false; }
    jumpPressed=false;
    player.vel.y-=20*dt;
    player.pos.x+=player.vel.x*dt; player.pos.z+=player.vel.z*dt; player.pos.y+=player.vel.y*dt;
    if(player.pos.y<=0){ player.pos.y=0; player.vel.y=0; player.grounded=true; }
    collide(player.pos,.45);
    const hSpeed=Math.hypot(player.vel.x,player.vel.z);
    if(player.grounded&&player.dashTime<=0&&hSpeed>2){ player.stepTimer-=dt*(sprint?1.5:1); if(player.stepTimer<=0){ footstep(sprint); player.stepTimer=sprint?.34:.46; } } else player.stepTimer=.15;
    player.dashCd=Math.max(0,player.dashCd-dt); player.iframes=Math.max(0,player.iframes-dt);
    // Batterie de la lampe : consomme à l'usage, se recharge à l'extinction
    if(flashOn){
      player.flashBattery-=2.2*dt;
      if(player.flashBattery<20&&!player.flashWarned){ player.flashWarned=true; announce('LAMPE','Batterie faible — éteins pour recharger'); }
      flashlight.visible=flashCone.visible=player.flashBattery>20||Math.random()>.35; // vacillement sous 20 %
      if(player.flashBattery<=0){ player.flashBattery=0; flashOn=false; G.flashOn=false; flashlight.visible=flashCone.visible=false; announce('LAMPE','Batterie vide — rechargement...'); }
    } else { player.flashBattery=Math.min(100,player.flashBattery+5*dt); if(player.flashBattery>=30) player.flashWarned=false; }
    const fb=document.getElementById('flashFill'); if(fb) fb.style.width=player.flashBattery.toFixed(0)+'%';
    // Chaleur du réacteur : décroît, plus vite près d'un terminal
    player.heat=Math.max(0,player.heat-3*dt-(nearestTerminal()?8:0)*dt);
    const hb=document.getElementById('heatFill'); if(hb) hb.style.width=player.heat.toFixed(0)+'%';
    player.overdrive=Math.max(0,player.overdrive-dt);
    player.fireTimer=Math.max(0,player.fireTimer-dt);
    if(G.time-player.lastHurt>4 && player.shield<player.maxShield) player.shield=Math.min(player.maxShield,player.shield+(9+(player.mods?player.mods.regen:0))*dt);
    if(G.time-player.lastHurt>4 && player.mods&&player.mods.regen>0 && player.hp<player.maxHp) player.hp=Math.min(player.maxHp,player.hp+player.mods.regen*.5*dt);
    if(G.comboTimer>0){ G.comboTimer-=dt; if(G.comboTimer<=0) G.combo=0; }
    if(player.reloadTimer>0){
      player.reloadTimer-=dt;
      if(player.reloadTimer<=0){
        const w=currentWeapon(); const need=w.magMax-w.mag;
        const take=Math.min(need,w.reserve); w.mag+=take; w.reserve-=take;
      }
    }
    // Tir
    if((mouseDown||padFiring)&&!player.aiming) fireWeapon();
    else if((mouseDown||padFiring)&&player.aiming) fireWeapon();
    // Bob + caméra
    if(mv.lengthSq()>.01&&player.grounded) player.bobPhase+=dt*(sprint?11:8);
    const bob=Math.sin(player.bobPhase)*.045*(mv.lengthSq()>.01?1:0);
    camera.position.set(player.pos.x,player.pos.y+1.62+bob,player.pos.z);
    const targetFov=player.aiming?55:75;
    camera.fov+=(targetFov-camera.fov)*Math.min(1,dt*10); camera.updateProjectionMatrix();
    camera.rotation.set(player.pitch,player.yaw,0);
    // Contrainte de coque : vibration légère si des ennemis sont proches ou après un dégât
    const nearEnemy=G.enemies.some(e=>e.pos.distanceTo(player.pos)<6);
    camera.rotation.z=Math.sin(G.time*43)*.006*(nearEnemy?1:0)+(G.time-player.lastHurt<.3?.01*Math.sin(G.time*60):0);
    // Viewmodel : recoil, flash, animation de rechargement
    player.recoil=Math.max(0,(player.recoil||0)-dt*6);
    player.flashTimer=Math.max(0,(player.flashTimer||0)-dt);
    if(flashMesh) flashMesh.visible=player.flashTimer>0;
    let reloadDip=0, reloadRot=0;
    if(player.reloadTimer>0){ const prog=1-player.reloadTimer/currentWeapon().reload; reloadDip=Math.sin(prog*Math.PI)*.09; reloadRot=-Math.sin(prog*Math.PI)*.55; }
    // Idle breathing : léger mouvement quand immobile (blend doux)
    G.player=player; G.gunGroup=gunGroup;
    player.idleAmt=Math.max(0,Math.min(1,(player.idleAmt||0)+(((mv.lengthSq()<=.01&&player.grounded)?dt*3:-dt*5))));
    const idle=player.idleAmt;
    const idleY=Math.sin(G.time*1.6)*.009*idle, idleX=Math.sin(G.time*.9+1.3)*.007*idle;
    gunGroup.position.set(player.aiming?.12:.28+idleX,player.aiming?-.16:-.26+bob*.4-reloadDip+idleY,-.55+(player.dashTime>0?-.08:0)+(player.recoil||0)*.07);
    gunGroup.rotation.x=(player.recoil||0)*.16+reloadRot+Math.sin(G.time*1.6+.4)*.008*idle;
    gunGroup.rotation.z=Math.sin(G.time*1.1)*.012*idle;
    updateEnemies(dt);
    updateHazard(dt);
    updatePlayerShots(dt);
    updateWaves(dt);
    // Projectiles ennemis
    for(let i=G.projectiles.length-1;i>=0;i--){
      const p=G.projectiles[i]; p.life-=dt;
      if(G.hazard&&G.hazard.key==='magnetisme'&&!p.magBoosted){ p.vel.multiplyScalar(1.25); p.magBoosted=true; }
      p.mesh.position.add(p.vel.clone().multiplyScalar(dt));
      const d3=p.mesh.position.distanceTo(player.pos.clone().add(new THREE.Vector3(0,1.3,0)));
      if(d3<.8){ damagePlayer(p.dmg,p.mesh.position); scene.remove(p.mesh); G.projectiles.splice(i,1); continue; }
      if(p.life<=0||p.mesh.position.y<0||rayWallT(p.mesh.position.clone().sub(p.vel.clone().normalize().multiplyScalar(.01)),p.vel.clone().normalize())<.05){
        scene.remove(p.mesh); G.projectiles.splice(i,1); }
    }
    // Pickups
    for(let i=G.pickups.length-1;i>=0;i--){
      const p=G.pickups[i]; p.life-=dt; p.group.position.y=.7+Math.sin(G.time*3+i)*.12; p.core.rotation.y+=dt*2.5; p.ring.rotation.z+=dt*1.8;
      if(p.life<=0){ scene.remove(p.group); G.pickups.splice(i,1); continue; }
      if(p.group.position.distanceTo(player.pos.clone().add(new THREE.Vector3(0,.8,0)))<1.25){
        if(p.kind==='health') player.hp=Math.min(player.maxHp,player.hp+35);
        else if(p.kind==='shield') player.shield=Math.min(player.maxShield,player.shield+45);
        else if(p.kind==='ammo') player.weapons.forEach(w=>{ w.reserve+=30; capRes(w); });
        else if(p.kind==='overdrive') player.overdrive=6;
        SFX.pickup(); burst(p.group.position,p.color,10,2); scene.remove(p.group); G.pickups.splice(i,1);
      }
    }
    terminals.forEach(t=>t.cd=Math.max(0,t.cd-dt));
    updateHUD();
  }
  // Particules / tracers (tous états)
  for(let i=G.particles.length-1;i>=0;i--){
    const p=G.particles[i]; p.life-=dt;
    p.mesh.position.add(p.vel.clone().multiplyScalar(dt)); p.vel.y-=p.grav*dt;
    if(p.life<=0){ scene.remove(p.mesh); G.particles.splice(i,1); }
  }
  for(let i=G.tracers.length-1;i>=0;i--){
    const t=G.tracers[i]; t.life-=dt; t.line.material.opacity=Math.max(0,t.life/.06);
    if(t.life<=0){ scene.remove(t.line); G.tracers.splice(i,1); }
  }
  for(const s of dmgNumPool){
    if(s.life<=0) continue; s.life-=dt;
    const v=s.pos.clone().project(camera);
    if(v.z>1){ s.el.style.display='none'; s.life=0; continue; }
    s.el.style.display='block';
    s.el.style.left=((v.x*.5+.5)*window.innerWidth)+'px';
    s.el.style.top=((-v.y*.5+.5)*window.innerHeight)+'px';
    s.el.style.opacity=clamp(s.life/.55,0,1);
    if(s.life<=0) s.el.style.display='none';
  }
  renderer.render(scene,camera);
}
loop();

/* ============================== API DEBUG / QC ============================== */
G.player=player; G.rayWallT=rayWallT; G.fireWeapon=fireWeapon; G.damageAll=damageAllForTest; G.gunLoaded=gunLoaded; G.gunHolders=gunHolders;
G.startGame=startGame; G.startWave=startWave; G.spawnEnemy=makeEnemy; G.damageEnemy=damageEnemy; G.updateGun=updateGun;
G.setPlayerPos=(x,z)=>{ player.pos.set(x,0,z); }; G.capRes=capRes; G.useTerminal=useTerminal;
G.assignMission=assignMission; G.tryMissionInteract=tryMissionInteract;
G.version='voiddeck-1.0';
window.G=G;
})();
