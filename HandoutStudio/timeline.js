// Author-only worksheet. The column list is copied once and can then be edited independently.
function validPlan(p){
    return Array.isArray(p?.columns)&&p.columns.every(c=>typeof c==='string'&&c.trim())&&
        new Set(p.columns).size===p.columns.length&&Array.isArray(p.rows)&&
        p.rows.every(r=>Number.isInteger(r?.day)&&r.day>0&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(r.time)&&
            Array.isArray(r.cells)&&r.cells.length===p.columns.length&&r.cells.every(c=>typeof c==='string'));
}
function castColumns(){return [...new Set(docs.filter(d=>personal(d.meta.role)).map(groupOf))]}
function appendPeople(names){
    for(const name of names){
        plan.columns.push(name);
        for(const row of plan.rows)row.cells.push('');
    }
    plan.started=true;schedule();
}
function startPlan(){
    if(!plan.started&&!plan.columns.length&&castColumns().length)appendPeople(castColumns());
}
function personDialog(i=-1){
    const editing=i>=0;
    show(editing?'行動表の人物を変更':'行動表に人物を追加',
        field('columnName','列の名前',editing?plan.columns[i]:'','list="planCast"')+
        `<datalist id="planCast">${options(castColumns().filter(n=>!plan.columns.includes(n)))}</datalist>
        <small>行動表の列だけを変更します。原稿の分類はそのままです。</small>`,
        (editing?'<button class="danger" id="deleteColumn">列を削除</button>':'')+action(editing?'変更':'追加'));
    $('#columnName').select();
    if(editing)$('#deleteColumn').onclick=()=>{
        show('この列を削除しますか？',esc(plan.columns[i])+' の行動を全日分削除します。',action('列を削除'));
        $('#go').onclick=()=>{
            plan.columns.splice(i,1);for(const row of plan.rows)row.cells.splice(i,1);
            plan.started=true;dlg.close();schedule();timeline();
        };
    };
    $('#go').onclick=()=>{
        const name=val('columnName');
        if(!name||plan.columns.some((s,j)=>i!==j&&s===name))return throwMessage('重複しない名前を入力してください。');
        if(editing)plan.columns[i]=name;else appendPeople([name]);
        dlg.close();schedule();timeline();
        if(!editing)$('.scheduleGrid').scrollLeft=$('.scheduleGrid').scrollWidth;
    };
}
const whenRow=row=>row.day+'日目　'+row.time;
function changeRow(day,time,row){
    if(!Number.isInteger(day)||day<1||day>999||!time)return '日付と時刻を入力してください。';
    if(plan.rows.some(r=>r!==row&&r.day===day&&r.time===time))return '同じ日の同じ時刻がすでにあります。';
    if(row)Object.assign(row,{day,time});
    else plan.rows.push({day,time,cells:plan.columns.map(()=>'')});
    plan.rows.sort((a,b)=>a.day-b.day||a.time.localeCompare(b.time));
    schedule();
}
function timeDialog(row){
    show('時刻を変更','<div class="row">'+field('rowDay','日目',row.day,'type="number" min="1" max="999"')+
        field('rowTime','時刻',row.time,'type="time"')+'</div><small>この行の全員の行動をまとめて移動します。</small>',
        '<button id="deleteRow" class="danger">行を削除</button>'+action('変更'));
    $('#go').onclick=()=>{
        const error=changeRow(+val('rowDay'),val('rowTime'),row);
        if(error)return throwMessage(error);
        dlg.close();timeline();focusTime(row);
    };
    $('#deleteRow').onclick=()=>{
        show('この行を削除しますか？',whenRow(row)+' の全員の行動を削除します。',action('行を削除'));
        $('#go').onclick=()=>{plan.rows.splice(plan.rows.indexOf(row),1);dlg.close();schedule();timeline()};
    };
}
function cellInput(i,j){
    const row=plan.rows[i];
    return `<textarea rows="2" data-cell="${i}" data-column="${j}" aria-label="${esc(whenRow(row)+' '+plan.columns[j])}" placeholder="行動を入力">${esc(row.cells[j]).replace(/^\n/,'\n\n')}</textarea>`;
}
function wireCells(root){
    for(const el of root.querySelectorAll('[data-cell]')){
        const fit=()=>{el.style.height='auto';el.style.height=el.scrollHeight+2+'px'};
        fit();
        el.oninput=()=>{plan.rows[el.dataset.cell].cells[el.dataset.column]=el.value;fit();schedule()};
    }
}
function focusTime(row){
    const i=plan.rows.indexOf(row);
    const target=$('.scheduleGrid [data-cell="'+i+'"]')||$('[data-row-time="'+i+'"]');
    target?.focus();target?.scrollIntoView({block:'nearest',inline:'nearest'});
}
function timeline(){
    startPlan();
    const {columns,rows}=plan,last=rows.at(-1);
    const missing=castColumns().filter(n=>!columns.includes(n));
    const next=last?(+last.time.slice(0,2)*60+Number(last.time.slice(3))+30):1080;
    const clock=String(Math.floor(next/60)%24).padStart(2,'0')+':'+String(next%60).padStart(2,'0');
    $('#panel').innerHTML=`<div class="row"><h2>行動表</h2><span class="muted">作者専用　マスに直接入力できます。本文とは連動しません。</span></div>
    <div class="row"><input id="planDay" type="number" aria-label="日目" min="1" max="999" value="${(last?.day||1)+(next>=1440?1:0)}">日目
        <input id="planTime" type="time" aria-label="時刻" value="${clock}"><button id="addTime" class="primary">＋ 時刻を追加</button><div class="grow"></div>
        ${missing.length?`<button class="alt" id="addCast" title="${esc(missing.join('、'))}">原稿から人物を追加（${missing.length}）</button>`:''}
        <button id="addPerson" class="alt">＋ 人物を追加</button></div>
    <div class="matrix scheduleGrid"><table style="min-width:${126+columns.length*190}px"><thead><tr><th style="width:126px">時刻</th>
        ${columns.map((c,j)=>`<th style="${tint(j)}"><button data-person="${j}" title="列名の変更・削除">${esc(c)} ${icon('pen')}</button></th>`).join('')}</tr></thead>
        <tbody>${rows.map((r,i)=>`<tr><th><button data-row-time="${i}" title="時刻の変更・行の削除"><span><small>${r.day} 日目</small><br>${r.time}</span>${icon('pen')}</button></th>
        ${columns.map((c,j)=>`<td>${cellInput(i,j)}</td>`).join('')}</tr>`).join('')}</tbody></table>
        ${!columns.length?'<div class="empty">「＋ 人物を追加」で列を作れます。</div>':!rows.length?'<div class="empty">上で時刻を選び「＋ 時刻を追加」で最初の行を作ります。</div>':''}</div>`;
    $('#addPerson').onclick=()=>personDialog();
    if($('#addCast'))$('#addCast').onclick=()=>{appendPeople(missing);timeline()};
    $('#addTime').onclick=()=>{
        const day=+val('planDay'),time=val('planTime'),err=changeRow(day,time);
        if(err){toast(err);return}
        timeline();focusTime(rows.find(r=>r.day===day&&r.time===time));
    };
    $$('[data-person]').forEach(b=>b.onclick=()=>personDialog(+b.dataset.person));
    $$('[data-row-time]').forEach(b=>b.onclick=()=>timeDialog(rows[b.dataset.rowTime]));
    wireCells($('#panel'));
}
function track(){
    startPlan();
    const body=$('#extraBody'),choices=plan.columns.map((s,i)=>[String(i),s]);
    const initial=Math.max(0,plan.columns.indexOf(groupOf(doc)));
    $('#extrahead').innerHTML=`${choices.length?`<select class="grow" id="trackPerson" aria-label="行動表の人物">${options(choices,String(initial))}</select>`:''}<button id="allTimes">全員の表 ↗</button>`;
    $('#allTimes').onclick=()=>switchView('time');
    function draw(){
        body.innerHTML=`<div class="track"><div class="hint">作者専用　本文とは連動しません。</div>${choices.length&&plan.rows.length?plan.rows.map((r,i)=>`<div class="moment"><b>${whenRow(r)}</b>${cellInput(i,+val('trackPerson'))}</div>`).join(''):'<div class="empty">「全員の表」で人物と時刻を追加できます。</div>'}</div>`;
        wireCells(body);
    }
    if($('#trackPerson'))$('#trackPerson').onchange=draw;
    draw();
}
async function boot(){
    const startup=await call('start');recent=startup.recent;
    await loadProject(sample());
    if(startup.initial)await openProject('initial');
    else if(startup.testing)await verify();
    else if(recent)$('#demo').insertAdjacentHTML('beforeend','<button id="resume">前回のプロジェクトを開く</button>');
    if($('#resume'))$('#resume').onclick=()=>openProject('recent');
    if(startup.mcp)enableStudioMcp();
}
