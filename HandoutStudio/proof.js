// Transform text only. Never edit markup, image references, ruby or game substitutions.
const protectedText=/(【[^【】\n]*\/[^【】\n]*】|[\\￥¥][a-z]+\[[^\]\n]*\]|https?:\/\/[^\s　「」]+|[\w.+-]+@[\w.-]+\.[a-z]+)/gi;
function editableText(el,fn){
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
        const n=walker.currentNode;
        if(n.parentElement.closest('ruby,rt'))continue;
        n.data=n.data.split(protectedText).map((s,i)=>i%2||!s?s:fn(s)).join('');
    }
}
function widthForm(text,re,form){
    if(!form)return text;
    return text.replace(re,c=>{
        const k=c.charCodeAt(0);
        return String.fromCharCode(form==='half'&&k>=65281?k-65248:form==='full'&&k<=126?k+65248:k);
    });
}
function clockForm(text,style){
    if(!style)return text;
    return text.replace(/(?<![\d０-９:：])(午前|午後)?([0-9０-９]{1,2})(?:[:：]([0-9０-９]{2})(?![\d０-９:：])|時(?!間|計|点|代|限|期|差|速)(?:(半)|([0-9０-９]{1,2})分)?(?![\d０-９]))/g,
        (old,ampm,h,m,half,min)=>{
            let hour=+h.normalize('NFKC'),minute=half?30:+(m||min||'0').normalize('NFKC');
            if(minute>59||hour>23||ampm&&hour>12)return old;
            if(ampm)hour=hour%12+(ampm==='午後'?12:0);
            if(style==='colon')return String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0');
            return (style==='jp'?hour:(hour>=12?'午後':'午前')+(hour%12||12))+'時'+(minute?minute+'分':'');
        });
}
function tidyText(s,o){
    s=clockForm(s,o.clock);
    if(o.punctuation)s=s.replace(/，/g,'、').replace(/．/g,'。');
    if(o.marks)s=s.replace(/…+|\.{3,}|・{3,}|⋯+/g,'……').replace(/[―—]+/g,'――');
    s=widthForm(s,/[a-zA-ZＡ-Ｚａ-ｚ]/g,o.letters);
    s=widthForm(s,/[0-9０-９]/g,o.digits);
    s=widthForm(s,/[!?:;()％%！？：；（）]/g,o.symbols);
    if(o.words)for(const [from,to] of spellings())s=s.split(from).join(to);
    return s;
}
function spellings(){
    return (prefs.spellings||'').split('\n').filter(s=>s.trim()).map(s=>s.split(/→|=>/).map(t=>t.trim()));
}
function spellingDialog(){
    show('表記の登録',area('words','変更前 → 統一する表記　（1 行 1 組）',prefs.spellings||'',7)+
        '<small>例　髙橋 → 高橋<br>登録した語を「検索・校正」で指摘します。「表記を整える」で変更箇所を選べます。</small>',action('登録'));
    $('#words').placeholder='髙橋 → 高橋\n青山くん → 青山君';
    $('#go').onclick=()=>{
        const prior=prefs.spellings;prefs.spellings=val('words');
        const pairs=spellings();
        if(pairs.some(a=>a.length!==2||!a[0]||!a[1]||a[0]===a[1])||new Set(pairs.map(a=>a[0])).size!==pairs.length){
            prefs.spellings=prior;return throwMessage('変更前と変更後を → で区切り、変更前の語は重複を避けてください。');
        }
        dlg.close();schedule();scan();
    };
}
function paragraphForm(el,o){
    editableText(el,s=>o.replace!=null?s.split(o.replace).join(o.to):tidyText(s,o));
    if(!el.matches('div'))return;
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),nodes=[];
    while(walker.nextNode())nodes.push(walker.currentNode);
    const trim=(list,re)=>{
        for(const n of list){
            if(n.parentElement.closest('ruby,rt'))break;
            n.data=n.data.replace(re,'');if(n.data)break;
        }
    };
    if(o.trim)trim([...nodes].reverse(),/[ \t　]+$/);
    if(o.indent&&el.textContent.trim()){
        trim(nodes,/^[ \t　]+/);
        if(o.indent==='one'&&!/^[「『（【〈《]/.test(el.textContent))el.prepend('　');
    }
}
function changesFor(targets,o){
    const records=[];
    for(const d of targets){
        const body=getBody(d.text),file={body,d,base:d.text};
        let blank=false;
        [...body.children].forEach((el,i)=>{
            if(el.matches('img')){blank=false;return}
            const empty=el.matches('div')&&!el.textContent.trim(),remove=o.blanks&&blank&&empty;
            blank=empty;
            const next=el.cloneNode(true);
            if(!remove)paragraphForm(next,o);
            if(remove||el.textContent!==next.textContent)records.push({file,el,next:remove?null:next,index:i});
        });
    }
    return records;
}
function diffText(a,b){
    const left=Array.from(a),right=Array.from(b);
    let i=0,j=0;
    while(i<left.length&&left[i]===right[i])i++;
    while(j<Math.min(left.length,right.length)-i&&left.at(-1-j)===right.at(-1-j))j++;
    const piece=t=>esc(t.slice(0,i).join(''))+'<mark>'+esc(t.slice(i,t.length-j).join(''))+'</mark>'+esc(t.slice(t.length-j).join(''));
    return [piece(left),piece(right)];
}
function reviewChanges(changes,back){
    if(!changes.length)return throwMessage('該当する変更はありません。');
    show('変更箇所を確認',`<div class="row"><label><input type="checkbox" id="checkAll" checked> すべて選択</label><span class="grow"></span><small>選んだ段落を下書きに反映します。</small></div>
    <div class="reviewList">${changes.map(({file,el,next,index},i)=>{
        const [left,right]=diffText(el.textContent,next?.textContent||'');
        return `<label class="reviewRow"><input type="checkbox" data-change="${i}" checked><div><b>${esc(file.d.name)}　 第${index+1}段落</b><div class="before">${el.textContent.trim()?left:'空行'}</div><div class="after">${next?right:'空行を削除'}</div></div></label>`;
    }).join('')}</div>`,'<button id="backForm">条件に戻る</button>'+action('反映'),true);
    const boxes=$$('[data-change]'),all=$('#checkAll');
    function refresh(){
        const n=boxes.filter(b=>b.checked).length;
        all.checked=n===boxes.length;all.indeterminate=n>0&&!all.checked;
        $('#go').disabled=!n;$('#go').textContent=n+' 段落に反映';
    }
    $('#backForm').onclick=back;
    all.onchange=()=>{boxes.forEach(b=>b.checked=all.checked);refresh()};
    boxes.forEach(b=>b.onchange=refresh);refresh();
    $('#go').onclick=()=>{
        const chosen=changes.filter((c,i)=>boxes[i].checked),files=new Set(chosen.map(c=>c.file));
        if([...files].some(f=>f.d.text!==f.base||detached.get(f.d)?.api?.pane.composing))return throwMessage('確認中に本文が変わりました。条件に戻り、もう一度確認してください。');
        for(const {el,next} of chosen)if(next)el.replaceWith(next);else el.remove();
        for(const {d,body} of files){
            remember(d);d.text=htmlDoc(htmlTitle(d.text),[...body.children].map(n=>n.outerHTML).join('\n')||'<div></div>',d.text);
        }
        dlg.close();loadEditor();list();refreshWindows();schedule();if(view==='check')scan();
        toast(files.size+' 原稿の下書きを変更しました');
    };
}
function replaceDialog(to=''){
    const q=query.trim();
    show('本文の一括置換',field('from','検索語',q,'readonly')+field('to','置換後（空欄なら削除）',to)+
        '<small>ルビ・変数・URL・書式をまたぐ語句は置換しません。</small>',action('変更箇所を確認'));
    $('#go').onclick=()=>{
        const value=$('#to').value;
        reviewChanges(changesFor(scoped(),{replace:q,to:value}),()=>replaceDialog(value));
    };
}
function tidyDialog(o={}){
    const widths=[['','変更なし'],['half','半角'],['full','全角']];
    const check=(key,label)=>`<label><input type="checkbox" id="tidy-${key}" ${o[key]?'checked':''}> ${label}</label>`;
    show('表記を整える',select('targetDoc','対象',[['','全原稿'],...choices()],o.targetDoc??(view==='check'?scope:doc?.name))+
        '<div class="row">'+select('letters','英字',widths,o.letters??'half')+select('digits','数字',widths,o.digits??'half')+
        select('symbols','記号 ! ? : ; % ( )',widths,o.symbols)+'</div><div class="row">'+
        select('clockStyle','時刻',[['','変更なし'],['colon','19:30'],['jp','19時30分'],['ampm','午後7時30分']],o.clock)+
        select('indent','本文の字下げ',[['','変更なし'],['one','全角1字（会話文などを除く）'],['none','字下げを解除']],o.indent)+'</div>'+
        check('punctuation','全角の「，．」を「、。」に統一')+check('marks','三点リーダーとダッシュを「……」「――」に統一')+
        check('trim','行末の空白を削除')+check('blanks','連続する空行を1行にまとめる')+
        (spellings().length?check('words','登録した表記に統一'):'')+
        '<small>本文と見出しが対象です。画像名・変数・ルビ・URL は変更しません。</small>',action('変更箇所を確認'));
    $('#go').onclick=()=>{
        const opts={targetDoc:val('targetDoc'),letters:val('letters'),digits:val('digits'),symbols:val('symbols'),clock:val('clockStyle'),indent:val('indent')};
        for(const k of ['punctuation','marks','trim','blanks','words'])opts[k]=!!$('#tidy-'+k)?.checked;
        reviewChanges(changesFor(docs.filter(d=>!opts.targetDoc||d.name===opts.targetDoc),opts),()=>tidyDialog(opts));
    };
}
function bracketCheck(ls,push){
    const opens='「『（(【〈《〔［[｛{',closes='」』）)】〉》〕］]｝}',stack=[];
    for(const l of ls)for(const c of l.text){
        const i=opens.indexOf(c);
        if(i>=0)stack.push({l,c,i});
        else if(closes.includes(c)){
            if(stack.at(-1)?.i===closes.indexOf(c))stack.pop();
            else push('対応する開き括弧なし　'+c,l,c);
        }
    }
    for(const {l,c} of stack)push('閉じ括弧を確認　'+c,l,c);
}


