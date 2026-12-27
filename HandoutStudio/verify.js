async function verify(){
    const passed=[];
    function assert(test,what){
        if(!test)throw Error(what);
        passed.push(what);
    }
    const pause=(ms=300)=>new Promise(resolve=>setTimeout(resolve,ms));
    try{
        await pause();
        const {sheet,paper,painted,hit}=activePane;
        const selectTo=(...args)=>activePane.selectTo(...args);
        assert(!!$('.preview canvas'),'plugin rendered sample');
        await call('capture',{name:'write'});
        const layoutSignature=()=>JSON.stringify(activePane.rows.map(l=>[l.block,l.y,l.points.at(-1)]));
        const initialLayout=layoutSignature();
        const originalHeight=prefs.height,originalText=doc.text;
        prefs.height=240;$('#magnify').value='50%';
        await preview();await pause(120);
        const edge=()=>sheet.getBoundingClientRect().bottom-paper.getBoundingClientRect().top-paper.clientHeight;
        const bottom=paper.getBoundingClientRect().top+paper.clientHeight-2;
        assert(Math.abs(edge())<1&&paper.scrollHeight===paper.clientHeight,'continuous sheet at 50%');
        assert($('.preview canvas:last-child').getBoundingClientRect().bottom<bottom&&
            document.elementFromPoint(sheet.getBoundingClientRect().left+5,bottom)===painted,'editable area extends below scaled bitmap');
        assert(hit(sheet.getBoundingClientRect().left+5,bottom).offset===activePane.rows.at(-1).points.at(-1).offset,'empty area targets manuscript end');
        await call('capture',{name:'half-scale'});
        doc.text=htmlDoc('long','<div>長文のスクロール確認</div>'.repeat(150));
        await preview();paper.scrollTop=paper.scrollHeight;await pause(100);
        assert(paper.scrollTop>0&&Math.abs(edge())<1&&$('.preview canvas:last-child').getBoundingClientRect().bottom>=bottom,'long manuscript reaches bottom at 50%');
        paper.scrollTop=0;doc.text=originalText;prefs.height=originalHeight;
        await preview();
        for(const value of ['75%','100%','150%','200%','0']){
            $('#magnify').value=value;layoutResize();await pause(100);
            const canvas=$('.preview canvas');
            assert(Math.abs(canvas.width-canvas.getBoundingClientRect().width*devicePixelRatio)<1&&initialLayout===layoutSignature(),'native pixels and stable wrapping '+value);
            const rect=sheet.getBoundingClientRect(),line=activePane.rows.find(l=>l.block===2);
            const h=hit(rect.left+line.points[4].x*activePane.ratio,rect.top+(line.y+line.h/2)*activePane.ratio);
            assert(h.offset===4&&h.block===2,'hit on glyph '+value);
            selectTo(h,null,false);
        }
        const original=doc.text;
        const context=(target,x,y)=>target.dispatchEvent(new MouseEvent('contextmenu',{clientX:x,clientY:y,bubbles:true,cancelable:true,button:2}));
        const menuItem=label=>$$('#contextMenu button').find(b=>b.firstChild.textContent===label);
        command('insertText','追記');await pause();
        assert(!!$('.selection .caret')&&doc.text.includes('私はこの追記屋敷'),'insert on the painted page');
        const line=activePane.rows.find(l=>l.block===2);
        selectTo({block:2,offset:6,line},{block:2,offset:4});
        assert(getSelection().toString()==='追記'&&!!$('.mark'),'selection on glyphs');
        const box=$('.mark').getBoundingClientRect();
        context(painted,box.left+3,box.top+3);
        assert(menuItem('コピー')&&!menuItem('コピー').disabled&&getSelection().toString()==='追記','body context preserves selection');
        await pause(80);await call('capture',{name:'select'});
        menuItem('ルビを振る').click();
        assert(val('base')==='追記','context ruby on selection');dlg.close();
        context($('[data-doc="1"]'),155,270);
        await pause(80);await call('capture',{name:'files'});
        menuItem('右に並べて開く').click();await pause(300);
        const second=doc.text;
        assert(panes.length===2&&doc===docs[1]&&panes[0].doc===docs[0]&&panes.every(p=>p.rows.length),'open right as editor');
        selectTo({block:2,offset:0});command('insertText','右の追記');await pause();
        assert(doc.text.includes('右の追記')&&!docs[0].text.includes('右の追記'),'edit right independently');
        await call('capture',{name:'split'});
        edit('undo');await pause();assert(doc.text===second,'undo right');
        splitDoc(docs[2]);await pause(180);assert(panes.length===3&&panes.every(p=>p.rows.length),'three independent panes');
        activePane.selectTo({block:2,offset:3});
        activate(docs[3]);assert(activePane.tabs.length===2,'open another tab');
        cycleTab(-1);await pause(150);
        assert(doc===docs[2]&&activePane.positionOf(getSelection().focusNode,getSelection().focusOffset).offset===3,'tab caret restored');
        cycleTab(1);
        closeTab(activePane,doc);closeTab(activePane,doc);closeTab(activePane,doc);
        assert(panes.length===1&&doc===docs[0],'close tabs and empty panes');
        const separated=docs[2],beforeWindow=separated.text;
        detach(separated);
        for(let i=0;i<80&&!detached.get(separated)?.api;i++)await pause(80);
        const win=detached.get(separated);
        assert(win?.api&&win.api.pane.doc===separated,'native detached window '+($('#err')?.textContent||''));
        await pause(200);
        const child=win.api.pane;
        assert(child.rows.length>0,'detached rendering');
        await call('capture',{name:'detached',key:win.key});
        child.selectTo({block:2,offset:0});
        child.editor.ownerDocument.execCommand('insertText',false,'別窓');
        assert(separated.text.includes('別窓')&&doc===docs[0],'native window edits shared document');
        win.api.edit('undo');assert(separated.text===beforeWindow,'detached undo');
        const otherDoc=docs[4];
        detach(otherDoc);
        for(let i=0;i<80&&!detached.get(otherDoc)?.api;i++)await pause(80);
        assert(detached.size===2&&detached.get(otherDoc)?.api?.pane.doc===otherDoc,'two concurrent detached windows');
        dock(otherDoc);dock(separated);await pause(200);
        assert(doc===separated&&!detached.size,'return to tabs');
        activate(docs[0]);
        edit('undo');await pause();assert(doc.text===original,'direct editing undo');
        editor.blur();
        const body=doc.text;
        doc.text=htmlDoc('PDF',Array.from({length:70},(_,i)=>'<div>配布用原稿 '+(i+1)+'</div>').join(''));
        const pages=await exportPdf();assert(pages>=2,'pdf pages '+pages);
        doc.text=body;
        const active=doc,originalView=view;$('#toast').hidden=true;
        $('#batchPdf').click();
        await pause(100);await call('capture',{name:'pdf-dialog'});
        const batch=await $('#go').onclick();
        assert(batch.written.length===6&&batch.issues.length===0&&batch.written.every(x=>x.pages===1),'six individual documents');
        await pause(100);await call('capture',{name:'pdf-results'});
        $('#ok').click();
        batchDialogPdf(people()[0]);
        assert($('#pdfCount').textContent.startsWith('2 原稿'),'actor filter');
        $('#pdfPhase').value='事件当日';$('#pdfPhase').onchange();
        assert($('#pdfCount').textContent.startsWith('1 原稿'),'phase filter');
        $('#pdfReady').click();assert($('#go').disabled,'completed only');$('#pdfReady').click();$('#pdfAll').click();assert($('#go').disabled,'empty selection blocked');$('#pdfAll').click();
        await $('#go').onclick();assert(!!$('#overwrite'),'collision warning');
        const overwritten=await $('#overwrite').onclick();
        assert(overwritten.written.length===1&&overwritten.written[0].name==='HO-1-1.pdf','overwrite only selected PDF');
        $('#ok').click();
        $('#batchPdf').click();
        $('#pdfFormat').value='book';$('#pdfFormat').onchange();
        const book=await $('#go').onclick();
        assert(book.written.length===1&&book.written[0].pages===6,'combined six pages');
        $('#ok').click();
        const missing={name:'missing.htm',text:'<img src="none.png">'};
        const files=[{name:'HO-1-1.pdf',members:[missing]},{name:'missing.pdf',members:[missing]},{name:'after.pdf',members:[docs[0]]}];
        const destination=await call('choosePdfFolder',{names:files.map(f=>f.name)});
        const mixed=await runPdfBatch(files,destination,false);
        assert(mixed.skipped===1&&mixed.issues.length===1&&mixed.written.length===1,'skip old file and continue after missing image');
        $('#ok').click();
        const combinedName=book.written[0].name;
        const reprint=await call('choosePdfFolder',{names:[combinedName]});
        const failed=await runPdfBatch([{name:combinedName,members:[docs[0],missing]}],reprint,true);
        assert(failed.issues.length===1&&!failed.written.length,'reject incomplete book');
        $('#ok').click();
        const stopList=[{name:'cancelled.pdf',members:[docs[0]]}];
        const cancelFolder=await call('choosePdfFolder',{names:['cancelled.pdf']});
        const inProgress=runPdfBatch(stopList,cancelFolder,false);
        $('#pdfProgress button').click();
        const stopped=await inProgress;
        assert(stopped.remaining===1&&stopped.written.length===0,'cancel without writing');
        $('#ok').click();
        const check=await call('pdfCheck',{name:combinedName});
        assert(check,'real PDF counts and membership');
        assert(doc===active&&doc.text===body&&view===originalView&&!printing&&!busy,'batch preserves editor');
        switchView('time');await pause();$('#toast').hidden=true;await pause(50);await call('capture',{name:'time'});
        assert($$('.scheduleGrid [data-cell]').length===9,'direct action grid');
        const cell=$('.scheduleGrid [data-cell]');
        const prior=doc.text;
        cell.value='作者だけが知る事実';cell.dispatchEvent(new Event('input'));
        assert(plan.rows[0].cells[0]===cell.value&&prior===doc.text,'grid does not edit manuscript');
        $('#planTime').value='18:40';$('#addTime').click();
        assert(plan.rows[1].time==='18:40'&&plan.rows.length===4,'chronological row insertion');
        $('#planTime').value='18:40';$('#addTime').click();assert(plan.rows.length===4,'duplicate time blocked');
        $('#addPerson').click();$('#columnName').value='執事';$('#go').click();
        assert(plan.columns.length===4&&validPlan(plan),'manual column');
        const snapshot=JSON.stringify(plan);
        mode='track';activate(docs[0]);await pause(180);
        const moment=activePane.rows.find(l=>l.block===4);
        selectTo({block:4,offset:5,line:moment},{block:4,offset:0});
        command('insertText','20:00');await pause(350);
        assert(doc.text.includes('20:00')&&JSON.stringify(plan)===snapshot&&$('.track textarea').value===cell.value,'body time edits leave grid alone');
        await call('capture',{name:'track'});
        edit('undo');await pause();assert(doc.text===prior,'timeline undo');
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
        assert(mode==='solo','Esc closes side panel');
        {
            const before=doc.text;
            $('[data-mode="design"]').click();
            assert($$('[data-theme]').length===90&&$$('.sample canvas').every(c=>c.width===480),'paint 90 design samples');
            assert(new Set(themes.map(t=>t.name)).size===90&&new Set(themes.filter(t=>t.boardId!=null).map(t=>t.boardId)).size===70,'70 unique board presets');
            $('#sideGroup').value='動物・牧場';$('#sideGroup').onchange();
            $('#sideName').value='ねこ';$('#sideName').oninput();
            assert($$('#builtins button:not([hidden])').length===1&&$('#builtins button:not([hidden])').textContent==='ネコ','filter by category and kana');
            $('#sideGroup').value=$('#sideName').value='';$('#sideName').oninput();
            $('[data-theme="0"]').click();await pause();
            const styled=doc.text,job=await preview(true,doc);
            assert(job.bitmap.paper&&job.items.design.pattern==='stars'&&styledText(styled,null)===before,'renderer receives styled manuscript, intact body');
            assert(job.bitmap.ops.some(op=>op.paint)&&activePane.rows[0].points[0].x>job.marginX+40,'heading paint and centered caret');
            $('#toast').hidden=true;
            await call('capture',{name:'design'});
            const game=gameDesignTest();
            assert(game.painted&&game.last==='終'&&game.renders===1&&game.scroll>0,'game plugin: 2x canvas, cached PNG, one final render with entire manuscript');
            assert(game.tile,'game plugin: matching logical tile size for high resolution PNG');
            assert(game.normal&&game.commands,'game plugin: unstyled manuscript and palette command');
            assert(themes.every(t=>!contrast(t.style)),'preset text contrast');
            $('#gallery').click();await pause(150);
            assert($$('.themeGallery canvas').length===90,'compare 90 themes with actual manuscript text');
            $('#fullGroup').value='board';$('#fullGroup').onchange();
            assert($$('.themeGallery button:not([hidden])').length===70,'gallery shows board presets');
            await call('capture',{name:'gallery'});
            await captureDesignGallery();
            $('#fullGroup').value='';$('#fullGroup').onchange();
            $('.themeGallery .sample').click();
            assert(!dlg.open&&doc.text===styled,'theme picker selection');
            const longJob=await preview(true,{text:styledText(htmlDoc('長文','<div>証言</div>'.repeat(125)),themes[0].style)});
            const pages=pageSlices(longJob);
            assert(pages.length>2&&pages.every(([a,b],i)=>a===(i?pages[i-1][1]:longJob.margin)&&b-a+2*longJob.margin<=longJob.bitmap.width*275/190),'decorated pages have contiguous body and frame margins');
            travel(true);assert(doc.text===before,'undo design');
            travel(false);assert(doc.text===styled,'redo design');
            $('#saveTheme').click();$('#themeName').value='星の鍵';$('#go').click();
            assert($$('[data-theme]').length===91&&prefs.designs[0].style.frame==='deco','register custom theme');
            $('#makeTheme').click();$('#makerBase').value='blank';$('#makerStart').click();
            $('#chooseMark').click();assert($$('.markShelf button').length===78,'visual motif gallery');
            $('.markShelf button').click();$('#makerUndo').click();assert(!$('#stampList'),'undo add decoration');
            $('#makerRedo').click();assert($('#stampList').options.length===1,'redo add decoration');$('#ok').click();
            assert(doc.text===styled&&prefs.designs.length===1,'cancel maker without edits');
            $('#makeTheme').click();$('#makerBase').value=String(themes.findIndex(t=>t.name==='ネコ'));$('#makerStart').click();
            $('#addStamp').click();
            const resize=$('[data-layer="size"]');resize.value='38';resize.oninput();
            $('#cloneStamp').click();$('#lowerStamp').click();
            const layer=$('[data-layer="motif"]');layer.value='mark40';layer.oninput();
            const art=$('#makerPaper');
            await pause(150);
            const box=art.getBoundingClientRect();
            const point=(x,y)=>({clientX:box.left+x*box.width/100,clientY:box.top+y*box.height/100,pointerId:7,button:0});
            art.setPointerCapture=()=>{};art.onpointerdown(point(50,60));art.onpointermove(point(23,81));art.onlostpointercapture();
            $('#makerName').value='猫の足跡';await pause(150);await call('capture',{name:'maker'});
            $('#makerSave').click();
            const cat=prefs.designs[0].style;
            assert(cat.stamps.length===2&&cat.stamps[1].x===23&&cat.stamps[1].size===38&&cat.stamps[0].motif==='mark40'&&doc.text===styled,'drag, resize, reorder and register without changing manuscript');
            $('#manageThemes').click();$('[data-edit-theme="0"]').click();$('#makerName').value='猫の館';
            $('[data-maker="paper"]').click();
            const pattern=$('#makerTools [data-style="pattern"]');pattern.value='tile40';pattern.oninput();
            $('#go').click();await pause(120);
            assert(prefs.designs[0].name==='猫の館'&&designOf(doc.text).pattern==='tile40'&&designOf(manuscriptHTML(doc.text)).stamps.length===2,'rename, update and apply independent layers');
            assert(await exportPdf()>=1,'custom layers PDF');
            travel(true);assert(doc.text===styled,'undo custom theme as single step');
            $('[data-page="paper"]').click();
            const slider=$('[data-style="texture"]');
            for(const n of [25,28,32]){slider.value=n;slider.oninput()}
            slider.onchange();
            assert(designOf(doc.text).texture===32&&designOf(manuscriptHTML(doc.text)).texture===32,'texture survives editor normalization');
            travel(true);assert(doc.text===styled,'one undo per slider gesture');
            $('#shareTheme').click();$('#part').value='frame';$('#go').click();
            const other=designOf(docs[1].text);
            assert(other?.frame==='deco'&&other.pattern==='none'&&!designOf(docs[2].text),'selective apply by group and design part');
            $('#shareTheme').click();$('#allDocs').click();$('#go').click();
            assert(docs.every(d=>designOf(d.text)?.pattern==='stars'),'apply theme to all');
            assert(await exportPdf()>=1,'decorated PDF');
            $('#designReset').click();
            assert(doc.text===before,'reset preserves body');
            mode='solo';designPage='themes';extra();
        }
        const fixture=await call('fixture');
        await loadProject(fixture);
        if(!$('#type0'))classifyDialog(true);
        assert(doc.meta.role==='unset'&&val('type0')==='pc','classifications are suggestions');
        $('#who0').value='探偵';await $('#go').onclick();
        assert(doc.encoding==='Shift_JIS'&&doc.text.includes('探偵'),'Shift_JIS');
        assert(fixture.privateDir.endsWith('\\Projects\\fixture'),'portable project folder');
        assert(zoom===20&&fixture.limit===2,'plugin settings');
        const normalPic=await picture('test.png',false),highPic=await picture('test.png',true),only=await picture('only.png',true);
        assert(highPic.density===2&&normalPic.width===highPic.width&&highPic.width===90&&only.width===60,'HiDPI uses normal PNG dimensions and configured fallback');
        await pause();
        editor.focus();const r=document.createRange();r.selectNodeContents(editor.firstElementChild);r.collapse(false);setRange(r);
        command('insertText','追加');
        assert(doc.text.includes('追加')&&dirty(doc),'rich text input');
        edit('ruby');$('#base').value='鍵';$('#reading').value='かぎ';$('#go').click();
        assert(doc.text.includes('<ruby>鍵<rt>かぎ</rt></ruby>'),'ruby');
        edit('image');$('#go').click();
        assert(doc.text.includes('<img src="test.png">'),'image');
        edit('undo');assert(!doc.text.includes('<img')&&doc.text.includes('<ruby>'),'undo image');
        edit('redo');assert(doc.text.includes('<img'),'redo image');
        await pause(550);
        assert(!!$('.preview canvas')&&$('#dimensions').textContent.includes('800'),'image preview');
        await save(true,false,true);
        doc.meta.memo='作者専用';csv='探偵,たんてい';
        await save(true,false,true);
        const reloaded=await call('fixture');
        assert(reloaded.files[0].encoding==='UTF-8'&&!reloaded.files[0].text.includes('作者専用')&&reloaded.dictionary.text===csv,'utf8 and privacy');
        assert((await call('history',{name:doc.name})).length>0,'revision');
        assert(reloaded.privateDir===fixture.privateDir&&JSON.parse(reloaded.state).meta[doc.name].memo==='作者専用','portable state reopens');
        newDialog();$('#newId').value='HO-2-1';$('#newActor').value='記者';$('#go').click();
        assert(docs.length===2&&dirty(doc),'new draft');
        await persist();await loadProject(await call('fixture'));dlg.close();
        assert(docs.length===2&&dirty(doc)&&docs[0].meta.memo==='作者専用','recover drafts');
        splitDoc(docs[0]);await pause(180);
        assert(panes.length===2&&panes.every(p=>p.rows.length),'two game renderers');
        mergePanes();assert(panes.length===1&&activePane.tabs.length===2,'merge to tabs');
        query='追加';switchView('check');assert($$('[data-hit]').length===1,'search');
        replaceDialog();$('#to').value='追記';$('#go').click();$('#go').click();
        assert(docs[0].text.includes('追記'),'replace');
        query='';checks();$('#reveal').click();$('#addClue').click();$('#term').value='探偵';$('#baseline').value='禁止';$('#go').click();
        assert($('td[data-row="0"] small').textContent==='早期開示','clue matrix');
        $('#back').click();assert($('#results').textContent.includes('早期開示'),'clue check');
        newDialog();$('#batch').click();$('#castInput').value='青木\n川田';$('#prefix').value='Test';$('#go').click();
        assert(docs.length===8&&doc.name==='Test-1-1.htm','batch generation');
        assert(!$('#save')&&!!$('#saveAll'),'one save button');
        csv+='\n追加,ついか';
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'s',ctrlKey:true,cancelable:true}));
        assert(dlg.open&&$('#go')&&dlg.textContent.includes('ruby_dict.csv'),'Ctrl+S includes dictionary');
        await $('#go').onclick();
        const saved=await call('fixture');
        assert(saved.files.length===8&&saved.dictionary.text===csv&&!docs.some(dirty),'Ctrl+S saves all manuscripts and dictionary');
        await loadProject(saved);
        const longDoc=docs.at(-1),longSaved=longDoc.text;
        longDoc.text=htmlDoc('long', '<div>本文のスクロール</div>'.repeat(100));
        activate(longDoc);await pause(220);activePane.paper.scrollTop=360;
        await pause(100);const scrollY=activePane.paper.scrollTop;
        activate(docs[0]);activate(longDoc);await pause(250);
        assert(scrollY>100&&Math.abs(activePane.paper.scrollTop-scrollY)<2,'tab scroll restored');
        longDoc.text=longSaved;activate(docs[0]);
        assert(clues.length===1,'clue persistence');
        const reviewDoc=byName('Test-2-3.htm');
        activate(reviewDoc);const savedReview=reviewDoc.text;
        reviewDoc.text=htmlDoc('ＡＢＣ','<div><strong>ＡＢＣ１２</strong>　午後７時半…</div>\n<div>Ｘ３：　</div>\n<div>【Ａ/えー】<ruby>Ｘ<rt>えっくす</rt></ruby>\\V[３]</div>\n<img src="Ａ.png">');
        loadEditor();$('#tidy').click();$('#clockStyle').value='colon';$('#tidy-marks').checked=true;
        $('#go').click();
        assert($$('[data-change]').length===2,'protect ruby, variables, titles and image names');
        $('[data-change="1"]').click();await pause(180);await call('capture',{name:'review'});$('#go').click();
        assert(doc.text.includes('<strong>ABC12</strong>　19:30……')&&doc.text.includes('Ｘ３：　')&&doc.text.includes('Ａ.png'),'selective width, time, punctuation and bold');
        assert(clockForm('12時間 午前12時 午後12時 25時','colon')==='12時間 00:00 12:00 25時','time boundaries');
        assert(tidyText('A2!，．—',{digits:'full',letters:'full',symbols:'full',punctuation:true,marks:true})==='Ａ２！、。――','independent full width settings');
        const special={text:htmlDoc('','<div> a　 </div><div></div><div></div><div>「b」</div>')};
        const spaces=changesFor([special],{trim:true,indent:'one',blanks:true});
        assert(spaces.length===2&&spaces[0].next.textContent==='　a'&&!spaces[1].next,'indent, trim and blank lines');
        switchView('check');$('#spellings').click();$('#words').value='ABC→英字';$('#go').click();
        assert($('#results').textContent.includes('表記候補')&&tidyText('ABC',{words:true})==='英字','literal spelling rules');
        const issues=[];bracketCheck([{text:'「１'},{text:'２」）『'}],s=>issues.push(s));assert(issues.length===2,'multi paragraph brackets');
        $('#diff').click();assert(!!$('[data-diff]'),'compare manuscript text');dlg.close();
        const pairsTest=paragraphPairs(['a','b','c'].map(text=>({text})),['a','new','b','c'].map(text=>({text})));
        assert(pairsTest.length===4&&!pairsTest[1][0]&&pairsTest[2][0].text===pairsTest[2][1].text,'diff realigns after inserted line');
        reviewDoc.text=savedReview;activate(reviewDoc);
        detach(reviewDoc);
        for(let i=0;i<80&&!detached.get(reviewDoc)?.api;i++)await pause(80);
        const external=detached.get(reviewDoc);
        assert(!!external.api&&doc!==reviewDoc,'move active tab to another window');
        external.api.pane.selectTo({block:0,offset:0});
        external.ref.document.execCommand('insertText',false,'分離保存');
        await save(true);
        assert((await call('fixture')).files.find(f=>f.name===reviewDoc.name).text.includes('分離保存'),'save all includes independent window');
        await call('closeWindow',{key:external.key});await pause(180);
        assert(!detached.size&&paneFor(reviewDoc),'window X restores tab');
        activate(byName('HO-1-1.htm'));
        const oldBody=getBody(doc.text).innerHTML;
        more();$('#changeTitle').click();$('#titleText').value='探偵 & <鍵>';$('#go').click();
        assert(displayTitle(doc)==='探偵 & <鍵>'&&getBody(doc.text).innerHTML===oldBody&&$('.file.selected').textContent.includes('探偵 & <鍵>'),'title without changing body or id');
        renameDialog();$('#renameId').value='HO-2-1';await $('#go').onclick();
        assert(dlg.open&&$('#err').textContent&&doc.name==='HO-1-1.htm','name collision blocked');
        $('#renameId').value='Detective';await $('#go').onclick();
        assert(doc.name==='Detective.htm'&&dirty(doc)&&clues[0].rules[doc.name]==='禁止','rename and clue ownership');
        assert((await call('history',{name:doc.name})).length>0,'history moved');
        await loadProject(await call('fixture'));dlg.close();
        assert(doc.name==='Detective.htm'&&doc.meta.memo==='作者専用'&&displayTitle(doc)==='探偵 & <鍵>'&&!byName('HO-1-1.htm'),'renamed draft and metadata reopened');
        editor.append(document.createElement('div'));changed();await save(true);
        assert(htmlTitle((await call('fixture')).files.find(f=>f.name==='Detective.htm').text)==='探偵 & <鍵>','title survives editing and save');
        for(const role of ['common','solution','npc']){
            newDialog();$('#newRole').value=role;$('#newRole').onchange();
            if(role==='npc')$('#newActor').value='探偵';
            $('#go').click();assert(doc.meta.role===role&&doc.text.includes('<h3>'),'create '+role);
        }
        renameDialog();$('#renameId').value='Butler';await $('#go').onclick();
        assert(doc.saved===null&&doc.name==='Butler.htm'&&!(await call('fixture')).files.some(f=>f.name===doc.name),'rename unsaved draft');
        batchDialogPdf();$('#pdfRole').value='solution';$('#pdfRole').onchange();
        assert($('#pdfCount').textContent.startsWith('1 原稿'),'only solution PDF');dlg.close();
        switchView('time');
        assert(plan.columns.includes('PC　探偵')&&plan.columns.includes('NPC　探偵')&&!plan.columns.includes('全員向け'),'distinct PC and NPC columns, no public docs');
        $('#addTime').click();const c=$('.scheduleGrid textarea');c.value='非公開の行動';c.dispatchEvent(new Event('input'));
        await persist();await loadProject(await call('fixture'));dlg.close();
        assert(plan.rows[0].cells[0]==='非公開の行動'&&doc.name==='Butler.htm'&&doc.meta.role==='npc','plan and classifications persisted');
        activate(byName('Test-1-3.htm'));
        editor.focus();const selection=document.createRange();
        selection.selectNodeContents(editor.firstChild);selection.collapse(true);setRange(selection);
        command('insertText','朝、鍵を発見。\n\n午後8時に集合。');
        assert(lines(doc.text).length===3&&lines(doc.text)[2].text==='午後8時に集合。','paste '+editor.innerHTML);
        selection.selectNodeContents(editor.firstChild);setRange(selection);edit('bold');
        assert(doc.text.includes('<strong>')&&!doc.text.includes('<b>'),'strong');
        selection.selectNodeContents(editor.firstChild);setRange(selection);edit('color');$('[data-color]').click();
        assert(doc.text.includes('color="#ba3939"'),'color '+editor.innerHTML);
        editor.focus();selection.selectNodeContents(editor.lastElementChild);selection.collapse(false);setRange(selection);
        $('#format').value='h3';$('#format').onchange({target:$('#format')});
        assert(doc.text.includes('<h3>午後8時に集合。</h3>'),'heading '+editor.innerHTML);
        assert(!$('#sourceToggle')&&!$('#source'),'visual editor only');
        const wrapped=manuscriptHTML('<section><p>段落</p><div>画像前<img src="x.gif">画像後</div><script>bad()<\/script></section>');
        assert(getBody(wrapped).textContent.replace(/\s/g,'')==='段落画像前画像後'&&wrapped.includes('x.png')&&!wrapped.includes('script'),'remove foreign markup without dropping text');
        {
            const themedName=doc.name;
            updateDesign(doc,{...themes[1].style,image:'test.png',fit:'tile',stamps:[kit.stamp({motif:'mark38',x:35})]});
            const themed=await preview(true,doc);
            assert(themed.items.paperImage?.img&&themed.bitmap.strip(800,0,500).height===500,'PNG tiled background');
            assert(kit.normalize({image:'../x.png',text:'url()',leading:-40}).image===''&&kit.normalize({leading:-40}).leading===0,'design bounds');
            registerTheme(designOf(doc.text));$('#themeName').value='古書';$('#go').click();
            await save(true,false,true);await persist();
            const savedArt=await call('fixture');
            assert(designOf(savedArt.files.find(f=>f.name===themedName).text).stamps[0].motif==='mark38','custom layer survives file save');
            assert(designOf(savedArt.files.find(f=>f.name===themedName).text)?.image==='test.png'&&JSON.parse(savedArt.state).prefs.designs[0].style.fit==='tile','design in game file and named theme in author data');
        }
        const real=await call('probe');
        if(real){
            clearTimeout(stateTimer);
            await loadProject({...real,root:'',state:''});dlg.close();
            classifyDialog(true);
            await call('capture',{name:'classification'});
            await $('#go').onclick();
            await pause(400);
            switchView('check');
            const renderOps=async d=>JSON.stringify((await preview(true,d)).bitmap.ops,(key,value)=>key==='img'?undefined:value);
            const signature=html=>lines(html).map(({el,kind})=>[
                kind,el.matches('img')?imageName(el.getAttribute('src')):el.textContent.replace(/[\r\n]/g,''),
                [...el.querySelectorAll('rt')].map(rt=>rt.textContent),
                [...el.querySelectorAll('b,strong')].map(n=>n.textContent.trim()).filter(Boolean)
            ]);
            for(const f of real.files){
                const d=byName(f.name),before=signature(f.text),after=signature(d.text);
                const diff=before.findIndex((r,i)=>JSON.stringify(r)!==JSON.stringify(after[i]));
                if(diff>=0||before.length!==after.length||htmlTitle(f.text)!==htmlTitle(d.text))throw Error('roundtrip failed '+d.name+' '+diff+' '+before.length+' -> '+after.length);
                if(dirty(d)||manuscriptHTML(d.text)!==d.text)throw Error('unstable conversion '+f.name);
                if(await renderOps(f)!==await renderOps(d))throw Error('render differences '+f.name);
            }
            assert(docs.length>0,'read-only project '+docs.length+' visual roundtrips with identical render operations / '+people().length+' groups');
        }
        await call('done',{text:'OK\n'+passed.join('\n')});
    }catch(e){await call('done',{text:'FAILED\n'+e.message+'\n'+e.stack+'\n'+passed.join('\n')})}
}

