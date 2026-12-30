'use strict';
const $=id=>document.getElementById(id);
const video=$('video'), preview=$('preview'), ctx=preview.getContext('2d',{willReadFrequently:true});
let stream=null, facing='environment', mode='natural', lastFrame=0, frameId=0, busy=false, reviewing=false, opening=0, renderToken=0, currentURL=null, blob=null, source=null, reviewTimer=0, reviewWorker=null, previewWidth=256, previewInterval=65;
const keys=['color','grain','age','soft','ink'];
const labels={natural:'ナチュラル',night:'ナイトスナップ',album:'オールドプリント',mono:'モノクロ'};
const defaults={natural:{color:92,grain:100,age:100,soft:100,ink:90},night:{color:95,grain:100,age:100,soft:100,ink:92},album:{color:96,grain:100,age:100,soft:100,ink:90},mono:{color:100,grain:100,age:100,soft:100,ink:88}};
const presets=Object.fromEntries(Object.entries(defaults).map(([k,v])=>[k,{...v}]));
let settingsMode='natural';
const opts=()=>({...Object.fromEntries(keys.map(k=>[k,+$(k).value/100])),date:$('dateOn').checked?$('date').value:''});
function localDate(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function dims(w,h,portrait){const ratio=portrait?3/4:4/3;const cw=Math.min(w,h*ratio),ch=cw/ratio,scale=Math.min(1,(portrait?2448:3264)/cw,(portrait?3264:2448)/ch);return {w:Math.max(1,Math.floor(cw*scale)),h:Math.max(1,Math.floor(ch*scale)),sx:(w-cw)/2,sy:(h-ch)/2,sw:cw,sh:ch};}
function crop(target,el,w,h,portrait,mirror=false,maxWidth=Infinity){const d=dims(w,h,portrait),s=Math.min(1,maxWidth/d.w);const tw=Math.max(1,Math.round(d.w*s)),th=Math.max(1,Math.round(d.h*s));if(target.width!==tw||target.height!==th){target.width=tw;target.height=th;}const c=target.getContext('2d',{willReadFrequently:true});c.save();if(mirror){c.translate(target.width,0);c.scale(-1,1);}c.drawImage(el,d.sx,d.sy,d.sw,d.sh,0,0,target.width,target.height);c.restore();return target;}
function process(target,settings,selected,isPreview=false){if(selected!=='original')PocketFilm.render(target,settings,selected,isPreview);}
function setStatus(msg,error=false){$('status').textContent=msg;$('status').classList.toggle('error',error);}
function portrait(){return window.innerHeight>=window.innerWidth;}
function setAspect(p){const value=String(!p);if($('finder').dataset.landscape!==value)$('finder').dataset.landscape=value;}
function displayMode(){for(const m of Object.keys(labels))$(m).setAttribute('aria-pressed',String(settingsMode===m));const raw=mode==='original';$('original').setAttribute('aria-pressed',String(raw));$('original').textContent=raw?'補正ありに戻す':'補正なしで比較';$('tag').textContent=raw?'補正なし':labels[mode];$('mode').textContent=raw?'補正なし':labels[mode];$('settingsTitle').textContent=labels[settingsMode]+'の調整';for(const k of keys)$(k).disabled=raw;$('reset').disabled=raw;$('dateOn').disabled=raw;$('date').disabled=raw||!$('dateOn').checked;$('dateRow').hidden=!$('dateOn').checked;}
function loop(now){
 if(!stream||reviewing)return;
 frameId=requestAnimationFrame(loop);
 if(document.hidden||now-lastFrame<previewInterval||video.readyState<2)return;
 lastFrame=now;const t=performance.now(),p=portrait();setAspect(p);
 crop(preview,video,video.videoWidth,video.videoHeight,p,facing==='user',p?previewWidth:Math.round(previewWidth*4/3));
 process(preview,opts(),mode,true);
 // Adjust to the phone's processing time, keeping touch responsiveness first.
 const ms=performance.now()-t;
 if(ms>28){previewWidth=Math.max(192,previewWidth-16);previewInterval=Math.min(130,previewInterval+8);}
 else if(ms<12){previewWidth=Math.min(256,previewWidth+4);previewInterval=Math.max(65,previewInterval-4);}
}
function stopCamera(){opening++;cancelAnimationFrame(frameId);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;$('shutter').disabled=true;$('flip').disabled=true;$('stop').hidden=true;$('preview').hidden=true;$('grid').hidden=true;if(!reviewing){$('empty').hidden=false;$('tag').hidden=true;setStatus('カメラ未起動');}}
async function startCamera(){if(reviewing)return;stopCamera();const ticket=++opening;$('start').disabled=true;$('start').textContent='起動中…';setStatus('カメラを起動しています');
 try{if(!navigator.mediaDevices?.getUserMedia)throw new Error('unsupported');let s;try{s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:3264},height:{ideal:2448},aspectRatio:{ideal:4/3},frameRate:{ideal:20}}});}catch(e){if(e.name!=='OverconstrainedError')throw e;s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing}}});}
 if(ticket!==opening){s.getTracks().forEach(t=>t.stop());return;}stream=s;video.srcObject=s;await video.play();if(ticket!==opening)return;const t=s.getVideoTracks()[0];t.addEventListener('ended',()=>{if(stream===s){stopCamera();setStatus('カメラが停止しました。再起動してください。',true);}});
 $('empty').hidden=true;$('preview').hidden=false;$('grid').hidden=false;$('tag').hidden=false;$('stop').hidden=false;$('shutter').disabled=false;$('flip').disabled=false;
 setStatus('ライブ映像 '+video.videoWidth+' × '+video.videoHeight);lastFrame=0;previewWidth=256;previewInterval=65;frameId=requestAnimationFrame(loop);
 }catch(e){if(ticket!==opening)return;stopCamera();setStatus(e.name==='NotAllowedError'?'カメラが許可されていません。Safariの設定やサイトのカメラ許可を確認してください。':'カメラを起動できません。Safariで直接開くか、写真取り込みをお試しください。',true);}
 finally{$('start').disabled=false;$('start').textContent='カメラを開く';}
}
function releaseURL(){if(currentURL){URL.revokeObjectURL(currentURL);currentURL=null;}}
function cancelReviewJob(){if(reviewWorker){reviewWorker.terminate();reviewWorker=null;}}
function reviewSize(){return source?source.width+' × '+source.height+' · '+(source.width*source.height/1e6).toFixed(1)+' MP':'';}
function paintReview(){
 if(!source||!reviewing)return;
 cancelReviewJob();
 const token=++renderToken,settings=opts(),selected=mode,input=source,quality=selected==='original'?.96:.93;
 const valid=()=>token===renderToken&&reviewing;
 blob=null;$('save').disabled=true;$('download').removeAttribute('href');$('download').style.pointerEvents='none';
 $('photoSize').textContent=reviewSize()+' · 現像中…';
 const done=b=>{if(!valid())return;if(!b){$('photoSize').textContent='画像処理に失敗しました。撮影に戻って再試行してください。';return;}releaseURL();blob=b;currentURL=URL.createObjectURL(b);$('review').src=currentURL;$('download').href=currentURL;$('download').download=filename();$('download').style.pointerEvents='auto';$('save').disabled=false;$('photoSize').textContent=reviewSize();};
 // Older browsers can still render locally, allowing the pending state to paint first.
 const fallback=()=>{requestAnimationFrame(()=>setTimeout(()=>{if(!valid())return;const output=canvas(input.width,input.height);try{output.getContext('2d',{willReadFrequently:true}).drawImage(input,0,0);process(output,settings,selected);output.toBlob(b=>{output.width=1;output.height=1;done(b);},'image/jpeg',quality);}catch(e){output.width=1;output.height=1;done(null);}},0));};
 // A dedicated worker keeps full-resolution processing and JPEG encoding off the UI thread.
 if(typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||typeof createImageBitmap!=='function'){fallback();return;}
 let worker;try{worker=new Worker('develop-worker.js?v=2');reviewWorker=worker;}catch(e){fallback();return;}
 const cleanup=()=>{worker.terminate();if(reviewWorker===worker)reviewWorker=null;};
 let settled=false;
 const failed=()=>{if(settled)return;settled=true;cleanup();if(valid())fallback();};
 worker.onerror=failed;worker.onmessageerror=failed;
 worker.onmessage=e=>{if(settled)return;if(e.data?.error||!e.data?.blob){failed();return;}settled=true;cleanup();done(e.data.blob);};
 createImageBitmap(input).then(bitmap=>{
  if(!valid()||settled||reviewWorker!==worker){bitmap.close();return;}
  try{worker.postMessage({bitmap,settings,selected,quality},[bitmap]);}catch(e){bitmap.close();failed();}
 }).catch(failed);
}
function filename(){return 'Pocket_'+(mode)+'_'+new Date().toISOString().replace(/[:.]/g,'-')+'.jpg';}
function showReview(c){releaseURL();$('review').removeAttribute('src');source=c;reviewing=true;cancelAnimationFrame(frameId);stopCamera();$('empty').hidden=true;$('tag').hidden=false;$('preview').hidden=true;$('grid').hidden=true;$('review').hidden=false;$('liveControls').hidden=true;$('reviewControls').hidden=false;setAspect(c.height>c.width);$('photoSize').textContent=reviewSize();try{const scale=Math.min(1,360/Math.max(c.width,c.height)),quick=canvas(Math.max(1,Math.round(c.width*scale)),Math.max(1,Math.round(c.height*scale)));quick.getContext('2d',{willReadFrequently:true}).drawImage(c,0,0,quick.width,quick.height);process(quick,opts(),mode,true);$('review').src=quick.toDataURL('image/jpeg',.8);quick.width=1;quick.height=1;}catch(e){}paintReview();}
function take(){if(!stream||busy||video.readyState<2)return;busy=true;try{const c=canvas(1,1);crop(c,video,video.videoWidth,video.videoHeight,portrait(),facing==='user');$('flash').classList.add('active');setTimeout(()=>$('flash').classList.remove('active'),90);showReview(c);}finally{busy=false;}}
function closeReview(restart){renderToken++;cancelReviewJob();clearTimeout(reviewTimer);reviewing=false;releaseURL();blob=null;if(source){source.width=1;source.height=1;source=null;}$('review').removeAttribute('src');$('review').hidden=true;$('reviewControls').hidden=true;$('liveControls').hidden=false;$('empty').hidden=false;$('tag').hidden=true;setStatus('カメラ未起動');if(restart)startCamera();}
async function loadFile(file){if(!file)return;setStatus('写真を読み込んでいます');let url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;});const w=img.naturalWidth,h=img.naturalHeight,scale=Math.min(1,3264/Math.max(w,h),2448/Math.min(w,h));const c=canvas(Math.max(1,Math.round(w*scale)),Math.max(1,Math.round(h*scale)));c.getContext('2d').drawImage(img,0,0,c.width,c.height);showReview(c);}catch(e){setStatus('画像を開けませんでした。JPEGなどの対応画像を選んでください。',true);}finally{URL.revokeObjectURL(url);$('file').value='';$('cameraFile').value='';}}
function loadPreset(){for(const k of keys){$(k).value=presets[settingsMode][k];$(k+'Value').textContent=$(k).value+'%';}}
function changeMode(next){if(next!=='original'){settingsMode=next;loadPreset();}mode=next;displayMode();if(reviewing){clearTimeout(reviewTimer);paintReview();}}
function sliderUpdate(){for(const name of keys){$(name+'Value').textContent=$(name).value+'%';presets[settingsMode][name]=+$(name).value;}if(reviewing){renderToken++;cancelReviewJob();blob=null;$('save').disabled=true;$('download').removeAttribute('href');$('download').style.pointerEvents='none';clearTimeout(reviewTimer);reviewTimer=setTimeout(paintReview,280);}}
$('start').onclick=startCamera;$('stop').onclick=stopCamera;$('flip').onclick=()=>{facing=facing==='environment'?'user':'environment';startCamera();};$('shutter').onclick=take;for(const m of Object.keys(labels))$(m).onclick=()=>changeMode(m);$('original').onclick=()=>changeMode(mode==='original'?settingsMode:'original');$('dateOn').onchange=()=>{displayMode();sliderUpdate();};$('date').onchange=sliderUpdate;
$('import').onclick=()=>$('file').click();$('still').onclick=()=>$('cameraFile').click();for(const name of ['file','cameraFile'])$(name).onchange=e=>loadFile(e.target.files[0]);
$('retake').onclick=()=>closeReview(true);$('discard').onclick=()=>closeReview(false);
for(const name of keys)$(name).oninput=sliderUpdate;$('reset').onclick=()=>{presets[settingsMode]={...defaults[settingsMode]};loadPreset();sliderUpdate();};
$('save').onclick=async()=>{if(!blob)return;const file=new File([blob],filename(),{type:'image/jpeg'});try{if(navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file]});}else{$('download').click();}}catch(e){if(e.name!=='AbortError')$('download').click();}};
window.addEventListener('pagehide',()=>{stopCamera();cancelReviewJob();});window.addEventListener('pageshow',e=>{if(e.persisted&&reviewing&&!blob)paintReview();});$('date').value=localDate();loadPreset();displayMode();setAspect(portrait());
