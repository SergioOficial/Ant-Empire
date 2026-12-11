(function(){
'use strict';
const MANIFEST='https://raw.githubusercontent.com/SergioOficial/Ant-Empire/main/patch-manifest.json';
const $=id=>document.getElementById(id),screen=$('updaterScreen'),menu=$('menu');
const cacheKey='ant.empire.patch.cache.v1',manifestKey='ant.empire.patch.manifest';
function progress(p,msg,size){$('updateProgress').style.width=Math.max(0,Math.min(100,p))+'%';$('updatePercent').textContent=Math.round(p)+'%';$('updaterMessage').textContent=msg;if(size)$('updateSize').textContent=size;}
function readCache(){try{return JSON.parse(localStorage.getItem(cacheKey)||'{}')}catch(e){return {};}}
function startGame(){
 const cache=readCache(),css=cache['app/src/main/assets/style.css'];
 if(css){const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);}
 const code=cache['app/src/main/assets/game.js'],script=document.createElement('script');
 script.onload=()=>{screen.classList.add('hidden');menu.classList.remove('hidden');};
 script.onerror=()=>{screen.classList.add('hidden');menu.classList.remove('hidden');};
 if(code){script.src=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));}
 else{script.src='game.js';}
 document.body.appendChild(script);
}
async function digest(buffer){const h=await crypto.subtle.digest('SHA-256',buffer);return Array.from(new Uint8Array(h)).map(x=>x.toString(16).padStart(2,'0')).join('');}
async function boot(){
 $('continueOffline').onclick=startGame;
 $('updaterVersion').textContent='v'+(window.ANT_EMPIRE_VERSION?.version||'0.6.2');
 let manifest=null;
 try{
  progress(8,'Conectando con el servidor de Ant Empire...','Buscando versión');
  const response=await fetch(MANIFEST+'?t='+Date.now(),{cache:'no-store'});
  if(!response.ok)throw new Error('Servidor no disponible');
  manifest=await response.json();localStorage.setItem(manifestKey,JSON.stringify(manifest));
 }catch(e){try{manifest=JSON.parse(localStorage.getItem(manifestKey)||'null')}catch(_){}
  if(!manifest){$('updaterTitle').textContent='Modo sin conexión';$('updateNotes').textContent='No hay Internet. Se abrirá la última versión instalada.';progress(100,'Iniciando sin conexión.','Sin conexión');setTimeout(startGame,450);return;}
  $('updateNotes').textContent='Sin Internet. Se usarán los parches guardados anteriormente.';
 }
 const patches=Array.isArray(manifest.patches)?manifest.patches:[],cache=readCache();let done=0;
 $('updaterTitle').textContent=manifest.versionName||'Comprobando mejoras';
 $('updateNotes').textContent=manifest.notes||'Tu colonia está al día.';
 for(const patch of patches){
  if(!patch.path||!patch.url||!patch.sha256)continue;
  try{
   progress(12+done/Math.max(1,patches.length)*82,'Descargando '+(patch.label||patch.path)+'...',done+' de '+patches.length+' archivos');
   const response=await fetch(patch.url,{cache:'no-store'});if(!response.ok)throw new Error('Descarga fallida');
   const data=await response.arrayBuffer();if((await digest(data)).toLowerCase()!==String(patch.sha256).toLowerCase())throw new Error('SHA-256 incorrecto');
   if(!['js','css'].includes(patch.type))throw new Error('Tipo de parche no compatible');
   cache[patch.path]=new TextDecoder().decode(data);localStorage.setItem(cacheKey,JSON.stringify(cache));done++;
  }catch(e){console.warn('Parche omitido',patch.path,e);$('updateNotes').textContent='No se pudo instalar '+patch.path+'. Se conserva la versión anterior.';}
 }
 progress(100,'Actualizaciones comprobadas. Preparando el menú...',done+' de '+patches.length+' parches');
 if(manifest.versionName)$('updaterVersion').textContent=manifest.versionName;
 setTimeout(startGame,350);
}
boot();
})();