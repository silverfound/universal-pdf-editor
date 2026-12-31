(() => {
const $=id=>document.getElementById(id),S={pdfDoc:null,pdfJsDoc:null,originalBytes:null,page:1,scale:1,fitToWidth:true,selection:null,replacements:[],undoStack:[],redoStack:[],fontName:null,textItems:[],textDivs:[],textStyles:null,fontAssets:{},activeLanguage:"en",selectedFont:null,numberStyle:"en",bold:false,italic:false,borderWidth:0,borderColor:"#111111"};
const pdfjs=window.pdfjsLib;if(!pdfjs||!window.PDFLib){$('hint').textContent='PDF libraries did not load. Check internet and reload.';return;}
pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
function hint(t){$('hint').textContent=t;}
function controls(){$('pageLabel').textContent='Page '+S.page+' / '+S.pdfJsDoc.numPages;$('prevPage').disabled=S.page<=1;$('nextPage').disabled=S.page>=S.pdfJsDoc.numPages;$('zoomLabel').textContent=Math.round(S.scale*80)+'%';}
$('pdfInput').onchange=async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;try{hint('Opening PDF locally…');const bytes=await f.arrayBuffer();const retainedUserFont=S.fontAssets.UserPDFFont;S.fontAssets={};if(retainedUserFont)S.fontAssets.UserPDFFont=retainedUserFont;S.originalBytes=bytes.slice(0);S.pdfJsDoc=await pdfjs.getDocument({data:bytes.slice(0),fontExtraProperties:true}).promise;S.pdfDoc=await PDFLib.PDFDocument.load(bytes.slice(0));S.replacements=[];S.undoStack=[];S.redoStack=[];S.page=1;$('welcome').classList.add('hidden');$('workspace').classList.remove('hidden');$('downloadBtn').disabled=false;await render();hint('Tap Box Select, tap near the text, adjust the box, then choose Select Text.');}catch(err){console.error(err);hint('Could not open this PDF. It may be protected or damaged.');}e.target.value='';};
async function render(){const p=await S.pdfJsDoc.getPage(S.page);if(S.fitToWidth){const base=p.getViewport({scale:1}),available=Math.max(240,$('pageScroll').clientWidth-32);S.scale=Math.min(1.25,available/base.width);}const v=p.getViewport({scale:S.scale}),c=$('pdfCanvas'),ctx=c.getContext('2d'),dpr=Math.min(devicePixelRatio||1,2);c.width=Math.floor(v.width*dpr);c.height=Math.floor(v.height*dpr);c.style.width=v.width+'px';c.style.height=v.height+'px';$('pageStage').style.width=v.width+'px';$('pageStage').style.height=v.height+'px';ctx.setTransform(dpr,0,0,dpr,0,0);await p.render({canvasContext:ctx,viewport:v}).promise;const layer=$('textLayer');layer.innerHTML='';layer.style.width=v.width+'px';layer.style.height=v.height+'px';const tc=await p.getTextContent();S.textItems=tc.items;S.textStyles=tc.styles;
 try{
  await p.getOperatorList();
  const fontIds=[...new Set([
   ...Object.keys(tc.styles||{}),
   ...(tc.items||[]).map(item=>item.fontName).filter(Boolean)
  ])];
  for(const key of fontIds){
   try{
    let fo=null;
    if(p.commonObjs){
     // PDF.js stores font objects under "font_<loadedName>", not the
     // bare text-content fontName. Try both IDs for PDF.js 3.x compatibility.
     for(const objectId of ['font_'+key,key]){
      try{fo=p.commonObjs.get(objectId);}catch(e){}
      if(fo)break;
      try{if(p.commonObjs.has&&p.commonObjs.has(objectId))fo=p.commonObjs.get(objectId);}catch(e){}
      if(fo)break;
     }
    }
    if(!fo)continue;
    const candidates=[
     fo.data,fo.fontData,fo.bytes,fo.file,
     fo.font&&fo.font.data,fo.data&&fo.data.data,
     fo.fontData&&fo.fontData.data
    ];
    let bytes=null;
    for(const raw of candidates){
     if(raw instanceof Uint8Array&&raw.length){bytes=new Uint8Array(raw);break;}
     if(raw instanceof ArrayBuffer&&raw.byteLength){bytes=new Uint8Array(raw.slice(0));break;}
     if(ArrayBuffer.isView(raw)&&raw.byteLength){bytes=new Uint8Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));break;}
    }
    const name=fo.name||fo.loadedName||fo.fallbackName||key;
    const cssName='PDFEmbedded_'+key.replace(/[^a-z0-9_-]/gi,'_');
    S.fontAssets[key]={name,cssName:null,source:bytes?'pdf-embedded':'pdf-font-object-no-data',fontType:fo.fallbackName?'fallback':(fo.type||''),mimetype:fo.mimetype||''};
    if(bytes){
     S.fontAssets[key].bytes=bytes;
     try{const face=new FontFace(cssName,bytes);await face.load();document.fonts.add(face);S.fontAssets[key].cssName=cssName;}catch(fontErr){console.warn('Extracted font bytes could not load as a browser font',key,fontErr);}
    }
   }catch(fontErr){console.warn('Could not inspect PDF font object',key,fontErr);}
  }
 }catch(fontExtractErr){console.warn('PDF font extraction unavailable on this page',fontExtractErr);}
 S.textDivs=[];await pdfjs.renderTextLayer({textContent:tc,container:layer,viewport:v,textDivs:S.textDivs}).promise;$('editOverlay').innerHTML='';renderPageEdits();controls();}
