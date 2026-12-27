// Keep the plugin's widths in logical pixels and rasterize each visible strip at the
// physical pixel size of its destination. Resizing never stretches a cached bitmap.
const measure=document.createElement('canvas').getContext('2d');
class Bitmap{
    constructor(width,height){
        this.width=width;this.height=Math.ceil(height);this.ops=[];
    }
    font(){return (this.fontBold?'bold ':'')+this.fontSize+'px '+(this.fontFace||'sans-serif')}
    measureTextWidth(text){measure.font=this.font();return measure.measureText(text).width}
    fillRect(x,y,w,h,color){this.ops.push({x,y,w,h,color})}
    drawText(text,x,y,w,h){
        this.ops.push({x,y,w,h,text,font:this.font(),color:this.textColor,base:Math.round(y+h/2+this.fontSize*.35)});
    }
    blt(b,sx,sy,sw,sh,x,y,w,h){
        this.ops.push({x,y,w,h,img:b.img,sx:sx*b.density,sy:sy*b.density,sw:sw*b.density,sh:sh*b.density});
    }
    handoutLayer(x,y,w,h,paint,paper){
        if(paper)this.paper=paint;
        else this.ops.push({x,y,w,h,paint});
    }
    strip(pxWidth,top,pixels,{pageMargin=0,paperHeight=this.height,canvas=document.createElement('canvas')}={}){
        const scale=pxWidth/this.width;
        canvas.width=pxWidth;canvas.height=pixels;
        const c=canvas.getContext('2d',{alpha:true});
        if(this.paper){
            c.setTransform(scale,0,0,scale,0,pageMargin?0:-top);
            this.paper(c,this.width,pageMargin?pixels/scale:paperHeight);
        }
        c.setTransform(scale,0,0,scale,0,pageMargin*scale-top);
        c.imageSmoothingQuality='high';
        const start=top/scale,end=(top+pixels)/scale-2*pageMargin;
        if(pageMargin){c.beginPath();c.rect(0,start,this.width,end-start);c.clip()}
        for(const op of this.ops){
            const {x,y,w,h}=op;
            if(y+h+8<start||y-8>end||this.paper&&op===this.ops[0])continue;
            if(op.paint){c.save();c.translate(x,y);op.paint(c,w,h);c.restore();continue}
            if(op.img)c.drawImage(op.img,op.sx,op.sy,op.sw,op.sh,x,y,w,h);
            else{
                c.fillStyle=op.color;
                if(op.text!=null){c.font=op.font;c.fillText(op.text,x,op.base,w)}
                else c.fillRect(x,y,w,h);
            }
        }
        return canvas;
    }
}
function Sprite(){}
Number.prototype.clamp=function(lo,hi){return Math.max(lo,Math.min(hi,this.valueOf()))};
window.MadamisRendererStandalone=true;
function engine(params,dict,images,values,names){
    window.MadamisRubyDictionary=dict;
    const PluginManager={parameters:()=>params},Graphics={width:params.HtmlWidth,height:params.HtmlHeight};
    const $gameSystem={_activeTabId:'ho',initMadamisColors(){},_madamisColors:{
        bg:params.BgColor||'#fdfdfd',text:params.DefaultTextColor||'#333333',
        bigBg:params.BigTitleBgColor||'#222266',bigText:params.BigTitleTextColor||'#ffffff',
        subBg:params.SubTitleBgColor||'#ccebff',subText:params.SubTitleTextColor||'#003856',
        smallBg:params.SmallTitleBgColor||'#d1e7dd',smallText:params.SmallTitleTextColor||'#0f5132'
    }};
    const $gameVariables={value:id=>String(values[id]??0).replace(/\\V\[/ig,'￥V[')};
    const $gameActors={actor:id=>({name:()=>names[id]??''})};
    const ImageManager={loadBitmap:(_,name)=>images.get(name+'.png')};
    /*renderer*/
    const renderer=Object.create(window.Madamis_RendererClass.prototype);
    return Object.assign(renderer,{_currentOwnerTabId:'ho',_contentLoadToken:1,_btnZoomUp:{},_btnZoomDown:{},_tabContentCache:{},_maxScrollY:0,refreshHtml(){}});
}
const pictures=new Map();
function loadPicture(name,folder){
    const key=folder+'/'+name;
    if(!pictures.has(key))pictures.set(key,call('image',{name,folder}).then(async src=>{
        const img=new Image();img.src=src;await img.decode();return img;
    }).catch(()=>null));
    return pictures.get(key);
}
function highAssets(pane=activePane){
    const p=project.screen;
    if(!p)return false;
    if(prefs.assetMode==='normal')return false;
    if(prefs.assetMode==='high')return true;
    return p.RenderMode!=='normal'&&project.limit>1&&(p.RenderMode==='maximum'||pane.physicalScale()>1);
}
async function picture(name,high=highAssets()){
    if(!project.images.includes(name))return null;
    const normal=(project.normal||project.images).includes(name)?await loadPicture(name,'img'):null;
    const base=normal?{img:normal,width:normal.width,height:normal.height,density:1}:null;
    if(!high&&base)return base;
    for(const [folder,files,fallback] of [['imgHiDPI',project.high,bound(project.screen?.HiDPIScale,1,16,2)],['img2x',project.twice,2]]){
        if(!files?.includes(name))continue;
        const img=await loadPicture(name,folder);if(!img)continue;
        const density=normal?img.width/normal.width:fallback;
        if(density<1||!Number.isInteger(density)||normal&&img.height!==normal.height*density)continue;
        return {img,density,width:img.width/density,height:img.height/density};
    }
    return base;
}

function pairs(s,sep){
    return Object.fromEntries((s||'').split('\n').map(line=>line.split(sep).map(x=>x.trim())).filter(([id,v])=>/^\d+$/.test(id)&&v!=null));
}
function dictionary(){
    return csv.split(/\r?\n/).map(row=>row.split(',').map(x=>x.trim())).filter(([b,r])=>b&&r)
        .map(([base,ruby])=>({base,ruby})).sort((a,b)=>b.base.length-a.base.length);
}
let zoom=16,printing=false;
async function preview(forPrint=false, manuscript=doc,pane=activePane){
    const token=forPrint?null:++pane.token;
    if(!manuscript||(!forPrint&&(view!=='write'||printing)))return;
    const html=!forPrint&&pane.composing?htmlDoc('',toBlocks(pane.editor),manuscript.text):manuscript.text||'<div></div>';
    const images=new Map(),missing=[],high=highAssets(pane);
    const names=html.toLowerCase().includes('<img')?[...getBody(html).querySelectorAll('img[src]')].map(n=>imageName(n.getAttribute('src'))):[];
    const design=designOf(html);
    const inlineNames=new Set(names);
    if(design?.image)names.push(design.image);
    for(const name of new Set(names)){
        let pic=await picture(name,high);
        if(!forPrint&&token!==pane.token)return;
        if(!pic){
            missing.push(name);
            if(!inlineNames.has(name))continue;
            const img=document.createElement('canvas');img.width=500;img.height=55;
            const c=img.getContext('2d');c.fillStyle='#fff1d9';c.fillRect(0,0,500,55);
            c.fillStyle='#884411';c.font='16px sans-serif';c.fillText('画像なし  '+name,15,34);
            pic={img,width:img.width,height:img.height,density:1};
        }
        images.set(name,{...pic,addLoadListener(fn){queueMicrotask(fn)}});
    }
    const params={...project.settings,HtmlWidth:width(),HtmlHeight:height()};
    const vars=pairs(prefs.vars,'='),actors={...project.actors,...pairs(prefs.names,'=')};
    const r=engine(params,dictionary(),images,vars,actors);
    r._baseFontSize=zoom;r._currentHtmlRawText=html;
    const original=r.finalizeHtmlRender;
    let job=null,failure;
    r.finalizeHtmlRender=function(...args){
        if(!forPrint&&token!==pane.token)return;
        try{
            original.apply(this,args);
            job={bitmap:r._fullTextBitmap,items:args[0],marginX:args[1],margin:args[2],lineHeight:args[3],missing,high,vars,actors,design};
            if(!forPrint)pane.showSurface(job);
        }catch(e){if(forPrint)failure=e;else pane.surfaceError(e)}
    };
    try{r.prepareRenderHtml()}catch(e){if(forPrint)failure=e;else pane.surfaceError(e)}
    if(names.length)await Promise.resolve();
    if(failure)throw failure;
    return job;
}
function bound(v,lo,hi,def){return Number.isFinite(+v)&&+v>=lo&&+v<=hi?Math.round(+v):def}
function width(){return bound(prefs.width||project.settings?.HtmlWidth,240,3840,800)}
function height(){return bound(prefs.height||project.settings?.HtmlHeight,200,4000,900)}
function size(){return bound(prefs.size||project.settings?.DefaultFontSize,12,60,project.settings?22:16)}
// Cut only at ContentRenderer block boundaries. No DOM from the editor is printed.
function pageSlices({bitmap,items,margin,lineHeight}){
    const limit=Math.floor(bitmap.width*275/190),pages=[];
    const inset=bitmap.paper?margin:0;
    let top=inset,y=margin;
    for(const [i,item] of items.entries()){
        const height=item.type==='titleBlock'?item.totalBlockHeight+10+(i?16:0):
            item.type==='image'?item.height+lineHeight:item.type==='emptyLine'?lineHeight:item.lHeight;
        if(y>margin&&y>top&&y+height-top+2*inset>limit){pages.push([top,y]);top=y}
        y+=height;
    }
    if(y>top)pages.push([top,Math.min(bitmap.height,y+margin-inset)]);
    return pages;
}
