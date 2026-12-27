// Rendering takes a manuscript explicitly. Printing never switches the active document.
async function withPrintSurface(task){
    if(busy)return;
    dlg.close();panes.forEach(p=>p.cancel());printing=busy=true;clearTimeout(paintTimer);
    status('PDF を準備中');
    const print=document.createElement('div');print.id='print';document.body.append(print);
    $('main').inert=$('aside').inert=true;
    try{return await task(print)}
    finally{
        print.remove();busy=printing=false;$('main').inert=$('aside').inert=false;
        updateCount();queueLayout();
    }
}
async function appendPages(print,d,compact=false){
    const job=await preview(true,d);
    if(!job)throw Error('描画できません。HTML とルビを確認してください。');
    if(job.missing.length)throw Error('PNG 不足　'+job.missing.join('、'));
    const b=job.bitmap;
    for(const [y0,y1] of pageSlices(job)){
        const start=Math.floor(y0),end=Math.ceil(y1);
        const pageMargin=b.paper?job.margin:0,total=end-start+pageMargin*2;
        const density=Math.min(3,Math.max(1,Math.floor(32000/total)));
        if(total>32000)throw Error('画像または見出しを分割してください。');
        const page=b.strip(b.width*density,start*density,total*density,{pageMargin});
        if(compact){
            // Keep compressed pages between manuscripts, releasing their canvas buffers.
            const image=new Image();
            image.src=page.toDataURL('image/png');
            page.width=page.height=1;
            await image.decode();
            print.append(image);
        }else print.append(page);
    }
}
async function exportPdf(){
    if(!doc)return;
    return withPrintSurface(async print=>{
        await appendPages(print,doc);
        const count=print.childElementCount;
        if(await call('pdf',{name:idOf(doc.name)+'.pdf'}))toast('PDF を保存しました　'+count+' ページ');
        return count;
    });
}
function batchDialogPdf(actor=''){
    if(!docs.length||busy)return;
    const ordered=people().flatMap(a=>docs.filter(d=>groupOf(d)===a));
    const phases=[...new Set(ordered.map(d=>d.meta.phase).filter(Boolean))];
    const format=[['each','原稿ごとに別の PDF（配布用）'],['book','1冊の PDF に結合（GM 用）']];
    show('PDF 一括出力',`<div class="row">
        <select id="pdfActor" class="grow" aria-label="人物">${options([['','すべての人物・資料'],...people()],actor)}</select>
        <select id="pdfRole" aria-label="原稿の種類">${options([['','すべての種類'],...roles,['unset','未分類']])}</select>
        <select id="pdfPhase" class="grow" aria-label="配布段階">${options([['','すべての配布段階'],...phases])}</select>
        <label><input id="pdfReady" type="checkbox">完成のみ</label>
    </div><div class="pdfList">
        <label class="pdfLine pdfHead"><input id="pdfAll" type="checkbox" checked><b>原稿名</b><b>人物・配布段階</b><b>進捗</b></label>
        ${ordered.map((d,i)=>`<label class="pdfLine" title="${esc(label(d))}"><input type="checkbox" checked data-pdf="${i}"><span class="truncate">${esc(d.name)}</span><span class="truncate">${esc(groupOf(d)+(d.meta.phase?' ／ '+d.meta.phase:''))}</span><small>${esc(d.meta.status)}${dirty(d)?' <b>未保存</b>':''}</small></label>`).join('')}
    </div>
    <div class="row"><select id="pdfFormat" class="grow" aria-label="出力方法">${options(format,'each')}</select><strong id="pdfCount"></strong></div>
    <div id="pdfBook" hidden><div class="row"><input id="bookName" class="grow" aria-label="合本ファイル名" value="${esc(project.title)}_合本"><span>.pdf</span></div><small class="error">選択した全員の秘密を含みます。一覧順に改ページしてまとめます。</small></div>
    <small id="pdfDetails"></small>`,action('出力先を選択'),true);
    const boxes=$$('[data-pdf]'),all=$('#pdfAll');
    function visible(){return boxes.filter(b=>!b.parentElement.hidden)}
    function selected(){return visible().filter(b=>b.checked).map(b=>ordered[b.dataset.pdf])}
    function refresh(){
        const targets=selected(),count=targets.length,book=val('pdfFormat')==='book';
        const unsaved=targets.filter(dirty).length;
        all.disabled=!visible().length;
        all.checked=count>0&&count===visible().length;all.indeterminate=count>0&&!all.checked;
        $('#pdfBook').hidden=!book;
        $('#pdfCount').textContent=`${count} 原稿 → ${book&&count?1:count} ファイル`;
        $('#go').disabled=!count;
        $('#pdfDetails').textContent=(book?'':'資料 ID.pdf で保存。')+
            `ゲーム文字 ${zoom}px、現在の仮の値と辞書を使用。作者メモ・時系列は除外。${unsaved?'未保存の本文 '+unsaved+' 件を含みます。':''}`;
    }
    function filter(){
        for(const b of boxes){
            const m=ordered[b.dataset.pdf].meta;
            b.parentElement.hidden=!!((val('pdfActor')&&groupOf(ordered[b.dataset.pdf])!==val('pdfActor'))||
                (val('pdfRole')&&m.role!==val('pdfRole'))||(val('pdfPhase')&&m.phase!==val('pdfPhase'))||($('#pdfReady').checked)&&m.status!=='完成');
        }
        refresh();
    }
    for(const b of boxes)b.onchange=refresh;
    all.onchange=()=>{for(const b of visible())b.checked=all.checked;refresh()};
    $('#pdfRole').onchange=$('#pdfActor').onchange=$('#pdfPhase').onchange=$('#pdfReady').onchange=filter;
    $('#pdfFormat').onchange=refresh;filter();
    $('#go').onclick=async()=>{
        const targets=selected(),book=val('pdfFormat')==='book';
        const stem=val('bookName').replace(/\.pdf$/i,'');
        if(book&&(!stem||/[\\/:*?"<>|]/.test(stem)))return throwMessage('合本のファイル名を確認してください。');
        if(!targets.length)return;
        const files=book?[{name:stem+'.pdf',members:targets}]:targets.map(d=>({name:idOf(d.name)+'.pdf',members:[d]}));
        const button=$('#go');button.disabled=true;
        let destination;
        try{destination=await call('choosePdfFolder',{names:files.map(f=>f.name)})}
        finally{button.disabled=false}
        if(!destination||!dlg.open)return;
        if(!destination.existing.length)return runPdfBatch(files,destination,false);
        const conflict=destination.existing;
        show('同名の PDF が '+conflict.length+' 件あります',`<div class="path">${esc(destination.folder)}</div>
        <div class="pdfList path">${conflict.map(n=>`<div>${esc(n)}</div>`).join('')}</div>
        <small>上書きを選ぶと、同名の PDF は新しい出力に置き換わります。</small>`,
        `<button id="ok">キャンセル</button><button class="alt" id="skipExisting" ${files.length===conflict.length?'disabled':''}>既存を除く ${files.length-conflict.length} 件</button><button id="overwrite" class="primary">上書きして出力</button>`);
        $('#skipExisting').onclick=()=>runPdfBatch(files,destination,false);
        $('#overwrite').onclick=()=>runPdfBatch(files,destination,true);
    };
}
async function runPdfBatch(files,destination,overwrite){
    const existing=new Set(destination.existing);
    const targets=files.filter(f=>overwrite||!existing.has(f.name));
    const skipped=files.length-targets.length,issues=[],written=[];
    let stop=false,done=0;
    const total=targets.reduce((n,f)=>n+f.members.length,0);
    await withPrintSurface(async print=>{
        const progress=document.createElement('div');
        progress.id='pdfProgress';
        progress.innerHTML=`<div class="box stack"><b>PDF を書き出しています</b><span id="pdfNow"></span><progress max="${total}" value="0"></progress><button class="alt">中止</button></div>`;
        document.body.append(progress);
        const button=progress.querySelector('button');
        button.onclick=()=>{stop=true;button.textContent='中止しています…';button.disabled=true};
        try{
            for(const file of targets){
                if(stop)break;
                print.replaceChildren();
                let current;
                try{
                    for(const d of file.members){
                        current=d;
                        $('#pdfNow').textContent=`${done+1} / ${total}　${d.name}`;
                        await new Promise(resolve=>setTimeout(resolve,12));
                        if(stop)break;
                        await appendPages(print,d,file.members.length>1);
                        progress.querySelector('progress').value=++done;
                    }
                    if(stop)break;
                    current=null;
                    await call('batchPdf',{name:file.name,overwrite});
                    written.push({name:file.name,pages:print.childElementCount});
                }catch(e){
                    issues.push(`${file.name}　${current?current.name+'　':''}${e.message}`);
                    if(current)done++;
                }
            }
        }finally{progress.remove()}
    });
    const remaining=targets.length-written.length-issues.length;
    show(stop?'PDF 出力を中止しました':'PDF 一括出力の結果',`<b>保存 ${written.length} 件　既存を除外 ${skipped} 件　失敗 ${issues.length} 件${remaining?'　未処理 '+remaining+' 件':''}</b>
        <div class="path">${esc(destination.folder)}</div>
        ${issues.length?`<div class="warn">失敗した PDF は更新していません。<div class="pdfList">${issues.map(t=>`<div>${esc(t)}</div>`).join('')}</div></div>`:''}
        ${written.length?`<div class="pdfList">${written.map(f=>`<div class="row"><span class="grow truncate">${esc(f.name)}</span><small>${f.pages} ページ</small></div>`).join('')}</div>`:''}`,
        '<button id="ok">閉じる</button><button id="openPdfs" class="primary">出力先を開く</button>');
    $('#openPdfs').onclick=()=>call('folder',{kind:'pdf'});
    return {written,skipped,issues,remaining};
}
$('#batchPdf').onclick=()=>batchDialogPdf();
