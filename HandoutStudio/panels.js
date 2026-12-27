const stages=['下書き','執筆中','確認待ち','完成'];
function newDialog(copy=false,base=null){
    if(!project.root){openDialog();return}
    if(copy)base=doc;
    const start=base&&base.meta.role!=='unset'?base.meta.role:'pc';
    show(copy?'別名で複製':'原稿を作成',select('newRole','原稿の種類',roles,start)+
        field('newActor','人物名',base?.meta.actor||'','list="cast"')+castList()+
        field('newTitle','タイトル（任意）',copy?htmlTitle(doc.text):'')+
        '<div class="row">'+field('newPhase','配布段階')+field('newId','ファイル名（.htm を除く）')+'</div>'+
        (copy?'<small>本文を複製します。作者メモは引き継ぎません。</small>':select('template','ひな形',[])+'<button id="batch" class="alt">PC の HO を一括作成</button>'),action('作成'));
    const update=()=>{
        const role=val('newRole'),person=personal(role);
        $('#newActor').parentElement.hidden=!person;
        const prefix={pc:'HO-',npc:'NPC-',common:'Info',solution:'Solution'}[role];
        let n=1;
        while(docs.some(d=>person?d.name.toLowerCase().startsWith(prefix.toLowerCase()+n+'-'):d.name.toLowerCase()===prefix.toLowerCase()+n+'.htm'))n++;
        const from=base?.meta.role===role;
        $('#newActor').value=from?base.meta.actor:'';
        $('#newId').value=copy?idOf(doc.name)+'-copy':prefix+n+(person?'-1':'');
        $('#newPhase').value=copy?doc.meta.phase:person?'事件当日':role==='common'?'開始時':'終了後';
        if(copy)return;
        $('#newTitle').value=person?'':roleLabel(role);
        const items={pc:[['case','事件当日'],['background','背景']],npc:[['npc','人物像・行動・証言'],['case','事件当日']],common:[['common','共通情報・ルール']],solution:[['solution','真相・解説']]}[role];
        $('#template').innerHTML=options([...items,['blank','白紙']]);
        $('#batch').hidden=role!=='pc';
    };
    $('#newRole').onchange=update;update();
    if(!copy)$('#batch').onclick=batchDialog;
    $('#go').onclick=()=>{
        const id=val('newId').replace(/\.htm$/i,''),role=val('newRole'),title=val('newTitle');
        const actor=personal(role)?val('newActor'):publicGroup(role);
        if(!actor)return throwMessage('人物名を入力してください。');
        if(!valid(id))return throwMessage('ファイル名が重複しているか、使用できない名前です。');
        const text=copy?(title===htmlTitle(doc.text)?doc.text:withTitle(doc.text,title)):template(id,val('template'),actor,title);
        addDocs([makeDoc({name:id+'.htm',text},null,{role,actor,phase:val('newPhase'),status:'下書き'})]);
    };
}
function valid(id){
    return !!id&&id.length<=140&&!/[\\/:*?"<>|\x00-\x1f]|[. ]$|^\s|^(main|culprit_vote|madamis_options|__proto__|constructor|con|nul|prn|aux|com\d|lpt\d)$/i.test(id)&&!docs.some(d=>idOf(d.name).toLowerCase()===id.toLowerCase());
}
function castList(){return `<datalist id="cast">${options([...new Set(docs.filter(d=>personal(d.meta.role)).map(d=>d.meta.actor))])}</datalist>`}
function addDocs(add){
    docs.push(...add);dlg.close();$('#filter').value='';activate(add[0]);schedule();
}
function batchDialog(){
    show('PC の HO を一括作成',area('castInput','人物名（1 行 1 人）',[...new Set(docs.filter(d=>d.meta.role==='pc').map(d=>d.meta.actor))].join('\n'),6)+
        area('phases','配布段階（1 行 1 段階）','背景\n事件当日\n追加情報',3)+field('prefix','ID の先頭','HO')+
        '<small>人物番号・段階番号を付けます。例　HO-1-1.htm、HO-1-2.htm、HO-2-1.htm</small>',action('一括作成'));
    $('#go').onclick=()=>{
        const split=id=>val(id).split('\n').map(n=>n.trim()).filter(Boolean);
        const names=split('castInput'),phases=split('phases'),add=[];
        if(!names.length||!phases.length||new Set(names).size!==names.length)return throwMessage('人物名は重複を避け、配布段階も入力してください。');
        for(const [i,actor] of names.entries())for(const [j,phase] of phases.entries()){
            const id=val('prefix')+'-'+(i+1)+'-'+(j+1);
            if(!valid(id))return throwMessage('ID が重複または無効です。 '+id);
            const text=template(id,phase.includes('背景')?'background':phase.includes('事件')?'case':'blank',actor);
            add.push(makeDoc({name:id+'.htm',text},null,{actor,phase,role:'pc',status:'下書き'}));
        }
        addDocs(add);
    };
}
function classifyDialog(initial=false,messages=[]){
    const types=[['unset','未分類'],...roles];
    const rows=docs.map((d,i)=>{
        const suggest=d.meta.role==='unset'&&!d.meta.reviewed;
        const m=suggest?guess(d.name,d.text):d.meta;
        if(suggest&&d.meta.actor!=='未分類'&&d.meta.actor!=='共通資料'){
            m.actor=d.meta.actor;m.phase=d.meta.phase;
            if(!personal(m.role))m.role='pc';
            m.reason='登録済みの人物名';
        }
        return `<div class="classRow"><div class="truncate" title="${esc(d.name)}">${esc(d.name)}<small>${suggest?esc(m.reason):'設定済み'}</small></div>
        <select aria-label="種類" id="type${i}">${options(types,m.role)}</select>
        <input aria-label="人物名" id="who${i}" list="cast" value="${personal(m.role)?esc(m.actor):''}">
        <input aria-label="配布段階" id="when${i}" value="${esc(m.phase)}"></div>`;
    });
    show(initial?'読み込んだ原稿の分類':'原稿の分類',`${messages.map(t=>'<div class="warn">'+esc(t)+'</div>').join('')}<div>${initial?'人物名やファイル名から候補を入れました。':'同じ種類・人物名の HO をひとまとめにします。'}分類は作者用です。本文やゲームの配布設定は変わりません。</div>
        <div class="classTable"><div class="classRow"><span>ファイル名</span><span>種類</span><span>人物名</span><span>配布段階</span></div>${rows.join('')}</div>${castList()}`,
        `<button id="ok">${initial?'あとで分類':'キャンセル'}</button><button class="primary" id="go">分類を確定</button>`,true);
    docs.forEach((d,i)=>{
        const input=$('#type'+i);
        input.onchange=()=>$('#who'+i).disabled=!personal(input.value);
        input.onchange();
    });
    $('#go').onclick=async()=>{
        const values=docs.map((d,i)=>{
            const role=val('type'+i);
            return {role,actor:personal(role)?val('who'+i):publicGroup(role),phase:val('when'+i),reviewed:true};
        });
        const missing=values.findIndex(m=>!m.actor);
        if(missing>=0){$('#who'+missing).focus();return throwMessage('人物名を入力してください。')}
        docs.forEach((d,i)=>Object.assign(d.meta,values[i]));
        dlg.close();$('#filter').value='';list();loadEditor();switchView(view);await persist();
    };
}
$('#classify').onclick=()=>classifyDialog();
function metadata(){
    const m=doc.meta;
    show('原稿の情報　'+doc.name,select('role','原稿の種類',[['unset','未分類'],...roles],m.role)+
        field('actor','人物名',personal(m.role)?m.actor:'','list="cast"')+castList()+
        '<div class="row">'+field('phase','配布段階',m.phase)+select('progress','進捗',stages,m.status)+'</div>'+
        field('voice','一人称（任意）',m.voice)+area('private','作者メモ（非公開）',m.memo),action('適用'));
    $('#role').onchange=()=>$('#actor').parentElement.hidden=$('#voice').parentElement.hidden=!personal(val('role'));
    $('#role').onchange();
    $('#go').onclick=()=>{
        const role=val('role'),actor=personal(role)?val('actor'):publicGroup(role);
        if(!actor)return throwMessage('人物名を指定してください。');
        Object.assign(m,{role,actor,reviewed:true,phase:val('phase'),status:val('progress'),voice:val('voice'),memo:val('private')});
        dlg.close();activate(doc);schedule();
    };
}
function titleDialog(){
    const current=displayTitle(doc),first=getBody(doc.text).querySelector('h1');
    show('タイトルを変更',field('titleText','原稿一覧のタイトル',current)+
        '<small>「すべて保存」で HTML の &lt;title&gt; に保存します。ファイル名は変わりません。</small>'+
        (first&&!first.children.length?`<label><input id="headingToo" type="checkbox"> 本文の表題「${esc(first.textContent)}」も変更する</label>`:'<small>ゲーム内の見出しは本文で編集できます。</small>'),action('変更'));
    $('#titleText').select();
    $('#go').onclick=()=>{
        const title=val('titleText');
        if(!title)return throwMessage('タイトルを入力してください。');
        let text=withTitle(doc.text,title);
        if($('#headingToo')?.checked)text=text.replace(/(<h1\b[^>]*>)[^<]*(<\/h1>)/i,(_,a,b)=>a+esc(title)+b);
        if(text!==doc.text){remember(doc);doc.text=text}
        dlg.close();$('#filter').value='';activate(doc);schedule();
    };
}
function relabel(d,to){
    const old=d.name;
    for(const {rules} of clues)if(Object.hasOwn(rules,old)){rules[to]=rules[old];delete rules[old]}

    if(scope===old)scope=to;
    d.name=to;
}
function renameDialog(){
    const d=doc,name=d.name;
    show('ファイル名を変更',field('renameId','新しいファイル名（.htm を除く）',idOf(name))+
        `<div>${esc(name)} → <b id="destName"></b></div><small>${d.saved===null?'下書きの名前を変更します。':'保存済みのファイルと履歴を今すぐ改名します。未保存の本文は下書きのままです。'}</small>
        <div class="warn">資料 ID が変わります。ゲーム側のイベントや SideMenu で使っている ID は別途変更してください。</div>`,action('ファイル名を変更'));
    const newId=()=>val('renameId').replace(/\.htm$/i,'');
    $('#renameId').oninput=()=>$('#destName').textContent=newId()+'.htm';
    $('#renameId').oninput();$('#renameId').select();
    $('#go').onclick=async()=>{
        const id=newId(),to=id+'.htm';
        if(busy)return;
        if(!valid(id))return throwMessage('重複しない別のファイル名を指定してください。大文字・小文字だけの変更はできません。');
        busy=true;dlg.inert=true;dlg.oncancel=e=>e.preventDefault();
        clearTimeout(stateTimer);
        try{
            relabel(d,to);
            if(project.root)await call('rename',{name,to,saved:d.saved!==null,text:stateText()});
        }catch(e){relabel(d,name);schedule();fail(e);return}
        finally{busy=false;dlg.inert=false;dlg.oncancel=null}
        dlg.close();$('#filter').value='';activate(d);toast(to+' に変更しました');
    };
}
function more(){
    show(doc.name,`<button class="primary" id="printPdf">この原稿を PDF に書き出す</button><small>ゲーム表示の文字サイズ・仮の値を使用します。作者データは含みません。</small><div class="row"><button class="alt grow" id="changeTitle">タイトルを変更</button><button class="alt grow" id="changeFile">ファイル名を変更</button></div><button class="alt" id="duplicate">別名で複製</button><button class="alt" id="revisions">保存履歴から復元</button>${docs.some(d=>d.encoding!=='UTF-8')?'<button class="alt" id="convert">Shift_JIS 原稿を一括で UTF-8 に変換</button>':''}<button class="danger" id="discard" ${dirty(doc)?'':'disabled'}>${doc.saved===null?'未保存の新規原稿を取り消す':'最後の保存以降の変更を破棄'}</button>`);
    $('#printPdf').onclick=exportPdf;
    $('#changeTitle').onclick=titleDialog;$('#changeFile').onclick=renameDialog;
    if($('#convert'))$('#convert').onclick=()=>save('convert');
    $('#duplicate').onclick=()=>newDialog(true);
    $('#revisions').onclick=()=>historyDialog(doc.name);
    $('#discard').onclick=()=>{
        show('変更を破棄しますか？',esc(doc.name)+' の未保存の本文を破棄します。'+(doc.saved===null?'この原稿の作者メモも削除します。':''),action('破棄'));
        $('#go').onclick=()=>{
            dlg.close();
            if(doc.saved===null){for(const c of clues)delete c.rules[doc.name];docs=docs.filter(d=>d!==doc);closeTab(activePane,doc)}
            else{doc.text=doc.saved;activate(doc)}
            schedule();
        };
    };
}
async function historyDialog(name){
    if(!project.root)return throwMessage('体験用サンプルには履歴がありません。');
    const list=await call('history',{name});
    if(!list.length){show('保存履歴','上書き前の履歴はまだありません。');return}
    show('保存履歴　'+name,select('rev','上書き前の時刻',list.map(n=>[n,n.replace(/^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d).*/,'$1/$2/$3　$4:$5:$6')]))+area('old','内容','',11)+'<small>現在の下書きを置換します。ゲーム用ファイルに反映するには保存してください。</small>',action('下書きに戻す'),true);
    $('#old').readOnly=true;
    const refresh=async()=>{
        const rev=val('rev');$('#go').disabled=true;
        const text=await call('revision',{name,rev});
        if($('#rev')&&rev===val('rev')){$('#old').value=text;$('#go').disabled=false}
    };
    $('#rev').onchange=refresh;await refresh();
    $('#go').onclick=()=>{
        if(name==='ruby_dict.csv'){csv=$('#old').value;settings()}
        else{remember(doc);doc.text=manuscriptHTML($('#old').value);activate(doc)}
        dlg.close();schedule();
    };
}
function settings(){
    $('#panel').innerHTML=`<h2>辞書・設定</h2><div class="col2">
    <div class="box stack"><h3>共通ルビ辞書</h3><small>data/ruby_dict.csv　長い親文字を優先して照合します。</small>
    ${area('csv','親文字,よみ　（半角カンマ区切り）',csv,13)}
    <div class="row"><button id="csvHist" class="alt">辞書の履歴</button><div class="grow"></div><span id="dictSize"></span></div>
    <p class="muted">「すべて保存」で変更した辞書を UTF-8 で書き込みます。読みはゲーム内の全資料に適用されます。</p></div>
    <div class="box stack"><h3>ゲーム表示の確認用設定</h3><small>plugins.js と Actors.json を参照します。変更は Projects 内だけに保存します。</small>
    <div class="row">${field('pw','幅',width(),'type="number"')+field('ph','高さ',height(),'type="number"')+field('ps','文字サイズ',size(),'type="number"')}</div>
    ${area('vars','変数の仮値　例　1=19時',prefs.vars||'',4)}
    ${area('names','アクター名の上書き　例　1=探偵',prefs.names||'',4)}
    ${select('assetMode','FixScreenSize の画像選択',[['auto','自動（作品設定と表示倍率）'],['normal','通常画像優先'],['high','高解像度画像優先']],prefs.assetMode||'auto')}
    <button class="alt" id="resetSize">寸法・文字サイズをプロジェクトの設定に戻す</button></div></div>`;
    $('#dictSize').textContent=dictionary().length+' 語';
    $('#csv').oninput=e=>{csv=e.target.value;$('#dictSize').textContent=dictionary().length+' 語';schedule()};
    $('#csvHist').onclick=()=>historyDialog('ruby_dict.csv');
    for(const [id,key] of [['assetMode','assetMode'],['pw','width'],['ph','height'],['ps','size'],['vars','vars'],['names','names']])$('#'+id).oninput=e=>{prefs[key]=e.target.value;zoom=size();schedule()};
    $('#resetSize').onclick=()=>{for(const k of ['size','width','height'])delete prefs[k];zoom=size();settings();schedule()};
}
let query='',scope='';
function checks(){
    $('#panel').innerHTML=`<div class="row"><h2>検索・校正</h2><button class="alt" id="tidyAll">表記を整える</button><button class="alt" id="spellings">表記の登録</button><button class="alt" id="diff">本文の差分</button><button class="alt" id="reveal">情報の開示表</button><span class="grow"></span><small>本文検索はルビの読み・HTML タグを除外</small></div>
    <div class="row"><input class="grow" id="query" placeholder="全文検索　／　空欄で校正結果を表示" value="${esc(query)}"><select id="scope">${options([['','全原稿'],...choices()],scope)}</select>
    <button id="replace" class="alt">一括置換</button></div><div id="summary"></div><div id="results"></div>`;
    $('#reveal').onclick=revealTable;
    $('#query').oninput=e=>{query=e.target.value;scan()};
    $('#scope').onchange=e=>{scope=e.target.value;scan()};
    $('#tidyAll').onclick=()=>tidyDialog();$('#spellings').onclick=spellingDialog;
    $('#diff').disabled=docs.length<2;$('#diff').onclick=diffDialog;
    $('#replace').onclick=()=>replaceDialog();scan();
}
function scoped(){return docs.filter(d=>!scope||scope===d.name)}
function scanResults(targets,q){
    const results=[];
    const terms=spellings();
    for(const d of targets){
        const m=d.meta,ls=lines(d.text);
        const push=(what,l,word='')=>results.push({d,what,index:l?.index??0,text:l?.text||'',word});
        if(!q){
            bracketCheck(ls,push);
            const design=designOf(d.text);
            if(design?.image&&!project.images.includes(design.image))push('背景 PNG 不足　'+design.image);
            if(design&&contrast(design))push(contrast(design));
            if(d.encoding!=='UTF-8')push('文字コードが '+d.encoding);
            for(const clue of clues){
                const hit=ls.find(l=>l.text.includes(clue.term));
                if(clue.rules[d.name]==='禁止'&&hit)push('早期開示　'+clue.term,hit,clue.term);
                if(clue.rules[d.name]==='必須'&&!hit)push('記載漏れ　'+clue.term);
            }

            if(!ls.some(l=>l.text||l.el.matches('img')))push('描画される本文なし');
        }
        for(const l of ls){
            const {el,text}=l;
            if(q){if(text.includes(q))push('本文',l,q);continue}
            if(el.matches('img')&&!project.images.includes(imageName(el.getAttribute('src'))))push('PNG 不足　'+imageName(el.getAttribute('src')),l);
            if(el.matches('div')&&el.querySelector('b')&&el.textContent.trim().length<30&&l.kind==='h4')push('短文の <b> が小見出しになります',l);
            if([...el.querySelectorAll('ruby')].some(r=>!r.querySelector('rt')?.textContent.trim()||!plain(r))||/【\s*\/|\/\s*】/.test(el.textContent))push('ルビの親文字・読みを確認',l);
            if(/(?<!…)…(?!…)|…{3,}|[・.]{3,}/.test(text))push('三点リーダーを確認',l);
            if(/TODO|要確認|仮置き|未定|●●|〇〇/.test(text))push('仮の記述',l);
            for(const w of (m.forbid||'').split('\n').map(t=>t.trim()).filter(Boolean))if(text.includes(w))push('注意語　'+w,l,w);
            for(const [from,to] of terms)if(text.includes(from))push('表記候補　'+from+' → '+to,l,from);
            if(m.voice&&['俺','僕','私'].some(w=>w!==m.voice&&text.replace(/「[^」]*」/g,'').includes(w)))push('一人称を確認　指定 '+m.voice,l);
        }
    }
    return results;
}
function scan(){
    const q=query.trim(),results=scanResults(scoped(),q);
    $('#replace').disabled=!q;
    $('#summary').textContent=(q?'検索結果':'要確認')+'　'+results.length+' 件　／　'+scoped().length+' 原稿';
    $('#results').innerHTML=results.map(({d,what,text},i)=>`<button class="listrow" data-hit="${i}"><span class="pill">${esc(label(d))}</span><b>${esc(what)}</b><span class="grow">${esc(text)}</span> ›</button>`).join('')||'<div class="empty">該当する箇所はありません。</div>';
    $$('[data-hit]').forEach(b=>b.onclick=()=>{const h=results[b.dataset.hit];activate(h.d,h.index,h.word)});
}

