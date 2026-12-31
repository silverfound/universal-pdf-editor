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
 const mime=mimeOverride||file.type;
 saveUndo();state.items.push({page:pageNumber(),rect:{...state.rect},stageWidth:stage.clientWidth,stageHeight:stage.clientHeight,data:String(data),mime,name:nameOverride||file.name});
 state.rect=null;state.layer.innerHTML='';controls.classList.add('hidden');renderPreview();
 $('hint').textContent='Image replacement isi PDF par apply ho gayi. Mazeed items replace karein; akhir mein Save PDF dabayein.';
}
function openCardCrop(file){
 const url=URL.createObjectURL(file),modal=document.createElement('div');
 modal.className='card-crop-modal';
 modal.innerHTML='<div class="card-crop-dialog" role="dialog" aria-modal="true" aria-label="Crop portrait from card"><div class="card-crop-head"><strong>Card se portrait crop karein</strong><button type="button" data-crop-cancel aria-label="Close">×</button></div><p>Crop box ko card ki sirf portrait photo ke gird set karein.</p><div class="card-crop-viewport"><div class="card-crop-image-wrap"><img alt="Selected card" draggable="false"><div class="card-crop-selection"></div></div></div><div class="card-crop-actions"><button type="button" data-crop-cancel>Cancel</button><button type="button" data-crop-apply disabled>Use Photo & Replace</button></div></div>';
 const style=document.createElement('style');
 style.textContent='.card-crop-modal{position:fixed;inset:0;z-index:9999;background:#101827dd;display:grid;place-items:center;padding:12px}.card-crop-dialog{width:min(680px,100%);max-height:96vh;overflow:auto;background:#fff;border-radius:14px;padding:14px;display:grid;gap:10px;color:#152238}.card-crop-head{display:flex;justify-content:space-between;align-items:center}.card-crop-head button{font-size:24px;border:0;background:#edf1f7;border-radius:8px;width:36px;height:36px}.card-crop-dialog p{margin:0;color:#68758a;font-size:13px}.card-crop-viewport{max-height:66vh;overflow:auto;display:grid;place-items:center;background:#e8edf5;border-radius:9px;padding:8px;touch-action:pan-x pan-y}.card-crop-image-wrap{position:relative;display:inline-block;max-width:100%;line-height:0;touch-action:none;user-select:none}.card-crop-image-wrap img{display:block;max-width:min(88vw,640px);max-height:62vh;width:auto;height:auto;pointer-events:none}.card-crop-selection{position:absolute;display:none;border:2px solid #00a884;background:#00a88422;box-shadow:0 0 0 9999px #10182744;pointer-events:none}.card-crop-actions{display:flex;justify-content:flex-end;gap:8px}.card-crop-actions button{border:1px solid #cbd5e2;border-radius:9px;padding:10px 13px;background:#edf1f7;font-weight:700}.card-crop-actions [data-crop-apply]{background:#087e62;color:#fff;border-color:#087e62}.card-crop-actions [disabled]{opacity:.45}';
 document.head.appendChild(style);document.body.appendChild(modal);
 const img=modal.querySelector('img'),wrap=modal.querySelector('.card-crop-image-wrap'),selection=modal.querySelector('.card-crop-selection'),apply=modal.querySelector('[data-crop-apply]');
 let crop=null,start=null;
 const close=()=>{URL.revokeObjectURL(url);modal.remove();style.remove();};
 modal.querySelectorAll('[data-crop-cancel]').forEach(b=>b.addEventListener('click',close));
 img.onload=()=>{crop=null;selection.style.display='none';};
 img.src=url;
 const point=e=>{const r=img.getBoundingClientRect();return{x:Math.max(0,Math.min(r.width,e.clientX-r.left)),y:Math.max(0,Math.min(r.height,e.clientY-r.top))};};
 wrap.addEventListener('pointerdown',e=>{const p=point(e);start=p;crop={left:p.x,top:p.y,width:0,height:0};wrap.setPointerCapture(e.pointerId);selection.style.display='block';});
 wrap.addEventListener('pointermove',e=>{if(!start)return;const p=point(e);crop={left:Math.min(start.x,p.x),top:Math.min(start.y,p.y),width:Math.abs(p.x-start.x),height:Math.abs(p.y-start.y)};Object.assign(selection.style,{left:crop.left+'px',top:crop.top+'px',width:crop.width+'px',height:crop.height+'px'});apply.disabled=crop.width<8||crop.height<8;});
 const finish=()=>{start=null;};wrap.addEventListener('pointerup',finish);wrap.addEventListener('pointercancel',finish);
 apply.addEventListener('click',async()=>{
  if(!crop||crop.width<8||crop.height<8)return;
  const scaleX=img.naturalWidth/img.getBoundingClientRect().width,scaleY=img.naturalHeight/img.getBoundingClientRect().height;
  const sx=Math.round(crop.left*scaleX),sy=Math.round(crop.top*scaleY),sw=Math.max(1,Math.round(crop.width*scaleX)),sh=Math.max(1,Math.round(crop.height*scaleY));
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