(()=>{'use strict';
const $=id=>document.getElementById(id),canvas=$('world'),ctx=canvas.getContext('2d');
const W=960,H=560,C=40,COLS=20,ROWS=12;
const forestTexture=new Image();forestTexture.src='images/bosque.jpg';const caveTexture=new Image();caveTexture.src='images/hormiguero.jpg';
const antReference=new Image();let antSpriteCanvas=null;
const queenTexture=new Image();queenTexture.crossOrigin='anonymous';queenTexture.src='https://raw.githubusercontent.com/SergioOficial/Ant-Empire/main/app/src/main/assets/images/personajes/reina-hormiga.png';antReference.onload=()=>{try{const c=document.createElement('canvas');c.width=antReference.naturalWidth;c.height=antReference.naturalHeight;const q=c.getContext('2d',{willReadFrequently:true});q.drawImage(antReference,0,0);const im=q.getImageData(0,0,c.width,c.height);for(let i=0;i<im.data.length;i+=4){const light=Math.min(im.data[i],im.data[i+1],im.data[i+2]);if(im.data[i]>238&&im.data[i+1]>238&&im.data[i+2]>238)im.data[i+3]=0;else if(light>220)im.data[i+3]=Math.min(im.data[i+3],Math.round((238-light)*15));}q.putImageData(im,0,0);antSpriteCanvas=c;}catch(e){console.warn('No se pudo preparar el boceto de hormigas',e)}};antReference.src='images/hormigas_referencia.jpg';
const GAME_VERSION=(window.ANT_EMPIRE_VERSION&&window.ANT_EMPIRE_VERSION.version)||'0.6.0';
const SAVE='ant-empire-colony-v4',SETTINGS='ant-empire-settings-v1',MUSIC_URL='https://purrplecat-audio.pages.dev/audio/house-in-the-woods/07-discovery.mp3',VERSION_URL='https://raw.githubusercontent.com/SergioOficial/Ant-Empire/main/version.json';
let mode='campaign',view='nest',paused=false,music=true,audio=null,musicAudio=null,musicTimer=null,musicStep=0,frame=0,eggTimer=0,storyProgress=1,selected=null,tool=null,priority=false,priorityType=null,day=1,zone=1,level=1,food=20,honey=0,stone=12,eggs=[],ants=[],rooms=[],tiles=[],fog=Array.from({length:ROWS},()=>Array(COLS).fill(false)),enemyIndex=0,toastTimer=0,lastTime=0,tutorialStep=0;
const rng=(a,b)=>a+Math.random()*(b-a),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const antTypes={
 queen:{name:'Reina',color:'#c58a42',size:1.65,cost:0,desc:'La madre de la colonia. Nunca abandona su cámara.'},
 builder:{name:'Constructora',color:'#a8754c',size:1.0,cost:4,desc:'Excava túneles, construye cámaras y atiende los huevos.'},
 worker:{name:'Obrera',color:'#b86a38',size:.86,cost:3,desc:'Recolecta hongos y miel. Cada hongo vale 5 piezas.'},
 scout:{name:'Exploradora',color:'#d2a64c',size:.9,cost:5,desc:'Descubre el mapa y revela colonias enemigas.'},
 defender:{name:'Defensora',color:'#a34f36',size:1.12,cost:6,desc:'Protege el hormiguero y ocupa cuarteles.'},
 warrior:{name:'Guerrero',color:'#7f382c',size:1.28,cost:8,desc:'Ataca colonias enemigas. Los enviados no regresan de la expedición.'}
};
const enemies=[
 {name:'Panal de abejas',kind:'bee',need:4,health:100,reward:18,desc:'Las abejas protegen el panal. Al derrotarlas obtendrás miel. Cada insecto causa 2 puntos de daño por golpe.'},
 {name:'Nido de termitas',kind:'termite',need:6,health:140,reward:25,desc:'Las termitas defienden sus galerías. Sus patrullas golpean a los atacantes: 2 puntos de daño por insecto.'},
 {name:'Colonia de hormigas rojas',kind:'ants',need:8,health:180,reward:32,desc:'Una colonia rival organizada. Necesitarás un grupo numeroso de guerreros. Cada defensor enemigo causa 2 puntos de daño.'}
];
function fresh(){
 fog=Array.from({length:ROWS},()=>Array(COLS).fill(false));
 tiles=Array.from({length:ROWS},(_,y)=>Array.from({length:COLS},(_,x)=>({kind:(x===0||y===0||x===COLS-1||y===ROWS-1)?'stone':(Math.random()<.11?'stone':'soil'),x,y})));
 rooms=[];ants=[];eggs=[];food=20;honey=0;stone=12;day=1;zone=1;enemyIndex=0;eggTimer=0;selected=null;tool=null;priority=false;priorityType=null;enemies.forEach((e,i)=>e.health=[100,140,180][i]);
 // A six-by-seven queen chamber is the only pre-built zone.
 const queenRoom={id:1,type:'queen',x:2,y:2,w:6,h:7,priority:false,complete:true};rooms.push(queenRoom);
 for(let y=2;y<9;y++)for(let x=2;x<8;x++)tiles[y][x].kind='queen';
 // Entrada inicial conectada: las hormigas solo transitan por túneles.
 tiles[9][6].kind='tunnel';tiles[10][6].kind='tunnel';
 // La reina no pone huevos automáticamente: el jugador decide cuándo hacerlo.
 addAnt('builder',2);addAnt('worker',2);addAnt('scout',1);
 for(let y=1;y<ROWS-1;y++)for(let x=1;x<COLS-1;x++)if(Math.abs(x-5)<7&&Math.abs(y-5)<6)fog[y][x]=true;
}
function walkableTile(x,y){const t=tileAt(x,y);return !!t&&['tunnel','queen','warehouse','barracks','building'].includes(t.kind)}
function findNextNestCell(sx,sy,gx,gy){if(!walkableTile(gx,gy))return null;if(sx===gx&&sy===gy)return{x:sx,y:sy};const queue=[[sx,sy]],seen=new Set([sx+','+sy]),parent=new Map();let found=false;for(let i=0;i<queue.length;i++){const [x,y]=queue[i];if(x===gx&&y===gy){found=true;break}for(const [nx,ny] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){const key=nx+','+ny;if(nx<0||ny<0||nx>=COLS||ny>=ROWS||seen.has(key)||!walkableTile(nx,ny))continue;seen.add(key);parent.set(key,x+','+y);queue.push([nx,ny])}}if(!found)return null;let key=gx+','+gy,prev=parent.get(key);while(prev&&prev!==sx+','+sy){key=prev;prev=parent.get(key)}const p=key.split(',').map(Number);return{x:p[0],y:p[1]}}
function digStandPoint(x,y,builder){const opts=[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(([a,b])=>walkableTile(a,b));if(!opts.length)return null;opts.sort((a,b)=>Math.hypot((a[0]+.5)*C-builder.x,(a[1]+.5)*C-builder.y)-Math.hypot((b[0]+.5)*C-builder.x,(b[1]+.5)*C-builder.y));return{x:opts[0][0],y:opts[0][1]}}
function addAnt(type,count=1){for(let i=0;i<count;i++){const p=spawnPoint(type);ants.push({id:Date.now()+Math.random(),type,x:p.x,y:p.y,tx:p.x,ty:p.y,phase:rng(0,6),speed:rng(.7,1.2),carry:0,state:'idle',outside:false,task:null,alive:true,attackCooldown:0})}}
function spawnPoint(type){const r=rooms.find(r=>r.type==='queen');return{x:(r.x+r.w/2)*C,y:(r.y+r.h/2)*C}}
function count(type){return ants.filter(a=>a.type===type&&a.alive).length}
function population(){return 1+ants.filter(a=>a.alive).length+eggs.length}
function roomCapacity(type){return rooms.filter(r=>r.type===type&&r.complete).reduce((n,r)=>n+r.w*r.h,0)}
function preferredRoom(type){const list=rooms.filter(r=>r.type===type&&r.complete);return list.find(r=>r.priority)||list[0]||null}
function canStore(type){const capacity=60+roomCapacity('warehouse')*15;return type==='food'?food<capacity:type==='honey'?honey<capacity:false}
function log(msg){const p=document.createElement('p');p.textContent=msg;$('log').prepend(p);while($('log').children.length>9)$('log').lastChild.remove()}
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1900)}
function save(){try{localStorage.setItem(SAVE,JSON.stringify({v:6,mode,day,zone,level,food,honey,stone,eggs,ants,rooms,tiles,fog,enemyIndex,priority,priorityType,eggTimer,storyProgress,enemyHealth:enemies.map(e=>e.health)}))}catch(e){console.warn('Save error',e)}}
function load(){try{let raw=localStorage.getItem(SAVE),s=JSON.parse(raw||'null');if(!s){const legacy=localStorage.getItem('ant-empire-colony-v3');s=JSON.parse(legacy||'null')}if(!s||![3,4,5,6].includes(s.v))return false;({mode,day,zone,food,honey,stone,eggs,ants,rooms,tiles,fog,enemyIndex,priority,priorityType}=s);if(s.v<6)eggs=[];if(tiles[9]&&tiles[9][6])tiles[9][6].kind='tunnel';if(tiles[10]&&tiles[10][6])tiles[10][6].kind='tunnel';level=Number(s.level)||1;eggTimer=Number(s.eggTimer)||0;storyProgress=Math.max(1,Number(s.storyProgress)||1);if(Array.isArray(s.enemyHealth))enemies.forEach((e,i)=>{if(Number.isFinite(s.enemyHealth[i]))e.health=s.enemyHealth[i]});ants=ants.map(a=>({...a,outside:!!a.outside,task:a.task||null}));rooms=rooms.map(r=>({...r,priority:!!r.priority}));if(s.v<6)save();if(s.v===3){try{localStorage.removeItem('ant-empire-colony-v3')}catch(e){}}return true}catch(e){return false}}
function updateUI(){
 $('mushrooms').textContent=Math.floor(food);$('honey').textContent=Math.floor(honey);$('stone').textContent=Math.floor(stone);$('population').textContent=population();
 $('eggCount').textContent=eggs.length;$('builderCount').textContent=count('builder');$('workerCount').textContent=count('worker');$('scoutCount').textContent=count('scout');$('warriorCount').textContent=count('warrior')+count('defender');
 $('queenStatus').textContent='SALUDABLE';$('modeLabel').textContent=mode==='free'?'MODO LIBRE':mode==='story'?'HISTORIA':'CAMPAÑA';$('dayLabel').textContent='DÍA '+day+' · ZONA '+zone;
 $('priorityBtn').textContent='⚑ PRIORIDAD: '+(priority?'ON':'OFF');$('priorityBtn').classList.toggle('active',priority);$('shovelBtn').textContent='⛏ PALA: '+(tool==='shovel'?'ON':'OFF');$('shovelBtn').classList.toggle('active',tool==='shovel');
}
function note(freq,delay=0){if(!audio||audio.state!=='running')return;const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;o.type='triangle';o.frequency.value=freq;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.045,t+.1);g.gain.exponentialRampToValueAtTime(.0001,t+.65);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.7)}
const tune=[392,440,523,440,349,392,494,392,330,392,440,523,494,440,392,349];
function musicStart(){if(!music||paused||document.hidden)return;try{if(!musicAudio){musicAudio=new Audio(MUSIC_URL);musicAudio.loop=true;musicAudio.volume=.28;musicAudio.preload='auto';musicAudio.addEventListener('error',()=>{console.warn('No se pudo cargar la música externa; se mantiene el juego sin bloquearse.')})}const p=musicAudio.play();if(p&&p.catch)p.catch(()=>{});$('musicBtn').textContent='♫ MÚSICA: ON'}catch(e){console.warn('Audio no disponible',e)}}
function musicStop(){if(musicAudio){musicAudio.pause()}if(musicTimer){clearInterval(musicTimer);musicTimer=null}if(audio&&audio.state==='running')audio.suspend().catch(()=>{});$('musicBtn').textContent='♫ MÚSICA: '+(music?'ON':'OFF')}
function syncMusic(){if(music&&!paused&&!document.hidden)musicStart();else musicStop()}
function loadSettings(){try{const s=JSON.parse(localStorage.getItem(SETTINGS)||'null');if(s&&typeof s.music==='boolean')music=s.music}catch(e){music=true}}
function saveSettings(){try{localStorage.setItem(SETTINGS,JSON.stringify({music}))}catch(e){}}
function showModal(html){$('modalContent').innerHTML=html;$('modal').classList.remove('hidden')}
function closeModal(){$('modal').classList.add('hidden')}
const cards=['builder','worker','scout','defender','warrior'];
function openCards(){
 const html='<h2>🐜 Cartas de hormigas</h2><p>En cada partida puedes utilizar hasta cinco tipos de cartas. Elige una para añadir hormigas a tu colonia. Los guerreros se desbloquean al avanzar en la campaña.</p><div class="card-grid">'+cards.map(t=>{const d=antTypes[t],locked=t==='warrior'&&mode==='free'?false:t==='warrior'&&zone<2;const cost=d.cost;return '<button class="ant-card" data-card="'+t+'" '+(locked?'disabled':'')+'><b>'+d.name+(locked?' 🔒':'')+'</b><span>'+d.desc+'</span><small>Coste: 🍄 '+cost+' · En colonia: '+count(t)+'</small></button>'}).join('')+'</div>';
 showModal(html);$('modalContent').querySelectorAll('[data-card]').forEach(b=>b.onclick=()=>{const t=b.dataset.card;recruit(t);closeModal()});
}
function recruit(type){
 if(!cards.includes(type))return;if(type==='warrior'&&mode!=='free'&&zone<2){toast('Desbloquea guerreros en la zona 2.');return}if(type==='warrior'){const capacity=roomCapacity('barracks');if(count('warrior')>=capacity){toast('Necesitas un bloque de cuartel vacío por guerrero.');return}}
 const cost=type==='worker'?3:antTypes[type].cost;
 if(food<cost){toast('Necesitas '+cost+' hongos.');return}
 food-=cost;addAnt(type);log('🐜 Se unió una nueva '+antTypes[type].name.toLowerCase()+'.');updateUI();save();renderActionPanel();
}
function tutorial(){
 const steps=[
 ['¡Bienvenido a Ant Empire!','Soy el profesor hormiga. Tu objetivo es hacer crecer una colonia, cuidar a la reina y conquistar territorios sin perder el control de los recursos.'],
 ['La reina y los huevos','La reina no pone huevos por su cuenta. Toca su cámara y pulsa PONER HUEVO cuando quieras ampliar la colonia. Cada huevo cuesta 2 hongos y tarda 12 segundos en eclosionar.'],
 ['Obreras recolectoras','Las obreras salen por la entrada, buscan hongos en el bosque y regresan a la cámara. Cada viaje entrega 5 unidades; cada obrera cuesta 3 hongos.'],
 ['Constructoras','Activa la pala y toca tierra para ordenar una excavación. Luego selecciona un túnel para construir. La constructora camina hasta el trabajo y completa tres fases de 2 hongos. La piedra es indestructible.'],
 ['Exploradoras','Las exploradoras salen del hormiguero y descubren el mapa alrededor de su posición. Cambia a Territorio exterior para verlas y localizar colonias.'],
 ['Almacenes y cuarteles','Construye almacenes para aumentar la capacidad de recursos y cuarteles para alojar guerreros. Activa Prioridad en una zona para que las constructoras atiendan primero ese trabajo. Deja un bloque libre entre zonas.'],
 ['Expediciones','Solo los guerreros atacan colonias. Cada guerrero aporta 25 de daño y cada insecto enemigo responde con 2 de daño. Los guerreros enviados no regresan. Reúne el grupo indicado antes de atacar.']
 ];
 tutorialStep=0;const draw=()=>{const s=steps[tutorialStep],last=steps.length-1;showModal('<h2>TUTORIAL · '+(tutorialStep+1)+'/'+steps.length+'</h2><h3>'+s[0]+'</h3><p>'+s[1]+'</p><div class="tutorial-next"><button id="tutExit">VOLVER AL MENÚ</button><button id="tutNext">'+(tutorialStep===last?'¡A JUGAR!':'SIGUIENTE →')+'</button></div>');$('tutNext').onclick=()=>{if(tutorialStep===last){closeModal();return}tutorialStep++;draw()};$('tutExit').onclick=closeModal};draw();
}
function zoneAt(x,y){return rooms.find(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)}
function tileAt(x,y){return tiles[y]&&tiles[y][x]}
function buildRoom(type,x,y){
 const size=type==='queen'?{w:2,h:2}:{w:1,h:1};if(!tileAt(x,y)||tileAt(x,y).kind!=='tunnel'){toast('Construye sobre un túnel excavado.');return}
 for(let yy=y;yy<y+size.h;yy++)for(let xx=x;xx<x+size.w;xx++){if(!tileAt(xx,yy)||tileAt(xx,yy).kind!=='tunnel'){toast('Excava todos los bloques de la zona antes de construir.');return}}
 for(let yy=y-1;yy<=y+size.h;yy++)for(let xx=x-1;xx<=x+size.w;xx++){if(xx<0||yy<0||xx>=COLS||yy>=ROWS)continue;const z=zoneAt(xx,yy);if(z&&z.type!=='tunnel'){toast('Deja al menos un bloque libre entre zonas.');return}}
 const builder=ants.find(a=>a.type==='builder'&&a.alive&&!a.task);if(!builder){toast('Necesitas una constructora libre.');return}
 const cost=6;if(food<2){toast('Necesitas 2 hongos para iniciar la primera fase.');return}
 food-=2;const room={id:Date.now()+Math.random(),type,x,y,w:size.w,h:size.h,stage:1,priority:false,cost,paid:2,work:0};rooms.push(room);tileAt(x,y).kind='building';builder.task={type:'build',roomId:room.id,work:0};builder.tx=(x+size.w/2)*C;builder.ty=(y+size.h/2)*C;builder.state='working';if(type==='queen')for(let yy=y;yy<y+size.h;yy++)for(let xx=x;xx<x+size.w;xx++)tileAt(xx,yy).kind='queen';log('🏗️ La constructora se dirige a la nueva zona.');toast('Construcción iniciada: fase 1/3 · 2 hongos');updateUI();renderActionPanel();save();
}
function finishBuild(r){if(food<2){r.waitingResources=true;return false}food-=2;r.paid=(r.paid||2)+2;r.stage++;r.waitingResources=false;if(r.stage>=3){r.complete=true;for(let yy=r.y;yy<r.y+r.h;yy++)for(let xx=r.x;xx<r.x+r.w;xx++)tileAt(xx,yy).kind=r.type;log('🏠 Zona terminada: '+roomName(r.type)+'. Coste total: 6 hongos.');toast('¡Construcción terminada!')}else{toast('Construcción: etapa '+r.stage+'/3 · 2 hongos');}updateUI();save();return true}
function roomName(t){return({queen:'Zona de la reina',warehouse:'Almacén',barracks:'Cuartel',tunnel:'Túnel'})[t]||t}
function dig(x,y){const t=tileAt(x,y);if(!t)return;if(t.kind==='stone'){toast('La piedra no se puede romper.');return}if(t.kind!=='soil'){toast('Solo puedes excavar bloques de tierra.');return}const builder=ants.find(a=>a.type==='builder'&&a.alive&&!a.task);if(!builder){toast('Necesitas una constructora libre.');return}const stand=digStandPoint(x,y,builder);if(!stand){toast('Excava desde un túnel conectado a tu colonia.');return}builder.task={type:'dig',x,y,standX:stand.x,standY:stand.y,work:0};builder.tx=(stand.x+.5)*C;builder.ty=(stand.y+.5)*C;builder.state='working';toast('La constructora avanzará por los túneles hasta el bloque.');save()}
function renderActionPanel(){
 const panel=$('actionPanel');if(!selected){panel.innerHTML='<p class="muted">Toca una zona o la reina para ver sus opciones.</p>';return}
 const {x,y}=selected,r=zoneAt(x,y),t=tileAt(x,y);
 if(r){if(r.type==='queen'){panel.innerHTML='<p class="muted">👑 Zona de la reina · '+r.w+'×'+r.h+' bloques · '+eggs.length+' huevos</p><button class="action-btn" id="panelEgg">🥚 PONER HUEVO · 🍄 2</button><button class="action-btn" id="panelCards">🐜 Abrir cartas de hormigas</button><button class="action-btn" id="panelExpand">＋ Ampliar zona de reina · 🍄 12</button>';$('panelEgg').onclick=layQueenEgg;$('panelCards').onclick=openCards;$('panelExpand').onclick=()=>{tool='queen';toast('Toca un túnel para ampliar la cámara.')}}else{panel.innerHTML='<p class="muted">'+roomName(r.type)+' · '+(r.complete?'Construida':'Construcción '+r.stage+'/3')+'</p><button class="action-btn" id="roomPriority">⚑ Prioridad: '+(r.priority?'ON':'OFF')+'</button>'+(r.type==='warehouse'?'<p class="muted">Capacidad: '+(60+roomCapacity('warehouse')*15)+' unidades (60 base + 15 por bloque).</p>':'')+(r.type==='barracks'?'<p class="muted">Capacidad: '+(r.complete?r.w*r.h:0)+' guerreros (1 por bloque).</p>':'');$('roomPriority').onclick=()=>{r.priority=!r.priority;priorityType=r.type;updateUI();renderActionPanel();save()}}return}
 if(t.kind==='soil'||t.kind==='stone'){panel.innerHTML='<p class="muted">Bloque de '+(t.kind==='stone'?'piedra':'tierra')+'.</p><button class="action-btn" id="digHere">⛏ Excavar bloque</button>';$('digHere').onclick=()=>dig(x,y);return}
 if(t.kind==='tunnel'){panel.innerHTML='<p class="muted">Túnel vacío. Elige qué construir aquí.</p><button class="action-btn" data-build="warehouse">📦 Almacén · 🍄 6 (2 por fase)</button><button class="action-btn" data-build="barracks">⚔ Cuartel · 🍄 6 (2 por fase)</button><button class="action-btn" data-build="queen">👑 Ampliar reina · 🍄 6 (2 por fase)</button>';panel.querySelectorAll('[data-build]').forEach(b=>b.onclick=()=>buildRoom(b.dataset.build,x,y));return}
 panel.innerHTML='<p class="muted">Bloque de la colonia.</p>';
}
function renderNest(){
 ctx.fillStyle='#39271d';ctx.fillRect(0,0,W,H);for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){const t=tiles[y][x],px=x*C,py=y*C;
  const seed=(x*17+y*31)%7;let c=t.kind==='stone'?'#65665f':t.kind==='soil'?'#81502f':t.kind==='tunnel'?'#2b211b':t.kind==='queen'?'#bd8d51':t.kind==='warehouse'?'#9c713d':t.kind==='barracks'?'#985b3d':'#95613e';
  ctx.fillStyle=c;ctx.fillRect(px+1,py+1,C-2,C-2);if(t.kind==='soil'&&caveTexture.complete&&caveTexture.naturalWidth){ctx.save();ctx.globalAlpha=.30;ctx.drawImage(caveTexture,0,0,96,96,px+1,py+1,C-2,C-2);ctx.restore()}
  if(t.kind==='soil'||t.kind==='stone'){const rock=t.kind==='stone';ctx.fillStyle=rock?'#85877e':'#a96d43';ctx.fillRect(px+3,py+3,34,4);ctx.fillStyle=rock?'#4a4c47':'#5b3826';ctx.fillRect(px+3,py+34,34,4);ctx.fillStyle=rock?'#a4a69a':'#bb8050';ctx.fillRect(px+5+(seed*3),py+11,4,3);ctx.fillRect(px+22,py+23+(seed%3),6,3);ctx.fillStyle=rock?'#53554f':'#633d29';ctx.fillRect(px+11,py+18,3,4);ctx.fillRect(px+30,py+9,3,3)}else if(t.kind==='tunnel'){ctx.fillStyle='#201914';ctx.fillRect(px+3,py+3,34,34);ctx.fillStyle='#493528';ctx.fillRect(px+6,py+6,28,28);ctx.fillStyle='#5c4532';ctx.fillRect(px+8,py+8,24,3);ctx.fillRect(px+8,py+29,24,3)}else{ctx.fillStyle='rgba(255,226,170,.18)';ctx.fillRect(px+4,py+4,30,3);ctx.fillStyle='rgba(45,25,15,.2)';ctx.fillRect(px+4,py+33,30,3)}}
 for(const r of rooms){const px=r.x*C,py=r.y*C;ctx.strokeStyle=r.type==='queen'?'#f0d38b':'#d8b17b';ctx.lineWidth=3;ctx.strokeRect(px+2,py+2,r.w*C-4,r.h*C-4);ctx.fillStyle='#2b2118';ctx.font='bold 11px monospace';ctx.fillText(roomName(r.type).toUpperCase(),px+7,py+14);if(r.priority){ctx.fillStyle='#f3d46e';ctx.fillText('★',px+r.w*C-18,py+17)}if(!r.complete&&r.type!=='queen'){ctx.fillStyle='#fff1c8';ctx.fillText('OBRA '+r.stage+'/3',px+5,py+31)}}
 for(const e of eggs){const x=e.x*C+20,y=e.y*C+21;ctx.fillStyle='#f7e7c4';ctx.beginPath();ctx.ellipse(x,y,7,10,0,0,7);ctx.fill();ctx.fillStyle='#fff';ctx.fillRect(x-3,y-6,3,3)}
 drawAnts(false);
 // Textura personalizable de la reina: images/personajes/reina-hormiga.png
 const queenX=5*C,queenY=5.5*C;
 ctx.fillStyle='rgba(25,17,12,.35)';ctx.fillRect(queenX-38,queenY+18,82,8);
 if(queenTexture.complete&&queenTexture.naturalWidth>0){
   ctx.imageSmoothingEnabled=false;
   const qw=queenTexture.naturalWidth,qh=queenTexture.naturalHeight,scale=Math.min(112/qw,94/qh);
   const dw=qw*scale,dh=qh*scale;
   ctx.drawImage(queenTexture,Math.round(queenX-dw/2),Math.round(queenY-dh/2),dw,dh);
 }else{
   ctx.fillStyle='#593020';ctx.fillRect(queenX-29,queenY-7,25,27);ctx.fillRect(queenX-2,queenY-11,22,29);ctx.fillRect(queenX+21,queenY-13,23,29);
   ctx.fillStyle='#c58a42';ctx.fillRect(queenX-25,queenY-9,19,20);ctx.fillRect(queenX+1,queenY-13,14,22);ctx.fillRect(queenX+24,queenY-15,17,21);
   ctx.fillStyle='#f0d18a';ctx.fillRect(queenX+33,queenY-9,5,4);
   ctx.strokeStyle='#593020';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(queenX+25,queenY-13);ctx.lineTo(queenX+32,queenY-24);ctx.lineTo(queenX+40,queenY-25);ctx.stroke();
   for(let i=0;i<3;i++){ctx.fillRect(queenX-12+i*14,queenY+15,3,8);ctx.fillRect(queenX-18+i*14,queenY+17,3,7)}
 }
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(!fog[y][x]){ctx.fillStyle='#090e0bcc';ctx.fillRect(x*C,y*C,C,C)}
 if(selected){ctx.strokeStyle='#ffe18a';ctx.lineWidth=3;ctx.strokeRect(selected.x*C+2,selected.y*C+2,C-4,C-4)}
 if(tool==='shovel'){ctx.strokeStyle='#f2d06b';ctx.lineWidth=3;ctx.setLineDash([6,5]);ctx.strokeRect(2,2,W-4,H-4);ctx.setLineDash([])}
}
function drawAnts(outside){
 ctx.imageSmoothingEnabled=false;
 for(const a of ants){
  if(!a.alive||(outside&&a.type==='builder')||!!a.outside!==outside)continue;
  const walking=Math.hypot(a.tx-a.x,a.ty-a.y)>.6;
  const s=antTypes[a.type].size*(a.type==='queen'?1.45:1);
  ctx.save();ctx.translate(Math.round(a.x/2)*2,Math.round(a.y/2)*2);
  if(a.tx<a.x)ctx.scale(-1,1);
  if(antSpriteCanvas){
   const nw=antReference.naturalWidth,nh=antReference.naturalHeight;
   const red=['warrior','defender'].includes(a.type);
   const sx=red?nw*.45:nw*.10,sy=red?nh*.19:nh*.34,sw=red?nw*.45:nw*.48,sh=red?nh*.46:nh*.43;
   const bob=walking?Math.sin(a.phase*2.6)*2:0;
   ctx.drawImage(antSpriteCanvas,sx,sy,sw,sh,-19*s,-14*s+bob,38*s,28*s);
  }else{
   const walk=walking?Math.sin(a.phase*2.6):0,col=antTypes[a.type].color;
   ctx.fillStyle='#211912';if(walking){for(let i=0;i<3;i++){const step=Math.round(walk*3);ctx.fillRect((-4+i*3)*s,-1+(i%2)*2,2*s,6*s+step);ctx.fillRect((3+i*3)*s,-1+(i%2)*2,2*s,6*s-step)}}
   ctx.fillStyle=col;ctx.fillRect(-10*s,-4*s,8*s,8*s);ctx.fillRect(-1*s,-5*s,7*s,9*s);ctx.fillRect(7*s,-6*s,7*s,9*s);ctx.fillStyle='#e3b16c';ctx.fillRect(10*s,-5*s,3*s,2*s);
  }
  ctx.restore();
 }
}
function renderSurface(){
 ctx.imageSmoothingEnabled=false;ctx.fillStyle='#8fc4d0';ctx.fillRect(0,0,W,H);ctx.fillStyle='#9ac56d';ctx.fillRect(0,120,W,H-120);
 for(let y=120;y<H;y+=40)for(let x=0;x<W;x+=40){ctx.fillStyle=((x+y)/40)%2?'#91b75d':'#85ad55';ctx.fillRect(x,y,40,40);ctx.fillStyle='#a5c66b';ctx.fillRect(x+6,y+8,11,3)}
 for(let i=0;i<12;i++){const x=(i*83+31)%W,y=160+(i*67)%350;ctx.fillStyle='#517b3c';ctx.fillRect(x,y,5,15);ctx.fillRect(x-4,y+5,13,4)}
 // CC0 forest tileset from OpenGameArt; nearest-neighbour scaling keeps every pixel crisp.
 if(forestTexture.complete&&forestTexture.naturalWidth){ctx.save();ctx.globalAlpha=.88;ctx.drawImage(forestTexture,24,145,112,112);ctx.drawImage(forestTexture,420,155,112,112);ctx.drawImage(forestTexture,545,430,96,96);ctx.restore()}
 // A shared entrance and the same ant coordinates keep surface/underground transitions spatially consistent.
 ctx.fillStyle='#765037';ctx.fillRect(175,380,170,25);ctx.fillStyle='#b88a55';ctx.fillRect(190,370,140,18);ctx.fillStyle='#39271d';ctx.fillRect(235,369,50,23);
 ctx.fillStyle='#294d28';ctx.font='bold 15px monospace';ctx.fillText('ENTRADA DEL HORMIGUERO',145,438);
 for(const p of FORAGE_SPOTS){ctx.fillStyle='#e4d7bb';ctx.fillRect(p.x-4,p.y-2,9,5);ctx.fillStyle='#c95753';ctx.fillRect(p.x-7,p.y-8,14,7);ctx.fillStyle='#fff0d5';ctx.fillRect(p.x-2,p.y-7,3,2);ctx.fillStyle='#6d472e';ctx.fillRect(p.x-1,p.y-2,3,7)}
 drawAnts(true);
 const enemy=enemies[enemyIndex%enemies.length];
 // Pixel-art enemy colonies: honeycomb, termite mound, or red-ant hill.
 if(enemy.kind==='bee'){
  ctx.fillStyle='#9a5b25';ctx.fillRect(704,330,112,58);ctx.fillStyle='#d89a32';ctx.fillRect(716,310,88,68);ctx.fillStyle='#f4c64f';ctx.fillRect(728,302,64,12);ctx.fillRect(720,322,80,8);ctx.fillStyle='#7b451e';ctx.fillRect(734,340,52,38);
  for(let yy=322;yy<370;yy+=16)for(let xx=724+(yy%32?8:0);xx<800;xx+=16){ctx.fillStyle='#ffe18a';ctx.fillRect(xx,yy,7,7);ctx.fillStyle='#b87528';ctx.fillRect(xx+2,yy+2,3,3)}
  for(let i=0;i<4;i++){const bx=680+i*38,by=290+(i%2)*24;ctx.fillStyle='#fff0c4';ctx.fillRect(bx,by,9,5);ctx.fillRect(bx+10,by-3,8,5);ctx.fillStyle='#e6b63d';ctx.fillRect(bx+5,by+4,12,6);ctx.fillRect(bx+16,by+2,6,7);ctx.fillStyle='#33231a';ctx.fillRect(bx+19,by+3,3,2);ctx.fillRect(bx+7,by+10,2,5);ctx.fillRect(bx+15,by+10,2,5)}
 }else if(enemy.kind==='termite'){
  ctx.fillStyle='#573b2b';ctx.fillRect(690,370,150,22);ctx.fillStyle='#9a6744';ctx.fillRect(708,342,116,30);ctx.fillRect(728,318,76,28);ctx.fillRect(748,300,38,22);ctx.fillStyle='#c18a5d';ctx.fillRect(738,326,12,5);ctx.fillRect(780,346,10,5);ctx.fillStyle='#35241d';ctx.fillRect(730,360,12,12);ctx.fillRect(790,356,14,15);
  for(let i=0;i<5;i++){const bx=700+i*27,by=386-(i%2)*15;ctx.fillStyle='#b78a58';ctx.fillRect(bx,by,10,6);ctx.fillRect(bx+8,by-2,6,6);ctx.fillStyle='#34231a';ctx.fillRect(bx+11,by,2,2);ctx.fillRect(bx+2,by+6,2,4);ctx.fillRect(bx+9,by+6,2,4)}
 }else{
  ctx.fillStyle='#4d2b24';ctx.fillRect(690,370,150,22);ctx.fillStyle='#9c4936';ctx.fillRect(708,344,116,28);ctx.fillRect(728,324,76,22);ctx.fillStyle='#c36b45';ctx.fillRect(744,310,44,16);ctx.fillStyle='#351d19';ctx.fillRect(722,358,15,12);ctx.fillRect(790,355,16,14);
  for(let i=0;i<6;i++){const bx=690+i*25,by=395-(i%3)*17;ctx.fillStyle='#8d382c';ctx.fillRect(bx,by,11,6);ctx.fillRect(bx+9,by-2,7,6);ctx.fillStyle='#201613';ctx.fillRect(bx+13,by,2,2);ctx.fillRect(bx+2,by+6,2,4);ctx.fillRect(bx+10,by+6,2,4)}
 }
 ctx.fillStyle='#fff2cb';ctx.font='bold 13px monospace';ctx.fillText(enemy.name.toUpperCase(),660,285);
 for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(!fog[y][x]){ctx.fillStyle='#0a120dcc';ctx.fillRect(x*C,y*C,C,C)}
 if(selected){ctx.strokeStyle='#ffe18a';ctx.lineWidth=3;ctx.strokeRect(selected.x*C+2,selected.y*C+2,C-4,C-4)}
}
function draw(){ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);if(view==='nest')renderNest();else renderSurface();requestAnimationFrame(draw)}
function reveal(){for(let i=0;i<3;i++){const a=ants.filter(a=>a.type==='scout')[i];if(!a)continue;const cx=Math.floor(a.x/C),cy=Math.floor(a.y/C);for(let y=cy-3;y<=cy+3;y++)for(let x=cx-3;x<=cx+3;x++)if(fog[y]&&fog[y][x]!==undefined)fog[y][x]=true}}
const FORAGE_SPOTS=[{x:470,y:230},{x:585,y:190},{x:760,y:250},{x:840,y:430},{x:610,y:470},{x:400,y:455},{x:140,y:300}];
function randomMove(a){if(a.type==='builder'){if(a.task){const r=a.task.type==='build'?rooms.find(q=>q.id===a.task.roomId):null;const x=a.task.type==='dig'?a.task.standX:r?.x||2,y=a.task.type==='dig'?a.task.standY:r?.y||2;a.tx=(x+.5)*C;a.ty=(y+.5)*C;return}const r=eggs.length?rooms.find(q=>q.type==='queen'&&q.complete):preferredRoom('queen')||rooms[0];a.tx=(r.x+r.w/2)*C+rng(-15,15);a.ty=(r.y+r.h/2)*C+rng(-15,15);a.state=eggs.length?'tending':'idle';return}if(a.type==='worker'){if(!a.outside){a.state='to_exit';a.tx=260;a.ty=380}else{const p=FORAGE_SPOTS[Math.floor(Math.random()*FORAGE_SPOTS.length)];a.state='forage_move';a.tx=p.x;a.ty=p.y}return}if(a.type==='scout'){if(!a.outside){a.state='to_exit';a.tx=260;a.ty=380}else{a.state='scouting';a.tx=rng(80,W-80);a.ty=rng(150,H-60)}return}const targets=rooms.filter(r=>r.complete||r.type==='queen');const r=targets[Math.floor(Math.random()*targets.length)]||rooms[0];a.tx=clamp((r.x+r.w/2)*C+rng(-30,30),40,W-40);a.ty=clamp((r.y+r.h/2)*C+rng(-25,25),40,H-40);a.state='moving'}
function assignBuilderTasks(){const builders=ants.filter(a=>a.type==='builder'&&a.alive);const pending=rooms.filter(r=>!r.complete).sort((a,b)=>(Number(b.priority)-Number(a.priority))||a.id-b.id);const queen=rooms.find(r=>r.type==='queen'&&r.complete);const caretaker=eggs.length&&builders.length?builders[0]:null;if(caretaker){if(caretaker.task?.type==='build'){caretaker.task=null;caretaker.state='tending'}if(!caretaker.task&&queen){caretaker.tx=(queen.x+queen.w/2)*C;caretaker.ty=(queen.y+queen.h/2)*C;caretaker.state='tending'}}for(const b of builders){if(b===caretaker)continue;if(b.task&&b.task.type==='build'){const current=rooms.find(r=>r.id===b.task.roomId);const urgent=pending.find(r=>r.priority&&(!current||r.id!==current.id));if(urgent&&!current?.priority){b.task=null;b.state='idle'}}if(!b.task){const target=pending.find(r=>!builders.some(other=>other!==b&&other.task?.type==='build'&&other.task.roomId===r.id));if(target){b.task={type:'build',roomId:target.id,work:0};b.tx=(target.x+target.w/2)*C;b.ty=(target.y+target.h/2)*C;b.state='moving'}}}}
function layQueenEgg(){const chambers=rooms.filter(r=>r.type==='queen'&&r.complete);if(!chambers.length){toast('La reina necesita una cámara construida.');return}if(food<2){toast('Necesitas 2 hongos para que la reina ponga un huevo.');return}const occupied=new Set(eggs.map(e=>e.x+','+e.y));for(const queen of chambers)for(let y=queen.y;y<queen.y+queen.h;y++)for(let x=queen.x;x<queen.x+queen.w;x++){if(!occupied.has(x+','+y)){food-=2;eggs.push({x,y,remaining:12});log('🥚 Por orden del jugador, la reina puso un huevo.');toast('Huevo puesto. Eclosionará tras 12 segundos.');updateUI();save();return}}toast('La cámara real está llena. Amplíala para poner más huevos.')}
function update(dt){
 if(paused)return;frame+=dt;assignBuilderTasks();
 for(const a of ants){if(!a.alive)continue;let dx=a.tx-a.x,dy=a.ty-a.y,d=Math.hypot(dx,dy);if(!a.outside){const sx=clamp(Math.floor(a.x/C),0,COLS-1),sy=clamp(Math.floor(a.y/C),0,ROWS-1),gx=clamp(Math.floor(a.tx/C),0,COLS-1),gy=clamp(Math.floor(a.ty/C),0,ROWS-1);if(sx!==gx||sy!==gy){const next=findNextNestCell(sx,sy,gx,gy);if(!next){a.x=(sx+.5)*C;a.y=(sy+.5)*C;continue}dx=(next.x+.5)*C-a.x;dy=(next.y+.5)*C-a.y;d=Math.hypot(dx,dy)}}if(d>.8){const step=Math.min(d,a.speed*dt*34);a.x+=dx/d*step;a.y+=dy/d*step;a.phase+=dt*10}else{if(a.type==='builder'&&a.task){if(a.task.type==='dig'){const t=tileAt(a.task.x,a.task.y);if(t&&t.kind==='soil'){t.kind='tunnel';log('⛏️ Una constructora excavó un túnel.');updateUI();save()}a.task=null;a.state='idle'}else if(a.task.type==='build'){const room=rooms.find(r=>r.id===a.task.roomId);if(!room||room.complete){a.task=null;a.state='idle'}else{const higherPriority=rooms.some(r=>r.priority&&!r.complete&&r.id!==room.id);if(room.priority||!higherPriority){a.task.work=(a.task.work||0)+dt;if(a.task.work>=2.5){if(food>=2){finishBuild(room);a.task.work=0;if(room.complete){a.task=null;a.state='idle'}}else if(!room.waitingResources){room.waitingResources=true;toast('La constructora espera 2 hongos para continuar.')}}}}}}else if(a.type==='worker'){if(a.state==='to_exit'){a.outside=true;a.state='forage_move';const p=FORAGE_SPOTS[Math.floor(Math.random()*FORAGE_SPOTS.length)];a.tx=p.x;a.ty=p.y}else if(a.state==='forage_move'){a.carry=5;a.state='to_nest';a.tx=260;a.ty=380}else if(a.state==='to_nest'){a.outside=false;a.state='deposit';const q=preferredRoom('queen')||rooms[0];a.tx=(q.x+q.w/2)*C;a.ty=(q.y+q.h/2)*C}else if(a.state==='deposit'){const delivered=a.carry||5;if(canStore('food')){food+=delivered;log('🍄 Una obrera entregó '+delivered+' unidades de hongos.')}else{log('📦 El almacén está lleno; la obrera no pudo guardar los hongos.')}a.carry=0;a.state='idle';updateUI();save()}else if(Math.random()<dt*.22)randomMove(a)}else if(a.type==='scout'){if(a.state==='to_exit'){a.outside=true;a.state='scouting';randomMove(a)}else if(a.outside&&Math.random()<dt*.22)randomMove(a);else if(!a.outside&&Math.random()<dt*.22)randomMove(a)}else if(Math.random()<dt*.22)randomMove(a)}if(a.attackCooldown>0)a.attackCooldown-=dt}
 // eggs hatch exactly after two seconds of simulation time
 for(let i=eggs.length-1;i>=0;i--){eggs[i].remaining-=dt;if(eggs[i].remaining<=0){eggs.splice(i,1);addAnt('worker');log('🥚 ¡Un huevo eclosionó! Nació una obrera.');updateUI()}}
 // Las constructoras avanzan solo cuando llegan a su obra y trabajan allí.
 // Las obreras recolectan mediante viajes físicos entre el nido y el bosque.
 
 // Builders care for the queen first whenever eggs are being laid; other duties wait.
 if(eggs.length>0&&count('builder')>0){const queenRoom=rooms.find(r=>r.type==='queen');if(queenRoom)queenRoom.lastAttended=day;for(const b of ants.filter(a=>a.type==='builder'&&a.alive&&!a.task)){b.tx=(queenRoom.x+queenRoom.w/2)*C;b.ty=(queenRoom.y+queenRoom.h/2)*C;b.state='tending'}}
 if(count('scout')>0&&ants.some(a=>a.type==='scout'&&a.outside))reveal();
 if(frame>75){frame=0;day++;save();updateUI()}
}
function selectCell(x,y){
 const t=tileAt(x,y);if(!t)return;selected={x,y};const r=zoneAt(x,y);
 if(r&&r.type==='queen'){openCards();$('selectionInfo').textContent='Reina: toca una carta para sumar hormigas.'}
 else if(r){$('selectionInfo').textContent=roomName(r.type)+(r.priority?' · PRIORIDAD':'');}
 else $('selectionInfo').textContent='Bloque: '+(t.kind==='soil'?'tierra':t.kind==='stone'?'piedra':t.kind==='tunnel'?'túnel':t.kind);
 renderActionPanel();
}
function attackEnemy(){
 const e=enemies[enemyIndex%enemies.length],n=count('warrior');if(n<e.need){toast('Necesitas '+e.need+' guerreros para derrotar '+e.name+'.');return}
 showModal('<h2>⚔ '+e.name+'</h2><p>'+e.desc+'</p><p>Guerreros disponibles: '+n+' · Requisito: '+e.need+'</p><p>Daño estimado de tu grupo: '+(n*25)+' · Respuesta enemiga: '+(e.need*2)+' (2 por insecto).</p><button class="action-btn" id="launchAttack">⚔ ENVIAR GUERREROS</button>');$('launchAttack').onclick=()=>{closeModal();let hits=0;const damage=n*25,retaliation=e.need*2;e.health=Math.max(0,e.health-damage);ants=ants.filter(a=>a.type!=='warrior');log('⚔️ '+n+' guerreros atacaron '+e.name+' y causaron '+damage+' de daño. La colonia causó '+retaliation+' de daño de respuesta (2 por insecto). Los guerreros enviados no regresan.');if(e.health<=0){if(e.kind==='bee'){honey+=e.reward;log('🏆 ¡Panal derrotado! Obtienes '+e.reward+' de miel.')}else if(e.kind==='termite'){stone+=e.reward;log('🏆 ¡Nido de termitas derrotado! Obtienes '+e.reward+' de piedra.')}else{food+=e.reward;log('🏆 ¡Colonia rival derrotada! Obtienes '+e.reward+' hongos.')}if(mode==='story'){storyProgress=Math.max(storyProgress,Math.min(10,level+1));if(level<9){level++;zone=Math.ceil(level/3);enemyIndex=Math.floor((level-1)/3);enemies[enemyIndex].health=[100,140,180][enemyIndex]+((level-1)%3)*40;log('🔓 ¡Nivel '+level+' desbloqueado!')}else{storyProgress=10;log('🏆 ¡Has completado los nueve niveles de Ant Empire!');showModal('<h2>🏆 ¡HISTORIA COMPLETADA!</h2><p>Has vencido las tres colonias y completado los nueve niveles.</p><button class="action-btn" id="storyHome">VOLVER AL MENÚ</button>');$('storyHome').onclick=home}}else{enemyIndex=(enemyIndex+1)%enemies.length;if(mode!=='free'&&zone<3)zone++;if(zone>=2)log('🔓 ¡Has desbloqueado la carta de guerrero!')}}else{log('🛡️ La colonia resistió. Los guerreros enviados no regresan; tendrás que reclutar otro grupo.')}updateUI();save();};
}
function openSettings(){showModal('<h2>AJUSTES</h2><p>Configura el sonido de la colonia.</p><button type="button" class="action-btn" id="soundToggle">Música: '+(music?'ACTIVADA':'DESACTIVADA')+'</button><button type="button" class="action-btn" id="saveNow">GUARDAR AJUSTES</button><button type="button" class="action-btn" id="patchCheck">BUSCAR ACTUALIZACIONES</button><p id="patchResult" class="muted">La música elegida se conserva al cerrar el juego.</p>');const sound=$('soundToggle'),saveButton=$('saveNow'),patch=$('patchCheck');sound.addEventListener('click',()=>{music=!music;saveSettings();syncMusic();sound.textContent='Música: '+(music?'ACTIVADA':'DESACTIVADA')});saveButton.addEventListener('click',()=>{$('patchResult').textContent='Ajustes guardados.';saveSettings();if(!$('game').classList.contains('hidden'))save()});patch.addEventListener('click',checkPatches)}
async function checkPatches(){const out=$('patchResult');if(out)out.textContent='Comprobando versión...';try{const r=await fetch(VERSION_URL+'?t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);const v=await r.json();const msg='Versión instalada: '+GAME_VERSION+' · Versión publicada: '+v.version+'. Tu partida se conserva. Si hay una actualización, instala el APK nuevo desde la página de versiones.';if(out)out.textContent=msg;if(v.version&&v.version!==GAME_VERSION)toast('Hay una actualización disponible: '+v.version)}catch(e){if(out)out.textContent='Sin conexión o servidor no disponible. Puedes seguir jugando sin conexión.'}}
function startGame(nextMode){if(nextMode==='story'){const names=['El despertar','Primeros túneles','La primera cosecha','La frontera','Patrulla de termitas','Galerías profundas','La gran colonia','Defensa roja','La última expedición'];const html='<h2>📖 MODO HISTORIA</h2><p>Completa los nueve niveles en tres zonas. Cada victoria desbloquea el siguiente nivel.</p><div class="card-grid">'+names.map((name,i)=>'<button class="ant-card" data-level="'+(i+1)+'" '+(i+1>storyProgress?'disabled':'')+'><b>NIVEL '+(i+1)+' · '+name+'</b><span>Zona '+(Math.floor(i/3)+1)+' · '+enemies[Math.floor(i/3)].name+'</span><small>'+(i+1<storyProgress?'Completado':i+1===storyProgress?'Disponible':'Bloqueado')+'</small></button>').join('')+'</div>';showModal(html);$('modalContent').querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{const chosen=Number(b.dataset.level);if(chosen>storyProgress)return;level=chosen;closeModal();launchGame('story')});return}launchGame(nextMode)}
function launchGame(nextMode){const requestedLevel=level;paused=false;view='nest';$('menu').classList.add('hidden');$('game').classList.remove('hidden');const hasSave=load(),previousMode=mode,savedLevel=level;if(!hasSave||previousMode!==nextMode){mode=nextMode;fresh()}else{mode=nextMode}if(nextMode==='story'){level=requestedLevel;zone=Math.ceil(level/3);enemyIndex=Math.min(2,Math.floor((level-1)/3));const e=enemies[enemyIndex];if(e&&!(hasSave&&previousMode==='story'&&savedLevel===requestedLevel))e.health=[100,140,180][enemyIndex]+((level-1)%3)*40;}$('worldTitle').textContent='Tu colonia';$('worldSub').textContent='HORMIGUERO';document.querySelectorAll('.view-btn').forEach(b=>b.classList.toggle('active',b.dataset.view==='nest'));updateUI();renderActionPanel();checkPatches();save();syncMusic()}
function home(){save();paused=true;syncMusic();$('game').classList.add('hidden');$('menu').classList.remove('hidden');}
$('startStory').addEventListener('click',e=>{e.preventDefault();startGame('story')});$('startFree').addEventListener('click',e=>{e.preventDefault();startGame('free')});$('settingsOpen').addEventListener('click',e=>{e.preventDefault();openSettings()});$('homeBtn').onclick=home;
$('modalClose').onclick=closeModal;$('modal').addEventListener('click',e=>{if(e.target===$('modal'))closeModal()});
$('musicBtn').onclick=()=>{music=!music;saveSettings();syncMusic()};$('pauseBtn').onclick=()=>{paused=!paused;$('pauseBtn').textContent=paused?'▶':'Ⅱ';syncMusic();toast(paused?'Partida pausada':'Partida reanudada')};
$('queenCards').onclick=openCards;$('priorityBtn').onclick=()=>{const selectedRoom=selected?zoneAt(selected.x,selected.y):null;if(selectedRoom){selectedRoom.priority=!selectedRoom.priority;priority=selectedRoom.priority;priorityType=selectedRoom.type;toast(roomName(selectedRoom.type)+' · prioridad '+(selectedRoom.priority?'activada':'desactivada'))}else{priority=!priority;priorityType=priority?'all':null;rooms.filter(r=>r.type!=='queen').forEach(r=>r.priority=priority);toast(priority?'Prioridad para todas las obras activada':'Prioridad de obras desactivada')}updateUI();renderActionPanel();save()};$('shovelBtn').onclick=()=>{tool=tool==='shovel'?null:'shovel';updateUI();$('toolHint').textContent=tool?'Pala activa: toca bloques de tierra para excavar.':'Selecciona una zona o toca la reina.'};$('attackBtn').onclick=attackEnemy;$('cancelTool').onclick=()=>{tool=null;updateUI()};
document.querySelectorAll('.view-btn').forEach(b=>b.onclick=()=>{view=b.dataset.view;document.querySelectorAll('.view-btn').forEach(x=>x.classList.toggle('active',x===b));$('worldTitle').textContent=view==='nest'?'Tu colonia':'Territorio exterior';$('worldSub').textContent=view==='nest'?'HORMIGUERO':'EXPLORACIÓN';$('mapLegend').textContent=view==='nest'?'Toca la reina para administrar las cartas.':'Explora para descubrir colonias rivales.'});
canvas.addEventListener('pointerdown',e=>{const r=canvas.getBoundingClientRect(),x=clamp(Math.floor((e.clientX-r.left)/r.width*W/C),0,COLS-1),y=clamp(Math.floor((e.clientY-r.top)/r.height*H/C),0,ROWS-1);if(view==='surface'){if(!fog[y][x])return;const enemy=enemies[enemyIndex%enemies.length];showModal('<h2>🛡 '+enemy.name+'</h2><p>'+enemy.desc+'</p><p>Guerreros necesarios: '+enemy.need+'</p><button class="action-btn" id="surfaceAttack">VER OPCIONES DE ATAQUE</button>');$('surfaceAttack').onclick=attackEnemy;return}if(tool==='shovel'){dig(x,y);return}if(tool==='queen'){buildRoom('queen',x,y);tool=null;updateUI();return}selectCell(x,y)});
document.addEventListener('visibilitychange',()=>{if(document.hidden){save();musicStop()}else syncMusic()});window.addEventListener('pagehide',()=>{save();musicStop()});document.addEventListener('antapphide',musicStop);document.addEventListener('antappshow',syncMusic);
fresh();load();loadSettings();updateUI();renderActionPanel();document.addEventListener('pointerdown',()=>{if(music&&!paused)musicStart()},{once:true});let prev=performance.now();function loop(now){const dt=Math.min(.08,(now-prev)/1000);prev=now;update(dt);requestAnimationFrame(loop)}requestAnimationFrame(loop);draw();
})();