// Align matching paragraphs and show insertions and deletions between them.
function paragraphPairs(a,b){
    const pairs=[];
    if(a.length*b.length>1500000)return null;
    const lengths=Array.from({length:a.length+1},()=>new Uint32Array(b.length+1));
    for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
        lengths[i][j]=a[i].text===b[j].text?1+lengths[i+1][j+1]:Math.max(lengths[i+1][j],lengths[i][j+1]);
    let i=0,j=0;
    while(i<a.length||j<b.length){
        const x=i,y=j;
        while(i<a.length&&j<b.length&&a[i].text!==b[j].text){
            if(lengths[i+1][j]>=lengths[i][j+1])i++;else j++;
        }
        if(i===a.length)j=b.length;
        if(j===b.length)i=a.length;
        for(let k=0;k<Math.max(i-x,j-y);k++)pairs.push([x+k<i?a[x+k]:null,y+k<j?b[y+k]:null]);
        if(i<a.length&&j<b.length)pairs.push([a[i++],b[j++]]);
    }
    return pairs;
}
function diffDialog(){
    const first=byName(scope)||doc||docs[0],second=panes.find(p=>p.doc&&p.doc!==first)?.doc||docs.find(d=>d!==first);
    if(!second)return;
    show('本文の差分',`<div class="col2">${select('diffA','左の原稿',choices(),first.name)}${select('diffB','右の原稿',choices(),second.name)}</div>
        <div class="row"><label><input id="diffOnly" type="checkbox" checked> 相違のある段落だけ</label><small>文字をクリックすると原稿に移動します。書式・画像・ルビの読みは除きます。</small></div><div class="reviewList" id="diffList"></div>`,'',true);
    function draw(){
        const docs=[byName(val('diffA')),byName(val('diffB'))],out=$('#diffList');
        const pairs=paragraphPairs(...docs.map(d=>lines(d.text).filter(l=>l.text)));
        if(!pairs){out.textContent='段落数が多すぎるため差分を表示できません。';return}
        out.innerHTML=pairs.map(([a,b])=>{
            if(a?.text===b?.text&&$('#diffOnly').checked)return '';
            const pieces=diffText(a?.text||'',b?.text||'');
            return '<div class="col2 diffRow">'+[a,b].map((l,i)=>l?`<button class="${i?'after':'before'}" data-diff="${i}" data-paragraph="${l.index}"><small>${l.index+1}</small><span>${pieces[i]}</span></button>`:'<span></span>').join('')+'</div>';
        }).join('')||'<div class="empty">本文の違いはありません。</div>';
        $$('[data-diff]').forEach(b=>b.onclick=()=>{dlg.close();activate(docs[b.dataset.diff],+b.dataset.paragraph)});
    }
    $('#diffA').onchange=$('#diffB').onchange=$('#diffOnly').onchange=draw;draw();
}
$('#tidy').onclick=()=>owner?owner.tidy():tidyDialog();

