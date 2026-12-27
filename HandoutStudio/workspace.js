// A document has one live editing surface. Other tabs keep their cursor and scroll position on the document.
let panes=[],activePane=null,dragTab=null,serial=0;
const detached=new Map();
function resetWorkspace(){
    for(const [d,w] of detached){detached.delete(d);clearTimeout(w.timer);if(!w.ref.closed)w.api?.dispose();call('closeWindow',{key:w.key})}
    for(const p of panes)p.dispose();
    panes=[];activePane=editor=doc=null;$('#panes').replaceChildren();
}
function layoutResize(){panes.forEach(p=>p.layoutResize())}
function queueLayout(){panes.forEach(p=>p.queueLayout())}
function paneFor(d){return panes.find(p=>p.tabs.includes(d))}
function createPane(after){
    const root=document.createElement('div');
    root.className='editPane';
    root.innerHTML=`<div class="tabBar"><div class="tabs"></div><button class="paneMenu" title="タブと分割の操作">•••</button></div>
        <div class="paper"><div class="notice"></div><div class="sheet"><div class="preview"></div><div class="selection"></div>
        <div class="inputLayer"><div class="editor" contenteditable="true" spellcheck="false" role="textbox"></div></div></div></div>`;
    const p={root,token:0,tabs:[],doc:null,composing:false};
    for(const k of ['paper','notice','sheet','editor','selection','preview'])p[k]=root.querySelector('.'+k);
    p.painted=p.preview;p.overlay=p.selection;
    bindSurface(p);bindEditor(p);
    p.paper.addEventListener('pointerdown',()=>focusPane(p),true);
    root.querySelector('.tabs').onwheel=e=>{
        if(!e.deltaY)return;
        e.currentTarget.scrollLeft+=e.deltaY;e.preventDefault();
    };
    root.querySelector('.paneMenu').onclick=e=>tabMenu(e,p,p.doc);
    root.ondragover=e=>{if(dragTab){e.preventDefault();root.classList.add('dropTarget')}};
    root.ondragleave=e=>{if(!root.contains(e.relatedTarget))root.classList.remove('dropTarget')};
    root.ondrop=e=>{
        if(!dragTab)return;
        e.preventDefault();root.classList.remove('dropTarget');
        const target=e.target.closest('.docTab')?.item;
        moveTab(dragTab,p,target);dragTab=null;
    };
    if(after){panes.splice(panes.indexOf(after)+1,0,p);after.root.after(root)}
    else{panes.push(p);$('#panes').append(root)}
    dividers();
    return p;
}
function dividers(){
    $$('#panes .divider').forEach(el=>el.remove());
    for(const [i,p] of panes.entries()){
        p.root.style.flex='';
        if(!i)continue;
        const left=panes[i-1],bar=document.createElement('div');
        bar.className='divider';p.root.before(bar);
        let start,x,y;
        bar.onpointerdown=e=>{
            start=e.clientX;x=left.root.offsetWidth;y=p.root.offsetWidth;
            for(const a of panes)a.root.style.flex=a.root.offsetWidth+' 1 0px';
            bar.setPointerCapture(e.pointerId);
        };
        bar.onpointermove=e=>{
            if(!bar.hasPointerCapture(e.pointerId))return;
            const diff=Math.min(y-290,Math.max(290-x,e.clientX-start));
            left.root.style.flexGrow=x+diff;p.root.style.flexGrow=y-diff;
        };
        bar.ondblclick=()=>panes.forEach(a=>a.root.style.flex='');
    }
}
function stash(p){
    if(!p?.doc)return;
    p.rememberSelection();
    if(!p.restore){p.doc.scroll=p.paper.scrollTop;p.doc.left=p.paper.scrollLeft}
    p.doc.typed=0;
}
function showDoc(p,d){
    if(p.doc===d&&p.loaded===d?.text)return;
    if(p.composing)p.editor.blur();
    stash(p);p.doc=d;p.loaded=d?.text;p.composing=false;
    p.resetSurface();p.editor.contentEditable=String(!!d);
    p.editor.innerHTML=d?rich(d.text):'';
    p.editor.setAttribute('aria-label',d?d.name+' 本文':'本文');
    p.restore=d?{y:d.scroll||0,x:d.left||0}:null;
    p.queueLayout();
}
function refreshPanes(){
    for(const p of panes)showDoc(p,p.doc);
    tabBars();
}
function tabBars(){
    $('#mergeTabs').hidden=panes.length<2;
    for(const p of panes){
        const bar=p.root.querySelector('.tabs'),d=p.doc;
        p.root.classList.toggle('active',p===activePane);
        p.editor.setAttribute('aria-label',d?d.name+' 本文':'本文');
        p.notice.textContent=!d?(docs.length?'左の一覧から原稿を開いてください。':'左上の ＋ から原稿を作成してください。'):d.encoding!=='UTF-8'?'保存時に UTF-8 に変換します。':'';
        bar.replaceChildren();
        for(const item of p.tabs){
            const t=document.createElement('div'),current=item===d;
            t.item=item;t.className='docTab'+(current?' current':'');t.draggable=!owner;
            const title=displayTitle(item),name=item.meta.actor;
            const repeated=docs.some(other=>other!==item&&groupOf(other)===groupOf(item)&&displayTitle(other)===title);
            const caption=repeated?idOf(item.name)+'　'+title:title;
            t.innerHTML=`<button class="openTab" title="${esc(label(item))}"><span class="truncate">${esc(personal(item.meta.role)?name+' / '+caption:caption)}</span>${dirty(item)?'<span class="dot"></span>':''}</button><button class="closeTab" title="${owner?'元のウィンドウに戻す':'タブを閉じる（Ctrl+W）'}" aria-label="${esc(item.name)} を閉じる">×</button>`;
            t.querySelector('.openTab').onclick=()=>activate(item);
            t.querySelector('.closeTab').onclick=()=>closeTab(p,item);
            t.onauxclick=e=>{if(e.button===1)closeTab(p,item)};
            t.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();tabMenu(e,p,item)};
            t.ondragstart=e=>{dragTab=item;e.dataTransfer.setData('text/plain',item.name);e.dataTransfer.effectAllowed='move'};
            t.ondragend=e=>{
                $$('.dropTarget').forEach(el=>el.classList.remove('dropTarget'));
                if(dragTab&&e.dataTransfer.dropEffect==='none'&&(e.clientX<0||e.clientX>window.innerWidth||e.clientY<0||e.clientY>window.innerHeight))detach(item);
                dragTab=null;
            };
            bar.append(t);
        }
        const tab=bar.querySelector('.current');
        if(tab){
            if(tab.offsetLeft<bar.scrollLeft)bar.scrollLeft=tab.offsetLeft;
            if(tab.offsetLeft+tab.offsetWidth>bar.scrollLeft+bar.clientWidth)bar.scrollLeft=tab.offsetLeft+tab.offsetWidth-bar.clientWidth;
        }
    }
    if(owner&&doc)document.title=(dirty(doc)?'● ':'')+doc.name+'  |  綴り';
}
function focusPane(p,force=false){
    if(!p||(!force&&p===activePane&&doc===p.doc))return;
    if(activePane!==p)stash(activePane);
    activePane=p;doc=p.doc;editor=p.editor;
    list();updateHeader();updateCount();
    if(view==='write')extra();
}
function activate(d,index=-1,word=''){
    if(d&&detached.has(d)){
        const w=detached.get(d);call('focusWindow',{key:w.key});
        if(index>=0)w.api?.jump(index,word);
        return
    }
    const p=paneFor(d)||activePane||createPane();
    if(d&&!p.tabs.includes(d))p.tabs.push(d);
    showDoc(p,d);focusPane(p,true);
    if(view!=='write')switchView('write');
    $('.file.selected')?.scrollIntoView({block:'nearest'});
    p.root.scrollIntoView({block:'nearest',inline:'nearest'});
    if(index>=0)jump(index,word);
    else if(d&&!dlg.open)p.restoreSelection();
}
function removeTab(p,d){
    const i=p.tabs.indexOf(d);
    if(i<0)return;
    p.tabs.splice(i,1);
    if(p.doc!==d)return;
    stash(p);
    if(!p.tabs.length&&panes.length>1){
        p.dispose();p.root.remove();
        const index=panes.indexOf(p);panes.splice(index,1);dividers();
        if(p===activePane)activePane=panes[Math.max(0,index-1)];
    }else showDoc(p,p.tabs[Math.min(i,p.tabs.length-1)]);
}
function closeTab(p,d){
    if(owner){owner.dock();return}
    if(!p||!d)return;
    removeTab(p,d);focusPane(activePane,true);
    if(activePane.doc)activePane.restoreSelection();
    if(dirty(d)&&docs.includes(d))toast('変更は保持しています。「すべて保存」で保存できます。');
}
function cycleTab(step){
    const files=panes.flatMap(p=>p.tabs);
    if(files.length)activate(files[(files.indexOf(doc)+step+files.length)%files.length]);
}
function moveTab(d,p,before){
    if(!d||d===before)return;
    const old=paneFor(d);
    if(old!==p&&old)removeTab(old,d);
    if(old===p)p.tabs.splice(p.tabs.indexOf(d),1);
    p.tabs.splice(before?p.tabs.indexOf(before):p.tabs.length,0,d);
    showDoc(p,d);activate(d);
}
function canSplit(d){return !!doc&&!owner&&!detached.has(d)&&(d!==doc||activePane.tabs.length>1)}
function splitDoc(d){
    if(!canSplit(d)){activate(d);return}
    const old=paneFor(d);
    if(old&&old!==activePane&&old.tabs.length===1){activate(d);return}
    const p=createPane(activePane);
    moveTab(d,p);
}
function chooseSplit(){
    const files=docs.filter(d=>canSplit(d)&&d!==doc&&(!paneFor(d)||paneFor(d).doc!==d));
    if(!files.length){toast('ほかの原稿はすでに表示中です');return}
    show('右に並べて開く',`<div class="pickDoc">${files.map((d,i)=>`<button class="listrow" data-pick="${i}">${esc(label(d))}</button>`).join('')}</div>`);
    $$('[data-pick]').forEach(b=>b.onclick=()=>{dlg.close();splitDoc(files[b.dataset.pick])});
}
function mergePanes(){
    const d=doc;
    for(const p of [...panes])if(p!==activePane){
        stash(p);activePane.tabs.push(...p.tabs);p.dispose();p.root.remove();
    }
    panes=[activePane];dividers();activate(d);
}
function tabMenu(e,p,d){
    if(!d)return;
    const rect=e.currentTarget.getBoundingClientRect();
    showMenu(e.clientX||rect.left,e.clientY||rect.bottom,d.name,owner?[['元のウィンドウに戻す',owner.dock]]:[
        ['右に分割',()=>{focusPane(p);splitDoc(d)},'',p.tabs.length>1],
        ['別ウィンドウに分離',()=>detach(d)],
        ['分割を解除してタブにまとめる',mergePanes,'',panes.length>1],
        null,['タブを閉じる',()=>closeTab(p,d),'Ctrl+W'],
        ['この列の他のタブを閉じる',()=>{p.tabs=[d];activate(d)},'',p.tabs.length>1]
    ]);
}
$('#mergeTabs').onclick=mergePanes;
$('#splitOpen').onclick=chooseSplit;
$('#popOut').onclick=()=>owner?owner.dock():detach(doc);


