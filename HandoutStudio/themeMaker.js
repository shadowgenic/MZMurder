// A private working copy. Only an explicit Apply changes a manuscript.
function themeMaker(initial,index=-1){
    const d=doc,saved=prefs.designs||[],existing=saved[index];
    const blank=kit.normalize({...defaultStyle(),bg:'#ffffff',end:'#ffffff',heading:'none',bigText:'#23344a',subText:'#23344a',smallText:'#23344a'});
    let draft=kit.normalize(initial),page='layers',selected=0,drag=null,version=0;
    const starts=[['current',existing?'登録時の状態':'今の原稿'],['blank','白紙から作る'],...themes.map((t,i)=>[String(i),t.group+' ／ '+t.name])];
    show(existing?'登録デザインを編集':'オリジナルデザインを作る',`
        <div class="makerHeader">${field('makerName','デザイン名',existing?.name||'','maxlength="50" placeholder="例　黒猫館の招待状"')}
        ${select('makerBase','ベースを選んでやり直す',starts,'current')}
        <button class="alt" id="makerStart">読み込む</button>
        <div class="row"><button class="alt" id="makerUndo" title="元に戻す（Ctrl+Z）">↶</button><button class="alt" id="makerRedo" title="やり直す（Ctrl+Y）">↷</button></div></div>
        <div class="makerGrid">
        <div class="makerStage"><canvas id="makerPaper" aria-label="デザインの見本"></canvas><small id="makerNotice"></small></div>
        <section><div class="designNav">${[['layers','自由配置'],['paper','背景'],['ornament','装飾'],['type','文字']].map(([id,title])=>`<button data-maker="${id}">${title}</button>`).join('')}</div>
        <div class="designSettings" id="makerTools"></div></section>
        </div>`,`<button id="ok">キャンセル</button><button class="alt" id="makerApply">原稿にだけ適用</button><button class="alt" id="makerSave">${existing?'登録を更新':'登録のみ'}</button><button id="go" class="primary">${existing?'更新':'登録'}して原稿に適用</button>`);
    dlg.style.width='min(1150px,96vw)';dlg.scrollTop=0;
    const canvas=$('#makerPaper'),tools=$('#makerTools'),notice=$('#makerNotice');
    const context=canvas.getContext('2d');
    const marks=styleOptions('motif').slice(1),names=Object.fromEntries(marks);
    const bitmaps=new Map();
    const renderer=engine({HtmlWidth:720,HtmlHeight:840},[],bitmaps,{},{});
    const history=[];
    let step=-1;
    function record(){
        const text=JSON.stringify(kit.normalize(draft));
        if(history[step]!==text){
            history.splice(step+1);history.push(text);
            if(history.length>60)history.shift();
            step=history.length-1;
        }
        $('#makerUndo').disabled=step===0;
        $('#makerRedo').disabled=step===history.length-1;
    }
    function restore(delta){
        if(!history[step+delta])return;
        step+=delta;draft=JSON.parse(history[step]);
        selected=Math.min(selected,Math.max(0,(draft.stamps?.length||0)-1));
        layout();
    }
    $('#makerUndo').onclick=()=>restore(-1);
    $('#makerRedo').onclick=()=>restore(1);
    tools.onchange=record;
    dlg.querySelector('.stack').onkeydown=e=>{
        if(!e.ctrlKey||e.target.id==='makerName'||e.isComposing)return;
        const key=e.key.toLowerCase();
        if(key==='z'||key==='y'){e.preventDefault();restore(key==='z'&&!e.shiftKey?-1:1)}
    };
    const demo=htmlDoc('見本','<h1>真夜中の招待状</h1><h3>あなたの背景</h3><div>封筒には、小さな鍵が添えられていた。</div><div>今夜、あなたは十年ぶりに屋敷へ戻る。</div><br><h3>事件当日</h3><h4>21時　書斎にて</h4><div>扉の向こうから時計の音が聞こえた。</div>');
    function repaint(){
        const token=++version;
        requestAnimationFrame(async()=>{
            if(token!==version||!canvas.isConnected)return;
            const style=kit.normalize(draft);
            let pic=null;
            if(style.image){
                pic=await picture(style.image);
                if(token!==version||!canvas.isConnected)return;
                if(pic)bitmaps.set(style.image,{...pic,addLoadListener(fn){fn()}});
            }
            const r=renderer;
            r._baseFontSize=22;r._currentHtmlRawText=styledText(demo,style);
            r.prepareRenderHtml();
            const b=r._fullTextBitmap;
            b.strip(b.width*2,0,b.height*2,{canvas});
            const item=style.stamps?.[selected];
            if(item&&page==='layers'){
                const size=item.size*canvas.width/100;
                context.save();context.translate(canvas.width*item.x/100,canvas.height*item.y/100);
                context.strokeStyle='#fff';context.lineWidth=5;context.strokeRect(-size/2,-size/2,size,size);
                context.strokeStyle='#007960';context.setLineDash([11,8]);context.strokeRect(-size/2,-size/2,size,size);context.restore();
            }
            notice.textContent=style.image&&!pic?'背景 PNG 不足　'+style.image:contrast(style)||'見本の文章です。原稿の本文は変わりません。';
        });
    }
    function layout(){
        record();
        $$('[data-maker]').forEach(b=>b.classList.toggle('on',page===b.dataset.maker));
        canvas.classList.toggle('movable',page==='layers');
        tools.scrollTop=0;
        if(page==='layers'){layers();repaint();return}
        tools.innerHTML=designControls(page,draft,true);
        tools.querySelectorAll('[data-style]').forEach(input=>input.oninput=()=>{
            const key=input.dataset.style;
            draft[key]=input.type==='range'?+input.value:input.value;
            if(input.type==='range')input.nextElementSibling.textContent=input.value+(['leading','margin'].includes(key)?' px':'%');
            repaint();
        });
        const add=tools.querySelector('#makerImport');
        if(add)add.onclick=async()=>{
            const name=await call('import');
            if(!name||!canvas.isConnected)return;
            if(!project.images.includes(name))project.images.push(name);
            if(project.normal&&!project.normal.includes(name))project.normal.push(name);
            pictures.delete('img/'+name);draft.image=name;layout();
        };
        repaint();
    }
    function layers(){
        const list=draft.stamps??=[],item=list[selected],full=list.length>=kit.stampLimit;
        const slider=(k,title,min,max)=>`<label class="adjust">${title}<input type="range" min="${min}" max="${max}" data-layer="${k}" value="${item[k]}"><output>${item[k]}${k==='angle'?'°':'%'}</output></label>`;
        tools.innerHTML=`<div class="row"><b>装飾　${list.length} / ${kit.stampLimit}</b><span class="grow"></span><button class="alt" id="chooseMark">図柄一覧</button><button class="primary" id="addStamp" ${full?'disabled':''}>＋ 追加</button></div>
            <small>見本をクリックして追加し、ドラッグで移動できます。位置は原稿全体に対する割合です。PDF は各ページに配置します。</small>`+
            (!item?'':`<select id="stampList" aria-label="配置した装飾">${options(list.map((s,i)=>[String(i),`${i+1}　${names[s.motif]}`]),String(selected))}</select>
            <div class="row"><button class="alt" id="lowerStamp" ${!selected?'disabled':''}>背面へ</button><button class="alt" id="raiseStamp" ${selected===list.length-1?'disabled':''}>前面へ</button><button class="alt" id="cloneStamp" ${full?'disabled':''}>複製</button><button class="danger" id="dropStamp">削除</button></div>
            <div class="stampLook"><select aria-label="装飾の形" data-layer="motif">${options(marks,item.motif)}</select><input aria-label="装飾の色" type="color" data-layer="color" value="${item.color}"></div>
            ${slider('size','大きさ',2,100)+slider('opacity','濃さ',1,100)+slider('angle','回転',-180,180)+slider('x','横位置',0,100)+slider('y','縦位置',0,100)}`);
        $('#addStamp').onclick=()=>addStamp(50,60);
        $('#chooseMark').onclick=()=>{
            tools.innerHTML=`<div class="row"><b>${item?'選択中の図柄を変更':'図柄を選んで追加'}</b><span class="grow"></span><button id="marksBack">戻る</button></div><div class="markShelf"></div>`;
            $('#marksBack').onclick=layout;
            for(const [id,label] of marks){
                const b=document.createElement('button');
                b.className='sample'+(id===item?.motif?' chosen':'');b.title=label;
                const icon=document.createElement('canvas');icon.width=130;icon.height=90;
                const c=icon.getContext('2d');c.strokeStyle=c.fillStyle='#285057';
                kit.motif(c,id,65,45,32);
                const caption=document.createElement('span');
                caption.className='truncate';caption.textContent=label.replace(/^カード・/,'');
                b.append(icon,caption);$('.markShelf').append(b);
                b.onclick=()=>{
                    if(item){item.motif=id;layout()}
                    else addStamp(50,60,{motif:id});
                };
            }
            tools.scrollTop=0;
        };
        if(!item)return;
        $('#stampList').onchange=e=>{selected=+e.target.value;layout()};
        const move=step=>{
            list.splice(selected,1);selected+=step;
            if(step)list.splice(selected,0,item);
            else selected=Math.max(0,Math.min(selected,list.length-1));
            layout();
        };
        $('#dropStamp').onclick=()=>move(0);
        $('#lowerStamp').onclick=()=>move(-1);$('#raiseStamp').onclick=()=>move(1);
        $('#cloneStamp').onclick=()=>addStamp(Math.min(item.x+6,94),Math.min(item.y+6,94),item);
        tools.querySelectorAll('[data-layer]').forEach(input=>input.oninput=()=>{
            const k=input.dataset.layer;
            item[k]=input.type==='range'?+input.value:input.value;
            if(k==='motif')$('#stampList').selectedOptions[0].textContent=(selected+1)+'　'+names[item.motif];
            if(input.type==='range')input.nextElementSibling.textContent=input.value+(k==='angle'?'°':'%');
            repaint();
        });
    }


    function addStamp(x,y,copy){
        const list=draft.stamps??=[];
        if(list.length>=kit.stampLimit)return;
        selected=list.push(kit.stamp({color:draft.text,motif:draft.motif,opacity:25,...copy,x,y}))-1;
        layout();
    }
    const point=e=>{
        const rect=canvas.getBoundingClientRect();
        return [(e.clientX-rect.left)*100/rect.width,(e.clientY-rect.top)*100/rect.height];
    };
    canvas.onpointerdown=e=>{
        if(page!=='layers'||e.button!==0)return;
        const [x,y]=point(e),list=draft.stamps??[];
        let i=list.length-1;
        while(i>=0){
            const s=list[i],r=Math.max(3,s.size/2);
            if(Math.abs(s.x-x)<=r&&Math.abs(s.y-y)*canvas.height/canvas.width<=r)break;
            i--;
        }
        if(i<0){
            if(list.length>=kit.stampLimit)return;
            addStamp(x,y,list[selected]);
        }else{selected=i;layout()}
        const item=list[selected];drag={item,dx:item.x-x,dy:item.y-y};
        canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
        if(!drag)return;
        const [x,y]=point(e);
        for(const [k,v] of [['x',x+drag.dx],['y',y+drag.dy]]){
            const control=tools.querySelector(`[data-layer="${k}"]`);
            control.value=Math.round(v);control.oninput();
        }
    };
    canvas.onlostpointercapture=()=>{drag=null;record()};
    $$('[data-maker]').forEach(b=>b.onclick=()=>{page=b.dataset.maker;layout()});
    $('#makerStart').onclick=()=>{
        const key=val('makerBase');
        draft=kit.normalize(key==='blank'?blank:key==='current'?initial:themes[+key].style);
        selected=0;layout();
    };
    function finish(save,apply){
        if(save){
            const name=val('makerName');
            if(!name||themes.some(t=>t.name===name)||saved.some((t,i)=>i!==index&&t.name===name)){
                $('#err').textContent='ほかのテーマと重ならない名前を入力してください。';return;
            }
            const entry={name,style:kit.normalize(draft)};
            if(existing)saved[index]=entry;else saved.unshift(entry);
            prefs.designs=saved;schedule();
        }
        if(apply)updateDesign(d,draft);
        dlg.close();designPage='themes';designPanel();
        if(save)toast(existing?'登録を更新しました。ほかの原稿は変わりません。':'この作品のデザインに登録しました');
    }
    $('#makerApply').onclick=()=>finish(false,true);
    $('#makerSave').onclick=()=>finish(true,false);
    $('#go').onclick=()=>finish(true,true);
    layout();
}

