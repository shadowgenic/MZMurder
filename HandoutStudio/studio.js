const icons={
folder:'M3 6h7l2 2h9v12H3zM3 11h18',down:'m6 9 6 6 6-6',plus:'M12 5v14M5 12h14',
pen:'m4 16 12-12 4 4L8 20H4zM14 6l4 4',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
check:'M20 11v8H4V4h11M9 10l3 3 9-9',book:'M12 7Q7 4 2 5v14q5-1 10 2 5-3 10-2V5q-5-1-10 2v14',
save:'M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-8h9v8',panel:'M3 4h18v16H3zM9 4v16',search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
help:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9q1-4 5-2t-2 6v1m0 3v.1',
archive:'M3 4h18v4H3zM5 8v12h14V8m-9 4h4',sliders:'M4 8h8m4 0h4M4 16h3m4 0h9M12 6h4v4h-4zM7 14h4v4H7z',
undo:'M4 9h10a6 6 0 0 1 0 12h-3M9 4 4 9l5 5',redo:'M20 9H10a6 6 0 0 0 0 12h3M15 4l5 5-5 5',
eraser:'m3 14 10-11 8 7-10 11H9zM8 9l8 7M10 21h11',image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M15 8h1',
list:'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',code:'m7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
file:'M5 3h9l5 5v13H5zM14 3v5h5M9 12h6M9 16h5'};
const icon=key=>`<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`;
$$('i[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
let seq=0,requests=new Map(),recent='',stateTimer,paintTimer,toastTimer;
function call(op,args={}){
    if(owner)return owner.call(op,args);
    return new Promise((resolve,reject)=>{
        requests.set(++seq,{resolve,reject});
        chrome.webview.postMessage({op,seq,...args});
    });
}
if(!owner)chrome.webview.addEventListener('message',({data})=>{
    if(data.closed){windowClosed(data.closed);return}
    if(data.ready){windowReady(data.ready);return}
    if(data.close){quit();return}
    const q=requests.get(data.seq);requests.delete(data.seq);
    if(q)data.error?q.reject(Error(data.error)):q.resolve(data.result);
});
const dlg=$('#dialog');
function toast(s){
    clearTimeout(toastTimer);
    $('#toast').textContent=s;$('#toast').hidden=false;
    toastTimer=setTimeout(()=>$('#toast').hidden=true,3500);
}
function fail(e){
    const msg=e.message||String(e);
    if(dlg.open)$('#err').textContent=msg;else show('確認が必要です',`<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(msg)}</p>`);
}
window.addEventListener('unhandledrejection',e=>fail(e.reason));
function show(title,body,buttons='',wide=false){
    dlg.style.width=wide?'min(740px,94vw)':'';
    dlg.innerHTML=`<div class="row"><h2>${esc(title)}</h2><span class="grow"></span><button id="x" aria-label="閉じる">✕</button></div><div class="stack" style="margin-top:15px">${body}</div><div id="err" class="error"></div><div class="actions">${buttons||'<button class="alt" id="ok">閉じる</button>'}</div>`;
    if(!dlg.open)dlg.showModal();
    $('#x').onclick=()=>dlg.close();
    if($('#ok'))$('#ok').onclick=()=>dlg.close();
}
const action=(label='決定')=>`<button id="ok">キャンセル</button><button class="primary" id="go">${label}</button>`;
const field=(id,label,value='',attrs='')=>`<label class="field">${esc(label)}<input id="${id}" value="${esc(value)}" ${attrs}></label>`;
const area=(id,label,value='',rows=4)=>`<label class="field">${esc(label)}<textarea id="${id}" rows="${rows}">${esc(value)}</textarea></label>`;
const options=(items,current)=>items.map(it=>{const [v,t]=Array.isArray(it)?it:[it,it];return `<option value="${esc(v)}" ${v===current?'selected':''}>${esc(t)}</option>`}).join('');
const select=(id,label,items,current)=>`<label class="field">${esc(label)}<select id="${id}">${options(items,current)}</select></label>`;
const val=id=>$('#'+id).value.trim();
let editor;
let project,docs=[],doc,plan,clues=[],prefs={},csv='',savedCsv='',mode='solo',view='write',busy=false;
const people=()=>[...new Set(docs.map(groupOf))];
const byName=name=>docs.find(d=>d.name===name);
const label=d=>[groupOf(d),displayTitle(d),idOf(d.name)].filter((s,i,a)=>a.indexOf(s)===i).join('　');
const choices=()=>docs.map(d=>[d.name,label(d)]);
const dirty=d=>d.saved!==d.text;
function collect(){
    return {version:1,meta:Object.fromEntries(docs.map(d=>[d.name,d.meta])),plan,clues,prefs,order:docs.map(d=>d.name)};
}
function stateText(){
    const drafts=docs.filter(dirty).map(d=>({name:d.name,text:d.text,base:d.saved}));
    return JSON.stringify({...collect(),drafts,active:doc?.name,csv:csv===savedCsv?null:csv});
}
async function persist(){
    clearTimeout(stateTimer);stateTimer=null;
    if(project.root)await call('state',{text:stateText()});
}
function schedule(){
    if(owner){status();owner.modified();return}
    clearTimeout(stateTimer);
    status();
    if(project.root)stateTimer=setTimeout(async()=>{
        await persist();status('作者データ・下書きを自動保存しました');
    },700);
}
function status(msg){
    const n=docs.filter(dirty).length+Number(csv!==savedCsv);
    $('#status').title=project.privateDir||'';
    $('#status').textContent=(msg||(!project.root?'体験用サンプル':'作者データは Projects 内に保存'))+(n?'　•　未保存 '+n+' 件':'');

    $('#saveAll').disabled=busy;
    $('#batchPdf').disabled=busy||!docs.length;
    $('#scale').textContent=zoom+' px';
    $('#stats').textContent=doc?`${doc.encoding}　 ${doc.count??0} 文字　約 ${Math.ceil((doc.count||0)/500)} 分`:'';
}
function makeDoc(f,saved=f.text,meta={}){
    const text=manuscriptHTML(f.text);
    return {...f,text,saved:saved===f.text?text:saved,encoding:f.encoding||'UTF-8',meta:{actor:'未分類',role:'unset',phase:'',status:'執筆中',memo:'',forbid:'',voice:'',...meta},scroll:0,previewY:0};
}
async function loadProject(data){
    if(!data)return;
    clearTimeout(stateTimer);stateTimer=null;clearTimeout(paintTimer);pictures.clear();resetWorkspace();
    project=data;if(data.root)recent=data.root;
    const state=JSON.parse(data.state||'{}');
    plan=state.plan||{columns:[],rows:[]};clues=state.clues||[];prefs=state.prefs||{};zoom=size();$('#magnify').value=prefs.magnify||'0';
    docs=data.files.map(f=>makeDoc(f,f.text,state.meta?.[f.name]));
    savedCsv=data.dictionary?.text||'';csv=state.csv??savedCsv;
    let recovered=csv!==savedCsv?1:0,conflicts=[];
    for(const draft of state.drafts||[]){
        let d=byName(draft.name);
        if(d?.text===draft.text)continue;
        if(d&&draft.base===d.saved)d.text=draft.text;
        else{
            let name=draft.name;
            if(d||draft.base!=null){
                name=idOf(name)+'-復旧.htm';
                while(byName(name))name=idOf(name)+'-2.htm';
                conflicts.push(name);
            }
            docs.push(makeDoc({name,text:draft.text},null,state.meta?.[draft.name]));
        }
        recovered++;
    }
    restoreOrder(state.order);
    doc=null;mode='solo';$('#filter').value='';
    $('#project').textContent=data.title;$('#open').title=data.root||'プロジェクトを開く';
    $('#demo').innerHTML=data.root?'':'<button id="begin">制作フォルダーを開く</button>';
    if($('#begin'))$('#begin').onclick=openDialog;
    scope=query='';activate(byName(state.active)||docs[0]);
    if(!docs.length)newDialog();
    const messages=[...data.notices];
    if(recovered)messages.push('未保存の下書き '+recovered+' 件を復元しました。');
    if(conflicts.length)messages.push('外部変更があるため、復旧原稿を別名にしました。 '+conflicts.join(', '));
    if(data.root&&docs.some(d=>!state.meta?.[d.name]?.role))classifyDialog(true,messages);
    else if(messages.length)show('プロジェクトを開きました',messages.map(t=>'<div>'+esc(t)+'</div>').join(''));
}
async function openProject(op){
    if(busy)return;
    busy=true;
    for(const w of detached.values())if(w.api&&!w.ref.closed)w.ref.document.body.inert=true;
    try{
        if(project)await persist();
        const data=await call(op);
        if(data){dlg.close();await loadProject(data)}
    }finally{
        busy=false;status();
        for(const w of detached.values())if(w.api&&!w.ref.closed)w.ref.document.body.inert=false;
    }
}
function openDialog(){
    show('制作フォルダーを開く',`<div>既存のゲーム本体または html フォルダーを選びます。新しく始めるときは空のフォルダーを選んでください。</div><button class="primary" id="choose">${icon('folder')} フォルダーを選択</button>${recent?`<button class="alt truncate" id="recent" title="${esc(recent)}">前回　${esc(recent.split('\\').pop())}</button>`:''}<small>${project.root?'未保存の下書きは Projects 内に残ります。':'サンプルの変更はフォルダーを開くと消えます。'}</small>`);
    $('#choose').onclick=()=>openProject('open');
    if($('#recent'))$('#recent').onclick=()=>openProject('recent');
}
async function quit(){
    if(busy)return;
    if(!project||!project.root){
        if(project&&(docs.some(dirty)||csv!==savedCsv)){
            show('サンプルを閉じますか？','体験用原稿の変更は保存されません。残したい本文はコピーしておいてください。',action('終了'));
            $('#go').onclick=()=>call('close');return;
        }
        await call('close');return;
    }
    try{await persist()}
    catch(e){
        show('作者データを保存できません',`<p>${esc(e.message)}</p><p>このまま終了すると、この画面の未保存の変更は失われます。</p>`,
            '<button class="alt" id="ok">編集に戻る</button><button class="danger" id="leave">保存せず終了</button>');
        $('#leave').onclick=()=>call('close');return;
    }
    if(docs.some(dirty)||csv!==savedCsv){
        show('未保存の原稿・辞書があります','下書きは Projects 内に保存されています。次回、同じフォルダーを開くと復元します。','<button id="ok">戻る</button><button id="leave" class="alt">下書きで終了</button><button class="primary" id="go">すべて保存して終了</button>');
        $('#leave').onclick=()=>call('close');
        $('#go').onclick=async()=>{dlg.close();await save(true,true)};
    }else await call('close');
}
function utf8(text){return text.replace(/<meta\b[^>]*charset\s*=\s*["']?[^"'\s;>]+[^>]*>/ig,m=>m.replace(/(charset\s*=\s*["']?)[^"'\s;>]+/i,'$1utf-8'))}
async function save(all,exit=false,confirmed=false){
    if(owner)return owner.save();
    if(busy)return;
    if(!project.root){openDialog();return}
    const targets=all==='convert'?docs.filter(d=>d.encoding!=='UTF-8'):(all?docs:doc?[doc]:[]).filter(d=>dirty(d)||d.encoding!=='UTF-8'&&!all);
    const dictionaryChanged=all===true&&csv!==savedCsv;
    if(dictionaryChanged&&csv.split(/\r?\n/).some(row=>row.trim()&&(row.split(',').length!==2||row.split(',').some(part=>!part.trim()))))throw Error('ルビ辞書は「親文字,よみ」の形式で入力してください。');
    if(!confirmed&&(targets.some(d=>d.encoding!=='UTF-8')||dictionaryChanged)){
        show('保存内容の確認',`<div>原稿 ${targets.length} 件${all==='convert'?'（Shift_JIS の原稿すべて。編集中の内容を含む）':''}${dictionaryChanged?' と data/ruby_dict.csv':''} を UTF-8 で保存します。上書き前のファイルは Projects 内の history に退避します。</div>`,action('保存する'));
        $('#go').onclick=()=>{dlg.close();return save(all,exit,true)};return;
    }
    busy=true;status('保存中');
    try{
        for(const d of targets){
            const old=d.text,text=utf8(old);
            await call('save',{name:d.name,text});
            d.saved=text;d.encoding='UTF-8';
            if(d.text===old){d.text=text}
        }
        if(dictionaryChanged){const text=csv;await call('save',{name:'ruby_dict.csv',text});savedCsv=text}
        await persist();
        const saved=[targets.length?targets.length+' 件の原稿':'',dictionaryChanged?'共通ルビ辞書':''].filter(Boolean);
        toast(saved.length?saved.join('と')+'を保存しました':'未保存の変更はありません');
        if(view==='check'&&$('#results'))scan();
        if(exit&&!docs.some(dirty)&&csv===savedCsv)await call('close');
    }finally{busy=false;list();status();refreshWindows()}
}
function list(){
    tabBars();
    if(owner)return;
    const q=val('filter').toLowerCase();
    $('#total').textContent=docs.length;
    $('#classify').disabled=!docs.length;
    $('#files').innerHTML=people().map((a,i)=>{
        const group=docs.filter(d=>groupOf(d)===a&&[a,d.name,d.meta.phase,roleLabel(d.meta.role),displayTitle(d)].join(' ').toLowerCase().includes(q));
        if(!group.length)return '';
        const actor=group[0].meta.actor;
        return `<div class="group" data-group="${i}"><span class="avatar" style="${tint(i)}">${esc(actor[0])}</span><span class="truncate">${esc(a)}</span></div>`+group.map(d=>{
            const title=displayTitle(d),id=idOf(d.name),phase=d.meta.phase;
            const detail=[phase!==title?phase:'',id!==title?id:''].filter(Boolean).join(' ・ ');
            const caption=title.length>7&&detail||phase&&phase!==title
                ?`<span class="fileCaption truncate">${esc(title)}<small class="truncate">${esc(detail)}</small></span>`
                :`<span class="truncate">${esc(title)}</span><span class="grow"></span><small class="truncate">${esc(detail)}</small>`;
            return `<button data-doc="${docs.indexOf(d)}" class="file ${d===doc?'selected':''}" title="${esc([title,d.name,roleLabel(d.meta.role),phase,d.meta.status].filter(Boolean).join(' ・ '))}">${detached.has(d)?'<span title="別ウィンドウで編集中">↗</span>':icon('file')}${caption}${dirty(d)?'<span class="dot"></span>':d.meta.status==='完成'?'✓':''}</button>`;
        }).join('');
    }).join('')||'<div class="empty">原稿がありません</div>';
    $$('[data-doc]').forEach(b=>b.onclick=e=>e.shiftKey?splitDoc(docs[b.dataset.doc]):activate(docs[b.dataset.doc]));
}
function loadEditor(){
    refreshPanes();
    updateHeader();
    updateCount();
}
function updateHeader(){
    $('#filename').textContent=doc?doc.name:'原稿を選択';
    $('#badge').textContent=doc?.meta.actor[0]||'';
    $('#badge').style.cssText=tint(Math.max(0,people().indexOf(doc&&groupOf(doc))));
    $('#stage').textContent=doc?.meta.status||'';
    for(const b of $$('#tools button,#tools select,#more,#meta,#smaller,#bigger,#scale,#magnify,#modes button,#popOut'))b.disabled=!doc;
    $('#splitOpen').disabled=!doc||docs.length<2;
    $('#dimensions').textContent=activePane?.dimensions||'';
    $('#dimensions').title=activePane?.description||'';
    status();
}
function switchView(v){
    view=v;
    $$('[data-view]').forEach(b=>b.classList.toggle('on',b.dataset.view===v));
    $('#write').hidden=v!=='write';$('#panel').hidden=v==='write';
    if(v==='write'){refreshPanes();extra();queueLayout()}
    if(!owner)refreshWindows();
    if(v==='time')timeline();
    if(v==='check')checks();
    if(v==='prefs')settings();
    status();
}
function updateCount(){
    if(doc)doc.count=lines(doc.text).reduce((n,l)=>n+l.text.replace(/\s/g,'').length,0);
    status();
}
function remember(d){
    (d.undo??=[]).push({text:d.text,scroll:d===doc?activePane.paper.scrollTop:d.scroll,index:d===doc?blockIndex(currentRange()):0});
    if(d.undo.length>100)d.undo.shift();
    d.redo=[];d.typed=0;
}
function travel(back){
    const from=back?'undo':'redo',to=back?'redo':'undo',state=doc[from]?.pop();
    if(!state)return;
    (doc[to]??=[]).push({text:doc.text,scroll:activePane.paper.scrollTop,index:blockIndex(currentRange())});
    doc.text=state.text;doc.typed=0;doc.scroll=state.scroll;

    loadEditor();list();preview();schedule();if(mode==='design')designPanel();

    editor.focus({preventScroll:true});
    const r=document.createRange();r.selectNodeContents(editor.children[state.index]||editor.lastElementChild||editor);r.collapse(false);setRange(r);
}
function changed(event,p=activePane){
    const d=p.doc;
    if(!d)return;
    if(p.composing){p.queueLayout();return}
    const prev=dirty(d);
    const next=htmlDoc(htmlTitle(d.text),toBlocks(p.editor),d.text);
    if(next===d.text)return;
    const typing=event?.inputType==='insertText'||event?.inputType==='deleteContentBackward';
    if(!typing||!d.typed||Date.now()-d.typed>650)remember(d);
    d.typed=typing?Date.now():0;
    p.loaded=d.text=next;
    if(prev!==dirty(d))list();
    p.queueLayout();clearTimeout(paintTimer);paintTimer=setTimeout(updateCount,180);
    schedule();
}
function bindEditor(p){
    const el=p.editor;
    el.oninput=e=>changed(e,p);
    el.oncompositionstart=()=>p.composing=true;
    el.oncompositionend=()=>{p.composing=false;changed(null,p)};
    el.onpaste=pasteText;
    el.ondrop=e=>e.preventDefault();
    el.onkeydown=editorKeys;
}
function extra(){
    const head=$('#extrahead'),body=$('#extraBody');
    $('#workspace').classList.toggle('withTrack',mode==='track');
    $('#workspace').classList.toggle('withDesign',mode==='design');
    $('#workspace').classList.toggle('solo',mode==='solo'||!doc);
    $$('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode));


    head.innerHTML=body.innerHTML='';body.onclick=null;
    if(!doc)return;

    if(mode==='track')track();
    if(mode==='design')designPanel();

    if(mode==='memo'){
        head.innerHTML=icon('archive')+'<b>作者専用</b>　ゲームには出力されません';
        body.innerHTML=`<div class="stack" style="padding:16px">${area('memo','動機・秘密・伏線・作業メモ',doc.meta.memo,12)}${area('forbid','ネタバレ注意語（この原稿で検出・1 行 1 語）',doc.meta.forbid,5)}<button class="alt" id="details">人物・一人称・配布段階を編集</button></div>`;
        for(const key of ['memo','forbid'])$('#'+key).oninput=e=>{doc.meta[key]=e.target.value;schedule()};
        $('#details').onclick=metadata;
    }
}

const grip=$('#grip');
grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
grip.onpointermove=e=>{
    if(!grip.hasPointerCapture(e.pointerId))return;
    const box=$('#workspace').getBoundingClientRect();
    document.documentElement.style.setProperty(mode==='track'?'--trackWidth':mode==='design'?'--designWidth':'--split',Math.min(72,Math.max(30,100*(e.clientX-box.left)/box.width))+'%');
};

function jump(index,word=''){
    const target=doc;
    requestAnimationFrame(()=>{
        if(doc!==target)return;
        activePane.restore=null;

        const el=editor.children[index];if(!el)return;
        editor.focus({preventScroll:true});const range=document.createRange();
        range.selectNodeContents(el);range.collapse(true);
        if(word){
            const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
            while(walk.nextNode()){
                const n=walk.currentNode,i=n.data.indexOf(word);
                if(i<0)continue;
                range.setStart(n,i);range.setEnd(n,i+word.length);break;
            }
        }
        setRange(range);activePane.drawSelection(true);
    });
}
function setRange(r){const sel=getSelection();sel.removeAllRanges();sel.addRange(r)}
function currentRange(){
    const sel=getSelection();
    if(sel.rangeCount&&editor.contains(sel.anchorNode))return sel.getRangeAt(0).cloneRange();
    const r=document.createRange();r.selectNodeContents(editor.lastElementChild||editor);r.collapse(false);return r;
}
function blockIndex(r){
    let n=r.startContainer;
    if(n===editor)return r.startOffset;
    while(n&&n.parentNode!==editor)n=n.parentNode;
    return [...editor.childNodes].indexOf(n);
}
const command=(name,arg=null)=>document.execCommand(name,false,arg);
function edit(op){
    const r=currentRange(),text=r.toString(),index=blockIndex(r);
    function run(fn){dlg.close();editor.focus({preventScroll:true});setRange(r);doc.typed=0;fn();changed();doc.typed=0}
    function afterBlock(html){
        run(()=>{
            const anchor=editor.childNodes[index]||editor.lastChild;
            const fragment=document.createElement('template');fragment.innerHTML=html;
            const last=fragment.content.lastElementChild;
            editor.insertBefore(fragment.content,anchor?.nextSibling||null);
            r.selectNodeContents(last);r.collapse(true);setRange(r);
            
        });
    }
    const insert=s=>run(()=>command('insertText',s));
    if(op==='undo'||op==='redo'){travel(op==='undo');return}
    if(['clear','bold'].includes(op)){
        run(()=>command(op==='clear'?'removeFormat':op));return;
    }

    if(op==='ruby'){
        show('ルビを振る',field('base','親文字',text)+field('reading','読み')+select('notation','形式',['HTML ルビ','【親文字/よみ】']),action('挿入'));
        $('#go').onclick=()=>{
            const b=val('base'),s=val('reading');if(!b||!s)throwMessage('親文字と読みを入力してください。');
            else if(val('notation')==='HTML ルビ')run(()=>{
                const node=document.createElement('ruby'),rt=document.createElement('rt');
                node.textContent=b;rt.textContent=s;node.append(rt);
                r.deleteContents();r.insertNode(node);r.setStartAfter(node);r.collapse(true);setRange(r);
            });
            else insert(`【${b}/${s}】`);
        };return;
    }
    if(op==='color'){
        show('文字色','<div class="row">'+['#ba3939','#b77012','#127352','#285da1','#8051a8','#333333'].map(c=>`<button style="background:${c};width:40px;height:36px" data-color="${c}"></button>`).join('')+'</div><input id="pick" type="color" value="#ba3939" style="width:100%;height:45px">',action('適用'));
        const apply=c=>run(()=>{command('foreColor',c);$('#colorSample').style.borderColor=c});
        $$('[data-color]').forEach(b=>b.onclick=()=>apply(b.dataset.color));$('#go').onclick=()=>apply(val('pick'));return;
    }
    if(op==='insert'){
        show('挿入','<div class="row" style="flex-wrap:wrap">'+['空行','……','――','「」','『』','【】','　字下げ','目的','秘密','目撃情報','勝利条件','タイムライン'].map(s=>`<button class="alt" data-char="${s}">${s}</button>`).join('')+'</div>');
        $$('[data-char]').forEach((b,i)=>b.onclick=()=>{
            if(!i)afterBlock('<div><br></div>');
            else if(i<7)insert(i===6?'　':b.dataset.char);
            else afterBlock('<h3>'+b.dataset.char+'</h3><div><br></div>');
        });return;
    }
    if(op==='value'){
        show('ゲーム内の値を挿入',select('token','種類',[['V','ゲーム変数  \\V[n]'],['N','アクター名  \\N[n]']])+field('num','ID','1','type="number" min="1"'),action('挿入'));
        $('#go').onclick=()=>{if(/^[1-9]\d*$/.test(val('num')))insert('\\'+val('token')+'['+val('num')+']')};return;
    }
    if(op==='image'){
        if(!project.root){if(!owner)openDialog();else toast('サンプルでは画像を追加できません');return}
        show('画像を挿入',select('pic','img/html 内の PNG',project.images)+
        '<button id="import" class="alt">外部の PNG を img/html にコピーして挿入</button><small>コピーは即時に行います。同名の異なる画像は上書きしません。</small>',action('段落の後ろに挿入'));
        function add(name){
            if(!name)return;
            afterBlock(`<div><img alt="${esc(name)}"></div><div><br></div>`);
        }
        $('#go').onclick=()=>add(val('pic'));$('#import').onclick=async()=>{
            const name=await call('import');if(name){if(!project.images.includes(name))project.images.push(name);if(project.normal&&!project.normal.includes(name))project.normal.push(name);pictures.delete('img/'+name)}add(name);
        };
    }
}
function throwMessage(s){$('#err').textContent=s}
function pasteText(e){
    e.preventDefault();const s=e.clipboardData.getData('text/plain').replace(/\r\n?/g,'\n');
    if(s)command('insertText',s);
};

function editorKeys(e){
    if(e.isComposing)return;
    if(e.key==='Enter'&&editor.children[blockIndex(currentRange())]?.matches('h1,h2,h3,h4')){
        e.preventDefault();command('insertParagraph');command('formatBlock','div');
    }
};
document.addEventListener('selectionchange',()=>{
    if(!editor?.contains(getSelection().anchorNode))return;
    const el=editor.children[blockIndex(currentRange())];
    $('#format').value=el?.matches('h1,h2,h3,h4')?el.localName:'div';
    $('[data-edit=bold]').classList.toggle('on',document.queryCommandState('bold'));
});
$('#format').onchange=e=>{editor.focus();command('formatBlock',e.target.value);changed()};
$$('[data-edit]').forEach(b=>{b.onmousedown=e=>e.preventDefault();b.onclick=()=>edit(b.dataset.edit)});
function closeExtra(){mode='solo';extra()}
$('#closeExtra').onclick=closeExtra;
$$('[data-mode]').forEach(b=>b.onclick=()=>{mode=mode===b.dataset.mode?'solo':b.dataset.mode;extra()});
$$('[data-view]').forEach(b=>b.onclick=()=>switchView(b.dataset.view));
$('#outline').onclick=()=>{
    const items=lines(doc.text).filter(l=>l.kind!=='div');
    show('見出しへ移動','<div>'+(items.map(l=>`<button class="listrow" data-jump="${l.index}"><span class="pill">${l.kind.toUpperCase()}</span>${esc(l.text)}</button>`).join('')||'見出しがありません。')+'</div>');
    $$('[data-jump]').forEach(b=>b.onclick=()=>{dlg.close();jump(+b.dataset.jump)});
};
$('#filter').oninput=list;$('#open').onclick=openDialog;
$('#saveAll').onclick=()=>save(true);
$('#collapse').onclick=()=>{if(window.innerWidth<=820){document.body.classList.toggle('expanded');return}const s=document.body.style;s.gridTemplateColumns=s.gridTemplateColumns?'':'0 1fr'};
for(const [id,step] of [['smaller',-2],['bigger',2],['scale',0]])$('#'+id).onclick=()=>{
    zoom=step?Math.min(60,Math.max(12,zoom+step)):size();queueLayout();refreshWindows();status();
};
$('#magnify').onchange=e=>{prefs.magnify=e.target.value;layoutResize();schedule()};
document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.isComposing&&!dlg.open&&view==='write'&&mode!=='solo'){e.preventDefault();closeExtra();return}
    if(busy||e.isComposing||!e.ctrlKey||dlg.open)return;
    const k=e.key.toLowerCase();
    if(k==='w'&&view==='write'&&doc){e.preventDefault();closeTab(activePane,doc);return}
    if(k==='tab'&&view==='write'&&doc){e.preventDefault();cycleTab(e.shiftKey?-1:1);return}
    if(owner&&['n','o','f'].includes(k)){e.preventDefault();return}
    if((k==='z'||k==='y')&&view==='write'&&doc&&(editor.contains(document.activeElement)||document.activeElement===document.body||mode==='design'&&$('#extra').contains(document.activeElement)&&!document.activeElement.matches('input[type=text],input[type=search]'))){
        e.preventDefault();travel(k==='z'&&!e.shiftKey);return;
    }
    if(!['s','n','o','f','b'].includes(k))return;
    e.preventDefault();
    if(k==='s')save(true);
    if(k==='n')newDialog();
    if(k==='o')openDialog();
    if(k==='f'){switchView('check');$('#query').select()}
    if(k==='b'&&editor?.contains(document.activeElement))edit('bold');
});