$('#create').onclick=()=>newDialog();$('#more').onclick=more;$('#meta').onclick=metadata;
$('#backup').onclick=()=>{
    if(!project.root){openDialog();return}
    show('作者データ','<b>保存先</b><div class="path">'+esc(project.privateDir)+'</div><button class="alt" id="showAuthor">この作品の保存先を開く</button><hr>人物・配布段階・メモ・行動・開示表・作者設定を JSON にまとめます。本文・画像・辞書・下書き・履歴は別管理です。移行時は同じファイル名の原稿を先に開いてください。<div class="warn">秘密を含むため配布しないでください。読み込み時は作者データを置き換えます。</div>','<button class="alt" id="importNotes">読み込み</button><button class="primary" id="exportNotes">書き出し</button>');
    $('#showAuthor').onclick=()=>call('folder',{kind:'author'});
    $('#exportNotes').onclick=async()=>{if(await call('exportNotes',{text:JSON.stringify(collect(),null,2)}))dlg.close()};
    $('#importNotes').onclick=async()=>{
        const s=await call('importNotes');if(!s)return;
        const data=JSON.parse(s);
        if(data.version!==1||!validPlan(data.plan)||!data.meta||!data.prefs||!validClues(data.clues??[])||Object.keys(data.meta).some(k=>!byName(k)||typeof data.meta[k]?.actor!=='string'))return throwMessage('形式または原稿のファイル名が一致しません。');
        show('作者データを置き換えますか？',Object.keys(data.meta).length+' 原稿、タイムライン '+data.plan.rows.length+' 行',action('置き換える'));
        $('#go').onclick=()=>{
            for(const d of docs)if(data.meta[d.name])d.meta={...d.meta,...data.meta[d.name]};
            plan=data.plan;clues=data.clues||[];prefs=data.prefs;restoreOrder(data.order);zoom=size();$('#magnify').value=prefs.magnify||'0';dlg.close();activate(doc);schedule();
        };
    };
};
$('#help').onclick=()=>show('綴り　／　Handout Studio',`<div class="help">
<h3>01　プロジェクトを開く</h3>ゲーム本体、html、または新規の空フォルダーを選びます。初回は本文の宛名・ファイル名から分類の候補を出します。左の「分類」でいつでも修正できます。＋ から PC・NPC の HO、共通情報、解説を作れます。分類や配布段階はゲームには反映されません。
<h3>02　執筆と配布</h3>原稿一覧のクリックでタブ、Shift＋クリックで右に並べて開きます。タブをドラッグして列を移動でき、「分割を解除」でまとめられます。「別ウィンドウへ」で切り離した原稿は窓の × でタブに戻ります。タブを閉じても変更は保持されます。<p>本文や左の原稿、人物名を右クリックすると、対象ごとの操作を選べます。「すべて保存」（Ctrl+S）で変更した全原稿と共通ルビ辞書を保存します。html/資料ID.htm を SideMenu の「情報の追加」に同じ ID で登録します。自動登録は行いません。原稿一覧の右クリックから「この原稿だけ保存」を選ぶと、Shift_JIS 原稿も個別に UTF-8 に変換できます。右クリックまたは「•••」からタイトルとファイル名を変更できます。ファイル名の変更は即時反映です。ゲーム内の参照先は別途変更してください。「•••」から履歴を復元できます。</p>
<p>右上の「デザイン」でテーマを選び、「背景」「装飾」「文字」で調整します。「90種類を見比べる」でカード・盤面の70種類と綴りの20種類を分類や名前で探せます。「オリジナルデザインを作る」では図柄を選び、ドラッグして自由に配置できます。「登録のみ」で原稿を変えずに登録し、「管理」で再編集できます。「ほかの原稿に適用」で枠だけ、配色だけなどもコピーできます。原稿ごとに Ctrl+Z で戻せます。</p>
<p>「すべて保存」でデザインを各 .htm に記録します。ゲーム側は同梱版の js/plugins/ContentRenderer.js が必要です。背景 PNG は取り込み時に img/html にコピーします。「標準に戻す」でゲーム側の配色に戻ります。</p>
<p>左下の「PDF 一括出力」で全原稿、人物別、種類別、配布段階別、完成原稿だけの出力ができます。チェックした原稿ごとに別々の PDF を作るか、GM 用の1冊にまとめます。未保存の本文も含みます。</p>
<h3>03　ゲーム表示</h3>本文は div、表題と大見出しは h1・h2、中見出しは h3、小見出しは h4。空行は空の div。太字は strong で書き出します。HTML の b を含む30文字未満の本文は小見出しになることがあります。ルビは ruby・【親文字/よみ】・辞書。画像は img/html/同名.png。同梱 ContentRenderer の組版上で直接入力できます。右下の文字サイズは折り返しに影響します。表示倍率は組版を保ったまま描き直します。
<h3>04　行動表と照合</h3>「タイムライン」で時刻を追加し、各人物のマスに直接行動を書き込みます。最初に PC・NPC の名前を列に使います。人物名や時刻を押すと列や行を編集できます。行動表は作者専用で、本文を変更しても表は変わりません。執筆中の「行動表」でも入力できます。右側のパネルは「×」または Esc で閉じます。
<p>「表記を整える」で全角・半角、時刻、記号、字下げを整えます。「検索・校正」では括弧の対応を確認できます。「表記の登録」で人名などの表記ゆれを指定し、「本文の差分」で2件の違いを比較できます。表記の統一と一括置換は、変更前後を確認して段落ごとに反映できます。</p>Ctrl+F で全文検索。空欄にすると校正結果に戻ります。「情報の開示表」で手がかりを登録すると、原稿ごとの必須語の記載漏れ・禁止語の混入を調べられます。
<h3>05　作者データ</h3>作者メモ・行動表・下書き・履歴は EXE の隣の Projects フォルダーに作品名ごとに保存します。左下の箱から保存先を開けます。サンプルは操作体験用で保存されません。
</div>`,'',true);
function validClues(items){
    return Array.isArray(items)&&items.every(c=>typeof c?.term==='string'&&c.term&&c.rules&&Object.values(c.rules).every(r=>['必須','禁止','任意'].includes(r)));
}
function revealTable(){
    const matrix=docs.map(d=>{
        const ls=lines(d.text);
        return clues.map(c=>ls.filter(l=>l.text.includes(c.term)));
    });
    $('#panel').innerHTML=`<div class="row"><h2>情報の開示表</h2><span class="pill">作者専用</span><span class="grow"></span>
    <button id="back" class="alt">検索・校正に戻る</button><button id="addClue" class="primary">${icon('plus')}手がかりを追加</button></div>
    <div>各原稿での記載を「必須」「禁止」「任意」から選択。語句の一致を段落単位で調べ、記載漏れと早期開示を校正結果に反映します。</div>
    <div class="matrix clues"><table style="min-width:${210+clues.length*178}px"><thead><tr><th style="width:205px">人物・配布段階</th>${clues.map((c,i)=>`<th><button class="listrow" data-clue="${i}">${icon('pen')}${esc(c.term)}</button></th>`).join('')}</tr></thead><tbody>
    ${docs.map((d,i)=>`<tr><th>${esc(groupOf(d))}<br><small>${esc(d.meta.phase+'　'+idOf(d.name))}</small></th>${clues.map((c,j)=>`<td data-row="${i}" data-col="${j}"><div class="row"><select>${options(['任意','必須','禁止'],c.rules[d.name])}</select><button title="原稿へ移動">${matrix[i][j].length} 件 ↗</button></div><small></small></td>`).join('')}</tr>`).join('')}
    </tbody></table></div><small>表記ゆれ・同義語・会話の意味までは判定しません。語句名を押すと編集できます。</small>`;
    $('#back').onclick=checks;
    $('#addClue').onclick=()=>clueDialog();
    $$('[data-clue]').forEach(b=>b.onclick=()=>clueDialog(clues[b.dataset.clue]));
    $$('td[data-row]').forEach(cell=>{
        const i=+cell.dataset.row,j=+cell.dataset.col,d=docs[i],c=clues[j],hits=matrix[i][j];
        const control=cell.querySelector('select');
        function mark(){
            const warning=control.value==='必須'&&!hits.length?'記載漏れ':control.value==='禁止'&&hits.length?'早期開示':'';
            cell.querySelector('small').textContent=warning;
            cell.style.background=warning?'#fff0e6':'';
        }
        control.onchange=()=>{c.rules[d.name]=control.value;mark();schedule()};
        mark();
        cell.querySelector('button').onclick=()=>activate(d,hits[0]?.index??-1,c.term);
    });
}
function clueDialog(clue){
    show('手がかり・秘密',field('term','本文から検索する語句',clue?.term||'')+
        (!clue?select('baseline','各原稿の初期設定',['任意','禁止','必須']):''),
        (clue?'<button id="deleteClue" class="danger">表から削除</button><span class="grow"></span>':'')+action('適用'));
    function finish(){dlg.close();schedule();revealTable()}
    if(clue)$('#deleteClue').onclick=()=>{
        show('開示条件を削除しますか？',esc(clue.term),action('削除'));
        $('#go').onclick=()=>{clues.splice(clues.indexOf(clue),1);finish()};
    };
    $('#go').onclick=()=>{
        const term=val('term');
        if(!term||clues.some(c=>c!==clue&&c.term===term))return throwMessage('未登録の語句を入力してください。');
        if(clue)clue.term=term;else clues.push({term,rules:Object.fromEntries(docs.map(d=>[d.name,val('baseline')]))});
        finish();
    };
}