async function captureDesignGallery(){
    const samples=$$('.themeGallery canvas');
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
    const gap=14,w=392+gap,h=277+gap;
    canvas.width=w*6+gap;canvas.height=h*15+gap;
    c.fillStyle='#e5e9ef';c.fillRect(0,0,canvas.width,canvas.height);
    c.imageSmoothingQuality='high';
    samples.forEach((s,i)=>c.drawImage(s,gap+i%6*w,gap+Math.floor(i/6)*h,392,277));
    await call('gallery',{png:canvas.toDataURL('image/png').split(',')[1]});
}

// Load the game branch of the embedded plugin against a synchronous image cache and
// a scaled real Canvas. No Studio handoutLayer or shared renderer globals in this test.
function gameDesignTest(){
    const window={},Graphics={width:800,height:340},SceneManager={},commands={};
    const PluginManager={parameters:()=>({HtmlHeight:340}),registerCommand:(_,name,f)=>commands[name]=f};
    const fetch=async()=>({ok:false});
    class Scene_Map{}
    class Game_System{initialize(){}}
    class Bitmap{
        constructor(width,height){
            this.width=width;this.height=height;
            const c=document.createElement('canvas');
            c.width=width*2;c.height=height*2;this.context=c.getContext('2d');this.context.scale(2,2);
            this.baseTexture={update:()=>this.painted=true};
        }
        measureTextWidth(){return this.fontSize}
        drawText(t){this.last=t}
        fillRect(x,y,w,h,color){this.context.fillStyle=color;this.context.fillRect(x,y,w,h)}
    }
    const art=document.createElement('canvas');art.width=art.height=80;
    const ctx=art.getContext('2d');ctx.fillStyle='#ff0000';ctx.fillRect(0,0,40,80);
    ctx.fillStyle='#00ff00';ctx.fillRect(40,0,40,80);
    const ImageManager={loadBitmap:(path,id)=>{
        if(path!=='img/html/'||id!=='夜')throw Error('background path');
        return {_image:art,width:40,height:40,addLoadListener:fn=>fn()};
    }};
    /*renderer*/
    const $gameSystem=new Game_System();
    $gameSystem.initialize();$gameSystem._activeTabId='HO';
    let renders=0;
    const r=Object.assign(Object.create(window.Madamis_RendererClass.prototype),{
        _currentOwnerTabId:'HO',_contentLoadToken:1,_btnZoomUp:{},_btnZoomDown:{},_tabContentCache:{},_maxScrollY:0,
        refreshHtml(){renders++}
    });
    const raw=htmlDoc('HO','<h1>証言</h1>'+'<div>鍵</div>'.repeat(18)+'<div>終</div>');
    r._currentHtmlRawText=styledText(raw,{...themes[0].style,pattern:'none',seal:0,image:'夜.png',opacity:100,fit:'tile'});
    r.prepareRenderHtml();
    const b=r._fullTextBitmap;
    const red=x=>b.context.getImageData(x*2,400,1,1).data[0];
    const result={tile:red(90)===255&&red(110)===0&&red(130)===255,painted:b.painted,last:b.last,renders,scroll:r._maxScrollY};
    commands.changeColor({type:'bg',color:'#123456'});
    r._currentHtmlRawText=raw;r.prepareRenderHtml();
    return {...result,normal:!r._fullTextBitmap.painted,commands:r._fullTextBitmap.context.getImageData(0,0,1,1).data[0]===18};
}
