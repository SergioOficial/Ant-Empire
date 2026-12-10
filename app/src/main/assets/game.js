(()=>{'use strict';
const canvas=document.getElementById('world'),ctx=canvas.getContext('2d');
const W=960,H=500;
// Render a low-resolution framebuffer and scale it with nearest-neighbour filtering.
canvas.width=480;canvas.height=250;ctx.imageSmoothingEnabled=false;
let view='surface',paused=false,tick=0,food=35,soil=20,workers=4,soldiers=0,eggs=2,rooms=1,day=1;
let ants=[],particles=[],musicEnabled=true,audioCtx=null,musicTimer=null,noteIndex=0,ambientStarted=false;
const rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const melody=[392,440,523.25,440,349.23,392,493.88,392,329.63,392,440,523.25,493.88,440,392,349.23];
const ant=(x,y,type='worker')=>({x,y,type,phase:rand(0,Math.PI*2),speed:rand(.45,1),dir:Math.random()<.5?-1:1,task:Math.random()<.6?'food':'wander',carry:Math.random()<.22,targetX:x+rand(-90,90),targetY:y+rand(-45,45),pause:rand(0,100)});
for(let i=0;i<workers;i++)ants.push(ant(250+rand(-30,30),350+rand(-20,20)));
for(let i=0;i<soldiers;i++)ants.push(ant(270,350,'soldier'));
const queen={x:226,y:247,phase:0};

const SAVE_KEY='ant-empire-save-v1';
function loadGame(){
 try{
  const raw=localStorage.getItem(SAVE_KEY);if(!raw)return;
  const s=JSON.parse(raw);
  for(const k of ['food','soil','workers','soldiers','eggs','rooms','day','tick'])if(Number.isFinite(s[k]))window[k]=s[k];
  food=Math.max(0,Number(s.food)||35);soil=Math.max(0,Number(s.soil)||20);
  workers=Math.max(1,Number(s.workers)||4);soldiers=Math.max(0,Number(s.soldiers)||0);
  eggs=Math.max(0,Number(s.eggs)||0);rooms=Math.max(1,Number(s.rooms)||1);day=Math.max(1,Number(s.day)||1);tick=Math.max(0,Number(s.tick)||0);
  if(Array.isArray(s.ants)&&s.ants.length<250)ants=s.ants.filter(a=>a&&Number.isFinite(a.x)&&Number.isFinite(a.y)).map(a=>({...a}));
  if(s.queen&&Number.isFinite(s.queen.x)&&Number.isFinite(s.queen.y))Object.assign(queen,s.queen);
 }catch(e){console.warn('No se pudo cargar la partida',e)}
}
function saveGame(){
 try{localStorage.setItem(SAVE_KEY,JSON.stringify({food,soil,workers,soldiers,eggs,rooms,day,tick,ants,queen,version:1,savedAt:Date.now()}));}
 catch(e){console.warn('No se pudo guardar la partida',e)}
}
loadGame();

function note(freq,delay=0){if(!audioCtx||audioCtx.state!=='running')return;const t=audioCtx.currentTime+delay,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type='sine';o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.018,t+.12);g.gain.exponentialRampToValueAtTime(.0001,t+.8);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+.82)}
function musicStart(){if(!musicEnabled||paused||document.hidden)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!audioCtx)audioCtx=new AC();audioCtx.resume().then(()=>{if(!musicTimer){const play=()=>{if(!musicEnabled||paused||document.hidden)return;note(melody[noteIndex%melody.length]);if(noteIndex%4===0)note(melody[(noteIndex+4)%melody.length]/2,.08);noteIndex++};play();musicTimer=setInterval(play,720)};document.getElementById('musicBtn').textContent='♫ Música: ON'}).catch(()=>{})}catch(e){}}
function musicStop(){if(musicTimer){clearInterval(musicTimer);musicTimer=null}if(audioCtx&&audioCtx.state==='running')audioCtx.suspend().catch(()=>{});const b=document.getElementById('musicBtn');if(b)b.textContent='♫ Música: '+(musicEnabled?'ON':'OFF')}
function syncMusic(){if(musicEnabled&&!paused&&!document.hidden)musicStart();else musicStop()}
function log(s){const el=document.getElementById('log'),p=document.createElement('p');p.textContent=s;el.prepend(p);while(el.children.length>5)el.lastChild.remove()}
function ui(){saveGame();for(const [id,v] of Object.entries({food:Math.floor(food),soil,population:workers+soldiers+1,workers,soldiers,eggs,rooms,day}))document.getElementById(id).textContent=v;const p=Math.min(100,Math.floor((workers+soldiers+rooms+eggs)/50*100));document.getElementById('progressText').textContent=p+'%';document.getElementById('progressBar').style.width=p+'%';document.getElementById('status').textContent=paused?'Pausada':'En desarrollo'}
function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))}
function line(x,y,x2,y2,c,w=2){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()}
function ellipse(x,y,rx,ry,c){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function oval3D(x,y,rx,ry,base,light,dark){const g=ctx.createRadialGradient(x-rx*.34,y-ry*.48,Math.max(1,rx*.08),x,y,Math.max(rx,ry)*1.15);g.addColorStop(0,light);g.addColorStop(.48,base);g.addColorStop(1,dark);ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function groundShadow(x,y,rx,ry,alpha=.25){ctx.fillStyle='rgba(20,19,13,'+alpha+')';ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function texture(seed,amount,colors,minY,maxY,size=3){for(let i=0;i<amount;i++){const x=(i*seed*17+Math.sin(i*91.7)*10000)%W,y=minY+((i*seed*31+Math.cos(i*23.2)*10000)%(maxY-minY));rect(x,y,size+(i%4),size,colors[i%colors.length])}}
function drawGrassTuft(x,y,s=1){line(x,y,x-5*s,y-10*s,'#3c6534',2*s);line(x,y,x+1*s,y-14*s,'#4b783a',2*s);line(x,y,x+7*s,y-8*s,'#638b42',2*s);rect(x-2*s,y,5*s,2*s,'#705438')}
function drawFlower(x,y){rect(x-1,y,2,6,'#3d6a34');rect(x-4,y-4,3,3,'#e6d58a');rect(x+1,y-5,3,3,'#f1e4b4');rect(x+2,y,3,3,'#e6d58a');rect(x-3,y+1,3,3,'#f1e4b4')}
function drawAnt(a,scale=1){
 const x=Math.round(a.x/2)*2,y=Math.round((a.y+Math.sin(a.phase)*1.3)/2)*2;
 const walk=Math.sin(a.phase*2.8),s=scale*(a.type==='soldier'?1.28:1);
 ctx.save();groundShadow(x,y+7*s,10*s,2.8*s,.34);ctx.translate(x,y);ctx.scale(a.dir,1);
 const shell=a.type==='soldier'?'#8d3024':'#563326',shade=a.type==='soldier'?'#401b17':'#281b16',light=a.type==='soldier'?'#c65b3d':'#956044';
 // Six articulated legs, deliberately snapped to the pixel grid.
 for(let i=0;i<3;i++){
  const yy=(i-1)*3*s,step=Math.round(walk*(i%2?1:-1)*2*s);
  line((-2+i*3)*s,yy,(-5+i*3)*s+step,yy+5*s,'#211714',2*s);
  line((-5+i*3)*s+step,yy+5*s,(-8+i*3)*s+step,yy+7*s,'#211714',2*s);
  line((2+i*3)*s,yy,(5+i*3)*s-step,yy+5*s,'#211714',2*s);
  line((5+i*3)*s-step,yy+5*s,(8+i*3)*s-step,yy+7*s,'#211714',2*s);
 }
 // Antennae and segmented chitin shell.
 line(8*s,-4*s,11*s,-9*s,shade,2*s);line(11*s,-9*s,14*s,-10*s,shade,2*s);
 line(7*s,-3*s,12*s,-5*s,shade,2*s);
 rect(-12*s,-4*s,10*s,8*s,shade);rect(-11*s,-5*s,8*s,6*s,shell);
 rect(-10*s,-5*s,3*s,2*s,light);rect(-2*s,-4*s,8*s,8*s,shade);
 rect(-1*s,-5*s,6*s,6*s,light);rect(0*s,-5*s,3*s,2*s,'#d18a5d');
 rect(7*s,-5*s,8*s,9*s,shade);rect(8*s,-6*s,6*s,7*s,shell);
 rect(9*s,-6*s,3*s,2*s,light);rect(13*s,-3*s,2*s,2*s,'#f0d39a');
 if(a.carry){rect(-16*s,-10*s,5*s,5*s,'#c99b43');rect(-15*s,-11*s,3*s,2*s,'#f5dc86')}
 ctx.restore();
}
function surface(){rect(0,0,W,H,'#8fae59');
// Layered distant landscape: sky, cloud banks and overlapping hills create 2.5D depth.
rect(0,0,W,118,'#8fc1cf');rect(0,82,W,40,'#9acbca');
for(let i=0;i<6;i++){const cx=((i*197+tick*.12)%(W+180))-90,cy=25+(i%3)*19;rect(cx,cy,42,8,'#e5e5c4');rect(cx+10,cy-5,24,8,'#f0edcf');rect(cx+35,cy+2,19,6,'#d6e4c6')}
for(let i=0;i<7;i++){const x=i*165-45;ellipse(x+55,116,100,34,'#6f9a59');ellipse(x+105,108,76,28,'#7da65f');}
rect(0,128,W,12,'#789c55');
/* tiled grass with tonal variation and a visible foreground plane */
rect(0,140,W,268,'#86a653');
for(let i=0;i<22;i++){const x=(i*149)%W,y=148+(i*83)%240;rect(x,y,18,3,'#a7bf6a');rect(x+5,y+4,7,2,'#6f9147');}
for(let y=0;y<H;y+=32)for(let x=0;x<W;x+=32){const n=(x*7+y*13)%5;rect(x,y,32,32,['#8ba957','#91b15b','#83a251','#97b660','#87a653'][n]);rect(x+4,y+5,12,3,'#9fbd68');rect(x+19,y+20,8,3,'#739348')}
texture(71,230,['#6f9146','#729247','#a6bd69','#b2c875'],5,455,2);
for(let i=0;i<36;i++){const x=(i*137)%950,y=170+(i*61)%290;drawGrassTuft(x,y,.65+(i%3)*.2)}
for(let i=0;i<10;i++)drawFlower(40+i*91,150+(i*43)%270);
/* distant shrubs and sky movement */
rect(0,0,W,78,'#789c55');rect(0,68,W,16,'#71934b');for(let i=0;i<8;i++){const x=i*142-25+Math.sin(tick*.008+i)*4;ellipse(x,73,45,20,'#547c43');ellipse(x+17,66,32,18,'#638b49')}
const sunX=785+Math.sin(tick*.003)*22;ellipse(sunX,38,19,19,'#e9d78a');ellipse(sunX-6,32,7,6,'#f7e7a8');
/* soil cross-section, rocks and roots */
rect(0,408,W,92,'#795333');rect(0,408,W,9,'#b38a56');rect(0,417,W,83,'#68452d');texture(47,115,['#986b43','#573a29','#a77a4d','#4e3829'],420,495,4);
for(let i=0;i<14;i++){const x=(i*83)%930+10,y=429+(i*37)%62;ellipse(x,y,5+(i%3)*2,3,'#4d392a');ellipse(x-1,y-1,2,1,'#a27a4d')}
for(let i=0;i<8;i++){const x=80+i*117;line(x,410,x+Math.sin(i)*13,448+(i%3)*9,'#4e6535',3);line(x+1,422,x-8,436,'#59753a',2)}
/* anthill mound with layered shading */
groundShadow(282,415,150,10,.38);oval3D(282,407,145,17,'#805536','#bd8b54','#4b3022');oval3D(282,398,127,19,'#a87645','#d3a36a','#70472f');oval3D(282,391,106,18,'#bc8a51','#e1b779','#805332');oval3D(282,385,78,15,'#c99a5e','#ebc98a','#8a5c38');
ellipse(282,391,24,18,'#4b3021');ellipse(282,390,17,13,'#2c2119');rect(268,380,29,8,'#49301f');
for(let i=0;i<24;i++){const x=190+(i*37)%180,y=365+(i*19)%35;rect(x,y,3,2,i%2?'#d2a66c':'#875a37')}
/* layered foreground stones, clover and small environmental props */
for(let i=0;i<16;i++){const x=(i*71+35)%W,y=392+(i%4)*3;ellipse(x,y,9+(i%3)*2,4,'#6b7950');rect(x-3,y-4,6,2,'#a1a47a');}
for(let i=0;i<9;i++){const x=35+i*103,y=376+(i%3)*7;drawGrassTuft(x,y,1.05);}
/* rocks and food crumbs */
for(let i=0;i<9;i++){const x=520+i*31,y=386+(i%3)*5;ellipse(x,y,7,4,'#747b57');ellipse(x-2,y-2,3,1,'#a7a17a')}
for(let i=0;i<7;i++){const x=655+i*15,y=363+(i%2)*5;rect(x,y,7,6,'#d6b85d');rect(x+1,y-1,3,2,'#f0d88c')}
for(let i=0;i<5;i++){const x=80+i*18,y=390+(i%2)*4;rect(x,y,5,4,'#d6b85d')}
drawGrassTuft(80,407,1.5);drawGrassTuft(875,407,1.6);
/* colony paths */
ctx.setLineDash([3,6]);line(282,399,668,368,'#d9c18a',2);ctx.setLineDash([]);
if(!paused){for(const a of ants){a.phase+=.12;if(a.pause>0)a.pause--;else{a.x+=(a.targetX-a.x)*.012*a.speed;a.y+=(a.targetY-a.y)*.012*a.speed;if(Math.hypot(a.targetX-a.x,a.targetY-a.y)<7||Math.random()<.003){a.targetX=rand(180,755);a.targetY=rand(360,405);a.dir=a.targetX<a.x?-1:1;a.pause=rand(5,30)}}}}ants.forEach(a=>drawAnt(a,1.55));
/* queen is larger and marked */
drawAnt({x:queen.x,y:queen.y,type:'soldier',phase:tick*.04,dir:1,carry:false},2.2);ellipse(queen.x+8,queen.y-13,3,2,'#e7c66f');
/* floating dust motes */
for(let i=0;i<18;i++){const x=(i*59+tick*.25)%W,y=235+(i*31)%150+Math.sin(tick*.025+i)*3;rect(x,y,2,2,'#d7d19b')}
ctx.fillStyle='#f4e6c0';ctx.font='bold 14px monospace';ctx.fillText('COLONIA PRINCIPAL',205,315);
ctx.fillStyle='#4d281e';ctx.font='bold 12px monospace';ctx.fillText('RUTA DE RECOLECCIÓN',600,345)}
function rock(x,y,w,h){groundShadow(x,y+h*.65,w*1.15,h*.5,.32);oval3D(x,y,w,h,'#74604a','#b4a17d','#342d26');rect(x-w*.35,y-h*.4,w*.28,2,'#c5b38c')}
function nest(){rect(0,0,W,H,'#39291f');rect(0,0,W,40,'#8eb35b');rect(0,40,W,12,'#b7d47a');rect(0,52,W,H-52,'#b17d4c');rect(0,65,W,H-65,'#8a5c39');
/* soil strata and stipple */
for(let y=70;y<500;y+=28){rect(0,y,W,3,y%3?'#a9794d':'#68462e');rect(0,y+3,W,1,'rgba(226,177,116,.22)');for(let x=(y*3)%27;x<W;x+=38){const w=2+((x+y)%4);rect(x,y+7,w,2,'#c08a55');rect(x+11,y+15,2,2,'#573925')}}
texture(53,420,['#72492f','#d09a5f','#5d3b29','#986541','#b17c4c'],75,490,3);
/* cutaway perimeter and branched tunnel network */
ctx.fillStyle='#4e3021';ctx.beginPath();ctx.moveTo(75,95);ctx.lineTo(885,95);ctx.lineTo(885,436);ctx.lineTo(75,436);ctx.closePath();ctx.fill();
ctx.strokeStyle='#d5a36b';ctx.lineWidth=12;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(470,102);ctx.lineTo(470,153);ctx.lineTo(220,153);ctx.lineTo(220,200);ctx.moveTo(470,153);ctx.lineTo(470,200);ctx.moveTo(470,153);ctx.lineTo(720,153);ctx.lineTo(720,200);ctx.moveTo(470,153);ctx.lineTo(470,345);ctx.stroke();
ctx.strokeStyle='#35251c';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(470,102);ctx.lineTo(470,153);ctx.lineTo(220,153);ctx.lineTo(220,200);ctx.moveTo(470,153);ctx.lineTo(470,200);ctx.moveTo(470,153);ctx.lineTo(720,153);ctx.lineTo(720,200);ctx.moveTo(470,153);ctx.lineTo(470,345);ctx.stroke();
/* chambers with carved walls */
const chambers=[{x:115,y:190,w:210,h:132,label:'CÁMARA DE LA REINA',c:'#b98755'},{x:365,y:190,w:210,h:132,label:'CRIADERO',c:'#c49560'},{x:615,y:190,w:210,h:132,label:'ALMACÉN',c:'#b98755'},{x:365,y:345,w:210,h:92,label:'CUARTEL',c:'#a8794e'}];
for(const r of chambers){rect(r.x-5,r.y-5,r.w+10,r.h+10,'#422a1d');rect(r.x,r.y,r.w,r.h,'#d2a16a');rect(r.x+5,r.y+5,r.w-10,r.h-10,r.c);rect(r.x+8,r.y+8,r.w-16,5,'#e1b77c');rect(r.x+8,r.y+r.h-12,r.w-16,5,'#8b5c3a');ctx.fillStyle='#4d2e1c';ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.fillText(r.label,r.x+r.w/2,r.y+22);ctx.textAlign='left';for(let i=0;i<12;i++){const x=r.x+14+(i*31)%(r.w-24),y=r.y+34+(i*17)%(r.h-48);rect(x,y,3,2,i%2?'#e5bd86':'#93633d')}}
/* queen nest */
drawAnt({x:222,y:262,type:'soldier',phase:tick*.025,dir:1},3.1);for(let i=0;i<5;i++){ellipse(165+i*21,291,6,8,'#f3e4bb');ellipse(164+i*21,289,3,4,'#fff3d4')}
/* eggs / larvae */
for(let i=0;i<Math.min(eggs,20);i++){const x=397+(i%7)*22,y=242+Math.floor(i/7)*19;ellipse(x,y,6,4,'#fff0cf');ellipse(x-1,y-1,2,1,'#fff')}
/* food piles */
for(let i=0;i<Math.min(Math.floor(food/2),24);i++){const x=651+(i%6)*22,y=240+Math.floor(i/6)*19;rect(x,y,10,7,'#b88a3e');rect(x+1,y-2,4,2,'#e7c66e');rect(x+6,y+2,2,2,'#f4df9b')}
/* soldier barracks and moving ants */
for(let i=0;i<Math.max(3,workers+soldiers);i++){const a=ants[i%Math.max(1,ants.length)];const x=395+(i%7)*24+Math.sin(tick*.025+i)*3,y=390+Math.floor(i/7)*18+Math.cos(tick*.03+i)*2;drawAnt({x,y,type:i<soldiers?'soldier':'worker',phase:tick*.1+i,dir:i%2?1:-1,carry:i%4===0},1.1)}
for(let i=0;i<14;i++)rock(90+i*57,470+(i%2)*9,7,4);
ctx.fillStyle='#f5e2c0';ctx.font='bold 13px monospace';ctx.fillText('CORTE DEL HORMIGUERO · SUELO EN CAPAS',95,485)}
function update(){if(!paused){tick++;if(tick%300===0)saveGame();if(tick%900===0){day++;food=Math.max(0,food-2);if(eggs>0&&food>=3){eggs--;workers++;ants.push(ant(260,360));food-=3;log('🥚 Una larva creció y se convirtió en obrera.')}ui()}if(tick%110===0&&view==='surface'){food+=1;soil+=1}if(tick%240===0&&soldiers>0){log('⚔️ Tus soldados patrullan los túneles y el territorio.')}}}
function draw(){ctx.setTransform(.5,0,0,.5,0,0);ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,W,H);update();if(view==='surface')surface();else nest();requestAnimationFrame(draw)}
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));document.getElementById('viewTitle').textContent=view==='surface'?'Superficie':'Hormiguero';document.getElementById('legend').textContent=view==='surface'?'🌿 Obreras animadas: exploran, cargan comida y recorren el césped':'🕳️ Cámaras excavadas, huevos, reservas y soldados'}));
document.getElementById('pauseBtn').onclick=()=>{paused=!paused;document.getElementById('pauseBtn').textContent=paused?'▶':'Ⅱ';syncMusic();ui()};
document.getElementById('musicBtn').onclick=()=>{musicEnabled=!musicEnabled;syncMusic()};
document.addEventListener('visibilitychange',()=>{syncMusic();if(document.hidden)saveGame()});window.addEventListener('pagehide',saveGame);window.addEventListener('beforeunload',saveGame);document.addEventListener('antapphide',musicStop);document.addEventListener('antappshow',()=>{syncMusic()});window.addEventListener('pagehide',musicStop);
document.getElementById('forageBtn').onclick=()=>{if(paused)return;food+=5;soil+=1;ants.forEach(a=>{a.targetX=650+rand(-40,90);a.targetY=370+rand(-10,20);a.carry=true});log('🍯 Las recolectoras salieron y volvieron con alimento.');ui()};
document.getElementById('digBtn').onclick=()=>{if(soil<8){log('🪨 No tienes suficiente tierra disponible.');return}soil-=8;rooms++;log('⌁ Las obreras excavaron una nueva cámara.');ui()};
document.getElementById('hatchBtn').onclick=()=>{if(food<12){log('🍯 Necesitas 12 unidades de alimento.');return}food-=12;eggs++;log('🥚 La reina puso un nuevo huevo.');ui()};
document.getElementById('soldierBtn').onclick=()=>{if(food<15){log('🍯 Necesitas 15 unidades de alimento.');return}food-=15;soldiers++;ants.push(ant(260,360,'soldier'));log('⚔️ Una obrera se especializó como soldado.');ui()};
canvas.addEventListener('pointerdown',e=>{if(view!=='surface')return;const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*W,y=(e.clientY-r.top)/r.height*H;if(x>600&&y>285&&y<405){if(soldiers===0){log('⚠️ Aún no tienes soldados para atacar.');return}food+=Math.max(0,soldiers*2);log('⚔️ ¡Tus soldados defendieron el territorio y encontraron alimento!');ui()}});
ui();musicStart();document.addEventListener('pointerdown',()=>{if(musicEnabled&&!paused)musicStart()},{once:true});draw();
})();