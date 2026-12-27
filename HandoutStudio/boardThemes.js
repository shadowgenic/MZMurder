// CardDesign.Styles / Colors / Accent / Light / Type, DesignCollection.Themes and Groups.
// Keep the original numeric IDs so motif, frame and pattern numbers match BoardEditor.
function boardThemes(){
    const categories=[["捜査・資料",[14,23,24,25,26,27,35,36]],["舞台・日常",[34,31,37,38,39,40,41,28,29]],["幻想・魔法",[0,1,18,43,6,10,15,3,19]],["和風・歴史",[4,30,32,33,8,16,44]],["自然・天体",[56,57,58,12,42,9,17,13]],["動物・牧場",[52,53,54,55,59]],["神聖・地獄",[60,61,62,63]],["スポーツ",[64,65,66,67,68,69]],["配信・ポップ",[48,49,7,22,5,50,51]],["近未来・怪異",[2,45,46,47,21]],["シンプル・装飾",[20,11]]];
    const presets=[
        ["カードゲーム","35518A","F7D58A",32,1],
        ["ファンタジー","1D695D","F7D58A",33,0],
        ["SF","16577B","59F7FF",18,2],
        ["スチームパンク","704534","F6AC6D",32,0],
        ["和風","782747","F7D58A",85,0],
        ["可愛い系","ED90AA","FFF8F2",92,4],
        ["ロココ調","996180","F7D58A",88,0],
        ["レトロゲーム・ピクセル","46369B","71FFBB",20,3],
        ["中華","AC2C28","F7D58A",46,0],
        ["海","06658A","9FF9EE",35,1],
        ["ゴシック","44213F","D5B4CB",16,0],
        ["アールデコ","214B50","F7D58A",19,0],
        ["森と草花","466C3C","F7D58A",85,0],
        ["星座・天体","212864","C9EBFF",15,0],
        ["探偵・ミステリー","604638","F7D58A",81,0],
        ["ステンドグラス","334B90","F7D58A",28,1],
        ["古代エジプト","226F71","F7D58A",40,0],
        ["雪と氷","5285B7","C9EBFF",90,1],
        ["魔法陣","592B91","F7D58A",18,0],
        ["クラシック書籍","783D34","F7D58A",91,0],
        ["Fluent（シンプル）","3378D4","78BDFF",98,1],
        ["ホラー","A0182C","D83246",7,0],
        ["ネオン","03E7F5","FF389B",4,2],
        ["捜査資料","3A5263","D45B39",95,2,15,14,14,5],
        ["鑑識・指紋","16405C","8BEEE0",16,3,26,15,15,1],
        ["機密ファイル","332F30","FF6256",22,2,16,16,16,3],
        ["号外新聞","493B32","A78A5C",97,7,19,14,17,1],
        ["航空郵便","32638D","CE484A",96,0,18,17,14,4],
        ["怪盗の予告状","32255C","F6C55D",12,0,29,18,28,2],
        ["カジノ","125339","FFD57A",26,0,22,19,20,3],
        ["大正浪漫","8E2759","FFDB98",89,6,25,20,21,2],
        ["昭和喫茶","8B492C","FFE895",87,0,30,28,22,3],
        ["和風怪談","263544","E35E46",8,7,24,21,23,4],
        ["陰陽道","39366B","FFDC95",89,0,27,22,24,1],
        ["学園","226354","EFEAC1",28,4,15,23,15,1],
        ["病院・カルテ","276C81","25A39B",98,2,26,24,16,5],
        ["実験室","123E50","75F2BF",24,1,28,25,25,1],
        ["豪華客船","17325B","FEDC95",18,0,22,26,26,3],
        ["寝台列車","5C2437","F3D297",31,6,23,27,22,3],
        ["洋館の鍵","562F41","F6D193",15,0,29,28,27,1],
        ["仮面舞踏会","692147","F2B95B",19,0,31,29,28,2],
        ["結婚式","BF7583","B29448",99,0,21,20,27,4],
        ["植物標本","527251","AD823E",96,0,19,30,29,5],
        ["錬金術","423472","F8B85D",16,0,27,25,24,1],
        ["海賊の古地図","8B5736","CA863F",82,7,32,26,23,4],
        ["宇宙船","243C6A","91CAFF",10,8,28,31,30,3],
        ["サイバー捜査","06304E","27F6DC",12,3,26,15,31,1],
        ["終末世界","584936","F2AE43",25,3,16,24,18,5],
        ["VTuber","794FD2","6AFFF4",68,2,36,32,60,2],
        ["ゲーミング","272253","80FF43",9,2,34,33,61,3],
        ["セクシー","871136","F4B79C",16,0,21,34,34,4],
        ["えっち","F04688","FFABD6",91,1,37,35,35,2],
        ["ネコ","905578","F7CFAD",94,4,38,38,38,2],
        ["犬","A76633","FFDF93",94,4,20,39,39,1],
        ["動物","467950","F5BF55",84,4,24,40,40,3],
        ["牧場","4D9362","FFF4B8",91,4,25,41,59,4],
        ["山","345A79","E2EAF0",33,1,29,42,56,4],
        ["森","205944","C2D986",22,0,24,43,57,1],
        ["山荘","723F32","FFC584",74,6,23,44,58,3],
        ["月うさぎ","595498","FCE39B",28,0,32,45,45,4],
        ["天使","7CAAD5","D3A846",98,0,13,46,46,4],
        ["教会","37418C","F8DA90",26,6,11,47,47,1],
        ["地獄・悪魔","620E20","FF633D",9,7,31,48,48,3],
        ["地獄・儀式","402036","DC985E",14,0,27,49,49,1],
        ["サッカー","127942","F7FFF1",38,2,15,50,50,4],
        ["ロッソネロ","C3162E","FFFFFF",51,2,34,50,51,3],
        ["野球","245694","F45D52",95,2,19,52,52,1],
        ["バスケットボール","B64A18","FFCF82",34,2,26,53,53,3],
        ["遊園地","DF6D6A","FCDB84",93,4,18,54,54,2],
        ["音楽ライブ","5A209B","FF61DD",13,2,36,55,55,3]
    ];
    const classic=[
        ["diamonds","deco","plate"],
        ["leaves","vine","ribbon"],
        ["hex","circuit","cut"],
        ["tile23","book","plate"],
        ["waves","rim25","line"],
        ["dots","lace","ribbon"],
        ["lattice","book","plate"],
        ["squares","rim34","cut"],
        ["tile21","rim30","ribbon"],
        ["waves","double","glass"],
        ["diamonds","book","plate"],
        ["diamonds","deco","line"],
        ["leaves","vine","line"],
        ["stars","deco","glass"],
        ["paper","pins","ticket"],
        ["tile47","rim29","plate"],
        ["tile28","rim30","cut"],
        ["snow","lace","glass"],
        ["tile24","double","line"],
        ["paper","book","ribbon"],
        ["none","none","line"],
        ["tile18","rim16","none"],
        ["circuit","rim36","glass"]
    ];

    function mix(a,b,t){
        const toRGB=c=>c.slice(1).match(/../g).map(v=>parseInt(v,16));
        const rgb=toRGB(b);
        return '#'+toRGB(a).map((v,i)=>Math.round(v+(rgb[i]-v)*t).toString(16).padStart(2,'0')).join('');
    }
    function recipe(i){
        const [name,main,metal,light,font,frame,mark,tile,banner]=presets[i];
        const primary='#'+main,accent='#'+metal,deep=mix(primary,'#050917',.75);
        const [pattern,rim,heading]=classic[i]||['tile'+tile,'rim'+frame,['solid','line','ribbon','plate','none','ticket'][banner]];
        const pale=light>=55,plain=['line','none'].includes(heading);
        let bg=pale?mix(primary,'#fffcf2',.48+(light-55)/95):mix(deep,primary,light/75);
        if(i===22)bg=mix(bg,'#060519',.66);
        const end=mix(bg,pale?primary:deep,pale ? .12 : .52);
        const text=pale?deep:'#fffcf3',bigBg=mix(primary,deep,.48);
        const subBg=mix(bg,pale?'#ffffff':primary,pale ? .49 : .25);
        const lightFoil=parseInt(metal.slice(2,4),16)>173;
        const ink=pale&&lightFoil?mix(accent,primary,rim.startsWith('rim') ? .45 : .72):accent;
        const type=['mincho','gothic','gothic','type','round','gothic','book','mincho','gothic'][font];
        const style=kit.normalize({
            bg,end,text,accent:ink,bigBg,bigText:plain?text:mix(accent,'#ffffff',.69),
            subBg,subText:text,smallBg:subBg,smallText:text,pattern,frame:rim,
            motif:classic[i]?'emblem'+i:'mark'+mark,heading,bodyFont:type,titleFont:type,
            align:[14,20,23,24,25,26,27,35,36,46,47].includes(i)?'left':'center',
            wash:i===20?'flat':i%3===0?'vertical':i%3===1?'radial':'diagonal',
            seal:[1,3,8,9,10,14,16,18,21,24,25,28,30,33,37,39,43,45,48,52,53,59,63,64,66,67].includes(i)?9:0,
            texture:tile>=56?39:tile===51?19:pale?18:11,scale:105
        });
        if(i===65){style.bg='#bd1429';style.end='#7f0b20';style.texture=38;style.bigBg='#131218';style.subBg='#250f18'}
        if(contrast(style)){
            style.text=style.subText=style.smallText=pale?'#14121c':'#ffffff';
            style.bigText=plain?style.text:'#ffffff';
        }
        return {name,style,boardId:i};
    }
    return categories.flatMap(([group,ids])=>ids.map(id=>({...recipe(id),group})));
}

