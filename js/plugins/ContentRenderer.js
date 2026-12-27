/*:
 * @target MZ
 * @plugindesc HTMLと画像の情報ファイルをMadamisのコンテンツタブへ描画します。
 * @author Shadowgenic & Gemini
 *
 * @help
 * 【使い方】表示したいHTMLを html/ に、参照画像を所定の画像フォルダに配置します。
 * ゲーム中の配色は「HTML配色の変更」で切り替えられ、ルビは data/ruby_dict.csv に登録します。
 * `html/` フォルダ内のHTMLファイルと、HTMLから参照する画像をゲーム内のコンテンツタブへ描画します。
 * 見出しの大きさに応じて配色を適用し、ルビ辞書、スクロール、文字サイズ変更に対応します。
 * タブIDとファイル名は、`Madamis_SideMenu` などで登録したIDを基準に解決されます。
 *
 * 【使い方】
 * 1. 表示したいHTMLを `html/` に配置し、画像は同フォルダまたは既存の参照先へ置きます。
 * 2. サイドメニューへHTMLのIDを登録し、コンテンツタブを開きます。
 * 3. プラグインパラメータで表示幅、高さ、背景色、見出し色を調整します。
 * 4. 「HTML配色の変更」で type とCSS色を指定すると、ゲーム中に配色を変更できます。
 * 5. `data/ruby_dict.csv` は「漢字,よみ」の形式で記述します。
 * 6. 綴り（Handout Studio）の「デザイン」で原稿の背景・枠・見出し・書体を設定します。
 *    設定は各 .htm 内の meta name="mz-handout" に保存され、ゲーム側の配色より優先します。
 *    背景 PNG は img/html/ に置きます。「標準に戻す」で従来のプラグイン設定を使います。
 *    カード・盤面の図柄と自由配置した装飾（最大12個）は追加素材なしで描画できます。
 *    配置の座標は原稿の幅と高さに対する割合、大きさは幅に対する割合で指定します。
 * HTML資料の見出しには h1、h2、h3、h4 を使用できます。h1 と h2 は大見出しとして表示します。
 *  
 * 利用規約：無断で改変、再配布が可能。クレジット表記不要
 *
 * @param HtmlWidth
 * @text 表示幅
 * @desc HTMLコンテンツを表示する領域の幅をピクセル単位で指定します。
 * @type number
 * @default 800
 *
 * @param HtmlHeight
 * @text HTML表示高さ
 * @desc HTMLコンテンツを表示する領域の高さをピクセル単位で指定します。
 * @type number
 * @default 900
 *
 * @param HtmlY
 * @text 表示位置Y
 * @desc HTMLコンテンツ領域の上端Y座標をピクセル単位で指定します。
 * @type number
 * @default 90
 *
 * @param TabBackgroundColor
 * @text タブ余白の背景色
 * @desc HTML・画像タブの本文外側に表示する背景色です。
 * @type color
 * @default #000000
 *
 * @param TabBackgroundOpacity
 * @text タブ余白の不透明度
 * @desc HTML・画像タブの本文外側に表示する背景の不透明度です。0で透明、255で不透明です。
 * @type number
 * @min 0
 * @max 255
 * @default 153
 *
 * @param ImageHeight
 * @text 画像表示高さ
 * @desc コンテンツ内画像の表示高さをピクセル単位で指定します。
 * @type number
 * @default 900
 *
 * @param DefaultFontSize
 * @text 初期フォントサイズ
 * @desc HTMLコンテンツの初期文字サイズをピクセル単位で指定します。
 * @type number
 * @default 16
 *
 * @param BgColor
 * @text 全体背景色
 * @desc コンテンツ全体の背景色をCSS色形式で指定します。
 * @default #fdfdfd
 *
 * @param DefaultTextColor
 * @text 基本文字色
 * @desc 通常の本文に使う文字色をCSS色形式で指定します。
 * @default #333333
 *
 * @param BigTitleBgColor
 * @text 大見出し背景色
 * @desc 大見出しの背景色をCSS色形式で指定します。
 * @default #222266
 *
 * @param BigTitleTextColor
 * @text 大見出し文字色
 * @desc 大見出しの文字色をCSS色形式で指定します。
 * @default #ffffff
 *
 * @param SubTitleBgColor
 * @text 小見出し背景色
 * @desc 中・小見出しの背景色をCSS色形式で指定します。
 * @default #ccebff
 *
 * @param SubTitleTextColor
 * @text 小見出し文字色
 * @desc 中・小見出しの文字色をCSS色形式で指定します。
 * @default #003856
 *
 * @param ZoomUpImage
 * @text 文字拡大ボタン画像
 * @desc コンテンツの文字を拡大するボタン画像です。
 * @type file
 * @dir img/icon/
 * @default Button_zoomup
 *
 * @param ZoomDownImage
 * @text 文字縮小ボタン画像
 * @desc コンテンツの文字を縮小するボタン画像です。
 * @type file
 * @dir img/icon/
 * @default Button_zoomdown
 *
 * @command changeColor
 * @text HTML配色の変更
 * @arg type
 * @text 変更対象
 * @desc 変更するコンテンツ配色の種類です。
 * @type select
 * @option 全体背景色
 * @value bg
 * @option 基本文字色
 * @value text
 * @option 大見出し背景色
 * @value bigBg
 * @option 大見出し文字色
 * @value bigText
 * @option 中見出し背景色
 * @value subBg
 * @option 中見出し文字色
 * @value subText
 * @option 小見出し背景色
 * @value smallBg
 * @option 小見出し文字色
 * @value smallText
 * @arg color
 * @text 色コード (#ffffff等)
 * @desc 選択した配色に適用するCSS色コードです。

 */