const FONT_CATALOG={en:["Arial","Roboto","Times New Roman","Courier New"],ar:["Droid Arabic Kufi","Noto Kufi Arabic","Noto Naskh Arabic","Amiri","Cairo","Tajawal","Almarai","IBM Plex Sans Arabic","Readex Pro"],ur:["Noto Nastaliq Urdu","Gulzar","Noto Naskh Arabic","Lateef","Amiri"]};
function languageForText(t){return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(t)?(/[\u0679\u0688\u0691\u06BA\u06BE\u06C1\u06D2\u06F0-\u06F9]/.test(t)?"ur":"ar"):"en";}
function matchLibraryFont(raw,lang){const n=String(raw||"").toLowerCase().replace(/[^a-z0-9]/g,"");const m=[["droidarabickufi","Droid Arabic Kufi"],["notokufiarabic","Noto Kufi Arabic"],["notonaskharabic","Noto Naskh Arabic"],["droidarabicnaskh","Noto Naskh Arabic"],["amiri","Amiri"],["cairo","Cairo"],["tajawal","Tajawal"],["almarai","Almarai"],["ibmplexsansarabic","IBM Plex Sans Arabic"],["readexpro","Readex Pro"],["notonastaliqurdu","Noto Nastaliq Urdu"],["gulzar","Gulzar"],["lateef","Lateef"]].find(x=>n.includes(x[0]));return m?m[1]:null;}
function populateFonts(lang,preferred){const s=$("fontFamilySelect");if(!s)return;s.innerHTML='<option value="">Detected font</option>';for(const f of FONT_CATALOG[lang]||FONT_CATALOG.en){const o=document.createElement("option");o.value=f;o.textContent=f;s.append(o);}if(preferred){if(![...s.options].some(o=>o.value===preferred)){const o=document.createElement("option");o.value=preferred;o.textContent=preferred+" (detected)";s.append(o);}s.value=preferred;}}
function updateInlineTypography(){const p=S.selection&&S.selection.properties,e=$("editOverlay").querySelector(".inline-pdf-editor");if(!p||!e)return;e.style.fontFamily='"'+(S.selectedFont||p.renderFamily||p.fontFamily||"sans-serif")+'"';e.style.fontWeight=S.bold?"700":(p.weight==="Bold"?"700":"400");e.style.fontStyle=S.italic?"italic":(p.style==="Italic"?"italic":"normal");e.style.webkitTextStroke=S.borderWidth+"px "+S.borderColor;fitTextToWidth(e,Math.max(1,(+$('fontSize').value||p.size)*S.scale),replacementAnchor(p.anchor,S.selection.text),S.selection.anchorX);}
function mapDigits(t,style){const ar="٠١٢٣٤٥٦٧٨٩",fa="۰۱۲۳۴۵۶۷۸۹";return t.replace(/[0-9٠-٩۰-۹]/g,c=>{let n=/[0-9]/.test(c)?+c:(ar.indexOf(c)>=0?ar.indexOf(c):fa.indexOf(c));return style==="ar"?ar[n]:style==="fa"?fa[n]:String(n);});}
document.querySelector(".language-options")?.addEventListener("click",e=>{const b=e.target.closest("[data-language]");if(!b)return;S.activeLanguage=b.dataset.language;populateFonts(S.activeLanguage,S.selectedFont);document.querySelector(".language-menu").open=false;});
$("fontFamilySelect")?.addEventListener("change",async e=>{S.selectedFont=e.target.value||null;if(S.selectedFont)try{await document.fonts.load('16px "'+S.selectedFont+'"');}catch(_){}updateInlineTypography();});
$("numberStyle")?.addEventListener("change",e=>{S.numberStyle=e.target.value;const ed=$("editOverlay").querySelector(".inline-pdf-editor");if(ed&&S.selection){const converted=mapDigits(S.selection.text,S.numberStyle);ed.textContent=converted;S.selection.text=converted;$("replacementText").value=converted;$("selectedPreview").textContent=converted;}});
$("boldBtn")?.addEventListener("click",()=>{S.bold=!S.bold;$("boldBtn").setAttribute("aria-pressed",String(S.bold));updateInlineTypography();});
$("italicBtn")?.addEventListener("click",()=>{S.italic=!S.italic;$("italicBtn").setAttribute("aria-pressed",String(S.italic));updateInlineTypography();});
$("textBorder")?.addEventListener("change",e=>{S.borderWidth=+e.target.value;updateInlineTypography();});
$("borderColor")?.addEventListener("input",e=>{S.borderColor=e.target.value;updateInlineTypography();});
$("fontSizeUp")?.addEventListener("click",()=>{$("fontSize").value=Math.min(200,(+$("fontSize").value||12)+1);$("fontSize").dispatchEvent(new Event("input"));});
$("fontSizeDown")?.addEventListener("click",()=>{$("fontSize").value=Math.max(1,(+$("fontSize").value||12)-1);$("fontSize").dispatchEvent(new Event("input"));});

