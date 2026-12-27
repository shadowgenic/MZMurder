'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const idOf=n=>n.slice(0,-4);
const imageName=src=>(src||'').split('/').pop().replace(/\.[^/.]+$/,'')+'.png';
const parse=html=>new DOMParser().parseFromString(html,'text/html');
const tags='div,h1,h2,h3,h4,img,br';
const getBody=html=>parse(html.replace(/<title>[\s\S]*?<\/title>/gi,'')).body;
const cleanText=s=>s.replace(/【([^【】/]+)\/[^】]*】/g,'$1').replace(/[\n\r]/g,'').trim();
function plain(el){
    let copy=el.cloneNode(true);
    copy.querySelectorAll('rt').forEach(n=>n.remove());
    return cleanText(copy.textContent);
}
function kind(el){
    let em=Math.max(1,...[el,...el.querySelectorAll('[style]')].map(n=>Number(n.getAttribute('style')?.match(/font-size:\s*([\d.]+)em/)?.[1]||1)));
    if(el.matches('h1,h2')||em>=1.6||el.getAttribute('style')?.includes('COLOR="#ffffff"'))return el.matches('h1')?'h1':'h2';
    if(el.matches('h3')||em>=1.4)return 'h3';
    if(el.matches('h4')||em>1||el.querySelector('b')&&el.textContent.trim().length<30)return 'h4';
    return 'div';
}
function lines(html){
    return [...getBody(html).querySelectorAll(tags)].filter(el=>!el.querySelector('img')).map((el,index)=>({index,el,text:el.matches('img,br')?'':plain(el),kind:kind(el)}));
}
function htmlDoc(id,body,source=''){
    return `<!doctype html>\n<html lang="ja">\n<head><meta charset="utf-8"><title>${esc(id)}</title>${designTag(designOf(source))}</head>\n<body>\n${body}\n</body>\n</html>`;
}
// Only reconstruct supported text nodes. Never mount project HTML or attributes in the live page.
function inline(node){
    if(node.nodeType===3)return esc(node.data.replace(/[\n\r]/g,''));
    if(node.nodeType!==1||node.matches('script,style,template,br,img'))return '';
    let s=[...node.childNodes].map(inline).join('');
    if(!s)return '';

    if(node.matches('ruby,rt'))return `<${node.localName}>${s}</${node.localName}>`;
    const style=node.getAttribute('style')||'';
    const color=style.match(/color:\s*(#[\da-f]+|[a-z]+)/i)?.[1]||node.getAttribute('color');
    if(color&&/^(#[a-f\d]{3,8}|[a-z]+)$/i.test(color))s=`<font color="${color}">${s}</font>`;
    if(node.matches('b,strong')||/font-weight: ?bold/.test(style))s=`<strong>${s}</strong>`;
    return s;
}
function manuscriptHTML(html){
    const body=getBody(html),out=[];
    body.querySelectorAll('script,style,template,iframe,object').forEach(n=>n.remove());
    const blocks=tags+',p,li,td,th,blockquote,pre';
    function emit(parent){
        let content='';
        const tag=parent.matches('div,h1,h2,h3,h4')?kind(parent):'div';
        const flush=()=>{
            if(content.trim())out.push(`<${tag}>${content}</${tag}>`);
            content='';
        };
        for(const node of parent.childNodes){
            if(node.nodeType!==1){content+=inline(node);continue}
            if(node.matches('img,br')){
                flush();
                if(node.matches('br'))out.push('<div></div>');
                else if(node.getAttribute('src'))out.push(`<img src="${esc(imageName(node.getAttribute('src')))}">`);
            }else if(node.querySelector(blocks)){
                flush();emit(node);
            }else if(node.matches(blocks)){
                flush();
                const k=kind(node);
                out.push(`<${k}>${inline(node)}</${k}>`);
            }else content+=inline(node);
        }
        flush();
    }
    emit(body);
    return htmlDoc(htmlTitle(html),out.join('\n')||'<div></div>',html);
}
function rich(html){
    return lines(html).map(({el,kind:k})=>{
        if(el.matches('img'))return `<div><img alt="${esc(imageName(el.getAttribute('src')))}"></div>`;
        if(el.querySelector('img'))return '';
        if(el.matches('br'))return '<div><br></div>';
        return `<${k}>${inline(el)||'<br>'}</${k}>`;
    }).join('')||'<div><br></div>';
}
function toBlocks(editor){
    const out=[];
    for(const n of editor.childNodes){
        if(n.nodeType===3){if(n.data)out.push('<div>'+esc(n.data)+'</div>');continue}
        if(n.nodeType!==1)continue;
        const tag=n.matches('h1,h2,h3,h4')?n.localName:'div';
        const imgs=n.matches('img')?[n]:[...n.querySelectorAll('img')];
        const content=inline(n);
        if(content||!imgs.length)out.push(`<${tag}>${content}</${tag}>`);
        for(const img of imgs)out.push(`<img src="${esc(img.alt)}">`);
    }
    return out.join('\n')||'<div></div>';
}
const palette=[['#116c61','#d9f3ec'],['#72509b','#f0e8fa'],['#99601e','#faecd4'],['#2a65a3','#e2efff'],['#ad4d68','#f9e5ed'],['#586835','#e9f1d8']];
function tint(i){const [c,b]=palette[i%palette.length];return `--base:${c};--tint:${b}`}
const roles=[['pc','PC の HO'],['npc','NPC の HO'],['common','共通情報'],['solution','解説']];
const personal=role=>role==='pc'||role==='npc';
const publicGroup=role=>role==='unset'?'未分類':'全員向け';
const groupOf=d=>personal(d.meta.role)?d.meta.role.toUpperCase()+'　'+d.meta.actor:publicGroup(d.meta.role);
const roleLabel=role=>roles.find(([key])=>key===role)?.[1]||'未分類';
function guess(name,text){
    const m=idOf(name).match(/^(HO|NPC)[-_]?(\d+)(?:[-_](\d+))?$/i);
    const who=plain(getBody(text)).match(/このハンドアウトは(.{1,40}?)のものです/)?.[1]?.replace(/[（(][ぁ-ゖー]+[）)]/g,'');
    const role=m?.[1].toUpperCase()==='NPC'?'npc':who||m?'pc':/^(info|rule|common)\d*$/i.test(idOf(name))?'common':/^solution\d*$/i.test(idOf(name))?'solution':'unset';
    return {actor:who||(m?'人物 '+m[2]:publicGroup(role)),role,phase:m?.[3]?'第'+m[3]+'部':'',
        reason:[who?'本文の宛名':'',m?'ファイル名の番号':!who&&role!=='unset'?'ファイル名':''].filter(Boolean).join('・')||'候補なし'};
}
const titleTag=/<title\b[^>]*>[\s\S]*?<\/title\s*>/i;
function htmlTitle(text){
    const tag=text.match(titleTag)?.[0];
    return tag?parse(tag).querySelector('title')?.textContent.trim()||'':'';
}
function displayTitle(d){
    const title=htmlTitle(d.text);
    return title&&title!==idOf(d.name)?title:d.meta.phase||idOf(d.name);
}
function withTitle(text,title){
    const tag=`<title>${esc(title)}</title>`;
    if(titleTag.test(text))return text.replace(titleTag,()=>tag);
    if(/<head\b[^>]*>/i.test(text))return text.replace(/<head\b[^>]*>/i,m=>m+tag);
    return text.replace(/^(?:\s*<!doctype[^>]*>)?(?:\s*<html\b[^>]*>)?/i,m=>m+tag+'\n');
}
function template(id,type,actor,title=''){
    const parts={blank:[],background:['あなたの背景','他の人物との関係','秘密','あなたの目的'],case:['事件当日の行動','目撃したこと','隠したいこと','勝利条件'],npc:['人物像と関係','事件当日の行動','知っていること','証言と開示条件'],common:['導入','登場人物','事件の概要','進行とルール'],solution:['事件の真相','当日の時系列','動機と手口','手がかりの解説','エピローグ']};
    return htmlDoc(title,type==='blank'?'<div></div>':`<h1>${esc(title||actor||id)}</h1>\n`+parts[type].map(t=>`<h3>${t}</h3>\n<div></div>`).join('\n'));
}
function sample(){
    const cast=['篠宮 澪','望月 律','久世 灯'];
    const texts=[
        ['私はこの屋敷の鍵を預かっている。今夜だけは、誰にも書庫を開けさせてはいけない。','18:30　望月さんと玄関で別れ、私は一人で書庫へ向かった。','19:05　暗闇の中で、銀の鈴が二度鳴った。','書庫に隠した手紙を回収する。'],
        ['今夜の晩餐会で、僕は父の遺言を読み上げる予定だった。','18:30　玄関で篠宮さんとすれ違った。彼女は鍵を持っていた。','19:05　食堂の照明が突然消えた。','遺言の本物を探し出す。'],
        ['私は調律のため、昨日から屋敷に滞在している。','18:45　ピアノの下に古い封筒を見つけた。','19:05　停電。廊下から鈴の音が二度聞こえた。','封筒の差出人を特定する。']
    ];
    const meta={},files=[];
    const plan={columns:cast.map(s=>'PC　'+s),rows:[
        {day:1,time:'18:30',cells:['玄関から書庫へ向かう','玄関で篠宮と会う','']},
        {day:1,time:'18:45',cells:['','','楽譜の下に封筒を発見']},
        {day:1,time:'19:05',cells:['書庫で鈴を聞く','食堂で停電に遭う','音楽室で停電に遭う']}
    ]};
    cast.forEach((actor,i)=>{
        const id=`HO-${i+1}-1`,name=id+'.htm',[intro,a,b,goal]=texts[i];
        meta[name]={actor,phase:'事件当日',memo:'本人だけが知る情報と、他の人物から聞いた情報を区別する。'};
        const text=htmlDoc(id,`<h1>${actor}　／　事件当日</h1>\n<h3>あなたの背景</h3>\n<div>${intro}</div>\n<h3>夕暮れの洋館</h3>\n<div>${a}</div>\n<div>${b.replace('銀の鈴','<strong><font color="#ae443b">銀の鈴</font></strong>')}</div>\n<h3>あなたの目的</h3>\n<div>${goal}</div>`);
        files.push({name,text,encoding:'UTF-8'});

        const next=`HO-${i+1}-2.htm`;
        meta[next]={actor,phase:'追加情報',status:'下書き'};
        files.push({name:next,text:htmlDoc(idOf(next),`<h1>${actor}　／　追加情報</h1>\n<h3>第二幕で公開</h3>\n<div>${['鈴には赤い糸が結ばれていた。','遺言の日付は昨日だった。','手紙には小さな鍵が同封されていた。'][i]}</div>`),encoding:'UTF-8'});
    });
    for(const m of Object.values(meta))m.role='pc';
    return {root:'',title:'鈴の鳴る洋館',files,images:[],actors:{},notices:[],state:JSON.stringify({meta,plan}),dictionary:{text:'篠宮,しのみや\n久世,くぜ'}};
}
