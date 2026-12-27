// Only embedded into the stdio build. The caller supplies data, never programs or selectors.
function enableStudioMcp(){
    const tools=new Map(),s={type:'string'},bool={type:'boolean'},num={type:'integer',minimum:0};
    const string=description=>({...s,description}),choice=(...values)=>({...s,enum:values});
    const arr=items=>({type:'array',items}),obj=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false});
    const anyObj={type:'object'},file=string('原稿名。拡張子 .htm は省略可'),files=arr(file),confirm=bool;
    const role=choice(...roles.map(r=>r[0]),'unset'),statusField=choice(...stages);
    const metadata=obj({actor:s,role,phase:s,status:statusField,voice:s,memo:s,forbid:string('注意語を改行区切り')});
    const tmpl=choice('blank','case','background','npc','common','solution');
    const paging={offset:num,limit:num};
    function check(condition,message){if(!condition)throw Error(message)}
    function need(v,label){check(typeof v==='string'&&v.trim(),label+' を指定してください。');return v.trim()}
    function validate(v,p,k){
        const type=Array.isArray(v)?'array':v===null?'null':Number.isInteger(v)?'integer':typeof v;
        check(type===p.type&&(!p.enum||p.enum.includes(v))&&(p.minimum==null||v>=p.minimum),k+' の値が無効です。');
        if(type==='array')v.forEach((item,i)=>validate(item,p.items,k+'['+i+']'));
        if(type!=='object')return;
        for(const name of p.required||[])check(Object.hasOwn(v,name),k+'.'+name+' が必要です。');
        for(const [name,value] of Object.entries(v)){
            check(!['__proto__','constructor','prototype'].includes(name),'無効なキーです。');
            if(!p.properties)continue;
            check(Object.hasOwn(p.properties,name),k+'.'+name+' は未対応です。');
            validate(value,p.properties[name],name);
        }
    }
    function tool(name,description,properties,required,run){
        tools.set(name,{spec:{name,description,inputSchema:obj(properties,required)},run});
    }
    function paged(items,a){const start=a.offset||0;return {total:items.length,offset:start,items:items.slice(start,start+(a.limit??100))}}
    function find(name){
        const raw=need(name,'file');
        const d=byName(raw)||byName(raw+'.htm');
        check(d,'原稿がありません。 '+raw);return d;
    }
    function targets(a,all=false){
        const result=a.files?Array.from(new Set(a.files.map(find))):a.file?[find(a.file)]:all?docs:[];
        check(result.length,'対象の原稿を指定してください。');return result;
    }
    const summary=d=>({file:d.name,id:idOf(d.name),title:htmlTitle(d.text),label:displayTitle(d),group:groupOf(d),
        role:d.meta.role,actor:d.meta.actor,phase:d.meta.phase,status:d.meta.status,encoding:d.encoding,dirty:dirty(d),new:d.saved===null});
    function state(){
        return {title:project.title,root:project.root,authorFolder:project.privateDir,sample:!project.root,designSupport:project.designSupport,
            active:doc?.name,count:docs.length,unsaved:docs.filter(dirty).map(d=>d.name),dictionaryChanged:csv!==savedCsv,notices:project.notices};
    }
    const requireProject=()=>check(project.root,'制作フォルダーを開いてください。');
    let changedState=false;
    function changedDoc(d,text){
        if(d.text===text)return;
        remember(d);d.text=text;changedState=true;
    }
    function mark(){changedState=true}
    const newId=value=>{
        const id=need(value,'file').replace(/\.htm$/i,'');
        check(valid(id)&&!/^(\.{1,2}$|(?:con|prn|aux|nul|com\d|lpt\d)\.)/i.test(id),'無効または重複した資料 ID　'+id);return id;
    };
    function metaOf(m){
        if(m.role!=='unset'&&personal(m.role)){m.actor=need(m.actor,'actor')}
        else m.actor=publicGroup(m.role);
        return m;
    }
    function sync(){
        loadEditor();list();refreshWindows();
        if(view==='write'){extra();queueLayout()}else switchView(view);
    }
    tool('workspace','専用セッション。open は既存フォルダー、create は新規作成も可。手動で起動した別画面には接続しない。save は全変更、file 指定で単体、convert は既存の非 UTF-8 を一括保存。', {
        action:choice('status','open','create','recent','sample','save','convert','persist'),path:string('制作フォルダーの絶対パス'),file
    },['action'],async a=>{
        if(['open','create','recent','sample'].includes(a.action)){
            if(project.root&&stateTimer)await persist();
            const data=a.action==='sample'?sample():a.action==='recent'?await call('recent'):await call('mcpOpen',{path:need(a.path,'path'),create:a.action==='create'});
            await loadProject(data);dlg.close();
        }else if(a.action!=='status'){
            requireProject();await call('mcpCheck');
            if(a.action==='persist')await persist();
            else{
                if(a.file){check(a.action==='save','単体保存は save を指定してください。');const d=find(a.file);focusDoc(d)}
                await save(a.action==='convert'?'convert':!a.file,false,true);
            }
        }
        return state();
    });
    function focusDoc(d){if(detached.has(d))dock(d);activate(d)}
    tool('manuscripts','原稿一覧・名前やIDの絞り込み。suggest で分類候補と根拠も返す。',{
        query:s,role,actor:s,phase:s,status:statusField,suggest:bool,...paging
    },[],a=>paged(docs.filter(d=>['role','actor','phase','status'].every(k=>a[k]==null||a[k]===d.meta[k])&&
        (!a.query||[label(d),d.name].join(' ').toLowerCase().includes(a.query.toLowerCase()))).map(d=>({...summary(d),suggestion:a.suggest?guess(d.name,d.text):undefined})),a));
    tool('create','新規作成または copyFrom の複製。PC/NPC は actor が必要。作者メモは複製しない。',{
        file,title:s,role,actor:s,phase:s,template:tmpl,copyFrom:file
    },['file'],a=>{
        const id=newId(a.file),src=a.copyFrom?find(a.copyFrom):null,role=a.role||src?.meta.role||'common';
        const meta=metaOf({role,actor:a.actor??src?.meta.actor,phase:a.phase??src?.meta.phase??'',status:'下書き'});
        const text=src?(a.title==null?src.text:withTitle(src.text,a.title)):template(id,a.template||'blank',meta.actor,a.title||'');
        const d=makeDoc({name:id+'.htm',text},null,meta);addDocs([d]);mark();return summary(d);
    });
    tool('batch_create','人物×配布段階で HO-1-1.htm 形式の原稿をまとめて作成。',{
        actors:arr(s),phases:arr(s),prefix:s,role:choice('pc','npc'),template:tmpl
    },['actors','phases'],a=>{
        const add=[],actors=a.actors.map(v=>need(v,'actor')),phases=a.phases.map(v=>need(v,'phase'));
        check(actors.length&&phases.length&&new Set(actors).size===actors.length,'人物が重複または空です。');
        const role=a.role||'pc';
        actors.forEach((actor,i)=>phases.forEach((phase,j)=>{
            const id=newId((a.prefix||(role==='pc'?'HO':'NPC'))+'-'+(i+1)+'-'+(j+1));
            const type=a.template||(phase.includes('背景')?'background':phase.includes('事件')?'case':'blank');
            add.push(makeDoc({name:id+'.htm',text:template(id,type,actor)},null,{actor,phase,role,status:'下書き'}));
        }));
        addDocs(add);mark();return add.map(summary);
    });
    tool('organize','分類、作者メモ・注意語・一人称・進捗、人物の一括変更、原稿順、タイトル、改名。order は files の順に先頭へ。rename は保存済みの実ファイル・履歴も即時改名。',{
        action:choice('metadata','order','title','rename','classify'),file,files,meta:metadata,title:s,headingToo:bool,to:file,confirm
    },['action'],async a=>{
        const list=targets(a);
        if(a.action==='metadata'||a.action==='classify'){
            if(a.action==='metadata')check(a.meta,'meta が必要です。');
            const next=list.map(d=>{
                const {role,actor,phase}=guess(d.name,d.text);
                return metaOf({...d.meta,...(a.action==='metadata'?a.meta:{role,actor,phase})});
            });
            list.forEach((d,i)=>d.meta=next[i]);
        }else if(a.action==='order')restoreOrder(list.map(d=>d.name));
        else{
            check(list.length===1,'1件だけ指定してください。');const d=list[0];
            if(a.action==='title'){
                const title=need(a.title,'title');let text=withTitle(d.text,title);
                if(a.headingToo){
                    const h=getBody(text).querySelector('h1');check(h&&!h.children.length,'書式なしの h1 が必要です。');
                    text=text.replace(/(<h1>)[^<]*(<\/h1>)/i,(_,x,y)=>x+esc(title)+y);
                }
                changedDoc(d,text);
            }else{
                check(d.saved===null||a.confirm,'実ファイルを改名するには confirm:true が必要です。');
                const name=d.name,to=newId(a.to)+'.htm';
                relabel(d,to);
                try{if(project.root)await call('rename',{name,to,saved:d.saved!==null,text:stateText()})}
                catch(e){relabel(d,name);throw e}
            }
        }
        mark();return list.map(summary);
    });


    const blockKind=choice('div','h1','h2','h3','h4');
    const runSchema=obj({text:s,bold:bool,color:s,ruby:s},['text']);
    const blockSchema=obj({kind:blockKind,text:s,runs:arr(runSchema),image:s});
    function runsOf(el,style={},out=[]){
        for(const n of el.childNodes){
            if(n.nodeType===3)out.push({...style,text:n.data});
            else if(n.nodeType===1&&!n.matches('rt')){
                const next={...style};
                if(n.matches('b,strong'))next.bold=true;
                if(n.matches('font[color]'))next.color=n.getAttribute('color');
                if(n.matches('ruby'))next.ruby=n.querySelector('rt')?.textContent||'';
                runsOf(n,next,out);
            }
        }
        return out;
    }
    const blocksOf=d=>[...getBody(d.text).children].map(el=>el.matches('img')?{image:imageName(el.getAttribute('src'))}:{kind:el.localName,runs:runsOf(el)});
    function runHTML(run){
        check(!/[\r\n]/.test(run.text+(run.ruby||'')),'改行は段落を分けてください。');
        let t=esc(run.text);
        if(run.ruby)t='<ruby>'+t+'<rt>'+esc(run.ruby)+'</rt></ruby>';
        if(run.color){check(/^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$|^[a-z]+$/i.test(run.color),'文字色を確認してください。');t='<font color="'+run.color+'">'+t+'</font>'}
        if(run.bold)t='<strong>'+t+'</strong>';
        return t;
    }
    function blockHTML(b){
        check([b.image,b.text,b.runs].filter(t=>t!=null).length<=1,'text, runs, image のいずれかを指定してください。');
        if(b.image!=null){check(project.images.includes(b.image),'PNG がありません。 '+b.image);return '<img src="'+esc(b.image)+'">'}
        const k=b.kind||'div';
        return '<'+k+'>'+(b.runs||[{text:b.text||''}]).map(runHTML).join('')+'</'+k+'>';
    }
    function bodyEdit(d,blocks){
        const text=htmlDoc(htmlTitle(d.text),blocks.join('\n')||'<div></div>',d.text);
        changedDoc(d,text);
        return {...summary(d),paragraphs:Math.max(1,blocks.length)};
    }
    tool('read','本文を段落単位で取得。runs は太字・色・ルビ等の再編集用データ。outline は見出し。author で非公開メモも取得。',{
        file,format:choice('text','runs','outline','html'),author:bool,...paging
    },['file'],a=>{
        const d=find(a.file),ls=lines(d.text);
        const info={...summary(d),characters:ls.reduce((n,l)=>n+l.text.replace(/\s/g,'').length,0),meta:a.author?d.meta:undefined};
        if(a.format==='html')return {...info,html:d.text};
        const items=a.format==='runs'?blocksOf(d):ls.filter(l=>a.format!=='outline'||l.kind!=='div').map(l=>({index:l.index,kind:l.kind,text:l.text,image:l.el.getAttribute('src')||undefined}));
        return {...info,...paged(items,a)};
    });
    tool('edit','本文の編集。text の改行は段落。blocks なら段落ごとに kind と text または runs または image。変数は \\V[1]、人物は \\N[1]。splice は start から count 段落を置換（0で挿入）。replace は全文置換。',{
        file,action:choice('append','splice','replace','undo','redo','discard'),text:s,blocks:arr(blockSchema),start:num,count:num,confirm
    },['file','action'],a=>{
        const d=find(a.file);
        if(['undo','redo'].includes(a.action)){
            check(d[a.action]?.length,'履歴がありません。');focusDoc(d);travel(a.action==='undo');mark();return summary(d);
        }
        if(a.action==='discard'){
            check(a.confirm,'未保存の変更を破棄するには confirm:true が必要です。');focusDoc(d);
            if(d.saved===null){for(const c of clues)delete c.rules[d.name];docs=docs.filter(x=>x!==d);closeTab(activePane,d)}
            else changedDoc(d,d.saved);
            mark();return state();
        }
        check((a.text!=null)!==(a.blocks!=null),'text または blocks を指定してください。');
        const next=a.blocks?a.blocks.map(blockHTML):a.text.split(/\r?\n/).map(text=>blockHTML({text}));
        const old=[...getBody(d.text).children].map(el=>el.outerHTML);
        if(a.action==='replace')return bodyEdit(d,next);
        if(a.action==='append'){
            if(old.length===1&&old[0]==='<div></div>')old.pop();
            old.push(...next);
        }else{
            check(a.start!=null&&a.start+(a.count??0)<=old.length,'段落範囲が無効です。');
            old.splice(a.start,a.count??0,...next);
        }
        return bodyEdit(d,old);
    });
    tool('format','段落種別、文字範囲の書式・文字列を編集。from/to は読み仮名を除いた UTF-16 先頭位置と終了位置（含まない）。ruby/color は空文字で解除。',{
        file,paragraph:num,kind:blockKind,from:num,to:num,bold:bool,color:s,ruby:s,clear:bool,text:s
    },['file','paragraph'],a=>{
        const d=find(a.file),body=[...getBody(d.text).children],el=body[a.paragraph];
        check(el&&!el.matches('img'),'本文段落を指定してください。');
        let content=el.innerHTML;
        if(['bold','color','ruby','clear','text'].some(k=>k in a)){
            const runs=runsOf(el),length=runs.reduce((n,r)=>n+r.text.length,0),from=a.from??0,to=a.to??length;
            check(from<=to&&to<=length,'文字範囲が無効です。');
            const before=[],mid=[],after=[];let x=0;
            for(const r of runs){
                const end=x+r.text.length;
                for(const p of [from,to])if(p>x&&p<end)check(!r.ruby&&!/[\uDC00-\uDFFF]/.test(r.text[p-x]),'ルビや文字の途中では分割できません。');
                if(x<from)before.push({...r,text:r.text.slice(0,from-x)});
                if(end>from&&x<to)mid.push({...r,text:r.text.slice(Math.max(from-x,0),to-x)});
                if(end>to)after.push({...r,text:r.text.slice(Math.max(to-x,0))});
                x=end;
            }
            const fmt=r=>({...a.clear?{text:r.text}:r,...Object.fromEntries(['bold','color','ruby'].filter(k=>k in a).map(k=>[k,a[k]]))});
            const selected=a.text!=null?[{text:a.text}]:a.ruby?[{...mid[0],text:mid.map(v=>v.text).join('')}]:mid;
            content=before.map(runHTML).join('')+selected.map(fmt).map(runHTML).join('')+after.map(runHTML).join('');
        }
        const k=a.kind||el.localName;
        const blocks=body.map(n=>n.outerHTML);blocks[a.paragraph]='<'+k+'>'+content+'</'+k+'>';
        return bodyEdit(d,blocks);
    });
    let clipboard='';
    tool('clipboard','本文を選択、コピー、切り取り、貼り付け。通常は接続専用のテキストを使う。Windows のクリップボードはユーザー指定時だけ system:true と confirm:true を付ける。paragraph は0始まり。from/to は UTF-16、ルビの読みを除く。',{
        action:choice('select','copy','cut','paste','id','actor'),file,paragraph:num,endParagraph:num,from:num,to:num,all:bool,system:bool,confirm
    },['file','action'],async a=>{
        check(!a.system||a.confirm,'Windows クリップボードの使用には confirm:true が必要です。');
        const d=find(a.file),saveText=async text=>{
            check(text.length,'空の範囲です。');
            if(a.system)await call('copy',{text});else clipboard=text;
            return {length:text.length};
        };
        if(a.action==='id'||a.action==='actor')return saveText(a.action==='id'?idOf(d.name):d.meta.actor);
        focusDoc(d);
        const range=document.createRange();
        function boundary(i,offset){
            const el=editor.children[i];check(el,'段落を確認してください。');
            if(offset==null)return [el,el.childNodes.length];
            for(const n of el.childNodes){
                const temp=n.cloneNode(true);
                temp.querySelectorAll?.('rt').forEach(t=>t.remove());
                const len=temp.textContent.length;
                if(offset>len){offset-=len;continue}
                if(offset===0||offset===len)return [el,[...el.childNodes].indexOf(n)+Number(offset!==0)];
                const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);
                let t=n.nodeType===3?n:w.nextNode();
                while(t){
                    if(!t.parentElement.closest('rt')){
                        if(offset<=t.length){
                            check(!t.parentElement.closest('ruby')&&!/[\uDC00-\uDFFF]/.test(t.data[offset]),'ルビや文字の途中では分割できません。');
                            return [t,offset];
                        }
                        offset-=t.length;
                    }
                    t=w.nextNode();
                }
            }
            check(offset===0,'文字位置が範囲外です。');return [el,el.childNodes.length];
        }
        if(a.all)range.selectNodeContents(editor);
        else{
            check(a.paragraph!=null,'paragraph または all:true が必要です。');
            range.setStart(...boundary(a.paragraph,a.from??0));
            if(a.action==='paste'&&a.endParagraph==null&&a.to==null)range.collapse(true);
            else range.setEnd(...boundary(a.endParagraph??a.paragraph,a.to));
        }
        editor.focus();setRange(range);activePane.drawSelection(true);
        const text=getSelection().toString();
        if(a.action==='select')return {text};
        if(a.action==='copy')return saveText(text);
        if(a.action==='cut')await saveText(text);
        const paste=a.action==='paste'?(a.system?await call('paste'):clipboard):'';
        check(a.action==='cut'||paste,'クリップボードが空です。');
        check(d===doc,'編集中の原稿が変わりました。');
        editor.focus();setRange(range);d.typed=0;
        check(a.action==='cut'?command('delete'):command('insertText',paste.replace(/\r\n?/g,'\n')),'編集できませんでした。');
        changed();mark();return summary(d);
    });
    tool('history','上書き前の保存履歴。辞書は ruby_dict.csv。restore は下書きに復元。',{
        action:choice('list','read','restore'),file,revision:s
    },['action','file'],async a=>{
        requireProject();
        const d=a.file==='ruby_dict.csv'?null:find(a.file),name=d?.name||'ruby_dict.csv';
        if(a.action==='list')return call('history',{name});
        const text=await call('revision',{name,rev:need(a.revision,'revision')});
        if(a.action==='read')return {name,text};
        if(d)changedDoc(d,manuscriptHTML(text));else csv=text;
        mark();return state();
    });


    function checkedPlan(data){
        check(validPlan(data)&&data.rows.every(r=>r.day<=999),'行動表の列、時刻、セル数を確認してください。');
        const keys=data.rows.map(r=>r.day+' '+r.time);
        check(keys.length===new Set(keys).size,'同じ日に同じ時刻があります。');
        data.rows.sort((x,y)=>x.day-y.day||x.time.localeCompare(y.time));
        return {...data,started:true};
    }
    const rowSchema=obj({day:num,time:s,cells:arr(s)},['day','time','cells']);
    tool('timeline','本文とは独立した作者用行動表。cast でPC/NPC列を追加。cell は指定日・時刻の行を自動作成。column は列追加・改名・移動。replace は全表置換。',{
        action:choice('read','cast','cell','row','column','remove_row','remove_column','replace'),
        columns:arr(s),rows:arr(rowSchema),day:num,time:string('HH:mm'),newDay:num,newTime:s,column:s,rename:s,position:num,text:s,confirm
    },['action'],a=>{
        const p=structuredClone(plan),act=a.action;
        if(act==='read')return {...p,cast:castColumns()};
        const add=name=>{p.columns.push(name);for(const row of p.rows)row.cells.push('')};
        if(act==='cast'){for(const name of castColumns())if(!p.columns.includes(name))add(name)}
        else if(act==='replace'){check(a.confirm,'全表置換には confirm:true が必要です。');p.columns=a.columns;p.rows=a.rows}
        else if(act.endsWith('column')){
            const name=need(a.column,'column');
            if(act==='column'&&!p.columns.includes(name))add(name);
            const i=p.columns.indexOf(name);check(i>=0,'指定列がありません。');
            const remove=act==='remove_column',dest=a.position??i;
            check(dest<p.columns.length&&(!remove||a.confirm),'位置または削除確認を確認してください。');
            const move=(list,value)=>{const [v]=list.splice(i,1);if(!remove)list.splice(dest,0,value??v)};
            move(p.columns,a.rename);p.rows.forEach(r=>move(r.cells));
        }else{
            const day=a.day??1,time=need(a.time,'time');
            let r=p.rows.find(r=>r.day===day&&r.time===time);
            if(act==='remove_row'){check(r&&a.confirm,'削除対象と confirm:true を指定してください。');p.rows.splice(p.rows.indexOf(r),1)}
            else{
                if(!r){r={day,time,cells:p.columns.map(()=>'')};p.rows.push(r)}
                if(act==='cell'){
                    const j=p.columns.indexOf(a.column);check(j>=0&&a.text!=null,'登録済みの列と text が必要です。');r.cells[j]=a.text;
                }else{r.day=a.newDay??r.day;r.time=a.newTime??r.time}
            }
        }
        plan=checkedPlan(p);mark();return plan;
    });
    tool('proofread','query を指定して全文検索。省略すると句読点、括弧、表記、一人称、画像不足、開示条件など綴りの校正結果。',{
        file,files,query:s,...paging
    },[],a=>paged(scanResults(targets(a,true),a.query?.trim()||'').map(({d,...v})=>({file:d.name,...v})),a));
    const half=choice('half','full');
    tool('transform','一括置換と表記統一。既定は変更前後の確認のみ。apply:true で下書きに反映。files 省略は全原稿。indices は確認結果の番号。',{
        file,files,replace:s,to:s,digits:half,letters:half,symbols:half,clock:choice('colon','jp','ampm'),indent:choice('one','none'),
        marks:bool,trim:bool,blanks:bool,words:bool,punctuation:bool,apply:bool,indices:arr(num),...paging
    },[],a=>{
        if(a.replace!=null)check(a.replace.length&&a.to!=null,'置換対象と置換後の語が必要です。');
        const changes=changesFor(targets(a,true),a),records=changes.map(({file,el,next,index},i)=>({i,file:file.d.name,paragraph:index,before:el.textContent,after:next?.textContent??null}));
        if(!a.apply)return paged(records,a);
        if(a.indices)check(a.indices.every(i=>i<changes.length),'変更番号が無効です。');
        const chosen=changes.filter((c,i)=>!a.indices||a.indices.includes(i));
        for(const {el,next} of chosen)if(next)el.replaceWith(next);else el.remove();
        for(const {d,body} of new Set(chosen.map(c=>c.file)))bodyEdit(d,[...body.children].map(n=>n.outerHTML));
        return {applied:chosen.length,...paged(records,a)};
    });
    tool('compare','共通段落を基準に2原稿の本文の差分を表示。',{file,other:file,...paging},['file','other'],a=>{
        const pairs=paragraphPairs(lines(find(a.file).text),lines(find(a.other).text));check(pairs,'比較には原稿が長すぎます。');
        return paged(pairs.filter(([x,y])=>x?.text!==y?.text).map(([x,y])=>({left:x?.index,before:x?.text,right:y?.index,after:y?.text})),a);
    });
    tool('disclosure','情報の開示表。upsert の rules はファイル名をキーに 必須・禁止・任意 を指定。read で一致段落も確認。',{
        action:choice('read','upsert','remove'),term:s,rename:s,rules:anyObj,baseline:choice('任意','必須','禁止'),confirm
    },['action'],a=>{
        if(a.action!=='read'){
            const term=need(a.term,'term'),idx=clues.findIndex(c=>c.term===term);
            if(a.action==='remove'){check(idx>=0&&a.confirm,'削除には登録済みの語と confirm:true が必要です。');clues.splice(idx,1)}
            else{
                const next={term:a.rename==null?term:need(a.rename,'rename'),rules:idx>=0?{...clues[idx].rules}:Object.fromEntries(docs.map(d=>[d.name,a.baseline||'任意']))};
                for(const [name,v] of Object.entries(a.rules||{}))next.rules[find(name).name]=v;
                check(validClues([next])&&!clues.some((c,i)=>i!==idx&&c.term===next.term),'語句の重複または開示条件の誤りです。');
                clues[idx<0?clues.length:idx]=next;
            }
            mark();
        }
        return clues.map(c=>({...c,hits:Object.fromEntries(docs.map(d=>[d.name,lines(d.text).filter(l=>l.text.includes(c.term)).map(l=>l.index)]))}));
    });
    function checkCsv(text){
        check(!text.split(/\r?\n/).some(row=>row.trim()&&(row.split(',').length!==2||row.split(',').some(part=>!part.trim()))),'1行に 親文字,よみ の形式で指定してください。');
    }
    tool('dictionary','共通ルビ辞書。set で CSV 全文、upsert/remove は親文字単位。workspace save で保存。',{
        action:choice('read','set','upsert','remove','discard'),csv:s,base:s,ruby:s,confirm
    },['action'],a=>{
        if(a.action!=='read'){
            let next=a.csv;
            if(a.action==='discard'){check(a.confirm,'confirm:true が必要です。');next=savedCsv}
            else if(a.action!=='set'){
                const base=need(a.base,'base'),rows=csv.split(/\r?\n/).filter(t=>t.trim()&&t.split(',')[0].trim()!==base);
                if(a.action==='upsert')rows.push(base+','+need(a.ruby,'ruby'));
                next=rows.join('\n');
            }
            check(next!=null,'csv を指定してください。');checkCsv(next);csv=next;mark();
        }
        return {csv,dirty:csv!==savedCsv};
    });
    const prefsSchema={width:num,height:num,size:num,vars:string('1=仮の値 を改行区切り'),names:string('1=仮の人物名 を改行区切り'),assetMode:choice('auto','normal','high'),spellings:string('旧表記→新表記 を改行区切り'),magnify:choice(...Array.from($('#magnify').options,o=>o.value))};
    function checkPrefs(v){
        for(const [k,lo,hi] of [['width',240,3840],['height',200,4000],['size',12,60]])if(v[k]!=null&&v[k]!=='')check(Number.isInteger(+v[k])&&+v[k]>=lo&&+v[k]<=hi,k+' が範囲外です。');
        const words=(v.spellings||'').split('\n').filter(s=>s.trim()).map(t=>t.split(/→|=>/).map(p=>p.trim()));
        check(words.every(([a,b,...r])=>a&&b&&a!==b&&!r.length)&&new Set(words.map(w=>w[0])).size===words.length,'旧表記→新表記 を1行ずつ、重複せず指定してください。');
    }
    tool('settings','ゲーム表示の確認用寸法、変数とアクター仮値、画像密度、表記辞書、倍率。引数なしで取得。',{...prefsSchema,resetSize:bool},[],a=>{
        const {resetSize,...values}=a;checkPrefs(values);
        if(resetSize){delete prefs.width;delete prefs.height;delete prefs.size}
        if(Object.keys(a).length){Object.assign(prefs,values);zoom=size();$('#magnify').value=prefs.magnify||'0';mark()}
        return {...Object.fromEntries(Object.keys(prefsSchema).map(k=>[k,prefs[k]])),width:width(),height:height(),size:size(),game:project.settings,actors:project.actors,screen:project.screen};
    });


    const library=()=>[...themes,...(prefs.designs||[]).map(t=>({...t,group:'この作品'}))];
    const themeNamed=name=>{
        const t=library().find(t=>t.name===name);check(t,'テーマがありません。 '+name);return t;
    };
    function styled(base,patch={}){
        const style=kit.normalize({...base,...patch});
        for(const [key,value] of Object.entries(patch)){
            if(key==='stamps'){
                check(Array.isArray(value)&&value.length<=kit.stampLimit,'stamps は12個までの配列です。');
                for(const v of value){
                    check(v&&typeof v==='object'&&!Array.isArray(v),'装飾を確認してください。');
                    const normalized=kit.stamp(v);
                    check(Object.entries(v).every(([k,t])=>normalized[k]===t),'装飾の項目または範囲が無効です。');
                }
            }else check(Object.hasOwn(kit.base,key)&&style[key]===value,'デザインの値を確認してください。 '+key);
        }
        return style;
    }
    const partIds=designParts().map(g=>g[0]);
    tool('themes','全90テーマと登録デザイン。catalog は色・書体・地模様・枠・紋章などのキー、範囲、自由配置の仕様。register/update は file または base を元に style を上書き。',{
        action:choice('catalog','list','get','suggest','register','update','remove'),name:s,rename:s,base:s,file,style:anyObj,group:s,query:s,confirm,...paging
    },['action'],a=>{
        if(a.action==='catalog')return {groups:[...themeGroups,'この作品'],defaults:defaultStyle(),labels:swatchLabels,ranges:kit.ranges,
            options:Object.fromEntries(Object.keys(kit.choices).map(k=>[k,Object.fromEntries(styleOptions(k))])),parts:designParts(),
            stamps:{limit:kit.stampLimit,example:kit.stamp({motif:'mark38'}),ranges:{x:[0,100],y:[0,100],angle:[-180,180],opacity:[1,100],size:[2,100]}}};
        if(a.action==='list')return paged(library().filter(t=>(!a.group||t.group===a.group)&&(!a.query||t.name.toLowerCase().includes(a.query.toLowerCase()))).map(({name,group,boardId})=>({name,group,boardId})),a);
        if(a.action==='suggest'){
            const pick=v=>v[Math.floor(Math.random()*v.length)];
            return {...pick(themes).style,pattern:pick(kit.choices.pattern),frame:pick(kit.choices.frame),motif:pick(kit.choices.motif)};
        }
        const name=need(a.name,'name'),saved=prefs.designs||[],i=saved.findIndex(t=>t.name===name);
        if(a.action==='get')return themeNamed(name);
        if(a.action==='remove'){check(i>=0&&a.confirm,'登録済みのテーマと confirm:true が必要です。');saved.splice(i,1);mark();return {removed:name}}
        const update=a.action==='update',to=a.rename==null?name:need(a.rename,'rename');
        check(!update||i>=0,'登録済みテーマだけを更新できます。');
        check(to.length<=50&&(update&&to===name||!library().some(t=>t.name===to)),'登録名が長いか重複しています。');
        const base=a.file?designOf(find(a.file).text):a.base?themeNamed(a.base).style:update?saved[i].style:null;
        const entry={name:to,style:styled(base||defaultStyle(),a.style)};
        saved[update?i:saved.length]=entry;prefs.designs=saved;mark();return entry;
    });
    tool('design','get で原稿設定を取得。apply は theme、source 原稿、または現在値を元に style の指定キーだけ変更。parts 指定で一部のみ。stamps は背面から順に配列全体を指定。reset は標準に戻す。',{
        action:choice('get','apply','reset'),file,files,theme:s,source:file,style:anyObj,parts:arr(choice(...partIds))
    },['action'],a=>{
        const list=targets(a);
        if(a.action==='apply'){
            check(a.theme||a.source||a.style,'theme、source、style のいずれかが必要です。');
            const source=a.source?designOf(find(a.source).text)||defaultStyle():a.theme?themeNamed(a.theme).style:null;
            const parts=a.parts&&!a.parts.includes('all')?a.parts.flatMap(k=>designParts().find(row=>row[0]===k)[2]):null;
            const edited=list.map(d=>{
                const prev=designOf(d.text)||defaultStyle(),next=styled(source||prev,a.style);
                if(parts){for(const k of parts)prev[k]=next[k];return styledText(d.text,prev)}
                return styledText(d.text,next);
            });
            list.forEach((d,i)=>changedDoc(d,edited[i]));
        }else if(a.action==='reset')list.forEach(d=>changedDoc(d,styledText(d.text,null)));
        return list.map(d=>{const t=designOf(d.text);return {file:d.name,style:t,warning:t?contrast(t):''}});
    });
    tool('images','PNG 素材を一覧表示、または絶対パスの PNG を img/html に即時コピー。同名の別画像は上書きしない。',{
        action:choice('list','import'),path:s
    },['action'],async a=>{
        if(a.action==='list')return {images:project.images,normal:project.normal,high:project.high,twice:project.twice};
        requireProject();const name=await call('mcpImage',{path:need(a.path,'path')});
        for(const v of [project.images,project.normal])if(!v.includes(name))v.push(name);
        pictures.delete('img/'+name);queueLayout();return {name};
    });
    tool('render','ContentRenderer で本文を PNG として返す。theme と style は保存しない試着。top/height は組版上の縦位置と高さ、pixelWidth は出力幅。pdfPage は0始まりのPDF用ページ。',{
        file,theme:s,style:anyObj,top:num,height:num,pixelWidth:num,pdfPage:num
    },['file'],async a=>{
        const d=find(a.file);
        const text=a.theme||a.style?styledText(d.text,styled(a.theme?themeNamed(a.theme).style:designOf(d.text)||defaultStyle(),a.style)):d.text;
        const job=await preview(true,{text}),b=job.bitmap,pages=pageSlices(job),pw=a.pixelWidth??Math.min(1600,b.width);
        let y=a.top??0,h=Math.min(a.height??1500,b.height-y),margin=0;
        if(a.pdfPage!=null){
            const range=pages[a.pdfPage];check(range,'ページがありません。');y=range[0];margin=b.paper?job.margin:0;h=range[1]-y+2*margin;
        }
        const ph=Math.ceil(h*pw/b.width);
        check(pw>=100&&pw<=3000&&ph>=1&&ph<=6000&&ph*pw<=10000000,'幅または高さが範囲外です。');
        const canvas=b.strip(pw,Math.round(y*pw/b.width),ph,{pageMargin:margin});
        return {png:canvas.toDataURL('image/png').split(',')[1],width:b.width,height:b.height,top:y,rendered:h,pages:pages.length,missing:job.missing};
    });
    tool('pdf','指定した原稿を A4 PDF に出力。combined 指定で合本。全原稿は all:true。未保存の本文も反映。既存ファイルは既定で除外。',{
        file,files,all:bool,actor:s,phase:s,role,status:statusField,folder:string('出力先の絶対パス'),combined:string('合本名 .pdf'),overwrite:bool
    },['folder'],async a=>{
        const filters=['actor','phase','role','status'];
        const selected=targets(a,a.all||filters.some(k=>a[k]!=null)).filter(d=>filters.every(k=>a[k]==null||d.meta[k]===a[k]));
        check(selected.length,'条件に該当する原稿がありません。');
        const tasks=a.combined?[{name:a.combined,members:selected}]:selected.map(d=>({name:idOf(d.name)+'.pdf',members:[d]}));
        const dest=await call('mcpPdf',{path:a.folder,names:tasks.map(t=>t.name)});
        const result=await runPdfBatch(tasks,dest,!!a.overwrite);dlg.close();
        return {folder:dest.folder,...result};
    });
    tool('author_data','作者専用 JSON の書き出しと読み込み。export はゲーム外の新規ファイルのみ。import は作者設定・メモ・分類・行動表などを置換。',{
        action:choice('export','import'),path:s,confirm
    },['action','path'],async a=>{
        requireProject();
        if(a.action==='export')await call('mcpExport',{path:a.path,text:JSON.stringify(collect(),null,2)});
        else{
            check(a.confirm,'作者データの置換には confirm:true が必要です。');
            const data=JSON.parse(await call('mcpImport',{path:a.path}));
            check(data.version===1&&data.meta&&data.prefs&&validClues(data.clues||[])&&Array.isArray(data.order),'作者データの形式が不正です。');
            const p=checkedPlan(data.plan);p.started=data.plan.started;
            const list=Object.entries(data.meta).map(([k,m])=>{
                const d=find(k);validate(m,obj({...metadata.properties,reviewed:bool},['actor','role']),'meta');
                return [d,{...d.meta,...m}];
            });
            check(typeof data.prefs==='object'&&!Array.isArray(data.prefs),'作者設定の形式が不正です。');
            for(const k of ['names','vars','spellings','magnify','assetMode'])if(data.prefs[k]!=null)validate(data.prefs[k],prefsSchema[k],k);
            check(!('designs' in data.prefs)||Array.isArray(data.prefs.designs),'登録デザインの形式が不正です。');
            checkPrefs(data.prefs);
            for(const t of data.prefs.designs||[]){need(t.name,'theme');styled(defaultStyle(),t.style)}
            for(const [d,m] of list)d.meta=m;
            plan=p;clues=data.clues||[];prefs=data.prefs;restoreOrder(data.order);zoom=size();$('#magnify').value=prefs.magnify||'0';mark();
        }
        return {path:a.path};
    });


    const tabs=()=>({active:doc?.name,view,mode,panes:panes.map(p=>({file:p.doc?.name,tabs:p.tabs.map(d=>d.name)})),detached:[...detached.keys()].map(d=>d.name)});
    tool('view','同じ編集セッションの画面・タブ・分割・分離・再結合。show で表示、hide で非表示、capture で PNG 取得。move の pane は0始まり。',{
        action:choice('status','show','hide','open','close','split','merge','detach','dock','move','filter','sidebar','folder','dismiss','capture','resize','outline','disclosure','help'),
        weights:arr(num),panelPercent:num,
        file,pane:num,before:file,paragraph:num,word:s,filter:s,section:choice('write','time','check','prefs'),panel:choice('solo','memo','track','design'),
        kind:choice('html','game','author','projects','pdf')
    },['action'],async a=>{
        switch(a.action){
            case 'show':case 'hide':await call('mcpView',{visible:a.action==='show'});break;
            case 'capture':{
                const key=a.file?detached.get(find(a.file))?.key:'';
                check(key!=null,'分離した画面だけ file を指定してください。');
                return {...tabs(),png:await call('mcpCapture',{key})};
            }
            case 'resize':
                if(a.weights){
                    check(a.weights.length===panes.length&&a.weights.every(n=>n>0),'編集欄の数だけ正の整数を指定してください。');
                    panes.forEach((p,i)=>p.root.style.flex=a.weights[i]+' 1 0px');
                }
                if(a.panelPercent!=null){
                    check(a.panelPercent>=28&&a.panelPercent<=70,'右パネルは28～70%です。');
                    document.documentElement.style.setProperty(mode==='track'?'--trackWidth':mode==='design'?'--designWidth':'--split',(100-a.panelPercent)+'%');
                }
                layoutResize();break;
            case 'outline':if(a.file)focusDoc(find(a.file));check(doc,'原稿を選んでください。');$('#outline').click();break;
            case 'disclosure':switchView('check');revealTable();break;
            case 'filter':$('#filter').value=a.filter||'';list();break;
            case 'sidebar':$('#collapse').click();break;
            case 'folder':requireProject();await call('folder',{kind:a.kind||'game'});break;
            case 'dismiss':dlg.close();break;
            case 'merge':mergePanes();break;
            case 'open':if(a.file)activate(find(a.file),a.paragraph??-1,a.word||'');break;
            case 'help':$('#help').click();return {text:$('.help').innerText};
            case 'status':break;
            default:{
                const d=find(a.file),p=paneFor(d);
                if(a.action==='detach'){
                    detach(d);
                    for(let i=0;i<100&&detached.has(d)&&!detached.get(d).api;i++)await new Promise(resolve=>setTimeout(resolve,50));
                    check(detached.get(d)?.api,'分離できませんでした。');
                }else if(a.action==='dock')dock(d);
                else if(a.action==='close'){if(detached.has(d))dock(d);closeTab(paneFor(d),d)}
                else if(a.action==='split'){check(canSplit(d),'別の原稿を指定してください。');splitDoc(d)}
                else{
                    const dest=panes[a.pane],before=a.before?find(a.before):null;
                    check(dest&&!detached.has(d)&&(!before||dest.tabs.includes(before)),'移動先を確認してください。');moveTab(d,dest,before);
                }
            }
        }
        if(a.panel)mode=a.panel;
        if(a.section||a.panel)switchView(a.section||'write');
        return tabs();
    });
    function editing(name,a){
        switch(name){
            case 'clipboard':return ['cut','paste'].includes(a.action);
            case 'themes':return ['update','register','remove'].includes(a.action);
            case 'transform':return a.apply;
            case 'timeline':case 'design':case 'dictionary':case 'disclosure':return a.action!=='read'&&a.action!=='get';
            case 'history':return a.action==='restore';
            case 'settings':return Object.keys(a).length>0;
            case 'author_data':return a.action==='import';
            default:return ['edit','create','batch_create','organize','format'].includes(name);
        }
    }
    chrome.webview.addEventListener('message',async({data})=>{
        if(!data.studioTool)return;
        const name=data.studioTool,a=data.args;
        let value;
        try{
            const entry=tools.get(name);
            validate(a,entry.spec.inputSchema,name);
            check(!busy&&!panes.some(p=>p.composing)&&![...detached.values()].some(w=>w.api?.pane.composing),'編集・印刷処理が完了してから再実行してください。');
            check(!dlg.open||name==='view'&&['dismiss','show','hide','capture','status'].includes(a.action),'ダイアログを閉じてください。view show または view dismiss が使えます。');
            changedState=false;
            if(project.root&&editing(name,a))await call('mcpCheck');
            const result=await entry.run(a);
            if(changedState){sync();await persist()}
            const png=result?.png;
            if(png)delete result.png;
            const content=[{type:'text',text:JSON.stringify(result??{})}];
            if(png)content.push({type:'image',mimeType:'image/png',data:png});
            value={content,isError:!!result?.issues?.length};
        }catch(e){
            value={isError:true,content:[{type:'text',text:e.message||String(e)}]};
        }
        chrome.webview.postMessage({op:'mcpResult',value});
    });
    chrome.webview.postMessage({op:'mcpReady',tools:[...tools.values()].map(t=>t.spec)});
}

