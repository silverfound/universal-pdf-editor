(() => {
'use strict';
const $=id=>document.getElementById(id);
const stage=$('pageStage'), scroll=$('pageScroll'), input=$('pdfInput');
const tool=$('imageReplaceBtn'), controls=$('imageReplaceControls');
if(!stage||!tool||!controls||!window.PDFLib)return;
const state={active:false,drawing:false,start:null,rect:null,page:1,items:[],undo:[],redo:[],layer:null,preview:null,sourceMode:'direct'};
const clone=a=>JSON.parse(JSON.stringify(a));
function pageNumber(){const m=($('pageLabel').textContent||'Page 1').match(/Page\s+(\d+)/i);return m?+m[1]:1;}
function saveUndo(){state.undo.push(clone(state.items));if(state.undo.length>60)state.undo.shift();state.redo=[];historyButtons();}
function historyButtons(){const u=$('imageUndo'),r=$('imageRedo');if(u)u.disabled=!state.undo.length;if(r)r.disabled=!state.redo.length;}
function stageRect(){return stage.getBoundingClientRect();}
function ensureLayers(){
 if(!state.layer){state.layer=document.createElement('div');state.layer.className='image-replace-layer';stage.appendChild(state.layer);}
 if(!state.preview){state.preview=document.createElement('div');state.preview.className='image-replace-preview';stage.appendChild(state.preview);}
}
function setActive(on){
 state.active=!!on;tool.classList.toggle('image-replace-btn-active',state.active);tool.setAttribute('aria-pressed',String(state.active));
 ensureLayers();state.layer.classList.toggle('active',state.active);state.layer.style.pointerEvents=state.active?'auto':'none';
 if(state.active&&$('boxSelectBtn')?.classList.contains('active'))$('boxSelectBtn').click();
 if(state.active){state.page=pageNumber();$('hint').textContent='PDF par QR code, barcode ya picture ke gird ungli se rectangle draw karein.';}
 else{$('hint').textContent='Image replacement mode band hai. Text Box Select apne alag tool se use karein.';state.drawing=false;state.start=null;state.layer.innerHTML='';}
}
function visibleItems(){return state.items.filter(x=>x.page===pageNumber());}
function renderPreview(){
 ensureLayers();state.preview.innerHTML='';
 for(const item of visibleItems()){
  const ratioX=stage.clientWidth/item.stageWidth,ratioY=stage.clientHeight/item.stageHeight;
  const box=document.createElement('div');box.className='image-replace-preview-item';
  box.style.left=(item.rect.left*ratioX)+'px';box.style.top=(item.rect.top*ratioY)+'px';
  box.style.width=(item.rect.width*ratioX)+'px';box.style.height=(item.rect.height*ratioY)+'px';
  const img=document.createElement('img');img.src=item.data;img.alt='Replacement image';box.appendChild(img);
  state.preview.appendChild(box);
 }
}
function showRect(){
 state.layer.innerHTML='';if(!state.rect)return;
 const d=document.createElement('div');d.className='image-replace-rect';
 Object.assign(d.style,{left:state.rect.left+'px',top:state.rect.top+'px',width:state.rect.width+'px',height:state.rect.height+'px'});
 state.layer.appendChild(d);
}
function startDraw(e){
 if(!state.active)return;
 if(e.target.closest('#imageReplaceControls'))return;
 const r=stageRect(),x=Math.max(0,Math.min(r.width,e.clientX-r.left)),y=Math.max(0,Math.min(r.height,e.clientY-r.top));
 state.drawing=true;state.start={x,y};state.rect={left:x,top:y,width:0,height:0};state.layer.setPointerCapture?.(e.pointerId);showRect();e.preventDefault();
}
function moveDraw(e){
 if(!state.drawing||!state.start)return;
 const r=stageRect(),x=Math.max(0,Math.min(r.width,e.clientX-r.left)),y=Math.max(0,Math.min(r.height,e.clientY-r.top));
 state.rect={left:Math.min(x,state.start.x),top:Math.min(y,state.start.y),width:Math.abs(x-state.start.x),height:Math.abs(y-state.start.y)};
 showRect();
}
function endDraw(){
 if(!state.drawing)return;state.drawing=false;
 if(!state.rect||state.rect.width<12||state.rect.height<12){state.rect=null;state.layer.innerHTML='';$('hint').textContent='Rectangle thora bara draw karein; phir Replace dabayein.';return;}
 controls.classList.remove('hidden');$('hint').textContent='Selection ready. Position/size adjust karein aur Replace dabakar gallery se image choose karein.';
}
state.layer?.addEventListener('pointerdown',startDraw);
ensureLayers();
state.layer.addEventListener('pointerdown',startDraw);
state.layer.addEventListener('pointermove',moveDraw);
state.layer.addEventListener('pointerup',endDraw);
state.layer.addEventListener('pointercancel',endDraw);
tool.addEventListener('click',()=>setActive(!state.active));
$('chooseReplacementImage').addEventListener('click',()=>{if(!state.rect){$('hint').textContent='Pehle PDF par rectangle draw karein.';return;}state.sourceMode='direct';$('replacementImageInput').click();});
async function addReplacementFile(file,dataOverride=null,mimeOverride=null,nameOverride=null){
 if(!file||!state.rect)return;
 if(!dataOverride&&!/^image\/(png|jpeg|webp)$/.test(file.type)){alert('Please choose a PNG, JPG or WebP image.');return;}
 const data=dataOverride||await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
 openReplacementAdjuster({file,data:String(data),mime:mimeOverride||file.type,name:nameOverride||file.name});
}
function openReplacementAdjuster(payload){
 const modal=document.createElement('div');
 modal.className='replacement-adjust-modal';
 modal.innerHTML='<div class="replacement-adjust-dialog" role="dialog" aria-modal="true" aria-label="Adjust replacement preview"><div class="replacement-adjust-head"><strong>Gallery replacement preview</strong><button type="button" data-adjust-cancel aria-label="Close">×</button></div><p>Photo, QR code ya barcode ko PDF mein apply karne se pehle position aur size adjust karein.</p><div class="replacement-adjust-frame"><div class="replacement-adjust-viewport"><img alt="Replacement preview" draggable="false"></div></div><div class="replacement-adjust-zoom"><button type="button" data-adjust-zoom="out">− Zoom</button><button type="button" data-adjust-zoom="in">+ Zoom</button><span data-adjust-zoom-label>100%</span></div><div class="replacement-adjust-tools"><section><strong>Position</strong><div class="replacement-adjust-arrows"><button type="button" data-adjust-move="up">↑</button><button type="button" data-adjust-move="left">←</button><button type="button" data-adjust-move="down">↓</button><button type="button" data-adjust-move="right">→</button></div><div class="replacement-adjust-steps"><button type="button" data-adjust-step="1" class="active">Fine 1px</button><button type="button" data-adjust-step="5">5px</button><button type="button" data-adjust-step="12">12px</button></div></section><section><strong>Size</strong><div class="replacement-adjust-size"><button type="button" data-adjust-size="width-down">W−</button><button type="button" data-adjust-size="width-up">W+</button><button type="button" data-adjust-size="height-down">H−</button><button type="button" data-adjust-size="height-up">H+</button></div><button type="button" class="replacement-adjust-reset" data-adjust-reset>Reset position & size</button></section></div><div class="replacement-adjust-actions"><button type="button" data-adjust-cancel>Cancel</button><button type="button" data-adjust-apply>Apply & Replace</button></div></div>';
 const style=document.createElement('style');
 style.textContent='.replacement-adjust-modal{position:fixed;inset:0;z-index:10000;background:#101827dd;display:grid;place-items:center;padding:8px}.replacement-adjust-dialog{width:min(620px,100%);max-height:98vh;overflow:auto;background:#fff;border-radius:14px;padding:12px;display:grid;gap:9px;color:#152238}.replacement-adjust-head{display:flex;align-items:center;justify-content:space-between}.replacement-adjust-head button{font-size:24px;border:0;border-radius:8px;width:36px;height:36px;background:#edf1f7}.replacement-adjust-dialog p{margin:0;color:#68758a;font-size:12px}.replacement-adjust-frame{display:grid;place-items:center;background:#e8edf5;border:1px dashed #98a6ba;border-radius:10px;padding:10px}.replacement-adjust-viewport{position:relative;width:min(100%,360px);height:220px;overflow:hidden;background:linear-gradient(45deg,#f3f5f8 25%,#fff 25%,#fff 50%,#f3f5f8 50%,#f3f5f8 75%,#fff 75%);background-size:16px 16px;border:2px solid #087e62;border-radius:4px;touch-action:none}.replacement-adjust-viewport img{position:absolute;max-width:none;max-height:none;user-select:none;pointer-events:none}.replacement-adjust-zoom,.replacement-adjust-actions,.replacement-adjust-steps,.replacement-adjust-size{display:flex;align-items:center;justify-content:center;gap:7px;flex-wrap:wrap}.replacement-adjust-zoom button,.replacement-adjust-actions button,.replacement-adjust-steps button,.replacement-adjust-size button,.replacement-adjust-arrows button,.replacement-adjust-reset{border:1px solid #cbd5e2;border-radius:8px;padding:8px 11px;background:#edf1f7;font-weight:700;color:#152238}.replacement-adjust-zoom span{min-width:44px;text-align:center;font-size:12px}.replacement-adjust-tools{display:grid;grid-template-columns:1fr 1fr;gap:9px}.replacement-adjust-tools section{border:1px solid #dce3ed;border-radius:9px;padding:8px;display:grid;gap:7px}.replacement-adjust-tools strong{font-size:12px}.replacement-adjust-arrows{display:grid;grid-template-columns:repeat(3,38px);grid-template-rows:repeat(2,34px);gap:4px;justify-content:center}.replacement-adjust-arrows button{padding:3px}.replacement-adjust-arrows [data-adjust-move=up]{grid-column:2}.replacement-adjust-arrows [data-adjust-move=left]{grid-column:1;grid-row:2}.replacement-adjust-arrows [data-adjust-move=down]{grid-column:2;grid-row:2}.replacement-adjust-arrows [data-adjust-move=right]{grid-column:3;grid-row:2}.replacement-adjust-steps button{font-size:11px;padding:6px}.replacement-adjust-steps button.active{background:#087e62;color:#fff;border-color:#087e62}.replacement-adjust-size{display:grid;grid-template-columns:repeat(2,1fr)}.replacement-adjust-size button{padding:8px 4px}.replacement-adjust-reset{font-size:11px}.replacement-adjust-actions{justify-content:flex-end}.replacement-adjust-actions [data-adjust-apply]{background:#087e62;color:#fff;border-color:#087e62}@media(max-width:420px){.replacement-adjust-dialog{padding:9px}.replacement-adjust-viewport{height:190px}.replacement-adjust-tools{gap:6px}.replacement-adjust-tools section{padding:6px}.replacement-adjust-steps{gap:3px}.replacement-adjust-steps button{padding:5px 4px}}';
 document.head.appendChild(style);document.body.appendChild(modal);
 const img=modal.querySelector('img'),viewport=modal.querySelector('.replacement-adjust-viewport'),zoomLabel=modal.querySelector('[data-adjust-zoom-label]');
 const targetRatio=state.rect.width/state.rect.height;let viewW=Math.min(360,220*targetRatio),viewH=viewW/targetRatio;if(viewH>220){viewH=220;viewW=viewH*targetRatio;}viewport.style.width=viewW+'px';viewport.style.height=viewH+'px';
 let baseW=0,baseH=0,left=0,top=0,scaleX=1,scaleY=1,step=1,ready=false;
 const close=()=>{modal.remove();style.remove();};
 const paint=()=>{
  if(!ready)return;
  const w=baseW*scaleX,h=baseH*scaleY;
  img.style.width=w+'px';img.style.height=h+'px';img.style.left=(left+(viewW-w)/2)+'px';img.style.top=(top+(viewH-h)/2)+'px';
  zoomLabel.textContent=Math.round(((scaleX+scaleY)/2)*100)+'%';
 };
 const reset=()=>{
  const fit=Math.min(viewW/img.naturalWidth,viewH/img.naturalHeight);
  baseW=img.naturalWidth*fit;baseH=img.naturalHeight*fit;
  left=0;top=0;scaleX=1;scaleY=1;ready=true;paint();
 };
 img.onload=reset;img.src=payload.data;
 modal.querySelectorAll('[data-adjust-cancel]').forEach(b=>b.addEventListener('click',close));
 modal.querySelectorAll('[data-adjust-step]').forEach(b=>b.addEventListener('click',()=>{step=Number(b.dataset.adjustStep);modal.querySelectorAll('[data-adjust-step]').forEach(x=>x.classList.toggle('active',x===b));}));
 modal.querySelectorAll('[data-adjust-move]').forEach(b=>b.addEventListener('click',()=>{if(!ready)return;const d=b.dataset.adjustMove;if(d==='up')top-=step;if(d==='down')top+=step;if(d==='left')left-=step;if(d==='right')left+=step;paint();}));
 modal.querySelectorAll('[data-adjust-zoom]').forEach(b=>b.addEventListener('click',()=>{if(!ready)return;const f=b.dataset.adjustZoom==='in'?1.08:.92;scaleX=Math.max(.2,Math.min(5,scaleX*f));scaleY=Math.max(.2,Math.min(5,scaleY*f));paint();}));
 modal.querySelectorAll('[data-adjust-size]').forEach(b=>b.addEventListener('click',()=>{if(!ready)return;const d=b.dataset.adjustSize,f=d.endsWith('up')?1.06:.94;if(d.startsWith('width'))scaleX=Math.max(.2,Math.min(5,scaleX*f));else scaleY=Math.max(.2,Math.min(5,scaleY*f));paint();}));
 modal.querySelector('[data-adjust-reset]').addEventListener('click',reset);
 modal.querySelector('[data-adjust-apply]').addEventListener('click',()=>{
  if(!ready||!state.rect){close();return;}
  const ratio=Math.max(2,Math.min(5,Math.ceil(Math.max(state.rect.width,state.rect.height)/Math.max(1,Math.min(viewW,viewH))*3)));
  const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(viewW*ratio));canvas.height=Math.max(1,Math.round(viewH*ratio));
  const ctx=canvas.getContext('2d'),w=baseW*scaleX,h=baseH*scaleY,x=left+(viewW-w)/2,y=top+(viewH-h)/2;
  ctx.drawImage(img,x*ratio,y*ratio,w*ratio,h*ratio);
  const output=canvas.toDataURL('image/png');close();
  saveUndo();state.items.push({page:pageNumber(),rect:{...state.rect},stageWidth:stage.clientWidth,stageHeight:stage.clientHeight,data:output,mime:'image/png',name:payload.name});
  state.rect=null;state.layer.innerHTML='';controls.classList.add('hidden');renderPreview();
  $('hint').textContent='Replacement preview approve ho gayi. PDF par result check karein; final PDF Save PDF se export hogi.';
 });
}

function openCardCrop(file){
 const url=URL.createObjectURL(file),modal=document.createElement('div');
 modal.className='card-crop-modal';
 modal.innerHTML='<div class="card-crop-dialog" role="dialog" aria-modal="true" aria-label="Crop portrait from card"><div class="card-crop-head"><strong>Card se portrait crop karein</strong><button type="button" data-crop-cancel aria-label="Close">×</button></div><p>Photo ko zoom karein, phir crop box ko buttons se exact set karein. Ungli se drag karna optional hai.</p><div class="card-crop-zoom"><button type="button" data-zoom="out">− Zoom</button><button type="button" data-zoom="in">+ Zoom</button><span data-zoom-label>100%</span></div><div class="card-crop-viewport"><div class="card-crop-image-wrap"><img alt="Selected card" draggable="false"><div class="card-crop-selection"></div></div></div><div class="card-crop-tools"><div class="card-crop-tool-group"><strong>Move crop box</strong><div class="card-crop-grid"><button type="button" data-crop-move="up">↑</button><button type="button" data-crop-move="left">←</button><button type="button" data-crop-move="down">↓</button><button type="button" data-crop-move="right">→</button></div><div class="card-crop-step"><button type="button" data-step="1" class="active">Fine 1px</button><button type="button" data-step="5">5px</button><button type="button" data-step="12">12px</button></div></div><div class="card-crop-tool-group"><strong>Crop box size</strong><div class="card-crop-size"><button type="button" data-crop-size="width-down">W−</button><button type="button" data-crop-size="width-up">W+</button><button type="button" data-crop-size="height-down">H−</button><button type="button" data-crop-size="height-up">H+</button></div></div></div><div class="card-crop-actions"><button type="button" data-crop-cancel>Cancel</button><button type="button" data-crop-apply disabled>Use Photo & Replace</button></div></div>';
 const style=document.createElement('style');
 style.textContent='.card-crop-modal{position:fixed;inset:0;z-index:9999;background:#101827dd;display:grid;place-items:center;padding:8px}.card-crop-dialog{width:min(700px,100%);max-height:98vh;overflow:auto;background:#fff;border-radius:14px;padding:12px;display:grid;gap:9px;color:#152238}.card-crop-head{display:flex;justify-content:space-between;align-items:center}.card-crop-head button{font-size:24px;border:0;background:#edf1f7;border-radius:8px;width:36px;height:36px}.card-crop-dialog p{margin:0;color:#68758a;font-size:12px}.card-crop-zoom,.card-crop-actions,.card-crop-step,.card-crop-size{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.card-crop-zoom{justify-content:center}.card-crop-zoom button,.card-crop-actions button,.card-crop-step button,.card-crop-size button,.card-crop-grid button{border:1px solid #cbd5e2;border-radius:8px;padding:8px 11px;background:#edf1f7;font-weight:700;color:#152238}.card-crop-zoom span{font-size:12px;min-width:42px;text-align:center}.card-crop-viewport{max-height:44vh;min-height:180px;overflow:auto;display:block;background:#e8edf5;border-radius:9px;padding:8px;touch-action:pan-x pan-y}.card-crop-image-wrap{position:relative;display:inline-block;line-height:0;touch-action:none;user-select:none}.card-crop-image-wrap img{display:block;width:auto;height:auto;max-width:none;max-height:none;pointer-events:none}.card-crop-selection{position:absolute;display:none;border:2px solid #00a884;background:#00a88422;box-shadow:0 0 0 9999px #10182744;pointer-events:none}.card-crop-tools{display:grid;grid-template-columns:1fr 1fr;gap:10px}.card-crop-tool-group{border:1px solid #dce3ed;border-radius:9px;padding:8px;display:grid;gap:7px}.card-crop-tool-group strong{font-size:12px}.card-crop-grid{display:grid;grid-template-columns:repeat(3,38px);grid-template-rows:repeat(2,34px);gap:4px;justify-content:center}.card-crop-grid [data-crop-move=up]{grid-column:2}.card-crop-grid [data-crop-move=left]{grid-column:1;grid-row:2}.card-crop-grid [data-crop-move=down]{grid-column:2;grid-row:2}.card-crop-grid [data-crop-move=right]{grid-column:3;grid-row:2}.card-crop-grid button{padding:3px}.card-crop-step{justify-content:center}.card-crop-step button{font-size:11px;padding:6px}.card-crop-step button.active{background:#087e62;color:#fff;border-color:#087e62}.card-crop-size{display:grid;grid-template-columns:repeat(2,1fr)}.card-crop-size button{padding:8px 4px}.card-crop-actions{justify-content:flex-end}.card-crop-actions [data-crop-apply]{background:#087e62;color:#fff;border-color:#087e62}.card-crop-actions [disabled]{opacity:.45}@media(max-width:420px){.card-crop-dialog{padding:9px}.card-crop-viewport{max-height:38vh}.card-crop-tools{gap:6px}.card-crop-tool-group{padding:6px}.card-crop-step{gap:3px}.card-crop-step button{padding:5px 4px}}';
 document.head.appendChild(style);document.body.appendChild(modal);
 const img=modal.querySelector('img'),wrap=modal.querySelector('.card-crop-image-wrap'),selection=modal.querySelector('.card-crop-selection'),apply=modal.querySelector('[data-crop-apply]'),viewport=modal.querySelector('.card-crop-viewport'),zoomLabel=modal.querySelector('[data-zoom-label]');
 let crop=null,start=null,step=1,zoom=1,baseWidth=0;
 const close=()=>{URL.revokeObjectURL(url);modal.remove();style.remove();};
 modal.querySelectorAll('[data-crop-cancel]').forEach(b=>b.addEventListener('click',close));
 const paint=()=>{if(!crop)return;Object.assign(selection.style,{display:'block',left:crop.left+'px',top:crop.top+'px',width:crop.width+'px',height:crop.height+'px'});apply.disabled=crop.width<4||crop.height<4;};
 const clamp=()=>{if(!crop)return;crop.width=Math.max(4,Math.min(img.clientWidth-crop.left,crop.width));crop.height=Math.max(4,Math.min(img.clientHeight-crop.top,crop.height));crop.left=Math.max(0,Math.min(img.clientWidth-crop.width,crop.left));crop.top=Math.max(0,Math.min(img.clientHeight-crop.height,crop.top));paint();};
 const setZoom=z=>{const old=zoom;zoom=Math.max(0.5,Math.min(4,z));const oldW=img.clientWidth||baseWidth;const oldH=img.clientHeight||img.naturalHeight;const oldCrop=crop?{...crop}:null;img.style.width=(baseWidth*zoom)+'px';const sx=img.clientWidth/oldW,sy=img.clientHeight/oldH;if(oldCrop)crop={left:oldCrop.left*sx,top:oldCrop.top*sy,width:oldCrop.width*sx,height:oldCrop.height*sy};zoomLabel.textContent=Math.round(zoom*100)+'%';clamp();};
 img.onload=()=>{baseWidth=Math.min(img.naturalWidth,Math.max(260,Math.min(560,window.innerWidth-48)));img.style.width=baseWidth+'px';zoom=1;zoomLabel.textContent='100%';crop={left:img.clientWidth*.35,top:img.clientHeight*.25,width:img.clientWidth*.3,height:img.clientHeight*.45};paint();};
 img.src=url;
 const point=e=>{const r=img.getBoundingClientRect();return{x:Math.max(0,Math.min(img.clientWidth,e.clientX-r.left)),y:Math.max(0,Math.min(img.clientHeight,e.clientY-r.top))};};
 wrap.addEventListener('pointerdown',e=>{const p=point(e);start=p;crop={left:p.x,top:p.y,width:0,height:0};wrap.setPointerCapture(e.pointerId);selection.style.display='block';});
 wrap.addEventListener('pointermove',e=>{if(!start)return;const p=point(e);crop={left:Math.min(start.x,p.x),top:Math.min(start.y,p.y),width:Math.abs(p.x-start.x),height:Math.abs(p.y-start.y)};paint();});
 const finish=()=>{start=null;};wrap.addEventListener('pointerup',finish);wrap.addEventListener('pointercancel',finish);
 modal.querySelectorAll('[data-zoom]').forEach(b=>b.addEventListener('click',()=>setZoom(zoom+(b.dataset.zoom==='in'?.25:-.25))));
 modal.querySelectorAll('[data-step]').forEach(b=>b.addEventListener('click',()=>{step=Number(b.dataset.step);modal.querySelectorAll('[data-step]').forEach(x=>x.classList.toggle('active',x===b));}));
 modal.querySelectorAll('[data-crop-move]').forEach(b=>b.addEventListener('click',()=>{if(!crop)return;const d=b.dataset.cropMove;if(d==='up')crop.top-=step;if(d==='down')crop.top+=step;if(d==='left')crop.left-=step;if(d==='right')crop.left+=step;clamp();}));
 modal.querySelectorAll('[data-crop-size]').forEach(b=>b.addEventListener('click',()=>{if(!crop)return;const d=b.dataset.cropSize,delta=Math.max(1,step);if(d==='width-down')crop.width-=delta;if(d==='width-up')crop.width+=delta;if(d==='height-down')crop.height-=delta;if(d==='height-up')crop.height+=delta;clamp();}));
 apply.addEventListener('click',async()=>{
  if(!crop||crop.width<4||crop.height<4)return;
  const scaleX=img.naturalWidth/img.clientWidth,scaleY=img.naturalHeight/img.clientHeight;
  const sx=Math.max(0,Math.round(crop.left*scaleX)),sy=Math.max(0,Math.round(crop.top*scaleY)),sw=Math.min(img.naturalWidth-sx,Math.max(1,Math.round(crop.width*scaleX))),sh=Math.min(img.naturalHeight-sy,Math.max(1,Math.round(crop.height*scaleY)));
  const canvas=document.createElement('canvas');canvas.width=sw;canvas.height=sh;canvas.getContext('2d').drawImage(img,sx,sy,sw,sh,0,0,sw,sh);
  const cropped=canvas.toDataURL('image/png');close();
  await addReplacementFile(file,cropped,'image/png',file.name+' (portrait crop)');
  $('hint').textContent='Card ka portrait PDF ki pehle se selected photo ki jagah lag gaya. Preview check karein.';
 });
}
$('replacementImageInput').addEventListener('change',async e=>{
 const file=e.target.files&&e.target.files[0];if(!file)return;
 if(state.sourceMode==='card'){state.sourceMode='direct';if(!/^image\/(png|jpeg|webp)$/.test(file.type)){alert('Please choose a PNG, JPG or WebP card image.');e.target.value='';return;}openCardCrop(file);}
 else await addReplacementFile(file);
 e.target.value='';
});
$('cropCardImage').addEventListener('click',()=>{if(!state.rect){$('hint').textContent='Pehle PDF par rectangle draw karein.';return;}state.sourceMode='card';$('replacementImageInput').click();});
$('cancelImageSelection').addEventListener('click',()=>{state.rect=null;state.layer.innerHTML='';controls.classList.add('hidden');});
controls.addEventListener('click',e=>{
 const move=e.target.closest('[data-image-move]'),size=e.target.closest('[data-image-size]');if(!state.rect)return;
 if(move){const d=move.dataset.imageMove,step=e.shiftKey?16:5;if(d==='up')state.rect.top=Math.max(0,state.rect.top-step);if(d==='down')state.rect.top=Math.min(stage.clientHeight-state.rect.height,state.rect.top+step);if(d==='left')state.rect.left=Math.max(0,state.rect.left-step);if(d==='right')state.rect.left=Math.min(stage.clientWidth-state.rect.width,state.rect.left+step);}
 if(size){const factor=size.dataset.imageSize==='larger'?1.08:.92,cx=state.rect.left+state.rect.width/2,cy=state.rect.top+state.rect.height/2;state.rect.width=Math.max(14,Math.min(stage.clientWidth,state.rect.width*factor));state.rect.height=Math.max(14,Math.min(stage.clientHeight,state.rect.height*factor));state.rect.left=Math.max(0,Math.min(stage.clientWidth-state.rect.width,cx-state.rect.width/2));state.rect.top=Math.max(0,Math.min(stage.clientHeight-state.rect.height,cy-state.rect.height/2));}
 const dimension=e.target.closest('[data-image-width], [data-image-height]');
 if(dimension){
  const axis=dimension.hasAttribute('data-image-width')?'width':'height';
  const direction=dimension.dataset.imageWidth||dimension.dataset.imageHeight;
  const delta=Math.max(4,Math.round((axis==='width'?state.rect.width:state.rect.height)*0.08));
  const limit=axis==='width'?stage.clientWidth:stage.clientHeight;
  const next=Math.max(14,Math.min(limit,state.rect[axis]+(direction==='increase'?delta:-delta)));
  const change=next-state.rect[axis],center=state.rect[axis]/2;
  state.rect[axis]=next;
  if(axis==='width')state.rect.left=Math.max(0,Math.min(stage.clientWidth-next,state.rect.left-change/2));
  else state.rect.top=Math.max(0,Math.min(stage.clientHeight-next,state.rect.top-change/2));
 }
 showRect();
});
function undo(){if(!state.undo.length)return;state.redo.push(clone(state.items));state.items=state.undo.pop();historyButtons();renderPreview();}
function redo(){if(!state.redo.length)return;state.undo.push(clone(state.items));state.items=state.redo.pop();historyButtons();renderPreview();}
const undoBtn=$('imageUndo'),redoBtn=$('imageRedo');
if(undoBtn)undoBtn.addEventListener('click',undo);if(redoBtn)redoBtn.addEventListener('click',redo);
const observer=new MutationObserver(()=>{const p=pageNumber();if(p!==state.page){state.page=p;state.rect=null;state.layer.innerHTML='';controls.classList.add('hidden');}renderPreview();});
observer.observe($('pageLabel'),{childList:true,subtree:true,characterData:true});
if(window.ResizeObserver)new ResizeObserver(renderPreview).observe(stage);
input.addEventListener('change',()=>{state.items=[];state.undo=[];state.redo=[];state.rect=null;state.page=1;controls.classList.add('hidden');renderPreview();historyButtons();});
/* Export hook: adds only queued image replacements immediately before the existing PDF save.
   The text editor/export implementation in app.js is not modified. */
const proto=PDFLib.PDFDocument.prototype,originalSave=proto.save;
proto.save=async function(...args){
 const pages=this.getPages();
 for(const item of state.items){
  const page=pages[item.page-1];if(!page)continue;
  const sx=page.getWidth()/item.stageWidth,sy=page.getHeight()/item.stageHeight;
  const x=item.rect.left*sx,y=page.getHeight()-(item.rect.top+item.rect.height)*sy,w=item.rect.width*sx,h=item.rect.height*sy;
  page.drawRectangle({x,y,width:w,height:h,color:PDFLib.rgb(1,1,1),borderWidth:0});
  try{
   const comma=item.data.indexOf(','),raw=atob(item.data.slice(comma+1)),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   let image;if(item.mime==='image/png')image=await this.embedPng(bytes);else if(item.mime==='image/jpeg')image=await this.embedJpg(bytes);else{
    const bitmap=await createImageBitmap(new Blob([bytes],{type:item.mime})),canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;canvas.getContext('2d').drawImage(bitmap,0,0);const png=await new Promise(res=>canvas.toBlob(res,'image/png'));image=await this.embedPng(new Uint8Array(await png.arrayBuffer()));bitmap.close();
   }
   const ratio=Math.min(w/image.width,h/image.height),dw=image.width*ratio,dh=image.height*ratio;
   page.drawImage(image,{x:x+(w-dw)/2,y:y+(h-dh)/2,width:dw,height:dh});
  }catch(err){console.error('Image replacement export failed',err);throw err;}
 }
 return originalSave.apply(this,args);
};
})();