const menu=document.createElement('div');
menu.id='contextMenu';menu.setAttribute('role','menu');document.body.append(menu);
menu.hidden=true;
function hideMenu(){
    menu.hidden=true;menu.replaceChildren();
    $('.menuTarget')?.classList.remove('menuTarget');
}
function showMenu(x,y,title,items,parent=null){
    menu.hidden=false;
    const header=document.createElement('div');header.textContent=title;header.className='menuTitle';
    menu.replaceChildren(header);
    if(parent)items=[['‹　戻る',parent],null,...items];
    for(const item of items){
        if(!item){menu.append(document.createElement('hr'));continue}
        const [caption,run,hint='',enabled=true]=item;
        const b=document.createElement('button');
        b.setAttribute('role','menuitem');b.disabled=!enabled;
        b.innerHTML=`<span>${esc(caption)}</span><small>${esc(Array.isArray(run)?'›':hint)}</small>`;
        b.onclick=()=>{
            if(Array.isArray(run)){
                const prev=items.slice(parent?2:0);
                showMenu(x,y,caption,run,()=>showMenu(x,y,title,prev,parent));return;
            }
            hideMenu();run();
        };
        menu.append(b);
    }
    menu.scrollTop=0;
    menu.style.left=Math.max(4,Math.min(x,window.innerWidth-menu.offsetWidth-5))+'px';
    menu.style.top=Math.max(4,Math.min(y,window.innerHeight-menu.offsetHeight-5))+'px';
}
menu.onmousedown=e=>{if(e.target.closest('button'))e.preventDefault()};
document.addEventListener('pointerdown',e=>{if(!menu.contains(e.target))hideMenu()},true);
window.addEventListener('resize',hideMenu);
window.addEventListener('blur',hideMenu);
document.addEventListener('keydown',e=>{
    if(menu.hidden)return;
    const items=$$('#contextMenu button:not(:disabled)'),i=items.findIndex(b=>b.classList.contains('on'));
    e.preventDefault();e.stopImmediatePropagation();
    if(e.key==='Escape'){hideMenu();return}
    if(e.key==='Enter'||e.key==='ArrowRight'){if(i>=0)items[i].click();return}
    if(e.key==='ArrowLeft'){if(items[0]?.textContent.includes('戻る'))items[0].click();return}
    if(['ArrowDown','ArrowUp','Tab'].includes(e.key)){
        items[i]?.classList.remove('on');
        const j=(i+(e.key==='ArrowUp'||e.shiftKey?-1:1)+items.length)%items.length;
        items[j]?.classList.add('on');items[j]?.scrollIntoView({block:'nearest'});
    }
},true);
function restoreOrder(order){
    if(!Array.isArray(order))return;
    const rank=new Map(order.map((n,i)=>[n,i]));
    docs.sort((a,b)=>(rank.get(a.name)??Infinity)-(rank.get(b.name)??Infinity));
}
function moveDoc(d,step){
    const group=docs.filter(a=>groupOf(a)===groupOf(d)),other=group[group.indexOf(d)+step];
    if(!other)return;
    const i=docs.indexOf(d),j=docs.indexOf(other);
    [docs[i],docs[j]]=[docs[j],docs[i]];list();schedule();
}
function editGroup(group){
    const actor=docs.find(d=>groupOf(d)===group).meta.actor;
    show('人物名を一括変更',field('renameGroup','人物名',actor)+'<small>この人物の原稿すべてを同じグループにまとめます。本文中の名前と資料 ID は変更しません。</small>',action('変更'));
    $('#go').onclick=()=>{
        const text=val('renameGroup');if(!text)return;
        docs.filter(d=>groupOf(d)===group).forEach(d=>d.meta.actor=text);
        dlg.close();list();schedule();activate(doc);
    };
}
function fileMenu(d){
    function open(fn){
        return ()=>{if(d!==doc||view!=='write')activate(d);return fn?.()};
    }
    const group=docs.filter(a=>groupOf(a)===groupOf(d)),index=group.indexOf(d);
    return [
        ['原稿を開く',open()],
        ['右に並べて開く',()=>splitDoc(d),'Shift+クリック',canSplit(d)],
        ['別ウィンドウで開く',()=>detach(d)],
        ['デザインを変更',open(()=>{mode='design';extra()})],
        ['行動表を表示',open(()=>{mode='track';extra()})],
        ['作者メモ',open(()=>{mode='memo';extra()})],
        ['この原稿を検索・校正',open(()=>{scope=d.name;query='';switchView('check');$('#query').focus()})],
        null,
        ['タイトルを変更',open(titleDialog)],
        ['ファイル名を変更',open(renameDialog)],
        ['種類・人物・配布段階を変更',open(metadata)],
        ['進捗を変更',stages.map(s=>[(s===d.meta.status?'✓　':'　　')+s,()=>{d.meta.status=s;if(doc===d)$('#stage').textContent=s;list();schedule()}])],
        ['並び順',[
            ['グループ内で上へ',()=>moveDoc(d,-1),'',index>0],
            ['グループ内で下へ',()=>moveDoc(d,1),'',index<group.length-1]
        ]],
        ['同じグループに原稿を追加',()=>newDialog(false,d)],
        ['別名で複製',open(()=>newDialog(true))],
        null,
        ['この原稿だけ保存',open(()=>save(false)),'',!!project.root],
        ['PDF に書き出す',open(exportPdf)],
        ['プロジェクトの PDF 一括出力',()=>batchDialogPdf()],
        ['保存履歴・変更の破棄',open(more)],
        ['資料 ID をコピー',()=>call('copy',{text:idOf(d.name)})],
        ['原稿フォルダーを開く',()=>call('folder',{kind:'html'}),'',!!project.root]
    ];
}
function groupMenu(group){
    const d=docs.find(d=>groupOf(d)===group);
    return [
        ['同じグループに原稿を追加',()=>newDialog(false,d)],
        ['このグループの PDF 一括出力',()=>batchDialogPdf(group)],
        ...(personal(d.meta.role)?[
            ['デザインを変更',()=>{mode='design';activate(d)}],
            ['行動表を表示',()=>{mode='track';activate(d)}],
            ['人物名を一括変更',()=>editGroup(group)],
            ['人物名をコピー',()=>call('copy',{text:d.meta.actor})]
        ]:[]),
        ['原稿の分類',()=>classifyDialog()],
        ['PC の HO を一括作成',()=>project.root?batchDialog():openDialog()],
        null,['作者データを開く',()=>call('folder',{kind:'author'}),'',!!project.root]
    ];
}
function bodyMenu(p){
    const sel=getSelection();
    const range=currentRange();
    const a=activePane.positionOf(range.startContainer,range.startOffset),b=activePane.positionOf(range.endContainer,range.endOffset);
    const inside=!range.collapsed&&a&&b&&
        (p.block>a.block||p.block===a.block&&p.offset>=a.offset)&&
        (p.block<b.block||p.block===b.block&&p.offset<=b.offset);
    if(!inside)activePane.selectTo(p,null,false);
    const r=currentRange(),text=sel.toString(),index=blockIndex(r);
    const active=fn=>()=>{editor.focus({preventScroll:true});setRange(r);return fn()};
    const choose=cmd=>active(()=>edit(cmd));
    const all=()=>{const s=document.createRange();s.selectNodeContents(editor);setRange(s)};

    return [
        ['元に戻す',choose('undo'),'Ctrl+Z',!!doc.undo?.length],['やり直す',choose('redo'),'Ctrl+Y',!!doc.redo?.length],null,
        ['切り取り',active(async()=>{await call('copy',{text});setRange(r);command('delete')}),'Ctrl+X',!!text],
        ['コピー',()=>call('copy',{text}),'Ctrl+C',!!text],
        ['貼り付け',active(async()=>{const s=await call('paste');if(s){setRange(r);command('insertText',s.replace(/\r\n?/g,'\n'))}}),'Ctrl+V'],
        ['すべて選択',active(all),'Ctrl+A'],null,
        ['段落の種類',[...$('#format').options].map(o=>[o.textContent,active(()=>{command('formatBlock',o.value);changed()})])],
        ['文字の装飾',[['太字',choose('bold'),'Ctrl+B'],['文字色',choose('color')],['装飾を解除',choose('clear')]]],
        ['ルビを振る',choose('ruby')],
        ['挿入',[['画像',choose('image')],['変数・アクター名',choose('value')],['空行・記号・定型文',choose('insert')]]],
        null,

        ['デザインを変更',()=>{mode='design';extra()}],
        ['行動表を表示',()=>{mode='track';extra()}],
        ['選択した語句を全原稿で検索',()=>{scope='';query=text;switchView('check')},'',!!text],
        ['情報の開示表に追加',()=>{switchView('check');revealTable();clueDialog();$('#term').value=text},'',!!text]
    ];
}
document.addEventListener('contextmenu',e=>{
    if(dlg.open)return;
    if(e.target.closest('input,textarea,select'))return;
    e.preventDefault();hideMenu();
    if(busy||activePane?.composing)return;
    if(e.target.closest('.docTab'))return;
    const file=e.target.closest('[data-doc]'),group=e.target.closest('[data-group]');
    if(file){
        const d=docs[file.dataset.doc];file.classList.add('menuTarget');
        showMenu(e.clientX,e.clientY,d.name,detached.has(d)?windowMenu(d):fileMenu(d));return;
    }
    if(group){
        const actor=people()[group.dataset.group];group.classList.add('menuTarget');
        showMenu(e.clientX,e.clientY,actor,groupMenu(actor));return;
    }
    if(e.target.closest('aside')){
        showMenu(e.clientX,e.clientY,project.title,[
            ['新しい原稿',()=>newDialog(),'Ctrl+N'],['PC の HO を一括作成',()=>project.root?batchDialog():openDialog()],
            ['PDF 一括出力',()=>batchDialogPdf()],
            ['すべて保存',()=>save(true),'Ctrl+S',!!project.root],
            ['制作フォルダーを選択',openDialog,'Ctrl+O'],['Projects を開く',()=>call('folder',{kind:'projects'})]
        ]);return;
    }
    if(e.target.closest('.sheet')&&doc){
        focusPane(panes.find(p=>p.root.contains(e.target)));
        const p=activePane.hit(e.clientX,e.clientY);
        if(p)showMenu(e.clientX,e.clientY,'本文',owner?bodyMenu(p).slice(0,-4):bodyMenu(p));
    }
});
