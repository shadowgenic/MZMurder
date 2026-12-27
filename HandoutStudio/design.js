// Get the schema and the painters from the embedded game plugin, including before the first manuscript opens.
engine({},[],new Map(),{},{});
const kit=window.MadamisHandoutStyle;
const metaDesign=/<meta\b(?=[^>]*\bname\s*=\s*["']mz-handout["'])[^>]*>/i;
function designOf(html){
    const tag=html?.match(metaDesign)?.[0];
    return tag?kit.read(parse(tag)):null;
}
function designTag(value){
    return value?`<meta name="mz-handout" content="${esc(JSON.stringify({version:1,...kit.normalize(value)}))}">`:'';
}
function styledText(html,value){
    return html.replace(metaDesign,'').replace(/<\/head>/i,()=>designTag(value)+'</head>');
}
function theme(name,swatches,pattern,frame,motif,heading,bodyFont='mincho',opts={}){
    const [bg,end,text,accent,bigBg,bigText,subBg,subText]=swatches.split(' ').map(v=>'#'+v);
    return {name,style:kit.normalize({bg,end,text,accent,bigBg,bigText,subBg,subText,smallBg:subBg,smallText:subText,
        pattern,frame,motif,heading,bodyFont,titleFont:bodyFont==='mincho'?'book':bodyFont,...opts})};
}
const themes=[
    theme('星詠みの夜','172e52 090f26 e8edff e7c27d 101c36 f7dfa3 293c60 ece7ff','stars','deco','moon','plate','mincho',{align:'center',texture:20,seal:8}),
    theme('洋館の古書','fbf2d7 d5b788 38211c 97582b 5c2b23 fde4ab e3cd9f 4b2a1c','paper','book','key','ribbon','mincho',{texture:30,seal:6}),
    theme('桜の便り','fff9f4 f3d6dd 512c3d b13f63 932552 fff7ef f4d4db 7d2844','petals','lace','flower','glass','mincho',{wash:'diagonal',texture:14}),
    theme('捜査記録','fffcf2 e6e0cf 262e36 97412b 333b3c fcf9eb d8d8cd 313c3b','squares','pins','clock','ticket','type',{texture:10,scale:130}),
    theme('藍染の波','133856 061c35 f8f6e9 a2d6d2 e6eee3 122840 235572 ffffff','waves','double','fan','solid','mincho',{texture:14,align:'center',wash:'vertical'}),
    theme('翠の植物誌','f6f7db c6d7b5 192f27 466a39 194e43 f9f3d2 d2dfba 16382c','leaves','vine','leaf','plate','mincho',{texture:11,seal:9}),
    theme('電脳都市','102440 060c1b daffff 41f5df 163d58 7cfff2 153559 eafaff','circuit','circuit','gem','cut','type',{texture:17,wash:'diagonal'}),
    theme('深紅の聖堂','331725 100915 f2dfdc d3a563 591931 f8e7ba 3b192c fce5d4','diamonds','book','cross','plate','mincho',{align:'center',seal:7}),
    theme('雪の山荘','ffffff d7ebfa 143e57 467da8 30557d ffffff c3dfee 153d59','snow','double','snow','glass','gothic',{titleFont:'mincho'}),
    theme('黒と金の舞踏会','1d1c22 08090b f7eedb d6ac60 1d1c22 fbd58a 382e25 f3d39a','diamonds','deco','gem','line','book',{align:'center',texture:12}),
    theme('波止場の航海図','f5ebce c8d2c2 213842 476b68 154653 ffe8aa d6d7b6 1a434a','waves','pins','compass','ticket','book',{seal:12,texture:8}),
    theme('記憶のフィルム','28282a 111117 eceae4 d5cbb9 161617 f5db9a 383839 f5eee0','paper','film','none','solid','gothic',{texture:28,align:'center'}),
    theme('音楽室の手紙','fffbf6 e4dbf2 342848 826294 513463 ffeec7 eddfef 502853','music','lace','feather','ribbon','mincho',{texture:15}),
    theme('立入禁止','151819 2b3033 f5f5ef ffc44c ffc44c 121313 3e3b34 ffd476','stripes','tape','none','cut','gothic',{texture:6}),
    theme('白磁と青磁','ffffff e8f6f4 193b43 2f7977 245b68 19485e d5f0ef 1f6364','lattice','fine','leaf','line','mincho',{texture:7}),
    theme('硝子の迷宮','192144 362355 faf0ff de9eee 522775 f5ddfe 363763 f8e5fd','hex','deco','star','glass','gothic',{seal:12,texture:14,wash:'diagonal'}),
    theme('放課後のノート','fffafd f6e4ef 543a52 cf5785 b2396b ffffff f7cfe4 731d53','dots','lace','heart','ribbon','round',{texture:19,align:'center'}),
    theme('赤い封蝋','fbf4ec dccbb2 431e1d 972c2b 81242f fff1da e9d3be 621520','paper','double','flower','plate','mincho',{texture:26}),
    theme('薄明の時計塔','382e2a 0f161c f6e7d3 ca9855 2d2225 f9d08e 4d3f31 f7dfae','squares','book','clock','plate','book',{seal:12,align:'center'}),
    theme('余白','ffffff ffffff 21282f 247569 263e47 18383f e4edec 1d4b45','none','none','none','line','plain',{wash:'flat',leading:12,margin:70})
];
themes.forEach(t=>t.group='綴り');
themes.push(...boardThemes());
const themeGroups=[...new Set(themes.map(t=>t.group))];
const designLabels={
    wash:'単色|縦のグラデーション|斜めのグラデーション|中央から外へ',
    pattern:'無地|紙の繊維|星座|青海波|七宝|花びら|方眼|五線譜|蜂の巣|回路|菱格子|木の葉|雪の結晶|水玉|斜線',
    frame:'なし|細線|二重線|古書の箔押し|アールデコ|透かしレース|資料罫|端子|フィルム|危険帯|蔓草',
    motif:'なし|木の葉|星|三日月|桜|羅針盤|雪の結晶|鍵|宝石|十字架|羽根|ハート|扇|時計',
    heading:'べた塗り|銘板|リボン|斜め帯|飾り罫|チケット|グラデーション|文字のみ',
    fit:'全面を覆う|全体を収める|タイル|上に寄せる|下に寄せる',
    align:'左揃え|中央揃え|右揃え',
    bodyFont:'ゴシック|明朝|欧文・明朝|教科書体|等幅|標準'
};
designLabels.titleFont=designLabels.bodyFont;
const styleOptions=k=>kit.choices[k].map((v,i)=>[v,kit.labels[k]?.[v]||designLabels[k].split('|')[i]]);
const swatchLabels={bg:'背景',end:'背景の端',text:'本文',accent:'装飾',bigBg:'大・背景',bigText:'大・文字',subBg:'中・背景',subText:'中・文字',smallBg:'小・背景',smallText:'小・文字'};
let designPage='themes',designGesture=null;
function defaultStyle(){
    const p=project.settings||{};
    return kit.normalize({bg:p.BgColor||'#fdfdfd',end:p.BgColor||'#fdfdfd',text:p.DefaultTextColor||'#333333',accent:'#385792',
        bigBg:p.BigTitleBgColor||'#222266',bigText:p.BigTitleTextColor||'#ffffff',
        subBg:p.SubTitleBgColor||'#ccebff',subText:p.SubTitleTextColor||'#003856',
        smallBg:p.SmallTitleBgColor||'#d1e7dd',smallText:p.SmallTitleTextColor||'#0f5132',
        frame:'none',motif:'none',pattern:'none',wash:'flat',bodyFont:'plain',titleFont:'plain',heading:'solid'});
}
function paintSample(canvas,d,image=null){
    canvas.width=480;canvas.height=246;
    const c=canvas.getContext('2d');
    kit.paper(d,image)(c,480,246);
    c.save();c.translate(51,50);kit.heading(d,d.bigBg,true)(c,378,62);
    c.fillStyle=d.bigText;c.font='bold 32px '+kit.fonts[d.titleFont];c.textBaseline='middle';c.textAlign='center';
    c.fillText('事件当日',189,32);c.restore();
    c.save();c.translate(51,126);kit.heading(d,d.subBg,false)(c,378,38);
    c.fillStyle=d.subText;c.fillRect(22,16,120,6);c.restore();
    c.fillStyle=d.text;c.globalAlpha=.75;
    c.fillRect(64,178,322,4);c.fillRect(64,192,202,4);
}
function themeFilter(id){
    return `<div class="themeFilter"><select id="${id}Group" aria-label="テーマの分類">${options([['','すべての分類'],['board','カード・盤面'],...themeGroups],'')}</select><input type="search" id="${id}Name" placeholder="テーマを検索" aria-label="テーマを検索"></div>`;
}
function filterThemes(id,buttons){
    const group=$('#'+id+'Group'),name=$('#'+id+'Name');
    const match=s=>s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
    const filter=()=>{
        const q=match(name.value.trim()),value=group.value;
        buttons.forEach((b,i)=>{
            const t=themes[i];
            b.hidden=!(value==='board'?t.boardId!=null:!value||value===t.group)||!match(t.name+' '+t.group).includes(q);
        });
        $('#'+id+'Empty').hidden=buttons.some(b=>!b.hidden);
        buttons[0].parentElement.scrollTop=0;
    };
    group.onchange=name.oninput=filter;
}
function designGallery(current,apply){
    show('テーマ一覧　'+themes.length+' 種類',themeFilter('full')+'<small hidden id="fullEmpty">該当するテーマがありません</small><div class="themeGallery"></div>','<button class="alt" id="ok">キャンセル</button>');
    dlg.style.width='min(1400px,96vw)';
    const gallery=$('.themeGallery');
    const r=engine({HtmlWidth:560,HtmlHeight:395},[],new Map(),{},{});
    r._baseFontSize=22;
    for(const {name,style} of themes){
        const b=document.createElement('button');
        b.className='sample';b.title=name;b.setAttribute('aria-label',name);
        b.classList.toggle('chosen',!!current&&JSON.stringify(current)===JSON.stringify(style));
        const sample=name.length>10?{...style,titleSize:76}:style;
        r._currentHtmlRawText=styledText(htmlDoc(name,`<h1>${esc(name)}</h1><h3>事件当日</h3><div>夜九時、書斎の扉は開いていた。</div><div>机の上には小さな銀の鍵が一つ。</div>`),sample);
        r.prepareRenderHtml();
        const bitmap=r._fullTextBitmap;
        b.append(bitmap.strip(bitmap.width,0,bitmap.height));
        b.onclick=()=>{dlg.close();apply(style)};
        gallery.append(b);
    }
    filterThemes('full',[...gallery.children]);
    dlg.scrollTop=0;
}
function updateDesign(d,style,gesture=null){
    const next=styledText(d.text,style);
    if(next===d.text)return;
    const begin=!gesture||designGesture!==gesture;
    if(begin)remember(d);
    designGesture=gesture;d.text=next;
    const p=panes.find(v=>v.doc===d);
    if(p){p.loaded=next;p.queueLayout()}
    if(begin)list();
    schedule();
}
function contrast(d){
    const light=s=>{
        const a=s.slice(1).match(/../g).map(n=>parseInt(n,16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
        return a[0]*.2126+a[1]*.7152+a[2]*.0722;
    };
    const close=(a,b)=>(Math.max(light(a),light(b))+.05)/(Math.min(light(a),light(b))+.05)<3;
    const issues=[],plain=['line','none'].includes(d.heading);
    for(const [k,name] of [['','本文'],['big','大見出し'],['sub','中見出し'],['small','小見出し']]){
        const fg=k?d[k+'Text']:d.text;
        if(k&&!plain?close(fg,d[k+'Bg']):close(fg,d.bg)||d.wash!=='flat'&&close(fg,d.end))issues.push(name);
    }
    return issues.length?'背景に近い文字色　'+issues.join('・'):'';
}
function designControls(designPage,s,maker=false){
    const swatches=keys=>`<div class="inks">${keys.map(k=>`<label>${swatchLabels[k]}<input type="color" data-style="${k}" value="${s[k]}"></label>`).join('')}</div>`;
    const pick=(k,label)=>`<label class="field">${label}<select data-style="${k}">${options(styleOptions(k),s[k])}</select></label>`;
    const slider=(k,label,unit='%')=>`<label class="adjust">${label}<input type="range" data-style="${k}" min="${kit.ranges[k][0]}" max="${kit.ranges[k][1]}" value="${s[k]}"><output>${s[k]}${unit}</output></label>`;
    let html='';
    if(designPage==='paper'){
        html=swatches(['bg','end'])+pick('wash','背景の塗り')+pick('pattern','地模様')+slider('texture','濃さ')+slider('scale','模様・タイル倍率')+
            `<hr><label class="field">背景画像<select data-style="image">${options([['','画像なし'],...new Set([...(s.image?[s.image]:[]),...project.images])],s.image)}</select></label>
            <button id="${maker?'makerImport':'importArt'}" class="alt" ${project.root?'':'disabled'}>PNG を取り込む</button>${project.root?'<small>取り込み時に img/html へコピーします。</small>':'<small>画像の追加は制作フォルダーを開くと使えます。</small>'}`+
            pick('fit','画像の配置')+slider('opacity','画像の濃さ');
    }else if(designPage==='ornament'){
        html=(maker?'':'<button class="alt" id="makeTheme">装飾を自由に配置・編集</button>')+swatches(['accent'])+pick('frame','飾り枠')+pick('motif','紋章')+slider('seal','中央の透かし')+pick('heading','見出しの形')+
            swatches(['bigBg','bigText','subBg','subText','smallBg','smallText']);
    }else{
        html=swatches(['text'])+pick('bodyFont','本文の書体')+pick('titleFont','見出しの書体')+pick('align','見出しの位置')+
            slider('titleSize','見出し倍率')+slider('leading','行間',' px')+slider('margin','左右余白',' px')+
            '<small>ゲーム側の文字サイズに合わせて組み直します。端末にない書体は代替フォントで表示されます。</small>';
    }
    return html;
}
function designPanel(){
    const d=doc;if(!d)return;
    designGesture=null;
    const current=designOf(d.text),s=current||defaultStyle(),body=$('#extraBody');
    const pages=[['themes','テーマ'],['paper','背景'],['ornament','装飾'],['type','文字']];
    $('#extrahead').innerHTML='<b>原稿デザイン</b><span class="grow"></span><button id="designReset">標準に戻す</button>';
    let html='';
    const saved=prefs.designs||[];
    const warning=project.designSupport===false?'<small class="warn">ゲームで表示するには、この作品の js/plugins/ContentRenderer.js を同梱版に更新してください。</small>':'';
    const tile=(name,i)=>`<button class="sample" data-theme="${i}"><canvas></canvas><span class="truncate">${esc(name)}</span></button>`;
    if(designPage==='themes'){
        html=`<div class="row"><button class="alt grow" id="gallery">${themes.length}種類を見比べる</button><button class="alt" id="suggest" title="配色・地模様・飾り枠・紋章をランダムに組み合わせます">おまかせ</button></div>
            <button class="alt" id="makeTheme">＋ オリジナルデザインを作る</button>
            ${saved.length?`<div class="row"><b>この作品のデザイン</b><span class="grow"></span><button id="manageThemes">管理</button></div><div class="samples">${saved.map((item,i)=>tile(item.name,i+themes.length)).join('')}</div>`:''}
            ${themeFilter('side')}<small hidden id="sideEmpty">該当するテーマがありません</small>
            <div class="samples" id="builtins">${themes.map((t,i)=>tile(t.name,i)).join('')}</div>`;
    }else html=designControls(designPage,s);
    body.innerHTML=`<div class="designNav">${pages.map(([key,t])=>`<button data-page="${key}" class="${key===designPage?'on':''}">${t}</button>`).join('')}</div>
        <div class="designSettings">${warning}${html}</div>
        <small class="warn" id="readability"></small>
        <div class="designActions"><button class="alt" id="saveTheme">名前を付けて登録</button><button class="primary" id="shareTheme" ${docs.length<2?'disabled':''}>${current?'ほかの原稿に適用':'ほかも標準に戻す'}</button></div>`;
    const settings=body.querySelector('.designSettings');
    function apply(style){
        const scroll=settings.scrollTop;
        const group=$('#sideGroup')?.value,name=$('#sideName')?.value;
        updateDesign(d,style);designPanel();
        if($('#sideGroup')&&group!=null){$('#sideGroup').value=group;$('#sideName').value=name;$('#sideName').oninput()}
        body.querySelector('.designSettings').scrollTop=scroll;
    }
    function feedback(){
        $('#readability').textContent=s.image&&!project.images.includes(s.image)?'背景 PNG 不足　'+s.image:contrast(s);
    }
    feedback();
    $('#designReset').disabled=!current;
    $('#designReset').onclick=()=>apply(null);
    $$('#extraBody [data-page]').forEach(b=>b.onclick=()=>{designPage=b.dataset.page;designPanel()});
    $$('[data-theme]').forEach(b=>{
        const style=kit.normalize([...themes,...saved][b.dataset.theme].style);
        const canvas=b.querySelector('canvas');
        paintSample(canvas,style);
        if(style.image)picture(style.image).then(image=>{if(canvas.isConnected&&image)paintSample(canvas,style,image)});
        b.classList.toggle('chosen',!!current&&JSON.stringify(current)===JSON.stringify(style));
        b.onclick=()=>apply(style);
    });
    if($('#builtins'))filterThemes('side',$$('#builtins button'));
    if($('#makeTheme'))$('#makeTheme').onclick=()=>themeMaker(designOf(d.text)||defaultStyle());
    if($('#gallery'))$('#gallery').onclick=()=>designGallery(current,style=>{
        $('#sideGroup').value=$('#sideName').value='';
        apply(style);
        $('.sample.chosen')?.scrollIntoView({block:'nearest'});
    });
    if($('#suggest'))$('#suggest').onclick=()=>{
        const sample=a=>a[Math.floor(Math.random()*a.length)];
        const t=sample(themes).style;
        apply({...t,pattern:sample(kit.choices.pattern),frame:sample(kit.choices.frame),motif:sample(kit.choices.motif)});
    };
    $$('#extraBody [data-style]').forEach(input=>{
        const k=input.dataset.style;
        input.oninput=()=>{
            const value=input.type==='range'?+input.value:input.value;
            if(input.type==='range')input.nextElementSibling.textContent=value+(['leading','margin'].includes(k)?' px':'%');
            s[k]=value;
            updateDesign(d,s,input);
            feedback();$('#designReset').disabled=false;
            $('#shareTheme').textContent='ほかの原稿に適用';
        };
        input.onchange=()=>{input.oninput();designGesture=null};
    });
    if($('#importArt'))$('#importArt').onclick=async()=>{
        const name=await call('import');
        if(!name||doc!==d||mode!=='design')return;
        if(!project.images.includes(name))project.images.push(name);
        if(project.normal&&!project.normal.includes(name))project.normal.push(name);
        pictures.delete('img/'+name);
        apply({...s,image:name});
    };
    $('#saveTheme').onclick=()=>registerTheme(s);
    if($('#manageThemes'))$('#manageThemes').onclick=manageThemes;
    $('#shareTheme').onclick=()=>shareTheme(d,designOf(d.text));
}


function registerTheme(style){
    show('デザインを登録',field('themeName','この作品で使う名前','','maxlength="50" autofocus')+
        '<small>現在の設定をテーマ一覧に追加します。登録後も原稿ごとに調整できます。</small>',action('登録'));
    $('#go').onclick=()=>{
        const name=val('themeName'),saved=prefs.designs??=[];
        if(!name||[...themes,...saved].some(t=>t.name===name)){
            $('#err').textContent='ほかのテーマと重ならない名前を入力してください。';return;
        }
        saved.push({name,style:kit.normalize(style)});
        schedule();dlg.close();designPage='themes';designPanel();
    };
    $('#themeName').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter')$('#go').click()};
}
function manageThemes(){
    show('登録したデザイン','<small>一覧から削除しても、原稿のデザインは変わりません。</small>'+
        prefs.designs.map((t,i)=>`<div class="row"><span class="grow truncate">${esc(t.name)}</span><button class="alt" data-edit-theme="${i}">編集</button><button class="alt" data-copy-theme="${i}">複製</button><button class="danger" data-remove-theme="${i}">削除</button></div>`).join(''));
    $$('[data-edit-theme]').forEach(b=>b.onclick=()=>themeMaker(prefs.designs[b.dataset.editTheme].style,Number(b.dataset.editTheme)));
    $$('[data-copy-theme]').forEach(b=>b.onclick=()=>themeMaker(prefs.designs[b.dataset.copyTheme].style));
    $$('[data-remove-theme]').forEach(b=>b.onclick=()=>{
        const i=Number(b.dataset.removeTheme);
        show('登録を削除',`<p>「${esc(prefs.designs[i].name)}」を一覧から削除しますか？</p>`,action('削除'));
        $('#go').onclick=()=>{
            prefs.designs.splice(i,1);schedule();designPanel();
            if(prefs.designs.length)manageThemes();else dlg.close();
        };
    });
}
function designParts(){
    return [
        ['all','デザイン全体',null],
        ['paper','背景と地模様',['bg','end','wash','pattern','texture','scale','image','fit','opacity']],
        ['frame','飾り枠と紋章',['frame','motif','seal','accent']],
        ['stamps','自由に配置した装飾',['stamps']],
        ['color','配色のみ',kit.colors],
        ['head','見出し',['heading','titleFont','align','titleSize','bigBg','bigText','subBg','subText','smallBg','smallText']],
        ['type','書体・行間・余白',['bodyFont','titleFont','titleSize','leading','margin']]
    ];
}
function shareTheme(source,style){
    const groups=designParts();
    const others=docs.filter(d=>d!==source);
    show(style?'ほかの原稿に適用':'ほかの原稿を標準に戻す',
        (style?select('part','「'+label(source)+'」からコピーする項目',groups,'all'):'<strong>チェックした原稿のデザインを解除します。</strong>')+
        `<div class="row"><b>対象の原稿</b><span class="grow"></span><button id="sameGroup" class="alt">同じグループ</button><button id="allDocs" class="alt">すべて</button><button id="noDocs">解除</button></div>
        <div class="shareList">${others.map((d,i)=>`<label><input type="checkbox" data-target-doc="${i}">${esc(label(d))}</label>`).join('')}</div>
        <small>本文は変わりません。元に戻す操作は原稿ごとに行えます。「すべて保存」でファイルに書き込みます。</small>`,action(),true);
    const boxes=$$('[data-target-doc]');
    const selected=()=>boxes.flatMap((b,i)=>b.checked?[others[i]]:[]);
    function count(){
        const n=selected().length;
        $('#go').disabled=!n;$('#go').textContent=n+' 件を'+(style?'変更':'標準に戻す');
    }
    for(const b of boxes)b.onchange=count;
    for(const id of ['sameGroup','allDocs','noDocs'])$('#'+id).onclick=()=>{
        boxes.forEach((b,i)=>b.checked=id==='allDocs'||id==='sameGroup'&&groupOf(others[i])===groupOf(source));count();
    };
    $('#sameGroup').click();
    $('#go').onclick=()=>{
        const keys=style&&groups.find(([id])=>id===val('part'))[2];
        let n=0;
        for(const target of selected()){
            let value=style;
            if(keys){
                value=designOf(target.text)||defaultStyle();
                for(const key of keys)value[key]=style[key];
            }
            const next=styledText(target.text,value);
            if(next===target.text)continue;
            remember(target);target.text=next;n++;
        }
        dlg.close();loadEditor();list();refreshWindows();schedule();toast(n+' 件の原稿デザインを変更しました');
    };
}