function rangeRect(r){const a=Array.from(r.getClientRects()).filter(x=>x.width&&x.height);if(!a.length)return null;const b=$('pageStage').getBoundingClientRect(),l=Math.min(...a.map(x=>x.left)),t=Math.min(...a.map(x=>x.top)),rr=Math.max(...a.map(x=>x.right)),bb=Math.max(...a.map(x=>x.bottom));return{left:l-b.left,top:t-b.top,width:rr-l,height:bb-t};}
function detectColor(rect,background){try{const c=$('pdfCanvas'),ctx=c.getContext('2d'),dpr=c.width/c.clientWidth,x=Math.max(0,Math.floor(rect.left*dpr)),y=Math.max(0,Math.floor(rect.top*dpr)),w=Math.max(1,Math.min(c.width-x,Math.ceil(rect.width*dpr))),h=Math.max(1,Math.min(c.height-y,Math.ceil(rect.height*dpr))),data=ctx.getImageData(x,y,w,h).data,counts=new Map(),bg=(background||'#ffffff').slice(1),br=parseInt(bg.slice(0,2),16),bgc=parseInt(bg.slice(2,4),16),bb=parseInt(bg.slice(4,6),16);for(let i=0;i<data.length;i+=4){const r=data[i],g=data[i+1],b=data[i+2];if(Math.hypot(r-br,g-bgc,b-bb)<34)continue;if(r>247&&g>247&&b>247)continue;const key=[Math.round(r/8)*8,Math.round(g/8)*8,Math.round(b/8)*8].join(',');counts.set(key,(counts.get(key)||0)+1);}let best=null,n=0;for(const [k,v] of counts)if(v>n){best=k;n=v;}if(best){const [r,g,b]=best.split(',').map(v=>Math.max(0,Math.min(255,+v)));return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');}}catch(e){}return '#111111';}
function sampleBackground(rect){
 try{
  const c=$('pdfCanvas'),ctx=c.getContext('2d'),dpr=c.width/c.clientWidth;
  const x0=Math.max(0,Math.floor((rect.left-4)*dpr)),y0=Math.max(0,Math.floor((rect.top-4)*dpr));
  const x1=Math.min(c.width,Math.ceil((rect.left+rect.width+4)*dpr)),y1=Math.min(c.height,Math.ceil((rect.top+rect.height+4)*dpr));
  const data=ctx.getImageData(x0,y0,x1-x0,y1-y0).data,vals=[[],[],[]],w=x1-x0,h=y1-y0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   if(x>=4*dpr&&x<(w-4*dpr)&&y>=4*dpr&&y<(h-4*dpr))continue;
   const i=(y*w+x)*4;if(data[i+3]<220)continue;
   vals[0].push(data[i]);vals[1].push(data[i+1]);vals[2].push(data[i+2]);
  }
  const med=a=>{a.sort((x,y)=>x-y);return a[Math.floor(a.length/2)]||255;};
  return '#'+vals.map(v=>med(v).toString(16).padStart(2,'0')).join('');
 }catch(e){return '#ffffff';}
}
function localFontCandidates(names){
 const out=[];
 for(const raw of names.filter(Boolean)){
  const value=String(raw).replace(/["']/g,'').trim();
  if(!value)continue;
  const clean=value.replace(/^[A-Z]{6}\+/i,'').trim();
  const variants=[clean,clean.replace(/[-_]+/g,' '),clean.replace(/([a-z])([A-Z])/g,'$1 $2'),clean.replace(/([A-Z])([A-Z][a-z])/g,'$1 $2')];
  for(const v of variants){const n=v.replace(/\s+/g,' ').trim();if(n&&!out.some(x=>x.toLowerCase()===n.toLowerCase()))out.push(n);}
 }
 return out;
}
async function resolveLocalFont(names){
 for(const name of localFontCandidates(names)){
  const key='local_'+name.replace(/[^a-z0-9_-]/gi,'_');if(S.fontAssets[key]&&S.fontAssets[key].cssName)return key;
  try{
   const cssName='PDFLocal_'+key,safe=name.replace(/["\\]/g,'');
   const face=new FontFace(cssName,'local("'+safe+'")');
   await face.load();document.fonts.add(face);
   S.fontAssets[key]={name,cssName,source:'local'};return key;
  }catch(e){}
 }
 return null;
}
function cssFamily(p){
 const f=(p.fontFamily||'').replace(/["']/g,'').replace(/^[A-Z]{6}\\+/i,'').trim();
 const fallback=/mono|courier/i.test(f)?'monospace':(/serif|times|naskh|amiri|kufi/i.test(f)?'serif':'sans-serif');
 return f?'"'+f+'", '+fallback:fallback;
}
function fontStack(p){
 if(p.forceSingleFont&&p.renderFamily)return '"'+String(p.renderFamily).replace(/["']/g,'')+'", serif';
 const names=[];
 for(const n of [p.renderFamily,p.fallbackFamily])if(n&&!names.includes(n))names.push('"'+String(n).replace(/["']/g,'')+'"');
 names.push(cssFamily(p));
 return names.join(', ');
}
function renderPageEdits(){
 const layer=$('editOverlay');layer.innerHTML='';
 for(const it of S.replacements.filter(x=>x.page===S.page)){
  const ratio=S.scale/(it.scale||S.scale),r={left:it.rect.left*ratio,top:it.rect.top*ratio,width:it.rect.width*ratio,height:it.rect.height*ratio};
  const mask=document.createElement('div');mask.className='page-replacement-mask';
  mask.style.cssText='left:'+(r.left-1)+'px;top:'+(r.top-1)+'px;width:'+(r.width+2)+'px;height:'+(r.height+2)+'px;background:'+ (it.background||'#fff');
  const text=document.createElement('div');text.className='page-replacement-text';text.textContent=it.text;
  text.style.cssText='left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px;box-sizing:border-box;white-space:nowrap;overflow:visible;color:'+it.color+';font-family:'+fontStack(it)+';font-weight:'+(it.weight==='Bold'?'700':'400')+';font-style:'+(it.style==='Italic'?'italic':'normal')+';font-size:'+Math.max(6,it.fontSize*S.scale)+'px;line-height:1.05;direction:'+textDirection(it.text)+';unicode-bidi:plaintext;text-align:'+(fieldAnchor(replacementAnchor(it.anchor,it.text)))+';-webkit-text-stroke:'+(it.borderWidth||0)+'px '+(it.borderColor||it.color);
  layer.append(mask,text);
  const anchorX=(Number.isFinite(it.anchorX)?it.anchorX:(it.anchor==='right'?it.rect.left+it.rect.width:it.rect.left))*ratio;
  fitTextToWidth(text,Math.max(6,it.fontSize*S.scale),replacementAnchor(it.anchor,it.text),anchorX);
 }
}
function syncHistoryButtons(){
 const u=$('undoBtn'),r=$('redoBtn');if(u)u.disabled=!S.undoStack.length;if(r)r.disabled=!S.redoStack.length;
}
function saveHistory(){S.undoStack.push(JSON.stringify(S.replacements));if(S.undoStack.length>100)S.undoStack.shift();S.redoStack=[];syncHistoryButtons();}
function undoEdit(){if(!S.undoStack.length)return;S.redoStack.push(JSON.stringify(S.replacements));S.replacements=JSON.parse(S.undoStack.pop());renderPageEdits();syncHistoryButtons();hint('Last edit undone.');}
function redoEdit(){if(!S.redoStack.length)return;S.undoStack.push(JSON.stringify(S.replacements));S.replacements=JSON.parse(S.redoStack.pop());renderPageEdits();syncHistoryButtons();hint('Edit restored.');}
function beginInlineEdit(sel){
 const layer=$('editOverlay'),r=sel.rect,p=sel.properties,editor=document.createElement('div');
 const old=layer.querySelector('.inline-pdf-editor');if(old)old.remove();
 editor.className='inline-pdf-editor';editor.contentEditable='plaintext-only';editor.setAttribute('role','textbox');editor.setAttribute('aria-label','Edit selected PDF text');editor.spellcheck=false;editor.textContent=sel.text;
 const baseSize=Math.max(6,p.size*S.scale);
 editor.style.left=r.left+'px';editor.style.top=r.top+'px';editor.style.width=r.width+'px';editor.style.minWidth='0';editor.style.maxWidth=r.width+'px';editor.style.boxSizing='border-box';editor.style.minHeight=Math.max(22,r.height)+'px';editor.style.whiteSpace='nowrap';editor.style.overflow='visible';editor.style.overflowWrap='normal';editor.style.background=p.background||'#fff';editor.style.color=p.color;editor.style.fontFamily=fontStack(p);editor.style.fontSize=baseSize+'px';editor.style.direction=textDirection(sel.text);editor.style.unicodeBidi='plaintext';editor.style.textAlign=fieldAnchor(replacementAnchor(p.anchor,sel.text));
 editor.addEventListener('input',()=>{sel.dirty=true;sel.text=editor.innerText.replace(/[\r\n]+/g,' ');if(editor.innerText!==sel.text)editor.innerText=sel.text;editor.style.direction=textDirection(sel.text);editor.style.unicodeBidi='plaintext';editor.style.textAlign=fieldAnchor(replacementAnchor(p.anchor,sel.text));fitTextToWidth(editor,Math.max(5,(+$('fontSize').value||p.size)*S.scale),replacementAnchor(p.anchor,sel.text),sel.anchorX);$('replacementText').value=sel.text;$('selectedPreview').textContent=sel.text||'Type replacement text…';});
 editor.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();$('cancelEdit').click();}else if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();$('applyEdit').click();}});
 layer.append(editor);
 fitTextToWidth(editor,baseSize,replacementAnchor(p.anchor,sel.text),sel.anchorX);
 editor.focus({preventScroll:true});
 const range=document.createRange();range.selectNodeContents(editor);range.collapse(false);const selection=getSelection();selection.removeAllRanges();selection.addRange(range);
 setTimeout(()=>{editor.scrollIntoView({behavior:'smooth',block:'center'});},60);
}
function showProperties(p){$('detectedFont').textContent=p.fontFamily||'Not available';$('detectedFontName').textContent=p.pdfFontName||p.fontName||'Not available';$('detectedWeight').textContent=p.weight;$('detectedStyle').textContent=p.style;$('detectedSize').textContent=p.size.toFixed(2)+' pt';$('detectedColour').textContent=p.color.toUpperCase();$('detectedDirection').textContent=p.direction.toUpperCase();const ef=$('detectedEmbeddedFont');if(ef){const asset=p.pdfFontKey&&S.fontAssets[p.pdfFontKey];ef.textContent=p.embeddedFontAvailable?'Embedded font extracted':(p.localFontAvailable?'Installed font found — visual export':(asset&&asset.source==='pdf-font-object-no-data'?'PDF font object found, but no embedded font program is available':(p.fontFamily?'Font extraction not available from this PDF':'Unavailable')));}$('detectedProperties').classList.remove('hidden');}
// Tap once to place a selection box; adjust it with the on-screen arrow/size controls.
const boxLayer=$('boxSelectLayer'),boxBtn=$('boxSelectBtn');
let boxMode=false,boxNode=null,boxRect=null;
$('pageScroll').style.touchAction='pan-x pan-y';
$('pageStage').style.touchAction='pan-x pan-y';
boxLayer.style.pointerEvents='none';boxLayer.style.touchAction='auto';
const boxControls=$('boxControls');
function clearBoxVisual(){if(boxNode){boxNode.remove();boxNode=null;}boxRect=null;}
function drawBox(){
 if(!boxRect)return;
 if(!boxNode){boxNode=document.createElement('div');boxNode.className='box-selection-rect';boxLayer.appendChild(boxNode);attachBoxDrag();}
 boxNode.style.left=boxRect.left+'px';boxNode.style.top=boxRect.top+'px';
 boxNode.style.width=boxRect.width+'px';boxNode.style.height=boxRect.height+'px';boxNode.style.pointerEvents='auto';boxNode.style.touchAction='none';attachBoxDrag();
}
function setBoxMode(on,keepControls=false){
 boxMode=!!on;boxLayer.classList.toggle('active',boxMode);boxBtn.classList.toggle('active',boxMode);
 boxLayer.style.pointerEvents=boxMode?'auto':'none';boxLayer.style.touchAction='auto';boxControls.classList.toggle('hidden',!boxMode&&!keepControls);
 $('pageScroll').style.touchAction='pan-x pan-y';$('pageStage').style.touchAction='auto';
 boxBtn.setAttribute('aria-pressed',String(boxMode));
 if(boxMode){clearBoxVisual();hint('PDF par text ke paas ek dafa tap karein. Phir arrows se box adjust karein.');}
 else{hint('Box Select OFF: PDF normal move aur zoom ho sakta hai.');}
}
boxBtn.addEventListener('click',e=>{e.preventDefault();setBoxMode(!boxMode);});
let boxDragging=false,boxDragStart=null,suppressBoxClick=false;
boxLayer.addEventListener('click',e=>{
 if(!boxMode||suppressBoxClick||e.target.closest('.box-selection-rect'))return;
 const r=boxLayer.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
 const w=Math.min(r.width,Math.max(54,Math.min(92,r.width*.22))),h=24;
 boxRect={left:Math.max(0,Math.min(r.width-w,x-w/2)),top:Math.max(0,Math.min(r.height-h,y-h/2)),width:w,height:h};
 drawBox();hint('Box ko finger ya mouse se drag karein. PDF page ko box ke bahar se finger se scroll karein; arrows/size controls bhi available hain.');
});
function attachBoxDrag(){if(!boxNode||boxNode.dataset.dragReady)return;boxNode.dataset.dragReady='1';boxNode.addEventListener('pointerdown',e=>{if(!boxMode||!boxRect)return;e.preventDefault();e.stopPropagation();boxDragging=true;boxDragStart={x:e.clientX,y:e.clientY,left:boxRect.left,top:boxRect.top,id:e.pointerId};try{boxNode.setPointerCapture(e.pointerId);}catch(err){}});boxNode.addEventListener('pointermove',e=>{if(!boxDragging||!boxDragStart||e.pointerId!==boxDragStart.id)return;const r=boxLayer.getBoundingClientRect();boxRect.left=Math.max(0,Math.min(r.width-boxRect.width,boxDragStart.left+e.clientX-boxDragStart.x));boxRect.top=Math.max(0,Math.min(r.height-boxRect.height,boxDragStart.top+e.clientY-boxDragStart.y));drawBox();});const end=e=>{if(!boxDragging)return;boxDragging=false;boxDragStart=null;suppressBoxClick=true;setTimeout(()=>suppressBoxClick=false,120);try{boxNode.releasePointerCapture(e.pointerId);}catch(err){}hint('Box ko finger ya mouse se drag karein. Box ke bahar finger se PDF page scroll karein; arrows/size controls bhi kaam karte hain.');};boxNode.addEventListener('pointerup',end);boxNode.addEventListener('pointercancel',end);}
function adjustBox(dx,dy,dw,dh){
 if(!boxRect){hint('Pehle PDF par text ke paas tap karke box rakhein.');return;}
 const r=boxLayer.getBoundingClientRect(),min=12;
 boxRect.width=Math.max(min,Math.min(r.width-boxRect.left,boxRect.width+(dw||0)));
 boxRect.height=Math.max(min,Math.min(r.height-boxRect.top,boxRect.height+(dh||0)));
 boxRect.left=Math.max(0,Math.min(r.width-boxRect.width,boxRect.left+(dx||0)));
 boxRect.top=Math.max(0,Math.min(r.height-boxRect.height,boxRect.top+(dy||0)));
 drawBox();
}
boxControls.addEventListener('click',e=>{
 const b=e.target.closest('button[data-box-action]');if(!b)return;
 const a=b.dataset.boxAction,step=e.shiftKey?20:6;
 if(a==='left')adjustBox(-step,0,0,0);if(a==='right')adjustBox(step,0,0,0);
 if(a==='up')adjustBox(0,-step,0,0);if(a==='down')adjustBox(0,step,0,0);
 if(a==='narrow')adjustBox(0,0,-step,0);if(a==='wide')adjustBox(0,0,step,0);
 if(a==='short')adjustBox(0,0,0,-step);if(a==='tall')adjustBox(0,0,0,step);
 if(a==='select'&&boxRect){const r=boxLayer.getBoundingClientRect();selectionFromBox({left:r.left+boxRect.left,top:r.top+boxRect.top,right:r.left+boxRect.left+boxRect.width,bottom:r.top+boxRect.top+boxRect.height});}
});
function textTokens(){
 const out=[],walker=document.createTreeWalker($('textLayer'),NodeFilter.SHOW_TEXT);
 let node,order=0;
 while((node=walker.nextNode())){
  const value=node.nodeValue||'',re=/\S+/gu;let match;
  while((match=re.exec(value))){
   const range=document.createRange();range.setStart(node,match.index);range.setEnd(node,match.index+match[0].length);
   const rects=Array.from(range.getClientRects()).filter(r=>r.width&&r.height);
   if(rects.length){const r=rects.reduce((a,b)=>({left:Math.min(a.left,b.left),top:Math.min(a.top,b.top),right:Math.max(a.right,b.right),bottom:Math.max(a.bottom,b.bottom)}),{left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity});
    out.push({range,text:match[0],rect:r,node,order:order++});
   }
  }
 }
 return out;
}
function pairedEndpointForLine(selectedLine,allTokens,sourceDirection){
 // Rebuild visible PDF.js text lines from measured token rectangles. Pair only
 // a nearby opposite-script line whose corresponding physical endpoint agrees.
 const groups=[];
 for(const token of allTokens){
  const cy=(token.rect.top+token.rect.bottom)/2,hh=token.rect.bottom-token.rect.top;
  let g=groups.find(x=>Math.abs(x.cy-cy)<Math.max(3,Math.min(hh,x.height)*.45));
  if(!g){g={cy,height:hh,tokens:[]};groups.push(g);}
  g.tokens.push(token);g.height=Math.max(g.height,hh);
 }
 // Both lines use the SAME physical edge: left for an English-start pair,
 // right for an Arabic/Urdu-start pair. The counterpart's logical end is
 // the same physical edge as the selected line's logical start.
 const edge=(g)=>sourceDirection==='rtl'?Math.max(...g.tokens.map(t=>t.rect.right)):Math.min(...g.tokens.map(t=>t.rect.left));
 const selectedEdge=edge(selectedLine);
 const selectedHeight=Math.max(1,...selectedLine.tokens.map(t=>t.rect.bottom-t.rect.top));
 let best=null,bestScore=Infinity;
 for(const g of groups){
  if(g===selectedLine)continue;
  const dir=originalTextDirection(g.tokens.map(t=>t.text).join(' '),null,null);
  if(dir===sourceDirection)continue;
  const dy=Math.abs(g.cy-selectedLine.cy),otherHeight=Math.max(...g.tokens.map(t=>t.rect.bottom-t.rect.top));
  if(dy>Math.max(18,Math.max(selectedHeight,otherHeight)*2.6))continue;
  const otherEdge=edge(g),dx=Math.abs(otherEdge-selectedEdge);
  if(dx>Math.max(42,Math.max(selectedHeight,otherHeight)*2.8))continue;
  const score=dy+dx*1.35;
  if(score<bestScore){bestScore=score;best={x:(selectedEdge+otherEdge)/2,dx,dy};}
 }
 return best;
}
function showBox(r){
 if(!boxNode){boxNode=document.createElement('div');boxNode.className='box-selection-rect';boxLayer.appendChild(boxNode);}
 const stage=boxLayer.getBoundingClientRect();
 boxNode.style.left=(r.left-stage.left)+'px';boxNode.style.top=(r.top-stage.top)+'px';
 boxNode.style.width=Math.max(1,r.width)+'px';boxNode.style.height=Math.max(1,r.height)+'px';
}
async function selectionFromBox(box){
 if(S.selection)finishCurrentInlineEdit();
 const candidates=[],allTokens=textTokens();
 for(const token of allTokens){
  const r=token.rect,l=Math.max(box.left,r.left),t=Math.max(box.top,r.top),rr=Math.min(box.right,r.right),bb=Math.min(box.bottom,r.bottom);
  if(rr>l&&bb>t)candidates.push({...token,overlap:(rr-l)*(bb-t)});
 }
 if(!candidates.length){clearBoxVisual();hint('Is box ke andar PDF text nahi mila. Text ke gird box banayein.');return;}
 const lines=[];
 for(const token of candidates){
  const cy=(token.rect.top+token.rect.bottom)/2;
  let line=lines.find(x=>Math.abs(x.cy-cy)<Math.max(5,(token.rect.bottom-token.rect.top)*.55));
  if(!line){line={cy,tokens:[],score:0};lines.push(line);}
  line.tokens.push(token);line.score+=token.overlap;
 }
 // If the rectangle touches two lines, select only the line with the greatest overlap.
 const chosen=lines.sort((a,b)=>b.score-a.score)[0];
 const selected=chosen.tokens.sort((a,b)=>a.order-b.order);
 const text=selected.map(x=>x.text).join(' ');
 const pageRect=$('pageStage').getBoundingClientRect();
 const left=Math.min(...selected.map(x=>x.rect.left)),top=Math.min(...selected.map(x=>x.rect.top));
 const right=Math.max(...selected.map(x=>x.rect.right)),bottom=Math.max(...selected.map(x=>x.rect.bottom));
 const first=selected[0],span=first.node.parentElement&&first.node.parentElement.closest('span'),idx=span?S.textDivs.indexOf(span):-1,item=idx>=0?S.textItems[idx]:null;
 const style=item&&S.textStyles?S.textStyles[item.fontName]||{}:{};
 const spanNode=first.node.parentElement&&first.node.parentElement.closest('span');let computed={};try{computed=spanNode?getComputedStyle(spanNode):{};}catch(e){}const pdfFont=S.fontAssets[item&&item.fontName||'']||{},rawFont=(pdfFont.name||style.fontFamily||computed.fontFamily||item&&item.fontName||'').replace(/[\"']/g,'').replace(/^[A-Z]{6}\\+/i,'');
 const fontName=item&&item.fontName||'',fontTest=(rawFont+' '+fontName).toLowerCase();let localFontKey=null;if(!pdfFont.cssName)localFontKey=await resolveLocalFont([pdfFont.name,computed.fontFamily,style.fontFamily,rawFont]);const renderFamily=pdfFont.cssName||(localFontKey&&S.fontAssets[localFontKey].cssName)||null;
 const weight=(computed.fontWeight&&+computed.fontWeight>=600)||/bold|black|heavy|demi|semibold/.test(fontTest)?'Bold':'Regular';
 const fontStyle=/italic|oblique/.test(computed.fontStyle||fontTest)?'Italic':'Normal';
 const size=item&&item.transform?Math.hypot(item.transform[0],item.transform[1]):Math.max(6,(bottom-top)/S.scale*.72);
 const rect={left:left-pageRect.left,top:top-pageRect.top,width:right-left,height:bottom-top};
 const background=sampleBackground(rect);
 const direction=originalTextDirection(text,item,first.node.parentElement&&first.node.parentElement.closest('span'));
 // Pair the original field's logical start with the opposite-script field's
 // logical end: English start = Arabic end; Arabic start = English end.
 // This is a physical edge captured from the ORIGINAL text, not the replacement.
 const anchor=pairedStartAnchor(direction);
 const paired=pairedEndpointForLine(chosen,allTokens,direction);
 const anchorX=paired?paired.x-pageRect.left:(anchor==='right'?right-pageRect.left:left-pageRect.left);
 const color=detectColor(rect,background);
 S.selection={text,originalText:text,rect,anchorX,page:S.page,scale:S.scale,properties:{fontFamily:rawFont,fontName,pdfFontName:pdfFont.name||fontName,fontKey:pdfFont.bytes?item&&item.fontName||null:localFontKey,pdfFontKey:item&&item.fontName||null,renderFamily,embeddedFontAvailable:!!(pdfFont.bytes&&pdfFont.bytes.length),localFontAvailable:!!localFontKey,weight,style:fontStyle,size,color,direction,anchor,background}};
 $('selectedPreview').textContent=text;$('replacementText').value=text;S.activeLanguage=languageForText(text);S.selectedFont=matchLibraryFont(rawFont,S.activeLanguage);S.bold=weight==="Bold";S.italic=fontStyle==="Italic";S.borderWidth=0;populateFonts(S.activeLanguage,S.selectedFont||rawFont||null);$("boldBtn").setAttribute("aria-pressed",String(S.bold));$("italicBtn").setAttribute("aria-pressed",String(S.italic));S.numberStyle=/[٠-٩]/.test(text)?"ar":(/[۰-۹]/.test(text)?"fa":"en");$("numberStyle").value=S.numberStyle;
 $('fontSize').value=Math.max(6,Math.min(96,Math.round(size*100)/100));$('textColor').value=color;
 $('applyEdit').disabled=false;showProperties(S.selection.properties);
 if(paired)hint('Paired English/Arabic line detected; shared endpoint locked for preview and PDF export.');
 else hint('Matching opposite-script line was not found nearby; using the selected line endpoint.');
 clearBoxVisual();
 setBoxMode(false,true);hint(paired?'Paired English/Arabic line detected; shared endpoint locked for preview and PDF export.':'Matching opposite-script line was not found nearby; using the selected line endpoint.');$('editPanel').classList.remove('hidden');$('editPanel').style.display='grid';beginInlineEdit(S.selection);updateInlineTypography();
}
 $('applyEdit').onclick=async()=>{if(!S.selection)return;const editor=$('editOverlay').querySelector('.inline-pdf-editor'),text=(editor?editor.innerText:$('replacementText').value).replace(/[\r\n]+/g,' ');const p=S.selection.properties;
 // Embedded PDF fonts are often subsets. If the replacement introduces
 // characters absent from that subset, prefer the same full installed family.
 const arabic=/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(text);
 const asset=p.pdfFontKey&&S.fontAssets[p.pdfFontKey];let subsetMissing=false;
 if(arabic&&asset&&asset.bytes&&window.fontkit){
  try{const parsed=window.fontkit.create(asset.bytes);subsetMissing=Array.from(text).some(ch=>!/[\s\p{P}\p{N}]/u.test(ch)&&!parsed.hasGlyphForCodePoint(ch.codePointAt(0)));}catch(e){subsetMissing=true;}
 }
 if(subsetMissing){
  const localKey=await resolveLocalFont([
   p.pdfFontName,p.fontFamily,p.fontName,
   'DroidArabicKufi','Droid Arabic Kufi','DroidArabicKufi Regular',
   'Droid Arabic Kufi Regular','Noto Naskh Arabic','Noto Sans Arabic'
  ]);
  if(localKey){
   // A subset font can contain only part of an Arabic alphabet. Do not let
   // the browser mix subset glyphs with fallback glyphs in one word.
   // Render the complete replacement with one full installed font instead.
   p.renderFamily=S.fontAssets[localKey].cssName;
   p.fallbackFamily=null;
   p.forceSingleFont=true;
   p.fontKey=null;
   p.localFontAvailable=true;
  }
 }
 const outputText=mapDigits(text,S.numberStyle);if(S.selectedFont){try{await document.fonts.load('16px "'+S.selectedFont+'"');}catch(_){}p.renderFamily=S.selectedFont;p.fontFamily=S.selectedFont;p.fontKey=null;p.forceSingleFont=true;}saveHistory();S.replacements.push({page:S.page,rect:{...S.selection.rect},anchorX:S.selection.anchorX,text:outputText,fontSize:+$('fontSize').value||p.size,scale:S.selection.scale||S.scale,color:$('textColor').value,background:p.background||'#ffffff',fontName:S.fontName||p.fontName,fontFamily:p.fontFamily,renderFamily:S.fontName==='UserPDFFont'?'UserPDFFont':p.renderFamily,fallbackFamily:p.fallbackFamily,forceSingleFont:!!p.forceSingleFont,fontKey:S.fontName==='UserPDFFont'?'UserPDFFont':p.fontKey,weight:S.bold?'Bold':p.weight,style:S.italic?'Italic':p.style,direction:p.direction,anchor:p.anchor,borderWidth:S.borderWidth,borderColor:S.borderColor,numberStyle:S.numberStyle});renderPageEdits();clearBoxVisual();setBoxMode(false,true);getSelection().removeAllRanges();S.selection=null;$('selectedPreview').textContent='Replacement saved on this page. Select another line or save PDF.';$('replacementText').value='';$('applyEdit').disabled=true;hint('Replacement saved on Page '+S.page+'.');syncHistoryButtons();};
 $('undoBtn').onclick=undoEdit;$('redoBtn').onclick=redoEdit;
$('replacementText').oninput=()=>{const v=$('replacementText').value.replace(/[\r\n]+/g,' '),ed=$('editOverlay').querySelector('.inline-pdf-editor');if(S.selection){S.selection.dirty=true;S.selection.text=v;}if(ed){if(ed.innerText!==v)ed.innerText=v;ed.style.direction=textDirection(v);ed.style.textAlign=fieldAnchor(replacementAnchor(S.selection.properties.anchor,v));fitTextToWidth(ed,Math.max(1,(+$('fontSize').value||S.selection.properties.size)*S.scale),replacementAnchor(S.selection.properties.anchor,v),S.selection.anchorX);}$('selectedPreview').textContent=v||'Text will be removed';};
 $('fontSize').oninput=()=>{const ed=$('editOverlay').querySelector('.inline-pdf-editor');if(ed&&S.selection){S.selection.dirty=true;const size=Math.max(1,(+$('fontSize').value||S.selection.properties.size)*S.scale);ed.style.fontSize=size+'px';fitTextToWidth(ed,size,replacementAnchor(S.selection.properties.anchor,S.selection.text),S.selection.anchorX);updateInlineTypography();}};
 $('textColor').oninput=()=>{const ed=$('editOverlay').querySelector('.inline-pdf-editor');if(ed){if(S.selection)S.selection.dirty=true;ed.style.color=$('textColor').value;}};
 $('fontInput').onchange=async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;try{const bytes=new Uint8Array(await f.arrayBuffer());const face=new FontFace('UserPDFFont',bytes);await face.load();document.fonts.add(face);S.fontName='UserPDFFont';S.fontAssets.UserPDFFont={bytes,name:f.name,cssName:'UserPDFFont',source:'user'};if(S.selection){S.selection.properties.renderFamily='UserPDFFont';S.selection.properties.fontKey='UserPDFFont';S.selection.properties.fontFamily=f.name;const ed=$('editOverlay').querySelector('.inline-pdf-editor');if(ed)ed.style.fontFamily='\"UserPDFFont\"';} $('fontStatus').textContent='Loaded: '+f.name+' — will be embedded in the exported PDF.';}catch(err){$('fontStatus').textContent='Could not load this font.';}};
function rtl(t){return /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(t);}
function textDirection(t){return rtl(t)?'rtl':'ltr';}
function originalTextDirection(text,item,spanNode){
 // Prefer the first strong character in the ORIGINAL selected text. PDF.js item.dir
 // can be misleading for mixed-script runs or text reconstructed from separate spans.
 for(const ch of String(text||'')){
  if(/[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(ch))return 'rtl';
  if(/[A-Za-z\u00C0-\u02AF]/.test(ch))return 'ltr';
 }
 const spanDir=spanNode&&(spanNode.getAttribute('dir')||spanNode.dir);
 const candidate=(item&&item.dir)||spanDir||'';
 return candidate==='rtl'?'rtl':'ltr';
}
function pairedStartAnchor(sourceDirection){
 // English LTR start is its left edge; Arabic RTL start is its right edge.
 // At that same edge, the counterpart script's logical end is aligned.
 return sourceDirection==='rtl'?'right':'left';
}
function fieldAnchor(anchor){return anchor==='right'?'right':'left';}
// RTL replacements in an LTR-side field grow inward from the original
// English start point: keep that physical x fixed, but align the RTL run right.
function replacementAnchor(originalAnchor,text){return originalAnchor==='left'&&textDirection(text)==='rtl'?'right':originalAnchor;}
function fitTextToWidth(element,baseSize,anchor='left',anchorX=0){
 // anchorX is the measured common endpoint from the original paired PDF lines.
 // A replacement remains one line at its chosen size and grows inward from it.
 element.style.fontSize=Math.max(1,baseSize)+'px';
 element.style.width='max-content';
 element.style.minWidth='0';
 element.style.maxWidth='none';
 element.style.boxSizing='content-box';
 element.style.padding='0';
 element.style.whiteSpace='nowrap';
 element.style.overflowWrap='normal';
 element.style.overflow='visible';
 element.style.textAlign=fieldAnchor(anchor);
 element.style.unicodeBidi='plaintext';
 element.style.left=(anchor==='right'?anchorX-element.getBoundingClientRect().width:anchorX)+'px';
}
async function textImage(it){
 const d=4,baseW=Math.max(24,Math.ceil(it.rect.width*d)),targetHeight=Math.max(1,Math.ceil(it.rect.height*d)),baseH=Math.max(24,targetHeight),c=document.createElement('canvas'),size=Math.max(6,it.fontSize)*it.scale*d,family=fontStack(it);
 const fontSpec=(it.style==='Italic'?'italic ':'')+(it.weight==='Bold'?'bold ':'')+size+'px '+family,pad=3*d;
 // Wait for the exact font stack before measuring or rasterizing. This keeps
 // the metrics and fillText() on the same loaded font faces.
 try{await document.fonts.load(fontSpec,it.text);}catch(e){}
 try{await document.fonts.ready;}catch(e){}
 const anchor=replacementAnchor(it.anchor,it.text),x=c.getContext('2d');x.font=fontSpec;x.direction=textDirection(it.text);x.textAlign=fieldAnchor(anchor);x.textBaseline='middle';
 const metrics=x.measureText(it.text),measured=metrics.width;
 const hasInkMetrics=['actualBoundingBoxLeft','actualBoundingBoxRight','actualBoundingBoxAscent','actualBoundingBoxDescent'].every(k=>Number.isFinite(metrics[k]));
 const strokePad=Math.max(0,(it.borderWidth||0)*it.scale*d/2);
 const leftInk=hasInkMetrics?Math.max(0,metrics.actualBoundingBoxLeft)+strokePad:0;
 const rightInk=hasInkMetrics?Math.max(0,metrics.actualBoundingBoxRight)+strokePad:0;
 const ascent=hasInkMetrics?Math.max(0,metrics.actualBoundingBoxAscent)+strokePad:0;
 const descent=hasInkMetrics?Math.max(0,metrics.actualBoundingBoxDescent)+strokePad:0;
 // Reserve space for the actual painted glyph bounds, not only advance width.
 // Keep the text alignment point fixed and account for its expanded inset in
 // the PNG-to-PDF placement below.
 const w=Math.max(baseW,Math.ceil((hasInkMetrics?leftInk+rightInk:measured)+pad*2));
 const h=Math.max(baseH,hasInkMetrics?Math.ceil(2*(Math.max(ascent,descent)+pad)):baseH);
 c.width=w;c.height=h;
 const ctx=c.getContext('2d');ctx.font=fontSpec;ctx.fillStyle=it.color;ctx.textBaseline='middle';ctx.direction=textDirection(it.text);ctx.textAlign=fieldAnchor(anchor);
 const tx=anchor==='right'?w-pad-rightInk:pad+leftInk,baselineY=h/2;
 if(it.borderWidth>0){ctx.lineWidth=it.borderWidth*it.scale*d;ctx.strokeStyle=it.borderColor||it.color;ctx.strokeText(it.text,tx,baselineY);}
 ctx.fillText(it.text,tx,baselineY);
 // The painted ink edge is exactly `pad` pixels from the PNG edge.
 // anchorInset must preserve that physical ink edge, not the internal text
 // alignment point (which already includes the glyph-bound offset).
 const anchorInset=pad/d;
 return{data:c.toDataURL('image/png'),width:w,height:h,targetHeight,density:d,anchorInset};
}
$('downloadBtn').onclick=async()=>{try{finishCurrentInlineEdit();$('downloadBtn').disabled=true;$('downloadBtn').textContent='Saving…';const exportDoc=await PDFLib.PDFDocument.load(S.originalBytes.slice(0));if(window.fontkit)exportDoc.registerFontkit(window.fontkit);const pages=exportDoc.getPages(),fontCache=new Map();const variants={Helvetica:{r:'Helvetica',b:'HelveticaBold',i:'HelveticaOblique',bi:'HelveticaBoldOblique'},TimesRoman:{r:'TimesRoman',b:'TimesRomanBold',i:'TimesRomanItalic',bi:'TimesRomanBoldItalic'},Courier:{r:'Courier',b:'CourierBold',i:'CourierOblique',bi:'CourierBoldOblique'}};for(const it of S.replacements){const p=pages[it.page-1],ph=p.getHeight(),sc=it.scale||1,replacementSide=replacementAnchor(it.anchor,it.text),x=it.rect.left/sc,y=ph-(it.rect.top+it.rect.height)/sc,w=it.rect.width/sc,h=it.rect.height/sc;const hex=it.background||'#ffffff',v=hex.replace('#','');p.drawRectangle({x:x-1,y:y-1,width:w+2,height:h+2,color:PDFLib.rgb(parseInt(v.slice(0,2),16)/255,parseInt(v.slice(2,4),16)/255,parseInt(v.slice(4,6),16)/255),borderWidth:0});if(Array.from(it.text).every(ch=>{const cp=ch.codePointAt(0);return(cp>=32&&cp<=126)||cp===10||cp===13||cp===9;})&&(!it.renderFamily||((it.fontKey&&S.fontAssets[it.fontKey]&&S.fontAssets[it.fontKey].bytes)||it.fontName==='UserPDFFont'))){const asset=it.fontKey&&S.fontAssets[it.fontKey]&&S.fontAssets[it.fontKey].bytes?S.fontAssets[it.fontKey]:(it.fontName==='UserPDFFont'?S.fontAssets.UserPDFFont:null),family=/mono|courier/i.test(it.fontFamily||'')?'Courier':(/serif|times/i.test(it.fontFamily||'')?'TimesRoman':'Helvetica'),variant=(it.weight==='Bold'?'b':'')+(it.style==='Italic'?'i':'')||'r',standardKey=variants[family][variant],fontKey=asset?'embedded:'+(it.fontKey||'UserPDFFont'):standardKey;let font=fontCache.get(fontKey);if(!font){try{if(asset){if(!window.fontkit)throw new Error('Font embedding engine unavailable');font=await exportDoc.embedFont(asset.bytes,{subset:true});}else{font=await exportDoc.embedFont(PDFLib.StandardFonts[standardKey]);}fontCache.set(fontKey,font);}catch(embedErr){console.warn('Original font could not be embedded; using a standard fallback',embedErr);font=await exportDoc.embedFont(PDFLib.StandardFonts[standardKey]);fontCache.set(fontKey,font);}}let size=Math.max(1,it.fontSize||12);const textWidth=font.widthOfTextAtSize(it.text,size),anchorPdfX=(Number.isFinite(it.anchorX)?it.anchorX:it.rect.left+(it.anchor==='right'?it.rect.width:0))/sc,textX=replacementSide==='right'?anchorPdfX-1.5-textWidth:anchorPdfX+1.5;const col=it.color.replace('#','');p.drawText(it.text,{x:textX,y:y+Math.max(0,(h-size)/2+size*.18),size,font,color:PDFLib.rgb(parseInt(col.slice(0,2),16)/255,parseInt(col.slice(2,4),16)/255,parseInt(col.slice(4,6),16)/255),lineHeight:size*1.08});}else{const rendered=await textImage(it),img=await exportDoc.embedPng(rendered.data),imageW=rendered.width/(rendered.density*sc),drawX=replacementSide==='right'?((Number.isFinite(it.anchorX)?it.anchorX:it.rect.left+(it.anchor==='right'?it.rect.width:0))/sc-imageW+rendered.anchorInset/sc):((Number.isFinite(it.anchorX)?it.anchorX:it.rect.left)/sc-rendered.anchorInset/sc),expandedHeight=rendered.height>rendered.targetHeight,imageH=expandedHeight?rendered.height/(rendered.density*sc):h,drawY=expandedHeight?y-(imageH-h)/2:y;p.drawImage(img,{x:drawX,y:drawY,width:imageW,height:imageH});}}const out=await exportDoc.save(),url=URL.createObjectURL(new Blob([out],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download='edited-document.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);hint('PDF saved. Check the edited text on each page.');}catch(err){console.error(err);hint('Export failed. Try a different PDF.');}finally{$('downloadBtn').disabled=false;$('downloadBtn').textContent='Save PDF';}};
function finishCurrentInlineEdit(){if(!S.selection)return;const ed=$('editOverlay').querySelector('.inline-pdf-editor');if(S.selection.dirty||(ed&&ed.innerText.replace(/\r/g,'')!==S.selection.originalText))$('applyEdit').click();else $('cancelEdit').click();}
 $('prevPage').onclick=async()=>{if(S.page>1){finishCurrentInlineEdit();S.page--;S.selection=null;await render();}};$('nextPage').onclick=async()=>{if(S.page<S.pdfJsDoc.numPages){finishCurrentInlineEdit();S.page++;S.selection=null;await render();}};$('zoomIn').onclick=async()=>{finishCurrentInlineEdit();S.fitToWidth=false;S.scale=Math.min(2.5,S.scale+.15);await render();};$('zoomOut').onclick=async()=>{finishCurrentInlineEdit();S.fitToWidth=false;S.scale=Math.max(.3,S.scale-.15);await render();};$('cancelEdit').onclick=()=>{const inline=$('editOverlay').querySelector('.inline-pdf-editor');if(inline)inline.remove();S.selection=null;setBoxMode(false,true);getSelection().removeAllRanges();$('selectedPreview').textContent='Select text on the PDF first.';$('applyEdit').disabled=true;$('detectedProperties').classList.add('hidden');};$('closePanel').onclick=()=>$('editPanel').classList.toggle('hidden');
if('serviceWorker'in navigator){
 let refreshing=false;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  if(refreshing)return;
  refreshing=true;
  location.reload();
 });
 addEventListener('load',()=>{
  navigator.serviceWorker.register('./sw.js').then(reg=>reg.update()).catch(()=>{});
 });
}
})();