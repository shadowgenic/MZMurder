// The contenteditable tree provides native input, IME, clipboard and formatting.
// Glyphs, pointer hit targets and the selection all use the same renderer line records.
function bindSurface(pane){
const {paper,sheet,painted,overlay,editor}=pane;
const abort=new AbortController(), signal=abort.signal;
let surface=null,rows=[],ratio=1,frame=0,resizeFrame=0,drag=null,preferredX=null,affinity=null;
function physicalScale(){
    const pct=parseInt($('#magnify').value)||0;
    const fit=Math.min(1.5,Math.max(1,paper.clientWidth-28)/width());
    return Math.max(1,Math.round(width()*(pct?pct/100:fit)*window.devicePixelRatio))/width();
}
function resetSurface(){
    ++pane.token;cancelAnimationFrame(frame);
    rows=[];surface=null;affinity=preferredX=null;
    painted.replaceChildren();overlay.replaceChildren();
    sheet.hidden=!pane.doc;
    pane.dimensions='';
}
function surfaceError(e){
    pane.notice.textContent='組版エラー　'+e.message;
    surface=null;painted.replaceChildren();overlay.replaceChildren();
}
function queueLayout(){
    if(!pane.doc||view!=='write'||printing)return;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>preview(false,pane.doc,pane));
}
// Map displayed character boundaries back to UTF-16 positions in the editable text.
// A variable expansion is one source token. Dictionary ruby consumes ordinary characters.
function offsetMap(el,job){
    const map=[0];
    function add(count,end,atomic){
        if(!count){map[map.length-1]=end;return}
        for(let i=count-1;i>=0;i--)map.push(atomic&&i?map.at(-1):end-i);
        map[map.length-1]=end;
    }
    let offset=0;
    function walk(n){
        if(n.nodeType===1&&n.localName==='ruby'){
            const base=[...n.childNodes].filter(c=>c.nodeName!=='RT').map(c=>c.textContent).join('').trim();
            const start=offset;
            offset+=n.textContent.length;
            for(let i=1;i<=base.length;i++)map.push(i===base.length?offset:start+i);
        }else if(n.nodeType===3){
            const pattern=/【([^【】/]+)\/[^】]*】|[\\￥¥]([vn])\[(\d+)\]|[\r\n]/gi;
            let pos=0;
            for(const m of n.data.matchAll(pattern)){
                const len=m.index-pos;offset+=len;add(len,offset);
                offset+=m[0].length;
                if(m[1]!=null){
                    const size=m[1].trim().length;
                    for(let i=1;i<=size;i++)map.push(i===size?offset:offset-m[0].length+1+i);
                }else if(m[2]){
                    const value=m[2].toLowerCase()==='v'?job.vars[+m[3]]??0:job.actors[+m[3]]??'';
                    add(String(value).length,offset,true);
                }else add(0,offset);
                pos=m.index+m[0].length;
            }
            offset+=n.data.length-pos;add(n.data.length-pos,offset);
        }else n.childNodes.forEach(walk);
    }
    if(el)walk(el);
    return map;
}
function makeRows(job){
    const result=[],blocks=[...editor.childNodes];
    let y=job.margin,block=-1,offsets=[],cursor=0;
    for(const [i,item] of job.items.entries()){
        if(block!==item.block){
            block=item.block;offsets=offsetMap(blocks[block],job);cursor=0;
        }
        const row=(nodes,top,h,shift=0)=>{
            const points=[];
            let x=job.marginX+(item.indent||10)+shift;
            function stop(){points.push({x,offset:offsets[cursor]??offsets.at(-1)})}
            stop();
            for(const n of nodes){
                if(n.type==='text'){x+=n.w;cursor++;stop()}
                else for(const part of n.mappings){x+=part.baseW;cursor++;stop()}
            }
            result.push({block,points,y:top,h,ink:item.fSize||zoom,ruby:item.rSpace||Math.max(10,Math.round(zoom*.45)),title:item.type==='titleBlock',image:item.type==='image'});
        };
        if(item.type==='titleBlock'){
            if(i)y+=16;
            item.textLines.forEach((l,j)=>row(l.nodes,y+4+j*item.lHeight,item.lHeight,l.shift));
            y+=item.totalBlockHeight+10;
        }else if(item.type==='textLine'){
            row(item.lineNodes,y,item.lHeight);y+=item.lHeight;
        }else{
            const h=item.type==='image'?item.height+job.lineHeight:job.lineHeight;
            row([],y,h);y+=h;
        }
    }
    return result;
}
function showSurface(job){
    surface=job;rows=makeRows(job);affinity=null;
    sheet.style.backgroundColor=job.design?.bg||project.settings?.BgColor||'#fdfdfd';
    resizeSurface();
    
    if(pane.restore){
        paper.scrollTop=pane.restore.y;paper.scrollLeft=pane.restore.x;pane.restore=null;
        renderStrips();drawSelection(false);
    }else if(document.activeElement===editor)drawSelection(true);
}
function resizeSurface(){
    if(!surface||view!=='write')return;
    const b=surface.bitmap,physical=physicalScale();
    ratio=physical/window.devicePixelRatio;
    sheet.style.width=b.width*ratio+'px';sheet.style.height=Math.ceil(b.height*physical)/window.devicePixelRatio+'px';
    const px=Math.round(b.width*physical);
    pane.dimensions=`組版幅 ${b.width}　描画幅 ${px} px`+(surface.missing.length?'　画像不足 '+surface.missing.length+' 件':'');
    pane.description='表示倍率 '+Math.round(ratio*100)+'% ・ Windows 倍率 '+Math.round(window.devicePixelRatio*100)+'%'+
        (project.screen?' ・ '+(surface.high?'高解像度':'通常')+'画像優先':'');
    if(activePane===pane){$('#dimensions').textContent=pane.dimensions;$('#dimensions').title=pane.description}
    painted.replaceChildren();renderStrips();drawSelection(false);
}
function renderStrips(){
    if(!surface||view!=='write')return;
    const b=surface.bitmap,pxWidth=Math.round(b.width*ratio*window.devicePixelRatio);
    const scale=pxWidth/b.width,step=1024;
    const top=(paper.getBoundingClientRect().top-sheet.getBoundingClientRect().top)*window.devicePixelRatio;
    const paperHeight=b.paper?Math.max(b.height,sheet.getBoundingClientRect().height/ratio):b.height;
    const low=Math.max(0,Math.floor(top/step)-1),high=Math.min(Math.ceil(paperHeight*scale/step)-1,Math.floor((top+paper.clientHeight*window.devicePixelRatio)/step)+1);
    const keep=new Set();
    for(const c of [...painted.children]){
        const n=+c.dataset.strip;
        if(n<low||n>high)c.remove();else keep.add(n);
    }
    for(let n=low;n<=high;n++){
        if(keep.has(n))continue;
        const y=n*step,pixels=Math.min(step,Math.ceil(paperHeight*scale)-y);
        const c=b.strip(pxWidth,y,pixels,{paperHeight});c.dataset.strip=n;
        c.style.cssText=`position:absolute;left:0;top:${y/window.devicePixelRatio}px;width:${pxWidth/window.devicePixelRatio}px;height:${pixels/window.devicePixelRatio}px`;
        painted.append(c);
    }
}
function layoutResize(){
    cancelAnimationFrame(resizeFrame);
    resizeFrame=requestAnimationFrame(()=>{
        if(!surface||view!=='write'||printing)return;
        if(surface.high!==highAssets(pane))queueLayout();else resizeSurface();
    });
}
const observer=new window.ResizeObserver(layoutResize);observer.observe(paper);
window.addEventListener('resize',layoutResize,{signal});
function watchDisplay(){
    window.matchMedia('(resolution: '+window.devicePixelRatio+'dppx)').addEventListener('change',()=>{layoutResize();watchDisplay()},{once:true,signal});
}
watchDisplay();
paper.addEventListener('scroll',()=>{
    renderStrips();
    if(pane.doc&&!pane.restore){pane.doc.scroll=paper.scrollTop;pane.doc.left=paper.scrollLeft}
});
function positionOf(node,offset){
    if(node===editor){
        const end=offset>=editor.childNodes.length;
        return {block:end?Math.max(0,offset-1):offset,offset:end?editor.lastChild?.textContent.length||0:0};
    }
    let el=node;while(el&&el.parentNode!==editor)el=el.parentNode;
    if(!el)return null;
    const r=document.createRange();r.selectNodeContents(el);r.setEnd(node,offset);
    return {block:[...editor.childNodes].indexOf(el),offset:r.toString().length};
}
function locationOf({block,offset}){
    const el=editor.childNodes[block];
    if(!el)return [editor,editor.childNodes.length];
    if(el.nodeType===3)return [el,Math.min(offset,el.length)];
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
        const n=walker.currentNode;
        if(offset<=n.length){
            if(n.parentElement.closest('rt')){
                const ruby=n.parentElement.closest('ruby');
                if(ruby)return [ruby.parentNode,[...ruby.parentNode.childNodes].indexOf(ruby)+1];
            }
            return [n,offset];
        }
        offset-=n.length;
    }
    return [el,0];
}
function visual(pos){
    if(!pos)return null;
    let fallback;
    for(const line of rows){
        if(line.block!==pos.block)continue;
        const p=line.points.find(p=>p.offset>=pos.offset)||line.points.at(-1);
        fallback={line,p};
        if(line===affinity&&p.offset===pos.offset)return fallback;
        if(pos.offset<line.points.at(-1).offset||pos.offset===line.points.at(-1).offset&&affinity===line)return fallback;
    }
    return fallback;
}
function nearest(line,x){
    const points=line.points;
    let p=points[0];
    for(const next of points){
        if(x<(p.x+next.x)/2)break;
        p=next;
    }
    return {block:line.block,offset:p.offset,line};
}
function hit(clientX,clientY){
    const rect=sheet.getBoundingClientRect(),x=(clientX-rect.left)/ratio,y=(clientY-rect.top)/ratio;
    const line=rows.find(l=>y<l.y+l.h);
    if(line)return nearest(line,x);
    if(rows.length)return nearest(rows.at(-1),Infinity);
}
function drawSelection(scroll=false){
    overlay.replaceChildren();
    if(!surface||view!=='write'||!rows.length)return;
    const sel=getSelection();
    if(!sel.rangeCount||!editor.contains(sel.focusNode)||!editor.contains(sel.anchorNode))return;
    const range=sel.getRangeAt(0),focus=visual(positionOf(sel.focusNode,sel.focusOffset));
    if(!focus)return;
    const {line,p}=focus;
    function box(cls,x,y,w,h){
        const el=document.createElement('div');el.className=cls;
        el.style.cssText=`left:${x*ratio}px;top:${y*ratio}px;width:${Math.max(1.5,w*ratio)}px;height:${h*ratio}px`;
        overlay.append(el);
    }
    if(!sel.isCollapsed){
        const a=positionOf(range.startContainer,range.startOffset),b=positionOf(range.endContainer,range.endOffset);
        for(const l of rows){
            if(l.block<a.block||l.block>b.block)continue;
            const points=l.points.filter(t=>(l.block!==a.block||t.offset>=a.offset)&&(l.block!==b.block||t.offset<=b.offset));
            if(points.length>1||l.points.length===1&&points.length)box('mark',points[0].x,l.y,Math.max(5,points.at(-1).x-points[0].x),l.h);
        }
    }else if(document.activeElement===editor){
        box(pane.composing?'caret composing':'caret',p.x,line.y+line.ruby-2,0,line.ink+4);
    }
    if(document.activeElement!==editor)return;
    // Position the native insertion point for Windows IME candidate windows.
    const caret=range.cloneRange();caret.collapse(false);
    const rc=caret.getBoundingClientRect(),origin=editor.getBoundingClientRect();
    const sx=p.x*ratio,sy=(line.y+line.ruby)*ratio;
    editor.style.transform=`translate(${sx-(rc.height?rc.left-origin.left:0)}px,${sy-(rc.height?rc.top-origin.top:0)}px)`;
    if(scroll){
        const rect=sheet.getBoundingClientRect(),viewport=paper.getBoundingClientRect();
        const y=rect.top+sy,x=rect.left+sx;
        if(y<viewport.top+14)paper.scrollTop+=y-viewport.top-42;
        else if(y+line.ink*ratio>viewport.bottom-14)paper.scrollTop+=y+line.ink*ratio-viewport.bottom+42;
        if(x<viewport.left+4)paper.scrollLeft+=x-viewport.left-24;
        else if(x>viewport.right-12)paper.scrollLeft+=x-viewport.right+24;
    }
}
function selectTo(pos,anchor=null,scroll=true){
    const active=locationOf(pos),start=anchor?locationOf(anchor):active;
    editor.focus({preventScroll:true});affinity=pos.line;
    getSelection().setBaseAndExtent(...start,...active);
    drawSelection(scroll);
}
painted.onpointerdown=e=>{
    if(e.button!==0||!rows.length)return;
    e.preventDefault();
    const p=hit(e.clientX,e.clientY),sel=getSelection();
    const anchor=e.shiftKey?positionOf(sel.anchorNode,sel.anchorOffset):null;
    preferredX=null;
    selectTo(p,anchor,false);drag=anchor||p;if(e.isTrusted)painted.setPointerCapture(e.pointerId);
};
painted.onpointermove=e=>{
    if(!drag||!painted.hasPointerCapture(e.pointerId))return;
    const pos=hit(e.clientX,e.clientY);if(pos)selectTo(pos,drag,true);
};
painted.onlostpointercapture=()=>drag=null;
painted.ondblclick=e=>{
    const p=hit(e.clientX,e.clientY);if(!p)return;
    const text=editor.childNodes[p.block]?.textContent||'';
    const segment=new Intl.Segmenter('ja',{granularity:'word'}).segment(text).containing(Math.min(p.offset,text.length-1));
    if(segment)selectTo({...p,offset:segment.index+segment.segment.length},{...p,offset:segment.index});
};
document.addEventListener('selectionchange',()=>{
    if(view!=='write')return;
    rememberSelection();drawSelection(false);
},{signal});
editor.addEventListener('focus',()=>{focusPane(pane);drawSelection(false)});
editor.addEventListener('blur',()=>drawSelection(false));
editor.addEventListener('keydown',e=>{
    if(e.isComposing||!surface||e.ctrlKey||e.altKey)return;
    const sel=getSelection(),focus=visual(positionOf(sel.focusNode,sel.focusOffset));
    if(!focus)return;
    const {line,p}=focus,idx=rows.indexOf(line);
    let target;
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        preferredX??=p.x;
        target=nearest(rows[idx+(e.key==='ArrowUp'?-1:1)]||line,preferredX);
    }else{
        preferredX=null;
        if(e.key==='Home'||e.key==='End')target=nearest(line,e.key==='Home'?-Infinity:Infinity);
        else if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&(sel.isCollapsed||e.shiftKey)){
            const step=e.key==='ArrowRight'?1:-1,places=line.points;
            let at=places.indexOf(p)+step;
            while(places[at]?.offset===p.offset)at+=step;
            if(places[at])target={line,block:line.block,offset:places[at].offset};
            else if(rows[idx+step])target=nearest(rows[idx+step],step>0?-Infinity:Infinity);
        }
    }
    if(target){
        e.preventDefault();
        selectTo(target,e.shiftKey?positionOf(sel.anchorNode,sel.anchorOffset):null);
    }
});
paper.addEventListener('wheel',e=>{
    if(!e.ctrlKey||!surface)return;
    e.preventDefault();
    const scale=$('#magnify'),values=[...scale.options].slice(1).map(o=>parseInt(o.value));
    const pct=Math.round(ratio*100);
    const next=e.deltaY<0?values.find(n=>n>pct):values.reverse().find(n=>n<pct);
    if(!next)return;
    scale.value=next+'%';scale.onchange({target:scale});
},{passive:false});

function rememberSelection(){
    const s=getSelection();
    if(!s||!pane.doc||!editor.contains(s.anchorNode)||!editor.contains(s.focusNode))return;
    pane.doc.cursor={anchor:positionOf(s.anchorNode,s.anchorOffset),focus:positionOf(s.focusNode,s.focusOffset)};
}
function restoreSelection(){
    if(!pane.doc)return;
    const saved=pane.doc.cursor;
    if(saved?.focus)selectTo(saved.focus,saved.anchor,false);
    else selectTo({block:0,offset:0},null,false);
}
function cancel(){
    ++pane.token;cancelAnimationFrame(frame);cancelAnimationFrame(resizeFrame);
}
function dispose(){cancel();abort.abort();observer.disconnect()}
Object.assign(pane,{physicalScale,resetSurface,surfaceError,queueLayout,showSurface,layoutResize,drawSelection,
    rememberSelection,restoreSelection,positionOf,hit,selectTo,dispose,cancel});
Object.defineProperties(pane,{rows:{get:()=>rows},ratio:{get:()=>ratio}});
}