// Secondary WebViews share the live manuscript and route storage through this project's main window.
function windowMenu(d){
    return [['別ウィンドウを表示',()=>activate(d)],['このウィンドウに戻す',()=>dock(d)]];
}
function refreshWindows(){
    for(const [d,w] of detached)if(!w.ref.closed){w.dirty=dirty(d);w.api?.refresh()}
}
function childEditor(){
    document.body.classList.add('detached');
    $('.dochead').append($('#saveAll'));
    $('#popOut').textContent='↙ 元のウィンドウに戻す';
    project=owner.project;docs=owner.docs;prefs=owner.prefs;plan=owner.plan;
    const refresh=()=>{
        const state=owner.state();
        csv=state.csv;savedCsv=state.savedCsv;prefs=state.prefs;zoom=state.zoom;
        refreshPanes();updateHeader();queueLayout();
    };
    $('#magnify').value=prefs.magnify||'0';
    refresh();activate(owner.d);
    return {refresh,jump,dispose:()=>{stash(activePane);resetWorkspace()},pane:activePane,edit};
}
function detach(d){
    if(!d||owner||busy||activePane?.composing)return;
    if(detached.has(d)){activate(d);return}
    const key='Studio'+(++serial);
    const ref=window.open('about:blank',key,'popup');
    if(!ref){toast('別ウィンドウを開けませんでした');return}
    const w={key,ref,dirty:dirty(d)};
    detached.set(d,w);
    w.timer=setTimeout(()=>{if(!w.api&&detached.get(d)===w){dock(d);toast('別ウィンドウを開けませんでした')}},8000);
}
function windowReady(key){
    const d=[...detached.keys()].find(item=>detached.get(item).key===key);
    if(!d)return;
    const w=detached.get(d);
    try{
        const ref=w.ref,other=ref.document;
        clearTimeout(w.timer);
        const p=paneFor(d);
        if(p)stash(p);
        other.head.replaceChildren(other.importNode(document.querySelector('style'),true));
        other.body.replaceWith(other.importNode(shell,true));
        w.api=startStudio(ref,{
            project,docs,plan,prefs,d,call,
            state:()=>({csv,savedCsv,prefs,zoom}),
            modified:()=>{if(dirty(d)!==w.dirty){list();w.dirty=dirty(d)}schedule()}, 
            tidy:()=>{call('focusWindow',{key:''});tidyDialog({targetDoc:d.name})},
            save:async()=>{
                if(dlg.open){await call('focusWindow',{key:''});return}
                await save(true);
                if(dlg.open)await call('focusWindow',{key:''});
                else w.api?.refresh();
            },
            dock:()=>dock(d)
        });
        if(p)removeTab(p,d);
        focusPane(activePane,true);
        list();
    }catch(e){
        detached.delete(d);call('closeWindow',{key});fail(e);
    }
}
function dock(d){
    const w=detached.get(d);
    if(!w)return;
    clearTimeout(w.timer);detached.delete(d);w.api?.dispose();
    call('closeWindow',{key:w.key});activate(d);call('focusWindow',{key:''});
}
function windowClosed(key){
    const d=[...detached.keys()].find(item=>detached.get(item).key===key);
    if(!d)return;
    const w=detached.get(d);clearTimeout(w.timer);detached.delete(d);
    if(!docs.includes(d))return;
    if(dlg.open||view!=='write'||busy){
        if(!paneFor(d))activePane.tabs.push(d);
        list();return;
    }
    activate(d);
}