(() => {
    'use strict';

    const pluginName = "ContentRenderer";
    const parameters = PluginManager.parameters(pluginName);

    const HTML_W = Number(parameters['HtmlWidth'] || 800);
    const HTML_H = Number(parameters['HtmlHeight'] || 900);
    const HTML_Y = Number(parameters['HtmlY'] || 90);
    const TAB_BACKGROUND_COLOR = parameters['TabBackgroundColor'] || '#000000';
    const TAB_BACKGROUND_OPACITY = Math.max(0, Math.min(255, Number(parameters['TabBackgroundOpacity'] || 153)));
    const IMG_H = Number(parameters['ImageHeight'] || 900);
    const DEFAULT_FONT_SIZE = Number(parameters['DefaultFontSize'] || 22);

    const ZOOM_UP_NAME = parameters['ZoomUpImage'] || 'Button_zoomup';
    const ZOOM_DOWN_NAME = parameters['ZoomDownImage'] || 'Button_zoomdown';

    const INFO_DIR = "info/"; 
    const HTML_FOLDER = "html/"; 


    // Standalone and game renderers share only drawing instructions and validated data.
    const Handout = (() => {
        // Vector paths and stable motif numbers from BoardEditor/CardArt.cs and Collections.cs.
        const figures={
            emblem0:["盾","M0,-19 L17,-11 14,7 0,20 -14,7 -17,-11 Z M0,-12 L-8,0 0,12 8,0 Z",1,1],
            emblem1:["百合","M0,20 C-3,4 -22,8 -18,-6 Q-5,-5 -3,4 L-7,-8 0,-20 7,-8 3,4 Q5,-5 18,-6 C22,8 3,4 0,20",1,1],
            emblem2:["星間ゲート","M-14,-11 L0,-20 14,-11 9,-8 0,-13 -9,-8Z",3,1],
            emblem3:["歯車","M-3,-19 H3 L4,-14 H-4 Z M0,-14 A14,14 0 0 1 10,-10",8,0],
            emblem4:["五弁花","M0,-2 C-4,-4 -10,-11 -3,-18 L0,-15 3,-18 C10,-11 4,-4 0,-2",5,1],
            emblem5:["ハート","M0,17 C-7,11 -21,3 -18,-8 Q-13,-22 0,-10 Q13,-22 18,-8 C21,3 7,11 0,17",1,1],
            emblem6:["王冠","M-18,-11 L-10,-4 0,-18 10,-4 18,-11 12,10 -12,10Z M-12,13H12V16H-12Z",1,1],
            emblem7:["ドットのハート","M-18,-12 H-14 V-16 H-4 V-12 H4 V-16 H14 V-12 H18 V2 H12 V8 H6 V14 H2 V18 H-2 V14 H-6 V8 H-12 V2 H-18 Z",1,1],
            emblem8:["菱文","M0,-19 L19,0 0,19 -19,0 Z M0,-11 L-11,0 0,11 11,0Z M0,-6 L6,0 0,6 -6,0Z",1,1],
            emblem9:["錨","M-12,-5 H12 M0,-9 V17 M-17,1 Q0,31 17,1 M-17,8 V1 H-10 M17,8 V1 H10",1,0],
            emblem10:["ゴシック十字","M-4,-18 H4 V-9 H13 V-2 H4 V12 L0,20 -4,12 V-2 H-13 V-9 H-4 Z",1,1],
            emblem11:["光輪","M0,-20 L4,-10 0,-3 -4,-10 Z",8,1],
            emblem12:["花びら","M0,-2 C-4,-4 -10,-11 -3,-18 L0,-15 3,-18 C10,-11 4,-4 0,-2",5,1],
            emblem13:["三日月と星","M7,-18 C-8,-13 -8,11 14,12 C-5,30 -31,-9 7,-18",1,1],
            emblem14:["虫眼鏡","M4,3 L16,16 M7,-5 A11,11 0 1 1 6.99,-5 Z",1,0],
            emblem15:["切子","M0,-20 L4,-10 0,-3 -4,-10 Z",8,1],
            emblem16:["ホルスの眼","M-20,0 Q0,-18 20,0 Q0,18 -20,0 M-13,0 Q0,11 13,0 Q0,-11 -13,0",1,1],
            emblem17:["六花","M0,0 V-20 M-5,-14 L0,-9 5,-14",6,0],
            emblem18:["魔法陣","M0,-18 L10,15 -17,-5 17,-5 -10,15 Z",1,0],
            emblem19:["本","M0,15 Q-7,9 -18,11 V-13 Q-7,-15 0,-10 Q7,-15 18,-13 V11 Q7,9 0,15 M0,-10 V15",1,0],
            emblem20:["角丸窓","M-7,-14H7Q14,-14 14,-7V7Q14,14 7,14H-7Q-14,14 -14,7V-7Q-14,-14 -7,-14Z",1,0],
            emblem21:["眼","M-20,0 Q0,-20 20,0 Q0,20 -20,0",1,0],
            emblem22:["稲妻","M1,-19 L-13,3 H-2 L-5,19 14,-4 H3 L8,-19Z",1,1],
            mark14:["クリップ","M-12,7 L2,-13 C11,-26 24,-15 15,-3 L2,15 C-6,25 -20,16 -12,5 L1,-12 C6,-18 13,-13 9,-7 L-3,9",1,0],
            mark15:["指紋","M-17,0 C-16,-23 17,-24 17,-1 M-16,9 C-9,3 -18,-10 -2,-12 C16,-13 15,8 9,15 M-12,14 C-3,6 -12,-7 0,-7 C12,-6 8,12 3,18 M-6,17 Q1,11 0,-1 M4,1 Q5,12 -1,19",1,0],
            mark16:["錠前","M-15,-3 H15 V16 H-15 Z M-10,-3 V-10 A10,10 0 0 1 10,-10 V-3 M0,3 V11 M-2,5 H2",1,0],
            mark17:["封筒","M-19,-13 H19 V13 H-19 Z M-19,-13 L0,3 19,-13 M-19,13 L-5,-1 M19,13 L5,-1",1,0],
            mark18:["帽子","M-19,10 Q0,19 19,10 L12,10 15,-14 Q0,-19 -15,-14 L-12,10 Z M-12,4 Q0,9 12,4 M-12,10 Q0,14 12,10",1,0],
            mark19:["スペード","M0,-19 C-6,-9 -23,-3 -14,8 Q-8,14 -2,6 L-6,17 H6 L2,6 Q8,14 14,8 C23,-3 6,-9 0,-19 Z",1,0],
            mark20:["桜","M0,-2 Q-10,-10 -3,-18 L0,-15 3,-18 Q10,-10 0,-2 Z",5,0],
            mark21:["提灯","M-6,-17 H6 V-13 C17,-8 17,9 6,13 H-6 C-17,9 -17,-8 -6,-13 Z M-6,-13 H6 M-12,-6 H12 M-13,0 H13 M-12,6 H12 M0,13 V20",1,0],
            mark22:["鳥居","M-19,-14 Q0,-9 19,-14 L15,-9 H-15 Z M-16,-2 H16 M-9,-9 L-11,17 M9,-9 L11,17 M0,-9 V-2",1,0],
            mark23:["学帽","M-20,-5 L0,-15 20,-5 0,5 Z M-12,0 V9 Q0,17 12,9 V0 M18,-4 V11",1,0],
            mark24:["心電図","M-20,1 H-11 L-7,-7 -3,13 3,-16 7,6 11,1 H20",1,0],
            mark25:["フラスコ","M-7,-17 H7 M-4,-17 V-5 L-16,14 Q-16,17 -13,17 H13 Q16,17 16,14 L4,-5 V-17 M-10,4 Q-5,1 0,4 T10,4 M-3,10 H0 M3,8 H5",1,0],
            mark26:["羅針盤","M0,-19 L5,-4 19,0 5,4 0,19 -5,4 -19,0 -5,-4 Z M0,-19 V19 M-19,0 H19 M-12,-8 A15,15 0 0 1 -8,-12 M8,12 A15,15 0 0 1 12,8",1,0],
            mark27:["列車","M-9,6 L-16,17 M9,6 L16,17 M-13,13 H13 M-10,8 H10 M-14,-12 Q0,-21 14,-12 V5 H-14 Z M-10,-9 H10 V-2 H-10 Z M-10,2 H-6 M6,2 H10",1,0],
            mark28:["鍵","M-3,-4 A9,9 0 1 1 3,2 L-12,17 -17,12 -13,8 -10,11 -7,8 -10,5 Z M6,-8 A3,3 0 1 1 12,-8 A3,3 0 1 1 6,-8",1,0],
            mark29:["仮面","M-19,-12 Q-6,-7 0,-3 Q6,-7 19,-12 Q18,14 6,10 L0,5 -6,10 Q-18,14 -19,-12 Z M-14,-4 Q-5,-4 -4,3 Q-12,4 -14,-4 M14,-4 Q5,-4 4,3 Q12,4 14,-4",1,0],
            mark30:["押し葉","M-11,11 Q-20,-9 14,-17 Q19,15 -11,11 L-17,18 M-11,11 L10,-12 M-6,5 L-7,-5 M-1,0 L9,0 M4,-6 V-12",1,0],
            mark31:["チップ","M-12,-12 H12 V12 H-12 Z M-6,-6 H6 V6 H-6 Z M-6,-19 V-12 M0,-19 V-12 M6,-19 V-12",4,0],
            mark32:["マイク","M-7,-11 A7,7 0 0 1 7,-11 V-2 A7,7 0 0 1 -7,-2 Z M-13,-4 A13,13 0 0 0 13,-4 M0,9 V17 M-7,17 H7 M-7,-9 H-2 M-7,-4 H-2",1,0],
            mark33:["コントローラー","M-10,-10 H10 Q17,-10 19,9 Q17,16 9,6 H-9 Q-17,16 -19,9 Q-17,-10 -10,-10 Z M-13,-2 H-5 M-9,-6 V2 M6,0 H9 M10,-4 H13",1,0],
            mark34:["リボン","M0,0 Q-22,-23 -17,-1 Q-15,6 0,0 Q22,-23 17,-1 Q15,6 0,0 M-3,0 L-13,15 -7,12 -4,17 0,1 4,17 7,12 13,15 3,0",1,0],
            mark35:["ハートとローター","M-8,-1 C-14,-9 -17,-12 -10,-16 C-4,-20 4,-12 10,-16 M-8,-1 C-22,11 -6,24 4,14 C11,7 4,-5 -8,-1 Z M-12,6 Q-10,2 -7,2 M6,-14 C-4,-22 8,-22 9,-18 C15,-22 20,-16 10,-10 Z",1,0],
            mark36:["ハート","M0,17 C-35,-6 -8,-26 0,-10 C8,-26 35,-6 0,17 Z",1,0],
            mark37:["音符","M-9,10 V-12 L12,-17 V6 M-9,-6 L12,-11 M-9,10 A5,4 0 1 1 -19,10 A5,4 0 1 1 -9,10 M12,6 A5,4 0 1 1 2,6 A5,4 0 1 1 12,6",1,0],
            mark38:["ネコ","M-16,-5 L-15,-18 -6,-12 Q0,-14 6,-12 L15,-18 16,-5 C24,22 -24,22 -16,-5 Z M-9,-2 V2 M9,-2 V2 M-4,4 Q-2,8 0,4 Q2,8 4,4 M-20,2 L-12,4 M20,2 L12,4",1,0],
            mark39:["犬","M-11,7 C-12,20 12,20 11,7 L13,-8 Q0,-20 -13,-8 Z M-12,-10 Q-25,2 -12,8 M12,-10 Q25,2 12,8 M-6,-3 V0 M6,-3 V0 M-3,5 H3 L0,8 Z M0,8 V13",1,0],
            mark40:["肉球","M-11,14 Q-18,8 -6,1 Q0,-9 6,1 Q18,8 11,14 Q0,9 -11,14 Z M-13,-8 A3,4 0 1 1 -14,-8 Z M-5,-15 A3,4 0 1 1 -6,-15 Z M6,-15 A3,4 0 1 1 5,-15 Z M15,-8 A3,4 0 1 1 14,-8 Z",1,0],
            mark41:["牛","M-14,-5 L-9,-14 H9 L14,-5 V6 Q0,22 -14,6 Z M-12,-9 Q-21,-5 -19,-15 Z M12,-9 Q21,-5 19,-15 Z M-6,-5 V-3 M6,-5 V-3 M-12,8 Q0,-6 12,8 M-5,7 V9 M5,7 V9",1,0],
            mark42:["山","M-19,13 L-4,-14 4,0 10,-8 19,13 Z M-10,-3 L-5,0 -2,-4 2,-2 M4,0 L-3,13",1,0],
            mark43:["針葉樹","M0,-19 L-10,-5 H-6 L-14,4 H-8 L-17,13 H17 L8,4 H14 L6,-5 H10 Z M0,13 V19",1,0],
            mark44:["山荘","M-19,0 L0,-17 19,0 M-14,-4 V15 H14 V-4 M-5,15 V3 H5 V15 M8,-10 V-16 H13 V-5",1,0],
            mark45:["うさぎ","M-9,-3 C-25,-24 -7,-27 -4,-5 H4 C7,-27 25,-24 9,-3 C26,22 -26,22 -9,-3 Z M-6,4 V7 M6,4 V7 M-2,10 H2",1,0],
            mark46:["翼と光輪","M0,10 Q-3,-9 -20,-7 Q-18,9 0,10 Q3,-9 20,-7 Q18,9 0,10 M-18,0 L-7,5 M18,0 L7,5 M-10,-13 A10,3 0 1 1 10,-13 A10,3 0 1 1 -10,-13",1,0],
            mark47:["教会","M0,-19 V-8 M-5,-15 H5 M-12,5 L0,-8 12,5 V16 H-12 Z M-4,16 V8 Q0,0 4,8 V16 M-18,0 V16 H18 V0",1,0],
            mark48:["悪魔","M-12,-4 Q-20,-7 -16,-18 Q-10,-7 -3,-9 H3 Q10,-7 16,-18 Q20,-7 12,-4 L15,4 0,17 -15,4 Z M-9,-2 L-3,2 M9,-2 L3,2 M-4,8 H4",1,0],
            mark49:["燭台","M-5,-4 H5 V12 H-5 Z M0,-8 Q-8,-10 1,-19 Q0,-14 4,-12 Q6,-8 0,-8 M-17,-7 V7 H17 V-7 M-10,16 H10 M0,12 V16 M-13,-5 V3 M13,-5 V3",1,0],
            mark50:["サッカーボール","M0,-18 A18,18 0 1 1 -.1,-18 Z M0,-8 L8,-2 5,7 -5,7 -8,-2 Z M0,-8 V-15 L-6,-17 M0,-15 L6,-17 M8,-2 L17,-5 M-8,-2 L-17,-5 M5,7 L10,15 M-5,7 L-10,15",1,0],
            mark51:["ラグビーボール","M-17,0 Q-12,-15 0,-18 Q12,-15 17,0 Q12,15 0,18 Q-12,15 -17,0 Z M-10,0 H10 M-6,-5 V5 M0,-6 V6 M6,-5 V5",1,0],
            mark52:["野球ボール","M0,-18 A18,18 0 1 1 -.1,-18 Z M-13,-12 Q1,0 -13,12 M13,-12 Q-1,0 13,12 M-11,-4 L-6,-6 M6,6 L11,4 M-11,4 L-6,6 M6,-6 L11,-4",1,0],
            mark53:["バスケットボール","M0,-18 A18,18 0 1 1 -.1,-18 Z M0,-18 V18 M-18,0 H18 M-13,-12 Q1,0 -13,12 M13,-12 Q-1,0 13,12",1,0],
            mark54:["観覧車","M0,-18 A15,15 0 1 1 -.1,-18 Z M0,-18 V-3 L-8,17 H8 L0,-3 M-15,-3 H15 M-10,-14 L11,7 M10,-14 L-11,7",1,0],
            mark55:["イコライザー","M-17,12 V-6 H-11 V12 Z M-3,12 V-16 H3 V12 Z M11,12 V-1 H17 V12 Z",1,0]
        };
        const frameNames=["資料罫","危険帯","フィルム","航空便","切手目打ち","半券","レースの滴","つなぎ鎖","線路","竹垣","矢絣","目盛り","二重らせん","端子","列柱","菱の象嵌","扇の連なり","縄目","マイク","加速ライン","ハート","音量メーター","リボン","真珠"];
        const patternNames=["便箋","ドット","方眼","活字の列","擦り傷","二重菱","スート","麻の葉","タータン","木目","六芒星","蜂の巣","さざ波","七宝","山形","小枝","星図","回路","流れ星と音符","ゲームボタン","編み上げ","ハートとローター","五線譜","ダイヤの光","ネコ柄","骨","足跡","牧柵","稜線","針葉樹林","丸太","三日月","天使の翼","尖頭窓","業火","逆五芒星","ピッチ","赤黒の縦縞","縫い目","コート","フラッグ","イコライザー","雪山の稜線","森のシルエット","山荘の灯り","丘の牧場","音の波","スピードバー"];
        const labels={
            motif:Object.fromEntries(Object.entries(figures).map(([id,[name]])=>[id,'カード・'+name])),
            frame:Object.fromEntries(frameNames.map((v,i)=>['rim'+(i+15),'カード・'+v])),
            pattern:Object.fromEntries(patternNames.map((v,i)=>['tile'+(i+14),'カード・'+v]))
        };
        const glyphPaths=new Map();
        function figure(c,id,r){
            const [,pathData,count,fill]=figures[id];
            if(!glyphPaths.has(id))glyphPaths.set(id,new Path2D(pathData));
            const p=glyphPaths.get(id);
            c.lineWidth=id==='emblem14'?3.5:r<24?2.1:1.4;
            for(let i=0;i<count;i++){
                if(fill)c.fill(p,'evenodd');else c.stroke(p);
                c.rotate(turn/count);
            }
            if(id==='emblem9')circle(c,0,-13,4);
            if(id==='emblem2'||id==='emblem16'||id==='emblem20'||id==='emblem21')circle(c,0,0,5,true);
            if(id==='emblem18')circle(c,0,0,18);
            if(id==='emblem13')gem(c,9,-5,8);
            if(id==='emblem3')circle(c,0,0,8);
        }
        const fonts = {
            gothic: '"Yu Gothic", "Meiryo", sans-serif',
            mincho: '"Yu Mincho", "Hiragino Mincho ProN", serif',
            book: 'Georgia, "BIZ UDMincho", "Yu Mincho", serif',
            round: '"UD Digi Kyokasho N-R", "Hiragino Maru Gothic ProN", sans-serif',
            type: 'Consolas, "MS Gothic", monospace',
            plain: 'sans-serif'
        };
        const base = {
            bg:'#faf5e7',end:'#e7d5b2',text:'#382b23',accent:'#936431',
            bigBg:'#58362b',bigText:'#fff1c6',subBg:'#decaa5',subText:'#482c22',
            smallBg:'#ebddc1',smallText:'#482c22',
            wash:'radial',pattern:'paper',frame:'book',motif:'leaf',heading:'plate',
            bodyFont:'mincho',titleFont:'book',image:'',fit:'cover',
            opacity:20,texture:13,scale:100,margin:60,leading:8,titleSize:100,align:'left',seal:0
        };
        const choices = {
            wash:['flat','vertical','diagonal','radial'],
            pattern:['none','paper','stars','waves','lattice','petals','squares','music','hex','circuit','diamonds','leaves','snow','dots','stripes'],
            frame:['none','fine','double','book','deco','lace','pins','circuit','film','tape','vine'],
            motif:['none','leaf','star','moon','flower','compass','snow','key','gem','cross','feather','heart','fan','clock'],
            heading:['solid','plate','ribbon','cut','line','ticket','glass','none'],
            bodyFont:Object.keys(fonts),titleFont:Object.keys(fonts),
            fit:['cover','contain','tile','top','bottom'],align:['left','center','right']
        };
        for(const key of Object.keys(labels))choices[key].push(...Object.keys(labels[key]));
        const ranges={opacity:[0,100],texture:[0,60],scale:[50,200],margin:[40,150],leading:[0,32],titleSize:[75,145],seal:[0,30]};
        const stampLimit=12;
        function stamp(raw){
            const number=(k,lo,hi,fallback)=>Number.isFinite(raw[k])?Math.max(lo,Math.min(hi,Math.round(raw[k]))):fallback;
            return {
                motif:choices.motif.includes(raw.motif)&&raw.motif!=='none'?raw.motif:'star',
                color:typeof raw.color==='string'&&/^#[a-f0-9]{6}$/i.test(raw.color)?raw.color:base.accent,
                x:number('x',0,100,50),y:number('y',0,100,50),size:number('size',2,100,20),
                angle:number('angle',-180,180,0),opacity:number('opacity',1,100,16)
            };
        }
        const colors=Object.keys(base).filter(k=>String(base[k]).startsWith('#'));
        function normalize(raw) {
            const out={...base};
            if(!raw||typeof raw!=='object')return out;
            for(const k of colors)if(typeof raw[k]==='string'&&/^#[a-f0-9]{6}$/i.test(raw[k]))out[k]=raw[k];
            for(const [k,values] of Object.entries(choices))if(values.includes(raw[k]))out[k]=raw[k];
            for(const [k,[lo,hi]] of Object.entries(ranges))if(Number.isFinite(raw[k]))out[k]=Math.min(hi,Math.max(lo,Math.round(raw[k])));
            if(typeof raw.image==='string'&&/^[^\\/:*?"<>|\x00-\x1f]{1,180}\.png$/i.test(raw.image)&&!raw.image.startsWith('.'))out.image=raw.image;
            if(Array.isArray(raw.stamps)){
                const layers=raw.stamps.slice(0,stampLimit).filter(v=>v&&typeof v==='object').map(stamp);
                if(layers.length)out.stamps=layers;
            }
            return out;
        }
        function read(doc){
            const tag=doc.querySelector('meta[name="mz-handout"]');
            if(!tag||tag.content.length>8192)return null;
            try{
                const raw=JSON.parse(tag.content);
                return raw&&raw.version===1?normalize(raw):null;
            }catch(_){return null}
        }
        const turn=Math.PI*2;
        function path(c,coords,fill=false){
            c.beginPath();c.moveTo(coords[0],coords[1]);
            for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
            if(fill)c.fill();else c.stroke();
        }
        function circle(c,x,y,r,fill=false){
            c.beginPath();c.arc(x,y,r,0,turn);if(fill)c.fill();else c.stroke();
        }
        function gem(c,x,y,r,fill=true){
            path(c,[x,y-r,x+r*.72,y,x,y+r,x-r*.72,y,x,y-r],fill);
        }
        function star(c,x,y,r){
            c.beginPath();c.moveTo(x,y-r);
            for(let i=0;i<4;i++){
                const a=i*turn/4;
                c.quadraticCurveTo(x,y,x+r*Math.cos(a),y+r*Math.sin(a));
            }
            c.fill();
        }
        function leaf(c,x,y,a,len){
            c.save();c.translate(x,y);c.rotate(a);
            c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(len*.28,-len*.4,len,0);
            c.quadraticCurveTo(len*.35,len*.36,0,0);c.fill();c.restore();
        }
        function motif(c,type,x,y,r){
            if(type==='none')return;
            c.save();c.translate(x,y);c.scale(r/20,r/20);c.lineWidth=1.5;c.lineJoin='round';c.lineCap='round';
            if(Object.prototype.hasOwnProperty.call(figures,type)){figure(c,type,r);c.restore();return}
            switch(type){
                case 'feather':
                    c.rotate(.57);
                    path(c,[0,20,0,-14]);
                    path(c,[-2,11,-8,4,-9,-3,-4,1,-9,-7,-5,-16,0,-21,5,-18,8,-12,4,-7,9,-10,8,-2,3,4,8,1,7,6,2,10,1,-15],true);
                    break;
                case 'leaf':
                    c.rotate(-.6);path(c,[-14,15,13,-14]);
                    for(let i=0;i<5;i++){
                        const b=-10+i*4;
                        leaf(c,b,-b,-1.59,12-i);leaf(c,b,-b,.06,12-i);
                    }
                    leaf(c,9,-9,-.8,12);break;
                case 'moon':
                    c.beginPath();c.arc(0,0,18,-1.04,1.04,true);
                    c.bezierCurveTo(-9,9,-9,-9,9,-15.5);c.fill();star(c,10,-3,8);star(c,17,6,3);break;
                case 'flower':
                    for(let i=0;i<5;i++){
                        c.rotate(turn/5);c.beginPath();c.moveTo(0,-3);
                        c.bezierCurveTo(-13,-10,-5,-24,0,-16);c.bezierCurveTo(5,-24,13,-10,0,-3);c.fill();
                    }
                    circle(c,0,0,2,true);break;
                case 'compass':case 'clock':
                    circle(c,0,0,16);circle(c,0,0,13);
                    for(let i=0;i<12;i++){c.rotate(turn/12);path(c,[0,-13,0,-10])}
                    if(type==='clock'){path(c,[0,-9,0,0,7,3]);circle(c,0,0,2,true)}
                    else {c.rotate(.44);path(c,[0,-20,4,0,0,20,-4,0,0,-20]);path(c,[0,-20,4,0,-4,0],true)}
                    break;
                case 'snow':
                    for(let i=0;i<6;i++){c.rotate(turn/6);path(c,[0,0,0,19]);path(c,[-5,14,0,9,5,14]);gem(c,0,5,2)}
                    break;
                case 'key':
                    c.rotate(.65);circle(c,0,-9,8);circle(c,0,-9,5);c.lineWidth=3;
                    path(c,[0,-1,0,18,7,18]);path(c,[0,12,5,12]);break;
                case 'heart':
                    c.beginPath();c.moveTo(0,16);c.bezierCurveTo(-39,-10,-9,-25,0,-9);
                    c.bezierCurveTo(9,-25,39,-10,0,16);c.fill();break;
                case 'cross':
                    path(c,[-3,-17,3,-17,2,-7,12,-8,12,-2,2,-3,3,17,-3,17,-2,-3,-12,-2,-12,-8,-2,-7],true);break;
                case 'fan':
                    for(let i=-4;i<=4;i++){const a=i*.28;path(c,[0,12,21*Math.sin(a),12-21*Math.cos(a)])}
                    for(const s of [13,20,23]){c.beginPath();c.arc(0,12,s,-2.69,-.45);c.stroke()}break;
                case 'gem':
                    gem(c,0,0,19,false);gem(c,0,0,12);circle(c,-17,0,1.7,true);circle(c,17,0,1.7,true);break;
                default:
                    circle(c,0,0,12);star(c,0,0,21);c.rotate(.78);star(c,0,0,14);
            }
            c.restore();
        }
        // Repeat a small seamless tile at the destination density, even on very long manuscripts.
        function cardTile(c,id,rnd){
            const icons={20:19,29:30,32:37,33:33,35:35,38:38,40:40,42:42,43:43,45:'moon',46:46,48:48,52:52,53:53,54:54};
            if(id in icons){
                const mark=typeof icons[id]==='number'?'mark'+icons[id]:icons[id];
                for(let a=0;a<3;a++)for(let b=0;b<3;b++){
                    const x=a*48+24,y=b*48+24;
                    if((a+b)%3===1)star(c,x,y,5);
                    else motif(c,mark,x,y,13);
                }
                return;
            }
            const simple={15:'dots',16:'squares',19:'diamonds',25:'hex',26:'waves',27:'lattice',30:'stars',31:'circuit',36:'music',37:'diamonds'};
            if(simple[id])return tile(c,simple[id]);
            if(id===18){
                for(let i=0;i<80;i++){const x=rnd()*144,y=rnd()*144;path(c,[x,y,x+rnd()*30-15,y+rnd()*30])}
                return;
            }
            if(id===50||id===51){
                if(id===51)c.fillStyle='#050505';
                for(let i=0;i<3;i++)c.fillRect(i*48,0,24,144);
                if(id===50){c.strokeRect(4,4,136,136);circle(c,72,72,28);path(c,[4,72,140,72])}
                return;
            }
            for(let a=0;a<3;a++)for(let b=0;b<3;b++){
                c.save();c.translate(a*48,b*48);
                switch(id){
                    case 14:path(c,[0,23,48,23]);path(c,[0,47,48,47]);if(a===0)path(c,[11,0,11,48]);break;
                    case 17:for(let i=0;i<7;i++)path(c,[3,i*6+5,25+rnd()*20,i*6+5]);path(c,[0,0,0,48]);break;
                    case 21:for(const x of [0,48])for(const y of [0,48]){path(c,[x,y,24,24,x,24]);path(c,[x,y,24,y,24,24])}path(c,[0,24,24,0,48,24,24,48,0,24]);break;
                    case 22:c.fillRect(5,0,8,48);c.fillRect(0,5,48,8);path(c,[20,0,20,48]);path(c,[0,20,48,20]);break;
                    case 23:case 44:for(let j=0;j<6;j++){const y=j*8;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(19,y+8,28,y-8,48,y);c.stroke()}if(a===b){c.beginPath();c.ellipse(23,24,14,5,0,0,turn);c.stroke()}break;
                    case 24:circle(c,24,24,22);circle(c,24,24,7);path(c,[24,2,44,36,4,36,24,2]);path(c,[24,46,4,12,44,12,24,46]);break;
                    case 49:circle(c,24,24,22);path(c,[24,44,12,7,43,29,5,29,36,7,24,44]);break;
                    case 28:path(c,[0,24,24,0,48,24]);path(c,[0,48,24,24,48,48]);break;
                    case 34:path(c,[0,0,48,48]);path(c,[0,48,48,0]);circle(c,4,4,3);circle(c,44,4,3);break;
                    case 39:path(c,[12,21,36,21,36,27,12,27,12,21]);for(const x of [9,39])for(const y of [20,28])circle(c,x,y,5);break;
                    case 41:for(const y of [20,33])c.fillRect(0,y,48,3);path(c,[18,43,18,13,24,6,30,13,30,43]);break;
                    case 47:for(const s of [0,6]){c.beginPath();c.moveTo(5+s,48);c.quadraticCurveTo(5+s,10+s,24,2+s);c.quadraticCurveTo(43-s,10+s,43-s,48);c.stroke()}break;
                    case 55:for(let j=0;j<8;j++)c.fillRect(j*6,44,4,-6-rnd()*33);break;
                }
                c.restore();
            }
        }
        function landscape(c,w,h,id){
            const y=h-24;
            for(let i=0;i<w;i+=id>=60?12:60){
                const n=30+42*Math.sin(i*.013)**2+16*Math.sin(i*.2);
                if(id===60)c.fillRect(i,y-n,6,n);
                else if(id===61)path(c,[i,y,i+26,y-n,i+33,y-n,i+5,y],true);
                else if(id===56)path(c,[i-40,y,i+30,y-n*1.5,i+60,y-n*.6,i+74,y-n,i+128,y],true);
                else if(id===57)motif(c,'mark43',i+24,y-n*.5,n*.52);
                else if(id===58)motif(c,'mark44',i+24,y-25,26);
                else{circle(c,i,y+48,n+12,true);if(i%180===0)motif(c,'mark41',i+54,y-n,21)}
            }
        }
        function tile(c,type){
            c.lineWidth=.95;
            let seed=13407;
            const rnd=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
            if(type.startsWith('tile'))return cardTile(c,Number(type.slice(4)),rnd);
            switch(type){
                case 'paper':
                    for(let i=0;i<1400;i++){c.globalAlpha=rnd()*.66;c.fillRect(rnd()*144,rnd()*144,rnd()*2+.3,.7)}
                    c.globalAlpha=1;break;
                case 'stars':
                    for(let i=0;i<46;i++)circle(c,2+rnd()*140,2+rnd()*140,.3+rnd(),true);
                    path(c,[17,27,53,40,72,83,113,66,128,107]);
                    for(const [x,y] of [[17,27],[53,40],[72,83],[113,66],[128,107]])star(c,x,y,5);
                    star(c,34,112,10);star(c,103,16,7);break;
                case 'waves':
                    for(let i=-1;i<=8;i++)for(let j=-1;j<4;j++)for(let s=4;s<=24;s+=4){
                        const x=j*48+(i%2)*24,y=i*18;
                        c.beginPath();c.arc(x,y,s,-Math.PI,0);c.stroke();
                    }break;
                case 'music':
                    for(let i=0;i<5;i++)path(c,[0,41+i*9,144,41+i*9]);
                    for(const [x,y] of [[22,67],[80,54],[104,50]]){
                        c.beginPath();c.ellipse(x,y,6,4,-.5,0,turn);c.fill();path(c,[x+5,y,x+5,y-30]);
                    }
                    path(c,[85,24,109,20,109,25,85,29],true);break;
                case 'circuit':
                    for(let i=0;i<3;i++){
                        c.save();c.translate(i*48,0);path(c,[0,0,0,48,24,72,24,102]);circle(c,24,107,5);
                        path(c,[11,144,11,115,0,104,0,85]);circle(c,0,81,4,true);c.restore();
                    }break;
                case 'hex':
                    for(let i=-1;i<=4;i++)for(let j=-1;j<=4;j++){
                        const x=36*i,y=j*48+24*(i%2);
                        path(c,[x-12,y-24,x+12,y-24,x+24,y,x+12,y+24]);
                    }break;
                case 'squares':case 'dots':
                    for(let x=9;x<144;x+=18){
                        if(type==='dots')for(let y=9;y<144;y+=18)circle(c,x,y,1.6,true);
                        else {path(c,[0,x,144,x]);path(c,[x,0,x,144])}
                    }break;
                case 'stripes':
                    for(let i=-144;i<144;i+=18)path(c,[i,0,i+144,144]);break;
                case 'lattice':case 'diamonds':
                    for(let x=-72;x<=144;x+=72)for(let y=-72;y<=144;y+=72){
                        if(type==='lattice'){
                            for(const [a,b] of [[0,0],[36,36],[72,72]])circle(c,x+a,y+b,36);
                        }else{
                            path(c,[x,y+36,x+36,y,x+72,y+36,x+36,y+72,x,y+36]);
                            gem(c,x+36,y+36,6);gem(c,x+36,y+36,16,false);
                        }
                    }break;
                default:
                    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
                        const x=18+36*i,y=18+36*j;
                        c.save();c.translate(x,y);c.rotate(rnd()*3);
                        if((i+j)%2)star(c,0,0,3);
                        else motif(c,type==='snow'?'snow':type==='petals'?'flower':'leaf',0,0,8+rnd()*8);
                        c.restore();
                    }
            }
        }

        // BoardEditor edge tiles follow the manuscript's four edges at a constant scale.
        function cardRim(c,w,h,d,id){
            c.save();
            for(let edge=0;edge<4;edge++){
                const span=edge%2?h:w;
                c.save();c.translate([0,w,w,0][edge],[0,0,h,h][edge]);c.rotate(edge*Math.PI/2);
                c.fillStyle=d.bigBg;c.fillRect(0,0,span,24);
                c.strokeStyle=c.fillStyle=d.accent;c.lineWidth=1.5;
                path(c,[0,2,span,2]);path(c,[0,23,span,23]);
                const n=Math.max(1,Math.round((span-48)/36)),step=(span-48)/n;
                for(let i=0;i<n;i++){
                    c.save();c.translate(24+i*step,0);c.scale(step/36,1);
                    switch(id){
                        case 15:path(c,[1,8,25,8]);path(c,[1,15,14,15]);circle(c,31,12,2,true);break;
                        case 16:case 18:
                            if(id===18){c.fillStyle=d.bg;path(c,[0,4,18,4,31,21,13,21],true);c.fillStyle=d.accent}
                            path(c,[0,4,id===16?17:9,4,id===16?30:22,21,13,21],true);break;
                        case 17:for(let j=0;j<3;j++)c.fillRect(j*12,8,8,9);break;
                        case 19:case 38:for(let j=0;j<4;j++)circle(c,5+j*9,12,id===19?2.4:4,true);break;
                        case 20:path(c,[0,12,27,12]);circle(c,31,12,3);break;
                        case 21:for(let j=0;j<3;j++)circle(c,18,20,10-j*3);circle(c,18,31,2,true);break;
                        case 22:for(let j=0;j<2;j++){c.beginPath();c.ellipse(8+18*j,12,12,6,0,0,turn);c.stroke()}break;
                        case 23:for(let j=0;j<3;j++)c.fillRect(j*12,5,3,15);path(c,[0,9,36,9]);path(c,[0,16,36,16]);break;
                        case 24:c.fillRect(0,9,31,6);path(c,[31,6,31,18]);break;
                        case 25:path(c,[0,12,9,4,27,20,36,12,27,4,9,20,0,12]);break;
                        case 26:for(let j=0;j<6;j++)path(c,[j*6,6,j*6,j?12:20]);break;
                        case 27:for(const y of [5,20]){c.beginPath();c.moveTo(0,y);c.bezierCurveTo(18,y,18,25-y,36,25-y);c.stroke()}gem(c,18,12,4);break;
                        case 28:path(c,[0,18,9,18,18,8,36,8]);path(c,[0,8,6,8]);circle(c,24,18,2,true);break;
                        case 29:for(const y of [-12,1]){c.beginPath();c.moveTo(0,21);c.quadraticCurveTo(18,y,36,21);c.stroke()}gem(c,18,17,5);break;
                        case 30:path(c,[0,12,9,4,18,12,9,20],true);path(c,[18,12,27,4,36,12,27,20,18,12]);break;
                        case 31:for(let j=0;j<=6;j++)path(c,[18,21,j*6,4+Math.abs(j-3)*2]);break;
                        case 32:for(let j=0;j<3;j++){c.beginPath();c.moveTo(0,18-j*5);c.quadraticCurveTo(18,4-j*5,36,18-j*5);c.stroke()}break;
                        case 33:case 35:case 37:motif(c,({33:'mark32',35:'mark36',37:'mark34'})[id],18,12,10);break;
                        case 34:c.lineWidth=3;for(let j=0;j<3;j++)path(c,[j*12,5,j*12+11,12,j*12,19]);break;
                        case 36:for(let j=0;j<9;j++)c.fillRect(j*4,11-j%5*2,2,2+j%5*4);break;
                    }
                    c.restore();
                }
                c.restore();
            }
            for(const x of [16,w-16])for(const y of [16,h-16]){
                c.fillStyle=d.bigBg;circle(c,x,y,15,true);circle(c,x,y,14);
                c.fillStyle=d.accent;motif(c,d.motif,x,y,11);
            }
            c.restore();
        }
        function border(c,w,h,d){
            const f=d.frame,k=Math.min(1,w/500,h/210);
            c.strokeStyle=c.fillStyle=d.accent;c.lineWidth=1.35;c.lineJoin='round';
            if(f.startsWith('rim')){
                cardRim(c,w,h,d,Number(f.slice(3)));
            }else if(f!=='none'){
                c.strokeRect(14,14,w-28,h-28);
                if(f!=='fine'&&f!=='pins'){
                    c.lineWidth=f==='double'?2.2:.85;
                    c.strokeRect(20,20,w-40,h-40);
                }
                if(f==='film'||f==='tape'||f==='lace'||f==='vine'){
                    for(let edge=0;edge<4;edge++){
                        const span=edge%2?h:w;
                        c.save();c.translate([0,w,w,0][edge],[0,0,h,h][edge]);c.rotate(edge*Math.PI/2);
                        for(let i=35;i<span-31;i+=f==='vine'?28:14){
                            if(f==='film')c.fillRect(i-3,6,8,5);
                            if(f==='tape')path(c,[i-6,7,i,7,i+6,14,i,14],true);
                            if(f==='lace'){circle(c,i,17,7);gem(c,i,17,2)}
                            if(f==='vine'){leaf(c,i,18,-.62,12);leaf(c,i+6,18,.62,12);circle(c,i,18,2,true)}
                        }
                        c.restore();
                    }
                }
                for(let i=0;i<4;i++){
                    c.save();c.translate(i%2?w:0,i>1?h:0);c.scale(i%2?-1:1,i>1?-1:1);
                    if(f==='deco'||f==='book'||f==='circuit'){
                        c.lineWidth=1.7;
                        path(c,[13,84,27,70,27,42,42,27,70,27,84,13]);
                        path(c,[20,102,33,89,33,50,50,33,89,33,102,20]);
                        if(f==='book'){
                            for(let j=0;j<2;j++){
                                c.save();if(j)c.transform(0,1,1,0,0,0);
                                for(let m=0;m<4;m++)leaf(c,41,53+9*m,.95,11-m);
                                c.beginPath();c.moveTo(29,113);c.bezierCurveTo(56,81,19,71,52,38);c.stroke();c.restore();
                            }
                        }
                        if(f==='circuit'){
                            path(c,[9,130,9,105,39,75,39,60]);circle(c,39,56,3,true);circle(c,9,132,2,true);
                        }
                        gem(c,22,22,9,false);gem(c,22,22,4);
                    }else if(f==='pins'){
                        path(c,[8,50,8,8,50,8]);circle(c,24,24,5,true);path(c,[22,38,38,22]);
                    }else if(f!=='fine')gem(c,17,17,6);
                    c.restore();
                }
            }
            if(d.motif!=='none'){
                for(const y of [24,h-24]){
                    c.save();c.translate(w/2,y);c.scale(k,k);c.lineWidth=1.3;
                    c.fillStyle=d.bg;c.beginPath();c.ellipse(0,0,28,19,0,0,turn);c.fill();
                    c.fillStyle=d.accent;
                    for(const sign of [-1,1]){
                        c.save();c.scale(sign,1);
                        path(c,[22,0,39,-5,111,-5]);path(c,[24,2,50,2,61,-2,88,-2]);
                        gem(c,35,0,4);gem(c,116,-5,3);c.restore();
                    }
                    motif(c,d.motif,0,0,16);c.restore();
                }
            }
        }
        function paper(d,bitmap){
            const image=bitmap&&(bitmap.img||bitmap._image||bitmap.canvas);
            let cached=null;
            return (c,w,h)=>{
                c.save();
                let bg=d.bg;
                if(d.wash!=='flat'){
                    bg=d.wash==='radial'?c.createRadialGradient(w*.5,h*.43,0,w*.5,h*.43,Math.hypot(w*.55,h*.57)):
                        c.createLinearGradient(0,0,d.wash==='diagonal'?w:0,h);
                    bg.addColorStop(0,d.bg);bg.addColorStop(1,d.end);
                }
                c.fillStyle=bg;c.fillRect(0,0,w,h);
                if(image&&image.width&&image.height&&d.opacity){
                    c.save();c.globalAlpha=d.opacity/100;
                    const iw=image.width,ih=image.height;
                    if(d.fit==='tile'){
                        const p=c.createPattern(image,'repeat'),s=d.scale/100*bitmap.width/iw;
                        c.scale(s,s);c.fillStyle=p;c.fillRect(0,0,w/s,h/s);
                    }else{
                        const s=d.fit==='cover'?Math.max(w/iw,h/ih):Math.min(w/iw,h/ih);
                        const y=d.fit==='top'?0:d.fit==='bottom'?h-ih*s:(h-ih*s)/2;
                        c.drawImage(image,(w-iw*s)/2,y,iw*s,ih*s);
                    }
                    c.restore();
                }
                if(d.pattern.startsWith('tile')&&Number(d.pattern.slice(4))>=56&&d.texture){
                    c.save();c.globalAlpha=d.texture/100;c.strokeStyle=c.fillStyle=d.accent;
                    landscape(c,w,h,Number(d.pattern.slice(4)));c.restore();
                }else if(d.pattern!=='none'&&d.texture){
                    const size=144*d.scale/100;
                    const n=Math.ceil(size*Math.min(4,Math.max(1,c.getTransform().a)));
                    if(!cached||cached.width!==n){
                        cached=document.createElement('canvas');cached.width=cached.height=n;
                        const tc=cached.getContext('2d');tc.scale(n/144,n/144);
                        tc.fillStyle=tc.strokeStyle=d.accent;tile(tc,d.pattern);
                    }
                    c.save();c.globalAlpha=d.texture/100;c.fillStyle=c.createPattern(cached,'repeat');
                    c.scale(size/n,size/n);c.fillRect(0,0,w*n/size,h*n/size);c.restore();
                }
                if(d.seal&&d.motif!=='none'){
                    c.save();c.strokeStyle=c.fillStyle=d.accent;c.globalAlpha=d.seal/100;
                    const r=Math.min(w,h)*.24;
                    c.lineWidth=r*.012;circle(c,w/2,h/2,r);circle(c,w/2,h/2,r*1.055);
                    motif(c,d.motif,w/2,h/2,r*.78);c.restore();
                }
                for(const layer of d.stamps||[]){
                    c.save();c.translate(w*layer.x/100,h*layer.y/100);c.rotate(layer.angle*Math.PI/180);
                    c.strokeStyle=c.fillStyle=layer.color;c.globalAlpha=layer.opacity/100;
                    motif(c,layer.motif,0,0,w*layer.size/200);c.restore();
                }
                border(c,w,h,d);c.restore();
            };
        }
        function heading(d,bg,major){
            return (c,w,h)=>{
                const t=d.heading,m=h/2,a=d.accent;
                c.save();c.strokeStyle=a;c.fillStyle=bg;c.lineWidth=1;
                if(t==='ribbon'){
                    path(c,[-8,2,w+8,2,w-2,m,w+8,h-2,-8,h-2,2,m],true);
                    path(c,[7,5,w-7,5]);path(c,[7,h-5,w-7,h-5]);
                }else if(t==='cut'||t==='plate'){
                    const inset=t==='cut'?14:9;
                    path(c,[inset,0,w,0,w-inset,h,0,h],true);
                    if(t==='plate'){
                        c.fillRect(0,9,w,h-18);
                        path(c,[12,3,w-12,3,w-4,11,w-4,h-11,w-12,h-3,12,h-3,4,h-11,4,11,12,3]);
                        c.fillStyle=a;gem(c,11,m,4);gem(c,w-11,m,4);
                    }else{
                        c.fillStyle=a;path(c,[2,h,16,0,20,0,6,h],true);
                    }
                }else if(t==='ticket'){
                    c.fillRect(0,0,w,h);c.setLineDash([4,4]);c.strokeRect(3,3,w-6,h-6);
                    c.fillStyle=d.bg;circle(c,0,m,6,true);circle(c,w,m,6,true);
                }else if(t==='glass'){
                    const grad=c.createLinearGradient(0,0,w,0);
                    grad.addColorStop(0,bg);grad.addColorStop(1,bg+'66');
                    c.fillStyle=grad;c.fillRect(0,0,w,h);c.fillStyle=a;c.fillRect(0,0,5,h);
                }else if(t==='line'){
                    c.fillStyle=a;c.fillRect(0,h-2,w,1.5);gem(c,8,m,6);
                    if(major)c.fillRect(0,2,w,1);
                }else if(t!=='none')c.fillRect(0,0,w,h);
                c.restore();
            };
        }
        // Studio records the same painters for its tiled HiDPI surface and PDF pages.
        function paint(bitmap,x,y,w,h,painter,background=false){
            if(bitmap.handoutLayer)return bitmap.handoutLayer(x,y,w,h,painter,background);
            const c=bitmap.context;
            if(!c||typeof c.save!=='function')return;
            c.save();c.translate(x,y);painter(c,w,h);c.restore();
            if(bitmap.baseTexture)bitmap.baseTexture.update();
        }
        return {base,fonts,normalize,read,colors,choices,ranges,paper,heading,paint,labels,stamp,stampLimit,motif};
    })();
    window.MadamisHandoutStyle = Handout;
    window.MadamisHandoutStyleVersion = 2;

    function drawTabBackground(bitmap) {
        const context = bitmap.context;
        context.save();
        context.globalAlpha = TAB_BACKGROUND_OPACITY / 255;
        bitmap.fillRect(0, 60, Graphics.width, Graphics.height - 60, TAB_BACKGROUND_COLOR);
        context.restore();
    }

    function resolveEscapeCharacters(text) {
        let result = String(text).replace(/[￥¥](?=[A-Z]+\[|[{}])/gi, "\\");
        while (/\\V\[(\d+)\]/i.test(result)) {
            result = result.replace(/\\V\[(\d+)\]/gi, (_, variableId) =>
                $gameVariables.value(Number(variableId))
            );
        }
        return result.replace(/\\N\[(\d+)\]/gi, (_, actorId) => {
            const actor = $gameActors.actor(Number(actorId));
            return actor ? actor.name() : "";
        });
    }

    const loadHtmlText = async (fileName) => {
        const htmlUrl = `${HTML_FOLDER}${fileName}.htm`;
        if (Utils.isNwjs()) {
            const fs = require("fs");
            const path = require("path");
            const gameDirectory = path.dirname(process.mainModule.filename);
            return fs.readFileSync(path.join(gameDirectory, htmlUrl), "utf8");
        }
        const response = await fetch(htmlUrl);
        if (!response.ok) throw new Error(`Failed to load ${htmlUrl}`);
        return response.text();
    };

    // --- Game_System 設定保持 ---
    if (!window.MadamisRendererStandalone) {
    const _Game_System_initialize = Game_System.prototype.initialize;
    Game_System.prototype.initialize = function() {
        _Game_System_initialize.call(this);
        this.initMadamisColors();
    };

    Game_System.prototype.initMadamisColors = function() {
        if (!this._madamisColors) {
            this._madamisColors = {
                bg: parameters['BgColor'] || '#fdfdfd',
                text: parameters['DefaultTextColor'] || '#333333',
                bigBg: parameters['BigTitleBgColor'] || '#222266',
                bigText: parameters['BigTitleTextColor'] || '#ffffff',
                subBg: parameters['SubTitleBgColor'] || '#ccebff',
                subText: parameters['SubTitleTextColor'] || '#003856',
                smallBg: parameters['SmallTitleBgColor'] || '#d1e7dd',
                smallText: parameters['SmallTitleTextColor'] || '#0f5132'
            };
        }
    };
    }

    // --- ルビ辞書読み込み ---
    let rubyDictionary = window.MadamisRendererStandalone
        ? (window.MadamisRubyDictionary || [])
        : [];
    const loadRubyDictionary = async () => {
        try {
            const response = await fetch("data/ruby_dict.csv");
            if (!response.ok) return;
            const text = await response.text();
            rubyDictionary = text.split(/\r?\n/).map(line => {
                const parts = line.split(',');
                const base = parts[0]?.trim();
                const ruby = parts[1]?.trim();
                if (base && ruby) return { base: base, ruby: ruby };
                return null;
            }).filter(item => item !== null);
            rubyDictionary.sort((a, b) => b.base.length - a.base.length);
        } catch (e) { 
            console.warn("Ruby dictionary load failed."); 
        }
    };
    if (!window.MadamisRendererStandalone) loadRubyDictionary();

    // --- Madamis_Renderer ---
    function Madamis_Renderer() { this.initialize(...arguments); }
    Madamis_Renderer.prototype = Object.create(Sprite.prototype);
    Madamis_Renderer.prototype.constructor = Madamis_Renderer;
    window.Madamis_RendererClass = Madamis_Renderer;

    Madamis_Renderer.prototype.initialize = function() {
        Sprite.prototype.initialize.call(this);
        this.bitmap = new Bitmap(Graphics.width, Graphics.height);
        this.visible = false;
        this._mode = "html"; 
        this._maxScrollY = 0;
        this._isLoadingNewTab = false;
        this._baseFontSize = DEFAULT_FONT_SIZE;
        this._fullTextBitmap = null;
        this._isDraggingContent = false;
        this._isDraggingBar = false;
        this._lastTouchY = 0;
        this._contentLoadToken = 0;
        this._tabContentCache = Object.create(null);
        this.createZoomButtons();
    };

    Madamis_Renderer.prototype.createZoomButtons = function() {
        this._btnZoomUp = new Sprite(ImageManager.loadBitmap('img/icon/', ZOOM_UP_NAME));
        this._btnZoomDown = new Sprite(ImageManager.loadBitmap('img/icon/', ZOOM_DOWN_NAME));
        this.addChild(this._btnZoomUp); 
        this.addChild(this._btnZoomDown);
    };

    Madamis_Renderer.prototype.getTabScrollY = function(tabId) {
        if (!$gameSystem || !tabId) return 0;
        if (!$gameSystem._madamisTabScrollPositions) {
            $gameSystem._madamisTabScrollPositions = {};
        }
        return Number($gameSystem._madamisTabScrollPositions[tabId]) || 0;
    };

    Madamis_Renderer.prototype.setTabScrollY = function(tabId, scrollY) {
        if (!$gameSystem || !tabId) return;
        if (!$gameSystem._madamisTabScrollPositions) {
            $gameSystem._madamisTabScrollPositions = {};
        }
        $gameSystem._madamisTabScrollPositions[tabId] = scrollY;
    };

    Madamis_Renderer.prototype.loadContent = async function(tab) {
        const tabName = typeof tab === 'object' ? tab.id : tab;
        const contentType = typeof tab === 'object' && tab.contentType === 'image'
            ? 'image'
            : 'html';
        const loadToken = ++this._contentLoadToken;
        this._currentOwnerTabId = tabName;
        this._isLoadingNewTab = true;

        const isCurrentLoad = () => {
            return loadToken === this._contentLoadToken
                && this._currentOwnerTabId === tabName
                && (!$gameSystem || $gameSystem._activeTabId === tabName);
        };

        if (!tabName || tabName === 'main' || tabName === 'culprit_vote' || tabName === 'madamis_options') {
            this.visible = false; 
            return; 
        }

        const cached = this._tabContentCache[tabName];
        if (cached) {
            this._mode = cached.mode;
            this._baseFontSize = cached.baseFontSize || DEFAULT_FONT_SIZE;
            this._maxScrollY = cached.maxScrollY || 0;
            this._currentHtmlRawText = cached.rawText || '';
            this._fullTextBitmap = cached.fullTextBitmap || null;
            this._isLoadingNewTab = false;
            if (cached.mode === 'html') {
                this._btnZoomUp.visible = this._btnZoomDown.visible = true;
                this.refreshHtml();
            } else {
                this.showImageBitmap(cached.bitmap);
            }
            this.visible = true;
            return;
        }

        this.visible = false;

        if (contentType === 'image') {
            this._mode = 'image';
            this.renderAsImage(tabName, loadToken);
            return;
        }

        try {
            const text = await loadHtmlText(tabName);
            if (!isCurrentLoad()) return;

            this._mode = "html";
            this._currentHtmlRawText = text;
            this.prepareRenderHtml(loadToken, tabName);
            this.visible = true;
        } catch (e) {
            if (!isCurrentLoad()) return;
            console.error(`Failed to load HTML content: ${HTML_FOLDER}${tabName}.htm`, e);
            this.visible = false;
        }
    };

    Madamis_Renderer.prototype.renderAsImage = function(id, loadToken) {
        const bitmap = ImageManager.loadBitmap("img/" + INFO_DIR, id);
        bitmap.addLoadListener(() => {
            if (loadToken !== this._contentLoadToken
                || this._currentOwnerTabId !== id
                || ($gameSystem && $gameSystem._activeTabId !== id)) return;
            if (bitmap.isError()) { this.visible = false; return; }
            this._tabContentCache[id] = {
                mode: 'image',
                bitmap: bitmap,
                baseFontSize: this._baseFontSize,
                maxScrollY: 0
            };
            this.showImageBitmap(bitmap);
            this.visible = true;
        });
    };

    Madamis_Renderer.prototype.showImageBitmap = function(bitmap) {
        this.bitmap.clear();
        drawTabBackground(this.bitmap);
        this._btnZoomUp.visible = this._btnZoomDown.visible = false;
        const availW = Graphics.width - 20, availH = IMG_H;
        const scale = Math.min(availW / bitmap.width, availH / bitmap.height);
        const drawW = bitmap.width * scale, drawH = bitmap.height * scale;
        const dx = (Graphics.width - drawW) / 2, dy = HTML_Y;
        this.bitmap.blt(bitmap, 0, 0, bitmap.width, bitmap.height, dx, dy, drawW, drawH);
    };

    Madamis_Renderer.prototype.prepareRenderHtml = function(renderToken, renderTabId) {
        renderToken = renderToken ?? this._contentLoadToken;
        renderTabId = renderTabId ?? this._currentOwnerTabId;
        if (renderToken !== this._contentLoadToken
            || this._currentOwnerTabId !== renderTabId
            || ($gameSystem && $gameSystem._activeTabId !== renderTabId)) return;
        if (!this._currentHtmlRawText) return;
        $gameSystem.initMadamisColors();
        this._btnZoomUp.visible = this._btnZoomDown.visible = true;
        const dx_center = (Graphics.width - HTML_W) / 2;
        this._btnZoomUp.x = dx_center + HTML_W + 15;
        this._btnZoomUp.y = HTML_Y + 40;
        this._btnZoomDown.x = this._btnZoomUp.x;
        this._btnZoomDown.y = HTML_Y + 100;
     
        this._scrollRatioBeforeRender = this._maxScrollY > 0
            ? this.getTabScrollY(this._currentOwnerTabId) / this._maxScrollY
            : 0;
        const baseFontSize = this._baseFontSize || 22;
        let cleanHtml = this._currentHtmlRawText.replace(/<title>[\s\S]*?<\/title>/gi, '');
        const parser = new DOMParser(), doc = parser.parseFromString(cleanHtml, 'text/html');
        
        const elements = Array.from(doc.body.querySelectorAll('div, img, h1, h2, h3, h4, br'));
        
        const design = Handout.read(doc);
        const marginX = design ? Math.min(design.margin, Math.max(20, Math.floor((HTML_W-120)/2))) : 60;
        const marginY = design ? 56 : 50;
        const rubySpace = Math.max(10, Math.round(baseFontSize * 0.45));
        const LINE_SPACING = design ? design.leading : 8;
        const standardLineHeight = baseFontSize + rubySpace + LINE_SPACING;

        const testBitmap = new Bitmap(10, 10);
        const kinsokuBurasage = "、。？！）」』】〉》〉｝〉】］〕｝」』〉》」』";
        
        const renderItems = [];
        renderItems.design = design;
        // Cached bitmaps may call their listener synchronously, before the last paragraph.
        let pendingImages = 1;
        const loaded = () => {
            if (--pendingImages === 0) this.finalizeHtmlRender(renderItems, marginX, marginY, standardLineHeight, renderToken, renderTabId);
        };
        if (design && design.image) {
            const art = ImageManager.loadBitmap("img/" + HTML_FOLDER, design.image.slice(0, -4));
            if (art) {
                pendingImages++;
                art.addLoadListener(() => { renderItems.paperImage = art; loaded(); });
            }
        }

        // Standalone editors use the visible paragraph number for caret hit testing.
        // A div containing an image is skipped below, so only its image gets a number.
        let block = -1;
        elements.forEach(el => {
            if (!el.querySelector('img')) block++;
            if (el.nodeName === "BR") {
                renderItems.push({ type: 'emptyLine', height: standardLineHeight, block });
                return;
            }

            if (el.nodeName === "IMG") {
                const src = el.getAttribute('src');
                if (!src) return;
                
                const imgName = src.split('/').pop().replace(/\.[^/.]+$/, "");
                const bitmap = ImageManager.loadBitmap("img/" + HTML_FOLDER, imgName);
                
                const imgBlock = { type: 'image', bitmap: bitmap, height: 0, loaded: false, block };
                renderItems.push(imgBlock);
                pendingImages++;

                bitmap.addLoadListener(() => {
                    const maxWidth = HTML_W - (marginX * 2);
                    const scale = (bitmap.width > maxWidth) ? maxWidth / bitmap.width : 1.0;
                    imgBlock.height = bitmap.height * scale;
                    imgBlock.scale = scale;
                    imgBlock.loaded = true;
                    loaded();
                });
                return;
            }

            const div = el;
            if (div.querySelector('img')) return;

            const rawText = resolveEscapeCharacters(div.innerText);
            const checkText = rawText.trim();
            
            const isEmptyLine = !checkText || checkText === " " || rawText.replace(/[\s ]/g, '') === "";
            if (isEmptyLine) {
                renderItems.push({ type: 'emptyLine', height: standardLineHeight, block });
                return;
            }

            let maxEm = 1.0;
            const styles = [div.getAttribute('style') || ""];
            div.querySelectorAll('[style*="font-size"]').forEach(child => styles.push(child.getAttribute('style') || ""));
            styles.forEach(s => { 
                const m = s ? s.match(/font-size:\s*([\d.]+)em/) : null; 
                if (m) maxEm = Math.max(maxEm, parseFloat(m[1])); 
            });

            let type = "normal";
            const tagName = div.nodeName.toLowerCase();
            const styleStr = div.getAttribute('style') || "";
            if (tagName === "h1" || tagName === "h2" || maxEm >= 1.6 || styleStr.includes("COLOR=\"#ffffff\"")) {
                type = "bigTitle";
            } else if (tagName === "h3" || maxEm >= 1.4) {
                type = "subTitle";
            } else if (tagName === "h4" || maxEm > 1.0 || (div.querySelector('b') && checkText.length < 30)) {
                type = "smallTitle";
            } else {
                type = "normal";
            }

            let fSize = baseFontSize;
            if (type === "bigTitle") {
                fSize = Math.round(baseFontSize * 1.72);
            } else if (type === "subTitle") {
                fSize = Math.round(baseFontSize * 1.35);
            } else if (type === "smallTitle") {
                fSize = Math.round(baseFontSize * 1.05);
            }

            if (design) {
                if (type !== "normal") fSize = Math.round(fSize * design.titleSize / 100);
                testBitmap.fontFace = Handout.fonts[type === 'normal' ? design.bodyFont : design.titleFont];
            }
            const rSpace = Math.max(10, Math.round(fSize * 0.45));
            const lHeight = fSize + rSpace + LINE_SPACING;
            let baseIndent = (type === "bigTitle") ? 10 : (type === "subTitle" || type === "smallTitle") ? 15 : 10;
            if (design && type !== 'normal') baseIndent = 16;
            const maxWidth = HTML_W - (marginX * 2) - baseIndent * (design && type !== 'normal' ? 2 : 1);
            
            const subLines = [];
            let currentLineNodes = [], currentLineWidth = 0;

            const processNode = (node, parentStyle) => {
                let currentStyle = { ...parentStyle };
                if (node.nodeType === Node.ELEMENT_NODE) {
                    const tag = node.nodeName;
                    if (tag === "B" || tag === "STRONG") currentStyle.bold = true;
                    if (tag === "FONT") { const color = node.getAttribute("color"); if (color) currentStyle.color = color; }
                    const inlineStyle = node.getAttribute("style");
                    if (inlineStyle) {
                        const colorMatch = inlineStyle.match(/color:\s*(#[0-9a-fA-F]+|[a-zA-Z]+)/);
                        if (colorMatch) currentStyle.color = colorMatch[1];
                        if (inlineStyle.includes("font-weight:bold") || inlineStyle.includes("font-weight: bold")) currentStyle.bold = true;
                    }
                }

                const createRubyObj = (baseText, rubyText) => {
                    testBitmap.fontSize = fSize; testBitmap.fontBold = currentStyle.bold;
                    const rubyFontSize = Math.max(10, Math.round(fSize * 0.4));

                    let baseTotalW = 0;
                    const baseParts = [];
                    for (let i = 0; i < baseText.length; i++) {
                        const bChar = baseText[i];
                        const bw = testBitmap.measureTextWidth(bChar);
                        baseTotalW += bw;
                        baseParts.push({ char: bChar, w: bw });
                    }

                    testBitmap.fontSize = rubyFontSize;
                    const rubyParts = [];
                    let rubyTotalW = 0;
                    for (let j = 0; j < rubyText.length; j++) {
                        const rChar = rubyText[j];
                        const rw = testBitmap.measureTextWidth(rChar);
                        rubyTotalW += rw;
                        rubyParts.push({ char: rChar, w: rw });
                    }
                    testBitmap.fontSize = fSize;

                    const mappings = baseParts.map(p => ({ baseChar: p.char, baseW: p.w }));

                    return {
                        type: 'rubyAdvanced',
                        baseText: baseText,
                        rubyText: rubyText,
                        baseTotalW: baseTotalW,
                        rubyParts: rubyParts,
                        rubyTotalW: rubyTotalW,
                        mappings: mappings,
                        style: currentStyle
                    };
                };

                if (node.nodeName === "RUBY") {
                    const baseNodes = Array.from(node.childNodes).filter(n => n.nodeName !== "RT");
                    const baseText = baseNodes.map(n => n.textContent).join('').trim();
                    const rtNode = node.querySelector("rt"), rubyText = rtNode ? rtNode.textContent.trim() : "";
                    
                    const rubyObj = createRubyObj(baseText, rubyText);

                    if (currentLineWidth + rubyObj.baseTotalW > maxWidth) { 
                        subLines.push({ nodes: currentLineNodes }); 
                        currentLineNodes = []; 
                        currentLineWidth = 0; 
                    }
                    currentLineNodes.push(rubyObj);
                    currentLineWidth += rubyObj.baseTotalW;

                } else if (node.nodeType === Node.TEXT_NODE) {
                    let text = resolveEscapeCharacters(node.textContent).replace(/[\r\n]/g, '');
                    
                    for (let i = 0; i < text.length; i++) {
                        let matched = null;
                        if (text[i] === '【') {
                            const closeIdx = text.indexOf('】', i);
                            const slashIdx = text.indexOf('/', i);
                            if (closeIdx !== -1 && slashIdx !== -1 && slashIdx < closeIdx) {
                                const baseText = text.substring(i + 1, slashIdx).trim();
                                const rubyText = text.substring(slashIdx + 1, closeIdx).trim();
                                matched = { base: baseText, ruby: rubyText };
                                matched.consumeLength = (closeIdx - i) + 1;
                            }
                        }

                        if (!matched && typeof rubyDictionary !== 'undefined') {
                            for (const entry of rubyDictionary) { 
                                if (text.substring(i, i + entry.base.length) === entry.base) { 
                                    matched = { base: entry.base.trim(), ruby: entry.ruby.trim(), consumeLength: entry.base.length }; 
                                    break; 
                                } 
                            }
                        }

                        testBitmap.fontSize = fSize; testBitmap.fontBold = currentStyle.bold;
                        if (matched) {
                            const rubyObj = createRubyObj(matched.base, matched.ruby);

                            if (currentLineWidth + rubyObj.baseTotalW > maxWidth) { 
                                subLines.push({ nodes: currentLineNodes }); 
                                currentLineNodes = []; 
                                currentLineWidth = 0; 
                            }
                            currentLineNodes.push(rubyObj);
                            currentLineWidth += rubyObj.baseTotalW;
                            i += matched.consumeLength - 1;
                        } else {
                            const char = text[i];
                            const w = (char === ' ') ? fSize : testBitmap.measureTextWidth(char);
                            
                            if (currentLineWidth + w > maxWidth && !kinsokuBurasage.includes(char)) { 
                                subLines.push({ nodes: currentLineNodes }); 
                                currentLineNodes = []; 
                                currentLineWidth = 0; 
                            }
                            currentLineNodes.push({ type: 'text', text: char, w, style: currentStyle });
                            currentLineWidth += w;
                        }
                    }
                } else { node.childNodes.forEach(child => processNode(child, currentStyle)); }
            };

            processNode(div, { bold: (type !== "normal"), color: null });
            if (currentLineNodes.length > 0) subLines.push({ nodes: currentLineNodes });

            if (type === "normal") {
                subLines.forEach(lineObj => {
                    renderItems.push({
                        type: 'textLine',
                        block,
                        lineNodes: lineObj.nodes,
                        fSize: fSize,
                        rSpace: rSpace,
                        lHeight: lHeight,
                        indent: baseIndent,
                        blockType: 'normal'
                    });
                });
            } else {
                const effectiveLines = Math.max(1, subLines.length);
                const totalBlockHeight = (effectiveLines * lHeight) + 8;
                if (design && design.align !== 'left') {
                    for (const line of subLines) {
                        const width = line.nodes.reduce((sum, node) => sum + (node.type === 'text' ? node.w : node.baseTotalW), 0);
                        line.shift = Math.max(0, maxWidth - width) * (design.align === 'right' ? 1 : .5);
                    }
                }
                renderItems.push({
                    type: 'titleBlock',
                    block,
                    textLines: subLines,
                    blockType: type,
                    fSize: fSize,
                    rSpace: rSpace,
                    lHeight: lHeight,
                    indent: baseIndent,
                    totalBlockHeight: totalBlockHeight
                });
            }
        });

        loaded();
    };

    Madamis_Renderer.prototype.finalizeHtmlRender = function(renderItems, marginX, marginY, standardLineHeight, renderToken, renderTabId) {
        if (renderToken !== this._contentLoadToken
            || this._currentOwnerTabId !== renderTabId
            || ($gameSystem && $gameSystem._activeTabId !== renderTabId)) return;
        let totalHeight = marginY;
        renderItems.forEach((item, index) => {
            if (item.type === 'titleBlock' && index > 0) totalHeight += 16;
            if (item.type === 'textLine') totalHeight += item.lHeight;
            else if (item.type === 'emptyLine') totalHeight += standardLineHeight;
            else if (item.type === 'titleBlock') totalHeight += item.totalBlockHeight + 10;
            else if (item.type === 'image') totalHeight += item.height + standardLineHeight;
        });

        this._fullTextBitmap = new Bitmap(HTML_W, Math.max(totalHeight + marginY, HTML_H));
        const b = this._fullTextBitmap; 
        const design = renderItems.design;
        const colors = design || $gameSystem._madamisColors;
        b.fillRect(0, 0, b.width, b.height, colors.bg);
        if (design) {
            b.outlineWidth = 0;
            const image = renderItems.paperImage;
            Handout.paint(b, 0, 0, b.width, b.height, Handout.paper(design, image), true);
        }
        let curY = marginY;

        const drawLineNodes = (lineNodes, startX, textDrawY, fSize, rSpace, defaultColor) => {
            let curX = startX;
            const rbSize = Math.max(10, Math.floor(fSize * 0.4));

            lineNodes.forEach(node => {
                b.fontSize = fSize; 
                b.fontBold = node.style.bold; 
                b.textColor = node.style.color || defaultColor; 
                b.outlineWidth = 0;
                
                if (node.type === 'text') { 
                    b.drawText(node.text, curX, textDrawY, node.w + 4, fSize, "left"); 
                    curX += node.w; 
                } else if (node.type === 'rubyAdvanced') {
                    let charCurX = curX;
                    node.mappings.forEach(m => {
                        if (m.baseChar) {
                            b.fontSize = fSize;
                            b.fontBold = node.style.bold;
                            b.drawText(m.baseChar, charCurX, textDrawY, m.baseW + 4, fSize, "left");
                        }
                        charCurX += m.baseW;
                    });

                    const rLen = node.rubyText.length;
                    b.fontSize = rbSize;
                    b.fontBold = false;

                    const rWidths = node.rubyParts.map(p => ({ char: p.char, w: b.measureTextWidth(p.char) }));
                    const totalRubyNaturalW = rWidths.reduce((sum, p) => sum + p.w, 0);

                    let useJustify = false;
                    const firstBaseCenter = curX + (node.mappings[0].baseW / 2);
                    const lastBaseCenter = (curX + node.baseTotalW) - (node.mappings[node.mappings.length - 1].baseW / 2);
                    const totalSpan = lastBaseCenter - firstBaseCenter;

                    if (rLen > 1) {
                        const centeredFirstRubyCenter = (curX + (node.baseTotalW - totalRubyNaturalW) / 2) + (rWidths[0].w / 2);
                        const firstBaseCharCenter = firstBaseCenter;
                        if (centeredFirstRubyCenter >= firstBaseCharCenter) {
                            useJustify = true;
                        }
                    }

                    if (useJustify) {
                        const step = totalSpan / (rLen - 1);
                        for (let j = 0; j < rLen; j++) {
                            const targetCenter = firstBaseCenter + (step * j);
                            const rw = rWidths[j].w;
                            const rCharDrawX = targetCenter - (rw / 2);
                            b.drawText(rWidths[j].char, rCharDrawX, textDrawY - rbSize - 2, rw + 4, rbSize, "left");
                        }
                    } else {
                        let rCurX = curX + (node.baseTotalW - totalRubyNaturalW) / 2;
                        b.drawText(node.rubyText, rCurX, textDrawY - rbSize - 2, totalRubyNaturalW + 4, rbSize, "left");
                    }

                    curX += node.baseTotalW;
                }
            });
        };

        renderItems.forEach((item, index) => {
            if (item.type === 'titleBlock' && index > 0) curY += 16;

            if (item.type === 'emptyLine') {
                curY += standardLineHeight;
            } else if (item.type === 'textLine') {
                const startX = marginX + item.indent;
                const textDrawY = curY + item.rSpace;
                if (design) b.fontFace = Handout.fonts[design.bodyFont];
                drawLineNodes(item.lineNodes, startX, textDrawY, item.fSize, item.rSpace, colors.text);
                curY += item.lHeight;
            } else if (item.type === 'titleBlock') {
                const major = item.blockType === "bigTitle";
                const key = major ? "big" : item.blockType === "smallTitle" ? "small" : "sub";
                const bg = colors[key + 'Bg'], blockDefaultColor = colors[key + 'Text'];
                const blockWidth = HTML_W - (marginX * 2) + 20;
                if (design && (b.handoutLayer || b.context)) {
                    b.fontFace = Handout.fonts[design.titleFont];
                    Handout.paint(b, marginX - 10, curY, blockWidth, item.totalBlockHeight, Handout.heading(design, bg, major));
                } else b.fillRect(marginX - 10, curY, blockWidth, item.totalBlockHeight, bg);

                const effectiveLines = Math.max(1, item.textLines.length);
                const textOnlyHeight = effectiveLines * item.lHeight;
                const startDrawY = curY + (item.totalBlockHeight - textOnlyHeight) / 2;

                item.textLines.forEach((lineObj, i) => {
                    const lineBaseY = startDrawY + (i * item.lHeight);
                    const textDrawY = lineBaseY + item.rSpace;
                    const startX = marginX + item.indent + (lineObj.shift || 0);
                    drawLineNodes(lineObj.nodes, startX, textDrawY, item.fSize, item.rSpace, blockDefaultColor);
                });
                curY += item.totalBlockHeight + 10;
            } else if (item.type === 'image' && item.loaded) {
                const drawW = item.bitmap.width * item.scale, drawH = item.bitmap.height * item.scale;
                const dx = (HTML_W - drawW) / 2;
                b.blt(item.bitmap, 0, 0, item.bitmap.width, item.bitmap.height, dx, curY, drawW, drawH);
                curY += item.height + standardLineHeight;
            }
        });

        this._maxScrollY = Math.max(0, (design ? b.height : totalHeight) - HTML_H);
        this._tabContentCache[renderTabId] = {
            mode: 'html',
            rawText: this._currentHtmlRawText,
            fullTextBitmap: this._fullTextBitmap,
            maxScrollY: this._maxScrollY,
            baseFontSize: this._baseFontSize
        };
        if (this._isLoadingNewTab) {
            this.setTabScrollY(
                this._currentOwnerTabId,
                this.getTabScrollY(this._currentOwnerTabId).clamp(0, this._maxScrollY)
            );
        } else {
            this.setTabScrollY(
                this._currentOwnerTabId,
                (this._scrollRatioBeforeRender * this._maxScrollY).clamp(0, this._maxScrollY)
            );
        }
        this._isLoadingNewTab = false;
        
        this.refreshHtml(); 
    };

    Madamis_Renderer.prototype.refreshHtml = function() {
        if (this._mode !== "html" || !this._fullTextBitmap) return;
    
        this.bitmap.clear();
        drawTabBackground(this.bitmap);
        const dx = (Graphics.width - HTML_W) / 2;
        const scrollY = this.getTabScrollY(this._currentOwnerTabId);
        this.bitmap.blt(this._fullTextBitmap, 0, scrollY, HTML_W, HTML_H, dx, HTML_Y);
    
        if (this._maxScrollY > 0) {
            const barW = 8, padding = 5, areaH = HTML_H - (padding * 2);
            const barH = Math.max(30, (HTML_H / (this._maxScrollY + HTML_H)) * areaH);
            const scrollRatio = scrollY / this._maxScrollY;
            const barY = HTML_Y + padding + (scrollRatio * (areaH - barH)), barX = dx + HTML_W - barW - 6;
            this.bitmap.fillRect(barX, HTML_Y + padding, barW, areaH, "rgba(0,0,0,0.05)");
            this.bitmap.fillRect(barX, barY, barW, barH, "rgba(0,0,0,0.3)");
        }
    };

    Madamis_Renderer.prototype.update = function() {
        Sprite.prototype.update.call(this);
        if (!this.visible || this._mode !== "html") return;

        if (this._currentOwnerTabId !== $gameSystem._activeTabId) return;

        if (SceneManager._scene instanceof Scene_Map && SceneManager._scene._menuItems) {
            const isMenuOpen = SceneManager._scene._menuItems.some(item => item._isOpening);
            if (isMenuOpen) return;
        }

        if (Einput_l_trig()) {
            if (this.isButtonTouched(this._btnZoomUp)) { 
                this._baseFontSize = (this._baseFontSize + 2).clamp(12, 60); 
                SoundManager.playCursor(); 
                this.prepareRenderHtml(); 
                return; 
            }
            if (this.isButtonTouched(this._btnZoomDown)) { 
                this._baseFontSize = (this._baseFontSize - 2).clamp(12, 60); 
                SoundManager.playCursor(); 
                this.prepareRenderHtml(); 
                return; 
            }
        }

        if (TouchInput.wheelY !== 0) {
            const scrollY = (this.getTabScrollY(this._currentOwnerTabId) + TouchInput.wheelY)
                .clamp(0, this._maxScrollY);
            this.setTabScrollY(this._currentOwnerTabId, scrollY);
            this.refreshHtml();
        }

        if (TouchInput.isPressed()) {
            const dx = (Graphics.width - HTML_W) / 2;
            const rx = TouchInput.x - dx;
            const ry = TouchInput.y - HTML_Y;

            if (!this._isDraggingContent && !this._isDraggingBar) {
                if (rx >= HTML_W - 40 && rx <= HTML_W + 10 && ry >= 0 && ry <= HTML_H) {
                    this._isDraggingBar = true;
                } else if (rx >= 0 && rx <= HTML_W && ry >= 0 && ry <= HTML_H) {
                    this._isDraggingContent = true;
                    this._lastTouchY = TouchInput.y;
                }
            }

            if (this._isDraggingBar) {
                const padding = 5;
                const areaH = HTML_H - (padding * 2);
                const barH = Math.max(30, (HTML_H / (this._maxScrollY + HTML_H)) * areaH);
                const moveRange = areaH - barH;
                const ratio = ((TouchInput.y - (HTML_Y + padding + barH / 2)) / moveRange).clamp(0, 1);
                this.setTabScrollY(this._currentOwnerTabId, ratio * this._maxScrollY);
                this.refreshHtml();
            } else if (this._isDraggingContent) {
                const dy = this._lastTouchY - TouchInput.y;
                const scrollY = (this.getTabScrollY(this._currentOwnerTabId) + dy)
                    .clamp(0, this._maxScrollY);
                this._lastTouchY = TouchInput.y;
                this.setTabScrollY(this._currentOwnerTabId, scrollY);
                this.refreshHtml();
            }
        } else {
            this._isDraggingContent = false;
            this._isDraggingBar = false;
        }
    };

    Madamis_Renderer.prototype.isButtonTouched = function(s) {
        if (this._currentOwnerTabId !== $gameSystem._activeTabId) return false;
        const x = TouchInput.x - (this.x + s.x);
        const y = TouchInput.y - (this.y + s.y);
        return x >= 0 && y >= 0 && x < s.width && y < s.height;
    };

    Madamis_Renderer.prototype.clearTabContent = function(tabId) {
        if (!tabId || tabId === 'main') return;
        delete this._tabContentCache[tabId];
    };

    if (!window.MadamisRendererStandalone) {
    window.Madamis_OnTabClosed = function(tabId) {
        const scene = SceneManager._scene;
        if (scene instanceof Scene_Map && scene._renderer) {
            scene._renderer.clearTabContent(String(tabId));
        }
    };

    // --- Scene_Map 連携拡張 ---
    const _Scene_Map_createAllWindows = Scene_Map.prototype.createAllWindows;
    Scene_Map.prototype.createAllWindows = function() {
        _Scene_Map_createAllWindows.call(this);
        this._renderer = new Madamis_Renderer();
        this.addChild(this._renderer);
    };

    window.Madamis_GetCurrentTabAttribute = function() {
        const scene = SceneManager._scene;
        if (!(scene instanceof Scene_Map) || !scene._renderer) return "main";
        const activeId = window.Madamis_GetCurrentTabId ? window.Madamis_GetCurrentTabId() : 'main';
        if (activeId === 'main') return "main";
        return scene._renderer._mode; 
    };

    // --- プラグインコマンド ---
    PluginManager.registerCommand(pluginName, "changeColor", args => {
        $gameSystem.initMadamisColors();
        const type = args.type;
        if ($gameSystem._madamisColors[type] !== undefined) {
            $gameSystem._madamisColors[type] = args.color;
            if (SceneManager._scene instanceof Scene_Map && SceneManager._scene._renderer) {
                SceneManager._scene._renderer.prepareRenderHtml();
            }
        }
    });
    }

})();
