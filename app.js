(() => {
const $=id=>document.getElementById(id),S={pdfDoc:null,pdfJsDoc:null,page:1,scale:1,fitToWidth:true,selection:null,replacements:[],fontName:null,textItems:[],textDivs:[],textStyles:null};
const pdfjs=window.pdfjsLib;if(!pdfjs||!window.PDFLib){$('hint').textContent='PDF libraries did not load. Check internet and reload.';return;}
pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
function hint(t){$('hint').textContent=t;}
function controls(){$('pageLabel').textContent='Page '+S.page+' / '+S.pdfJsDoc.numPages;$('prevPage').disabled=S.page<=1;$('nextPage').disabled=S.page>=S.pdfJsDoc.numPages;$('zoomLabel').textContent=Math.round(S.scale*80)+'%';}
$('pdfInput').onchange=async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;try{hint('Opening PDF locally…');const bytes=await f.arrayBuffer();S.pdfJsDoc=await pdfjs.getDocument({data:bytes.slice(0)}).promise;S.pdfDoc=await PDFLib.PDFDocument.load(bytes.slice(0));S.replacements=[];S.page=1;$('welcome').classList.add('hidden');$('workspace').classList.remove('hidden');$('downloadBtn').disabled=false;await render();hint('Tap Box Select, then draw a box around the text you want to replace.');}catch(err){console.error(err);hint('Could not open this PDF. It may be protected or damaged.');}e.target.value='';};
async function render(){const p=await S.pdfJsDoc.getPage(S.page);if(S.fitToWidth){const base=p.getViewport({scale:1}),available=Math.max(240,$('pageScroll').clientWidth-32);S.scale=Math.min(1.25,available/base.width);}const v=p.getViewport({scale:S.scale}),c=$('pdfCanvas'),ctx=c.getContext('2d'),dpr=Math.min(devicePixelRatio||1,2);c.width=Math.floor(v.width*dpr);c.height=Math.floor(v.height*dpr);c.style.width=v.width+'px';c.style.height=v.height+'px';$('pageStage').style.width=v.width+'px';$('pageStage').style.height=v.height+'px';ctx.setTransform(dpr,0,0,dpr,0,0);await p.render({canvasContext:ctx,viewport:v}).promise;const layer=$('textLayer');layer.innerHTML='';layer.style.width=v.width+'px';layer.style.height=v.height+'px';const tc=await p.getTextContent();S.textItems=tc.items;S.textStyles=tc.styles;S.textDivs=[];await pdfjs.renderTextLayer({textContent:tc,container:layer,viewport:v,textDivs:S.textDivs}).promise;$('editOverlay').innerHTML='';controls();}
function rangeRect(r){const a=Array.from(r.getClientRects()).filter(x=>x.width&&x.height);if(!a.length)return null;const b=$('pageStage').getBoundingClientRect(),l=Math.min(...a.map(x=>x.left)),t=Math.min(...a.map(x=>x.top)),rr=Math.max(...a.map(x=>x.right)),bb=Math.max(...a.map(x=>x.bottom));return{left:l-b.left,top:t-b.top,width:rr-l,height:bb-t};}
function detectColor(rect){try{const c=$('pdfCanvas'),ctx=c.getContext('2d'),dpr=c.width/c.clientWidth,x=Math.max(0,Math.floor(rect.left*dpr)),y=Math.max(0,Math.floor(rect.top*dpr)),w=Math.max(1,Math.min(c.width-x,Math.ceil(rect.width*dpr))),h=Math.max(1,Math.min(c.height-y,Math.ceil(rect.height*dpr))),data=ctx.getImageData(x,y,w,h).data,counts=new Map();for(let i=0;i<data.length;i+=4){const r=data[i],g=data[i+1],b=data[i+2];if(r>247&&g>247&&b>247)continue;if(Math.max(r,g,b)-Math.min(r,g,b)<8&&r>225)continue;const key=[Math.round(r/8)*8,Math.round(g/8)*8,Math.round(b/8)*8].join(',');counts.set(key,(counts.get(key)||0)+1);}let best=null,n=0;for(const [k,v] of counts)if(v>n){best=k;n=v;}if(best){const [r,g,b]=best.split(',').map(v=>Math.max(0,Math.min(255,+v)));return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');}}catch(e){}return '#111111';}
function showProperties(p){$('detectedFont').textContent=p.fontFamily||'Not available';$('detectedFontName').textContent=p.fontName||'Not available';$('detectedWeight').textContent=p.weight;$('detectedStyle').textContent=p.style;$('detectedSize').textContent=p.size.toFixed(2)+' pt';$('detectedColour').textContent=p.color.toUpperCase();$('detectedDirection').textContent=p.direction.toUpperCase();$('detectedProperties').classList.remove('hidden');}
// Explicit box tool: users activate it, then draw a rectangle anywhere on the PDF page.
const boxLayer=$('boxSelectLayer'),boxBtn=$('boxSelectBtn');
let boxMode=false,boxStart=null,boxNode=null,boxPointer=null;
$('pageScroll').style.touchAction='pan-x pan-y';
$('pageStage').style.touchAction='pan-x pan-y';
boxLayer.style.pointerEvents='none';
function clearBoxVisual(){if(boxNode){boxNode.remove();boxNode=null;}}
function setBoxMode(on){
 boxMode=!!on;boxLayer.classList.toggle('active',boxMode);boxBtn.classList.toggle('active',boxMode);
 boxLayer.style.pointerEvents=boxMode?'auto':'none';
 $('pageScroll').style.touchAction='pan-x pan-y';
 $('pageStage').style.touchAction='pan-x pan-y';
 boxBtn.setAttribute('aria-pressed',String(boxMode));
 if(boxMode){clearBoxVisual();hint('Box Select ON: ek hi line ke gird box banayein.');}
 else{boxStart=null;boxPointer=null;hint('Box Select OFF: ab PDF normal scroll hoga.');}
}
boxBtn.addEventListener('click',e=>{e.preventDefault();setBoxMode(!boxMode);});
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
function showBox(r){
 if(!boxNode){boxNode=document.createElement('div');boxNode.className='box-selection-rect';boxLayer.appendChild(boxNode);}
 const stage=boxLayer.getBoundingClientRect();
 boxNode.style.left=(r.left-stage.left)+'px';boxNode.style.top=(r.top-stage.top)+'px';
 boxNode.style.width=Math.max(1,r.width)+'px';boxNode.style.height=Math.max(1,r.height)+'px';
}
function selectionFromBox(box){
 const candidates=[];
 for(const token of textTokens()){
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
 const rawFont=(style.fontFamily||item&&item.fontName||'').replace(/["']/g,'');
 const fontName=item&&item.fontName||'',fontTest=(rawFont+' '+fontName).toLowerCase();
 const weight=/bold|black|heavy|demi|semibold/.test(fontTest)?'Bold':'Regular';
 const fontStyle=/italic|oblique/.test(fontTest)?'Italic':'Normal';
 const size=item&&item.transform?Math.hypot(item.transform[0],item.transform[1]):Math.max(6,(bottom-top)/S.scale*.72);
 const rect={left:left-pageRect.left,top:top-pageRect.top,width:right-left,height:bottom-top};
 const direction=item&&item.dir||(/[\\u0590-\\u08FF\\uFB1D-\\uFDFF\\uFE70-\\uFEFF]/.test(text)?'rtl':'ltr');
 const color=detectColor(rect);
 S.selection={text,rect,page:S.page,properties:{fontFamily:rawFont,fontName,weight,style:fontStyle,size,color,direction}};
 $('selectedPreview').textContent=text;$('replacementText').value=text;
 $('fontSize').value=Math.max(6,Math.min(96,Math.round(size*100)/100));$('textColor').value=color;
 $('applyEdit').disabled=false;showProperties(S.selection.properties);
 if(boxNode)boxNode.classList.add('selected');
 setBoxMode(false);hint('Text selected. Replacement panel neeche khol diya gaya hai.');$('editPanel').classList.remove('hidden');$('editPanel').style.display='grid';setTimeout(()=>$('editPanel').scrollIntoView({behavior:'smooth',block:'start'}),80);
}
const activePointers=new Map();let panState=null;
 boxLayer.addEventListener('pointerdown',e=>{
  if(!boxMode||e.pointerType==='mouse'&&e.button!==0)return;
  activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(activePointers.size===2){boxStart=null;boxPointer=null;clearBoxVisual();const p=[...activePointers.values()];panState={x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,left:$('pageScroll').scrollLeft,top:$('pageScroll').scrollTop};e.preventDefault();return;}
  if(activePointers.size>2){e.preventDefault();return;}
  boxPointer=e.pointerId;boxStart={x:e.clientX,y:e.clientY};try{boxLayer.setPointerCapture(e.pointerId);}catch(_){}e.preventDefault();showBox({left:e.clientX,top:e.clientY,width:1,height:1});
 });
 boxLayer.addEventListener('pointermove',e=>{
  if(!activePointers.has(e.pointerId))return;activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(activePointers.size>=2&&panState){const p=[...activePointers.values()],x=(p[0].x+p[1].x)/2,y=(p[0].y+p[1].y)/2;$('pageScroll').scrollLeft=panState.left+(panState.x-x);$('pageScroll').scrollTop=panState.top+(panState.y-y);return;}
  if(boxPointer!==e.pointerId||!boxStart)return;
  const left=Math.min(boxStart.x,e.clientX),top=Math.min(boxStart.y,e.clientY);showBox({left,top,width:Math.abs(e.clientX-boxStart.x),height:Math.abs(e.clientY-boxStart.y)});
 });
 function finishBoxPointer(e,cancelled){if(!activePointers.has(e.pointerId))return;const wasPan=activePointers.size>=2;activePointers.delete(e.pointerId);if(wasPan){panState=null;boxStart=null;boxPointer=null;return;}if(boxPointer!==e.pointerId||!boxStart)return;const box={left:Math.min(boxStart.x,e.clientX),right:Math.max(boxStart.x,e.clientX),top:Math.min(boxStart.y,e.clientY),bottom:Math.max(boxStart.y,e.clientY)};boxStart=null;boxPointer=null;if(cancelled){clearBoxVisual();return;}if(box.right-box.left<4||box.bottom-box.top<4){clearBoxVisual();hint('Text ke gird bara box banayein.');return;}selectionFromBox(box);}
 boxLayer.addEventListener('pointerup',e=>finishBoxPointer(e,false));
 boxLayer.addEventListener('pointercancel',e=>finishBoxPointer(e,true));
 $('applyEdit').onclick=()=>{if(!S.selection)return;const text=$('replacementText').value;if(!text.trim())return;const p=S.selection.properties;S.replacements.push({page:S.page,rect:{...S.selection.rect},text,fontSize:+$('fontSize').value||p.size,color:$('textColor').value,fontName:S.fontName,fontFamily:p.fontFamily,weight:p.weight,style:p.style,direction:p.direction});const r=S.selection.rect,m=document.createElement('div');m.className='edit-mask';m.style.cssText='left:'+Math.max(0,r.left-1)+'px;top:'+Math.max(0,r.top-1)+'px;width:'+(r.width+2)+'px;height:'+(r.height+2)+'px';$('editOverlay').appendChild(m);getSelection().removeAllRanges();S.selection=null;$('selectedPreview').textContent='Replacement queued. You can select another area or save.';$('replacementText').value='';$('applyEdit').disabled=true;hint('Replacement queued. Export to create a new PDF copy.');};
$('fontInput').onchange=async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;try{const face=new FontFace('UserPDFFont',await f.arrayBuffer());await face.load();document.fonts.add(face);S.fontName='UserPDFFont';$('fontStatus').textContent='Loaded: '+f.name;}catch(err){$('fontStatus').textContent='Could not load this font.';}};
function rtl(t){return /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/.test(t);}
function textImage(it){const d=3,w=Math.max(24,Math.ceil(it.rect.width*d)),h=Math.max(24,Math.ceil(it.rect.height*d)),c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);const size=Math.max(6,it.fontSize)*S.scale*d;x.font=(it.style==='Italic'?'italic ':'')+(it.weight==='Bold'?'bold ':'')+size+'px "'+(it.fontName||it.fontFamily||'Arial, sans-serif')+'"';x.fillStyle=it.color;x.textBaseline='middle';x.direction=rtl(it.text)?'rtl':'ltr';x.textAlign=rtl(it.text)?'right':'left';const pad=3*d,max=w-pad*2;let lines=[it.text];if(x.measureText(it.text).width>max){lines=[];let line='';for(const ch of Array.from(it.text)){if(line&&x.measureText(line+ch).width>max){lines.push(line);line=ch;}else line+=ch;}if(line)lines.push(line);}const lh=Math.min(size*1.16,(h-pad*2)/lines.length),sy=h/2-(lines.length-1)*lh/2;lines.forEach((line,i)=>x.fillText(line,x.direction==='rtl'?w-pad:pad,sy+i*lh,max));return c.toDataURL('image/png');}
$('downloadBtn').onclick=async()=>{try{$('downloadBtn').disabled=true;$('downloadBtn').textContent='Saving…';const pages=S.pdfDoc.getPages();for(const it of S.replacements){const p=pages[it.page-1],ph=p.getHeight(),sc=S.scale,x=it.rect.left/sc,y=ph-(it.rect.top+it.rect.height)/sc,w=it.rect.width/sc,h=it.rect.height/sc;p.drawRectangle({x,y,width:w,height:h,color:PDFLib.rgb(1,1,1),borderWidth:0});const img=await S.pdfDoc.embedPng(textImage(it));p.drawImage(img,{x,y,width:w,height:h});}const out=await S.pdfDoc.save(),url=URL.createObjectURL(new Blob([out],{type:'application/pdf'})),a=document.createElement('a');a.href=url;a.download='edited-document.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);hint('Saved. Open the exported copy in another PDF viewer and verify it.');}catch(err){console.error(err);hint('Export failed. Try a different PDF.');}finally{$('downloadBtn').disabled=false;$('downloadBtn').textContent='Save PDF';}};
$('prevPage').onclick=async()=>{if(S.page>1){S.page--;S.selection=null;await render();}};$('nextPage').onclick=async()=>{if(S.page<S.pdfJsDoc.numPages){S.page++;S.selection=null;await render();}};$('zoomIn').onclick=async()=>{S.fitToWidth=false;S.scale=Math.min(2.5,S.scale+.15);await render();};$('zoomOut').onclick=async()=>{S.fitToWidth=false;S.scale=Math.max(.3,S.scale-.15);await render();};$('cancelEdit').onclick=()=>{S.selection=null;setBoxMode(false);getSelection().removeAllRanges();$('selectedPreview').textContent='Select text on the PDF first.';$('applyEdit').disabled=true;$('detectedProperties').classList.add('hidden');};$('closePanel').onclick=()=>$('editPanel').classList.toggle('hidden');
if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
})();