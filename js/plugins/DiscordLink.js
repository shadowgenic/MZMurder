/*:
 * @target MZ
 * @plugindesc GM専用のDiscord設定・資料配布・VC操作・チャンネル作成
 * @base OptionsTab
 * @orderAfter OptionsTab
 * @orderAfter FirebaseSync
 * @param channels
 * @text チャンネルリスト
 * @desc IDは並べ替えても変更せず、削除したIDは別の用途に再利用しないでください。
 * @type struct<DiscordChannel>[]
 * @default []
 *
 * @param documents
 * @text 配布資料リスト
 * @desc イベントから資料IDで配布します。GM専用ファイルはプレイヤーに配布しないでください。
 * @type struct<DiscordDocument>[]
 * @default []
 *
 * @help
 * 【制作時の注意】
 * チャンネル名・資料の定義を変更したら、プロジェクトを一度保存し、
 * PC版で通常のテストプレイを1回起動してから終了してください。
 * エディタを閉じて同じプロジェクトを開き直すと、選択肢が更新されます。
 * DiscordCommands.js を本プラグインの下で有効にしてください。
 * イベントは DiscordCommands から選択します。DiscordLink の手入力版も利用可能です。
 * IDは正の整数です。表示名を変更してもIDを維持すればイベントの修正は不要です。
 * 配布版では選択肢を生成しません。生成済みのファイルを同梱してください。
 *
 * 【公演の準備】
 * Options_change の「タイトルにDiscord管理を表示する」をONにします。
 * タイトルのDiscord管理 → GM接続キーを入力 → 公演を作成または選択。
 * 参加者と既存チャンネルを登録後、必要なチャンネルだけを新規作成できます。
 * 公演を選んでルームを作成すると、その公演の設定がゲームに引き継がれます。
 *
 * GM端末で DiscordBot/bot.cjs を起動し、オプションの右側で接続します。
 * GM判定とルームIDはFirebaseSync、PC数はCharacterSelectionに合わせます。
 * Discord IDや接続キーをゲームの変数・スイッチに保存しないでください。
 * 各コマンドはGMだけが実行し、結果が返るまで呼出元のイベントを待機します。
 * PCは 1,2 のように指定します。引数では \V[番号] が使えます。
 * 条件分岐のスクリプト this._discordSuccess で直前の成功を判定できます。
 * Discord未接続・対象PCのID未登録ならそのコマンドをスキップします。
 * この場合 this._discordSkipped はtrue、this._discordSuccess はfalseです。
 * 「Botをボイスチャンネルに接続」の後に「音声ファイルをDiscordで再生」を使います。
 * 音声はGMのゲームフォルダの audio/voice/ 内に配置します（例：探偵/001.ogg）。
 * Botが発言する場合はDiscordBot内で npm ci を実行し、VCの接続と発言を許可します。
 * 詳しくは DiscordBot/README.md を参照してください。
 *
 * @command send
 * @text 文章・資料を送信
 * @arg channel
 * @text チャンネルまたはスレッドの使用名
 * @arg content
 * @text 本文
 * @type multiline_string
 * @arg files
 * @text 添付ファイル名（1行1件）
 * @desc GM端末のDiscordBot/資料/内に用意してください。
 * @type multiline_string
 *
 * @command voice
 * @text VC移動・ミュート変更
 * @arg pcs
 * @text 対象PC番号（カンマ区切り）
 * @arg channel
 * @text 移動先VCの使用名（空欄で移動なし）
 * @arg mute
 * @text マイクミュート
 * @type select
 * @option 変更なし
 * @value keep
 * @option ミュート
 * @value true
 * @option 解除
 * @value false
 * @default keep
 * @arg deaf
 * @text スピーカーミュート
 * @type select
 * @option 変更なし
 * @value keep
 * @option ミュート
 * @value true
 * @option 解除
 * @value false
 * @default keep
 *
 * @command botConnect
 * @text Botをボイスチャンネルに接続
 * @arg channel
 * @text 接続先VCの使用名
 *
 * @command botPlay
 * @text 音声ファイルをDiscordで再生
 * @arg file
 * @text 音声ファイル
 * @type file
 * @dir audio/voice/
 * @arg volume
 * @text 音量（%）
 * @type number
 * @min 0
 * @max 100
 * @default 100
 * @arg wait
 * @text 再生終了まで待つ
 * @type boolean
 * @default true
 *
 * @command botStop
 * @text Discordの音声再生を停止
 *
 * @command botDisconnect
 * @text Botをボイスチャンネルから切断
 *
 * @command visibility
 * @text チャンネルの表示切替
 * @arg channel
 * @text 使用名
 * @arg pcs
 * @text 対象PC番号（カンマ区切り）
 * @arg mode
 * @text 表示方法
 * @type select
 * @option 表示（VCは接続も許可）
 * @value show
 * @option 非表示（VCは接続も禁止）
 * @value hide
 * @option 個別指定を解除
 * @value inherit
 * @default show
 *
 * @command create
 * @text チャンネル・一時VCを作成
 * @arg kind
 * @text 種類
 * @type select
 * @option 一時VC（参加PC・カテゴリ必須）
 * @value temporary
 * @option テキスト
 * @value text
 * @option ボイス
 * @value voice
 * @default temporary
 * @arg key
 * @text ゲーム内での使用名
 * @arg name
 * @text Discordでの表示名
 * @arg category
 * @text カテゴリID（空欄でGM設定を使用）
 * @type string
 * @arg pcs
 * @text 参加PC番号（カンマ区切り）
 * @desc 空欄なら通常のチャンネル、指定時は参加者限定。
 * @arg move
 * @text 作成後に参加PCをVCへ移動
 * @type boolean
 * @default false
 *
 * @command thread
 * @text スレッドを作成
 * @arg parent
 * @text 親テキストチャンネルの使用名
 * @arg key
 * @text ゲーム内での使用名
 * @arg name
 * @text スレッド名
 * @arg pcs
 * @text 参加PC番号（空欄で公開）
 * @desc カンマ区切り。指定時は非公開スレッドに招待します。
 *
 * @command deleteTemporary
 * @text 一時VCを削除
 * @arg channel
 * @text 一時VCの使用名
 */
/*~struct~DiscordChannel:
 * @param id
 * @text チャンネルID（作品内）
 * @type number
 * @min 1
 * @param name
 * @text 管理名
 * @param display
 * @text Discordでの作成名
 * @desc 空欄は管理名。PL個別では {PL名} を参加者名に置き換えます。
 * @param kind
 * @text 種類
 * @type select
 * @option テキスト
 * @value text
 * @option ボイス
 * @value voice
 * @option 一時VC
 * @value temporary
 * @option スレッド
 * @value thread
 * @default text
 * @param access
 * @text 権限
 * @type select
 * @option カテゴリ同期
 * @value sync
 * @option PL個別（テキスト、参加者ごとに1つ）
 * @value individual
 * @option GM専用
 * @value gm
 * @option GM＋指定PC（イベント時）
 * @value limited
 * @default sync
 * @param timing
 * @text 作成タイミング
 * @type select
 * @option 公演準備時
 * @value prepare
 * @option イベント時
 * @value event
 * @default prepare
 * @param description
 * @text チャンネルの説明文
 * @desc GMの管理画面に表示します。テキスト作成時はDiscordのトピックにも設定します。
 * @type multiline_string
 */
/*~struct~DiscordDocument:
 * @param id
 * @text 資料ID（作品内）
 * @type number
 * @min 1
 * @param name
 * @text 管理名
 * @param file
 * @text ファイル名（拡張子込み）
 * @desc GM用のFilesフォルダ内。例：HO/PC1.pdf
 * @type string
 * @param channel
 * @text 配布先チャンネルID（作品内）
 * @type number
 * @min 1
 * @param pc
 * @text PL個別の配布先PC番号
 * @desc PL個別なら担当PC番号、共通のチャンネルなら0を指定します。
 * @type number
 * @default 0
 * @param content
 * @text 添付メッセージ
 * @type multiline_string
 * @param timing
 * @text 配布時期
 * @type select
 * @option 事前配布
 * @value prepare
 * @option イベント専用
 * @value event
 * @default prepare
 */
(() => {
    "use strict";
    const firebase = PluginManager.parameters("FirebaseSync");
    const gmSwitch = Number(firebase.gmOnlySwitchId || 101);
    const roomVar = Number(firebase.roomIdVariable || 118);
    const count = Number(PluginManager.parameters("CharacterSelection").totalPlayers || 6);
    const gmPc = Number(firebase.defaultGmPcId || 7);
    const isGM = () => gmSwitch > 0 && !!$gameSwitches?.value(gmSwitch);
    const room = () => String($gameVariables?.value(roomVar) || "").replace(/,/g, "");
    let session, panel, startingSession;
    const waitMode = "madamisDiscord";

    const params = PluginManager.parameters("DiscordLink");
    const channelKey = c => "mz:" + c.id;
    const label = c => c.id.padStart(3, "0") + "：" + c.name;
    const voice = c => ["voice","temporary"].includes(c.kind);
    const text = c => ["text","thread"].includes(c.kind);
    const format = value => String(value || "").replace(/\\V\[(\d+)\]/gi, (_, n) => $gameVariables.value(Number(n)));
    const channels = new Map(), documents = new Map();
    function valid(condition, message) {
        if (!condition) throw new Error(message);
    }
    function definitions(raw, result, title, parse) {
        const rows = JSON.parse(raw || "[]");
        valid(Array.isArray(rows), title + "の形式が不正です。");
        for (const entry of rows) {
            const row = typeof entry === "string" ? JSON.parse(entry) : entry;
            const id = String(Number(row.id));
            const name = String(row.name || "").trim();
            valid(/^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)), title + "のIDは正の整数です。");
            valid(!result.has(id), title + "のIDが重複しています: " + id);
            valid(name && !/[\x00-\x1f\u2028\u2029]|\*\/|\/\*/.test(name), title + "の管理名を確認してください: " + id);
            result.set(id, parse({ ...row, id, name }));
        }
    }
    function parseChannel(c) {
        c.kind = c.kind || "text";
        c.access = c.access || "sync";
        if (c.kind === "temporary") c.access = "limited";
        valid((voice(c) || text(c)) && ["sync","gm","limited","individual"].includes(c.access), label(c) + " の種類・権限が不正です。");
        valid(c.access !== "individual" || c.kind === "text", label(c) + " のPL個別はテキスト専用です。");
        c.event = c.timing === "event" || c.kind === "thread" || c.access === "limited";
        c.display = (c.display || "").trim() || c.name;
        return c;
    }
    function lookup(map, id, test, title) {
        const entry = map.get(String(id));
        valid(entry && test(entry), title + "の定義を確認してください（ID " + id + "）。");
        return entry;
    }
    function parseDocument(d) {
        d.channel = String(Number(d.channel));
        const dest = lookup(channels, d.channel, text, label(d) + " の送信先");
        if (dest.access === "individual") {
            valid(/^[1-9]\d*$/.test(d.pc) && Number(d.pc) <= count && Number(d.pc) !== gmPc,
                label(d) + " の配布先にPLのPC番号を指定してください。");
        } else {
            valid(!Number(d.pc), label(d) + " の配布先はPL個別ではありません。PC番号を0にしてください。");
        }
        d.file = String(d.file || "").trim().replace(/\\/g, "/").replace(/^Files\//i,"");
        valid(d.file && d.file.split("/").every(s => s && !s.startsWith(".") && !/[:\x00-\x1f]/.test(s)), label(d) + " のファイル名が不正です。");
        return d;
    }

    // MZはJS本体を実行する前に、ヘッダーの @option と @value を読み取る。
    const marker = "// MZMurder: generated by DiscordLink";
    function commandSource() {
        const lines = [marker, "/*:", " * @target MZ", " * @plugindesc Discord連携（リスト選択版・自動生成）",
            " * @base DiscordLink", " * @orderAfter DiscordLink",
            " * @help", " * DiscordLink のチャンネル名・資料の定義を変更したら保存し、",
            " * 通常のテストプレイを1回起動して終了後、エディタで開き直してください。",
            " * 自動生成ファイルです。直接編集しないでください。"];
        const put = (...tags) => tags.forEach(tag => lines.push(" * @" + tag));
        const cmd = (key, title) => put("command " + key, "text " + title);
        const arg = (key, title, type = "string") => put("arg " + key, "text " + title, "type " + type);
        function select(key, title, options) {
            arg(key, title, "select");
            for (const [value, name] of options) put("option " + name, "value " + value);
            put("default " + options[0][0]);
        }
        function pick(key, title, test, first = "選択してください", list = channels) {
            const options = [...list.values()].filter(test).sort((a,b) => Number(a.id)-Number(b.id));
            select(key, title, [["0", first], ...options.map(c => [c.id, label(c)])]);
        }
        const pcs = () => arg("pcs", "対象PC番号（カンマ区切り）");
        const pc = () => { arg("pc", "PL個別チャンネルのPC番号", "number"); put("default 0"); };
        cmd("send", "文章を送信");
        pick("channel", "送信先", text);
        pc();
        arg("content", "本文", "multiline_string");
        cmd("document", "資料を配布");
        pick("document", "配布資料", () => true, "選択してください", documents);
        cmd("voice", "VC移動・ミュート変更");
        pick("channel", "移動先VC", voice, "移動なし");
        pcs();
        for (const [key, name] of [["mute","マイク"],["deaf","スピーカー"]]) {
            select(key, name, [["keep","変更なし"],["true","ミュート"],["false","解除"]]);
        }
        cmd("botConnect", "Botをボイスチャンネルに接続");
        pick("channel", "接続先VC", voice);
        cmd("botPlay", "音声ファイルをDiscordで再生");
        arg("file", "音声ファイル", "file");
        put("dir audio/voice/");
        arg("volume", "音量（%）", "number");
        put("min 0", "max 100", "default 100");
        arg("wait", "再生終了まで待つ", "boolean");
        put("default true");
        cmd("botStop", "Discordの音声再生を停止");
        cmd("botDisconnect", "Botをボイスチャンネルから切断");
        cmd("visibility", "チャンネルの表示切替");
        pick("channel", "対象チャンネル", c => c.kind !== "thread");
        pc();
        pcs();
        select("mode", "表示方法", [["show","表示"],["hide","非表示"],["inherit","個別指定を解除"]]);
        cmd("create", "チャンネル・一時VCを作成");
        pick("key", "作成するチャンネル", c => c.kind !== "thread");
        pc();
        pcs();
        arg("move", "作成後に対象PCをVCへ移動", "boolean");
        put("default false");
        cmd("thread", "スレッドを作成");
        pick("parent", "親チャンネル", c => c.kind === "text");
        pc();
        pick("key", "作成するスレッド", c => c.kind === "thread");
        pcs();
        cmd("deleteTemporary", "一時VCを削除");
        pick("channel", "削除する一時VC", c => c.kind === "temporary");
        lines.push(" */", "window.Madamis_DiscordLink?.registerCommands();", "");
        return lines.join("\n");
    }

    function generateCommands() {
        if (!Utils.isNwjs() || !Utils.isOptionValid("test") || Utils.isOptionValid("btest") || Utils.isOptionValid("etest")) return;
        const fs = require("fs"), path = require("path");
        let root = path.dirname(process.mainModule.filename);
        // RPG Editor EXは制作元からコピーを起動する。NW.jsは起動後にcwdをコピー先へ変える。
        if (fs.existsSync(path.join(root, ".ex-files.json"))) {
            const original = (typeof nw !== "undefined" && nw.App.startPath) || process.cwd();
            const plugin = dir => path.join(dir,"js","plugins","DiscordLink.js");
            valid(original !== root && fs.existsSync(plugin(original)) && fs.readFileSync(plugin(original)).equals(fs.readFileSync(plugin(root))),
                "テスト用コピーから制作元を特定できません。制作元で通常のテストプレイを実行してください。");
            root = original;
        }
        if (!fs.readdirSync(root).some(name => /\.rmmzproject$/i.test(name))) return;
        const file = path.join(root, "js", "plugins", "DiscordCommands.js");
        const source = commandSource();
        if (fs.existsSync(file)) {
            const old = fs.readFileSync(file, "utf8").replace(/^\uFEFF/,"").replace(/\r\n/g,"\n");
            if (old === source) return;
            valid(old.startsWith(marker + "\n"), "同名の別ファイルがあるため DiscordCommands.js を更新できません。");
        }
        const tmp = file + "." + process.pid + ".tmp";
        fs.writeFileSync(tmp, source, { flag:"wx" });
        try { fs.renameSync(tmp, file); }
        catch (error) { fs.unlinkSync(tmp); throw error; }
        console.info("DiscordCommands.js を更新しました。保存済みのプロジェクトを開き直してください。");
    }
    let definitionError = "";
    try {
        definitions(params.channels, channels, "チャンネル", parseChannel);
        definitions(params.documents, documents, "資料", parseDocument);
    } catch (error) {
        definitionError = error.message;
        channels.clear();
        documents.clear();
    }
    try {
        valid(!definitionError, definitionError);
        generateCommands();
    } catch (error) {
        console.error("DiscordLink", error);
        if (Utils.isOptionValid("test")) window.alert("DiscordLink\n" + error.message);
    }


    function post(current, action, args, options) {
        return fetch("http://127.0.0.1:17386/command", {
            method:"POST", redirect:"error", ...options,
            headers:{ "Content-Type":"application/json", Authorization:"Bearer " + current.key },
            body:JSON.stringify({ room:current.room, guild:current.guild, showId:current.showId,
                game:$dataSystem.gameTitle, action, args })
        });
    }

    function releaseVoice() {
        if (!session?.hasVoice) return;
        session.hasVoice = false;
        // GM交代やタイトル復帰でも、直前のルームのBotだけを退室させる。
        post(session,"botDisconnect",{},{ keepalive:true }).catch(() => {});
    }
    window.addEventListener?.("pagehide",releaseVoice);

    function reset() {
        startingSession = null;
        releaseVoice();
        session?.controller.abort();
        session = null;
        panel?.element.remove();
        panel = null;
    }

    function authorized() {
        // ルーム作成直後はCharacterSelectionがまだGM専用スイッチを設定していない場合がある。
        if (startingSession) {
            if (startingSession.system !== $gameSystem || startingSession.room !== room()) startingSession = null;
            else if (isGM()) {
                session = { ...startingSession, controller:new AbortController() };
                startingSession = null;
            }
        }
        return isGM() && session && session.system === $gameSystem && session.room === room();
    }

    async function request(action, args = {}, current) {
        if (!current && authorized() && !session.selecting) current = session;
        const connected = () => current && !current.controller.signal.aborted && (current.manager
            ? SceneManager._scene === current.manager && current.manager.isActive()
            : authorized() && current === session);
        valid(connected(), "オプションでGM接続キーを入力してください。");
        const controller = new AbortController();
        const cancel = () => controller.abort();
        current.controller.signal.addEventListener("abort", cancel);
        const timeout = action === "botPlay" && args.wait !== "false" ? null : setTimeout(cancel, 120000);
        try {
            if (action === "botConnect") current.hasVoice = true;
            const response = await post(current,action,args,{ signal:controller.signal });
            const result = await response.json();
            valid(connected(), "GM接続が終了しました。");
            if (!response.ok) throw new Error(result.error || "Botとの接続に失敗しました。");
            if (action === "botDisconnect") current.hasVoice = false;
            return result;
        } catch (e) {
            if (e.name === "AbortError") throw new Error("通信が中断されました。再実行前にDiscordの状態を確認してください。");
            if (e instanceof TypeError) throw new Error("GM端末のBotの起動と接続元の設定を確認してください。");
            throw e;
        } finally {
            clearTimeout(timeout);
            current.controller.signal.removeEventListener("abort", cancel);
        }
    }

    const managerStyle = `
        :host(.discord-screen) {position:fixed; top:0; right:0; bottom:0; left:0; z-index:4; background:#0a111d; color-scheme:dark; overflow:auto}
        .dm {font:clamp(15px,1.2vw,22px)/1.5 "Yu Gothic UI",sans-serif; color:#e8f2ff;
            width:min(1160px,95%); margin:3vh auto; user-select:text; -webkit-user-select:text}
        .dm.embedded {width:100%; margin:0; font-size:19px}
        .dm * {box-sizing:border-box}
        .dm h2,.dm h3,.dm p {margin:0}
        .dm h2 {font-size:1.7em}
        .dm p {font-size:.92em; color:#bbcbe0}
        .dm small {display:block; color:#93b8de; white-space:pre-line}
        .dm header,.dm .flex,.dm nav {display:flex; flex-wrap:wrap; gap:.65em; align-items:center}
        .dm .grow {flex:1 1 215px; overflow-wrap:anywhere}
        .dm button,.dm input,.dm select {border-radius:8px; min-width:0; font:inherit; color:inherit;
            border:1px solid #455c78; padding:.45em .7em; background:#101d2e; max-width:100%}
        .dm input:not([type=checkbox]),.dm select {flex:1 1 145px; width:100%; user-select:text; -webkit-user-select:text}
        .dm input[type=checkbox] {width:1.25em; height:1.25em; accent-color:#e78c86}
        .dm button {cursor:pointer; background:#243952; white-space:nowrap; width:auto}
        .dm button:disabled {opacity:.5; cursor:default}
        .dm button.primary {color:#081b29; background:#8ed3f4; font-weight:bold}
        .dm button.danger {background:#3b2433; color:#ffb9b2; border-color:#854755}
        .dm button:hover:enabled {filter:brightness(1.22)}
        .dm :focus-visible {outline:2px solid #82ccf4}
        .dm .workspace {background:#162336; padding:1.3em; border:1px solid #344861; border-radius:16px; min-width:0; margin:0}
        .dm .login {max-width:600px; margin:6vh auto; display:grid; gap:1em}
        .dm output {position:sticky; top:0; z-index:1; padding:.45em 0; min-height:1.4em; display:block; color:#8deacb}
        .dm output:not(:empty) {background:#101d2e; padding-inline:1em}
        .dm output.error {color:#ffb3a7}
        .dm .item {border-bottom:1px solid #344760; padding:.95em 0}
        .dm .show-list {margin-top:.75em}
        .dm nav {margin:1.3em 0; border-bottom:1px solid #455c78; gap:.3em}
        .dm nav button {background:transparent; border:none; color:#afc3de; border-radius:0; border-bottom:3px solid transparent}
        .dm nav .active {border-color:#8ed3f4; color:white}
        .dm .fields {display:grid; grid-template-columns:repeat(auto-fit,minmax(min(290px,100%),1fr)); gap:1em; margin:1em 0}
        .dm .fields label {min-width:0}
        .dm .fields span {display:block; color:#acbfd8; margin-bottom:.3em}
        .dm .page > button {margin-top:1em}
        .dm.busy {cursor:wait}
    `;

    // 公演の内容は認証済みのBotだけが保持する。タイトルではFirebaseのUIDを使わない。
    function element(parent, tag, value = "", className = "") {
        const node = document.createElement(tag);
        if (value) node.textContent = value;
        if (className) node.className = className;
        parent.appendChild(node);
        return node;
    }

    class ShowEditor {
        constructor(parent, connection) {
            this.parent = parent;
            this.conn = connection;
            this.inGame = !connection.manager;
            this.element = element(parent,"div","",this.inGame ? "dm embedded" : "dm");
            element(this.element, "style", managerStyle);
            this.top = element(this.element, "header");
            const name = element(this.top, "div", "", "grow");
            element(name,"small","GM専用　／　" + $dataSystem.gameTitle);
            element(name,"h2","Discord管理");
            if (!this.inGame) {
                element(name,"p","公演の作成・編集・削除、チャンネルの準備、事前資料の配布を行います。");
                this.button(this.top,"タイトルへ戻る",() => { if (this.leave()) SceneManager.pop(); });
            }
            this.notice = element(this.element, "output");
            this.notice.setAttribute("role","status");
            this.body = element(this.element,"fieldset","","workspace");
            this.page = 0;
            if (this.inGame) this.run(() => this.read());
            else this.login();
        }

        status(value, error = false) {
            this.notice.textContent = value;
            this.notice.classList.toggle("error", error);
        }

        async run(task) {
            if (this.busy) return;
            this.busy = true;
            this.element.classList.add("busy");
            this.body.disabled = true;
            this.status("処理中…");
            try {
                await task();
                if (this.notice.textContent === "処理中…") this.status("");
            } catch (error) {
                this.status(error.message,true);
            } finally {
                this.body.disabled = false;
                this.element.classList.remove("busy");
                this.busy = false;
            }
        }
        button(parent, name, task, cls) {
            const button = element(parent,"button",name,cls);
            button.type = "button";
            button.onclick = () => this.run(task);
            return button;
        }
        input(parent, placeholder, value, change, type = "text") {
            const node = element(parent,"input");
            node.placeholder = placeholder;
            node.setAttribute("aria-label",placeholder);
            node.type = type;
            node.value = value || "";
            if (change) node.oninput = () => { change(node.value); this.dirty = true; };
            return node;
        }
        select(parent, title, options, value, change) {
            const node = element(parent,"select");
            node.setAttribute("aria-label", title);
            node.add(new Option(title,""));
            for (const [id, name] of options) node.add(new Option(name,id));
            if (value && !options.some(o => o[0] === value)) node.add(new Option("登録済み " + value,value));
            node.value = value || "";
            node.onchange = () => this.run(async () => {
                this.dirty = true;
                await change(node.value);
            });
            return node;
        }
        call(action, args) { return request(action, args, this.conn); }
        leave() { return !this.dirty || window.confirm("未保存の変更を破棄しますか？"); }
        saved() { valid(!this.dirty && this.data?.id,"先に公演を保存してください。"); }
        login() {
            this.body.textContent = "";
            const box = element(this.body,"div","","login");
            element(box,"h3","GM端末のBotに接続");
            element(box,"p","Bot起動時に表示されたGM接続キーを入力してください。");
            const row = element(box,"div","","flex");
            const key = this.input(row,"GM接続キー","",null,"password");
            key.autocomplete = "off";
            const connect = this.button(row,"接続",async () => {
                valid(key.value.trim(),"接続キーを入力してください。");
                this.conn.key = key.value.trim();
                key.value = "";
                await this.list();
            },"primary");
            key.onkeydown = e => { if (e.key === "Enter" && !e.isComposing) connect.click(); };
            key.focus();
        }

        async list() {
            if (!this.leave()) return;
            const { shows, guilds } = await this.call("shows");
            delete this.conn.showId;
            delete this.conn.guild;
            this.guilds = guilds;
            this.dirty = false;
            this.body.textContent = "";
            const bar = element(this.body,"div","","flex");
            element(bar,"h3","公演一覧　" + shows.length + "件","grow");
            this.button(bar,"更新",() => this.list());
            this.button(bar,"＋ 新規公演",() => this.newShow(),"primary");
            const list = element(this.body,"div","","show-list");
            if (!shows.length) element(list,"p","「新規公演」から、ルームを作成する前に準備を始められます。");
            for (const s of shows.sort((a,b) => b.date.localeCompare(a.date))) {
                const row = element(list,"div","","flex item");
                const info = element(row,"div","","grow");
                element(info,"strong",s.title);
                element(info,"small",(s.date.replace("T"," ") || "日時未定") + "　／　" +
                    (guilds.find(g => g.id === s.guild)?.name || s.guild));
                const choose = () => { this.conn.showId = s.id; this.conn.guild = s.guild; };
                this.button(row,"編集",() => { choose(); this.page = 0; return this.read(); });
                this.button(row,"複製",() => this.newShow(s));
                this.button(row,"削除",async () => {
                    if (!window.confirm("「" + s.title + "」の公演データを削除しますか？\nDiscordのチャンネルは残り、作成記録と配布履歴は失われます。")) return;
                    choose();
                    const current = await this.call("read");
                    await this.call("deleteShow",{ revision:current.revision });
                    await this.list();
                },"danger");
                this.button(row,"この公演で開始",async () => { choose(); await this.startGame(); },"primary");
            }
        }
        async newShow(source) {
            this.page = 0;
            this.categoryName = "";
            this.conn.showId = "new";
            this.conn.guild = source?.guild || this.guilds[0]?.id || "";
            this.data = { title:source ? source.title + "（複製）" : "", date:"", gm:"", people:[],
                players:{}, category:"", channels:{}, temporary:{}, owned:{}, history:[] };
            this.dirty = true;
            await this.catalog();
            this.render();
        }
        async catalog() {
            this.catalogRows = this.conn.guild ? (await this.call("catalog")).channels : [];
        }
        async read() {
            const data = await this.call("read");
            await this.catalog();
            this.categoryName = "";
            this.data = data;
            this.dirty = false;
            this.render();
        }
        async startGame() {
            valid(typeof Scene_Title.prototype.commandCreateRoom === "function", "FirebaseSyncを有効にしてください。");
            await this.call("read");
            const { key, guild, showId } = this.conn;
            pendingShow = { key, guild, showId };
            SceneManager.pop();
        }
        async save() {
            const d = this.data;
            valid(this.conn.guild, "サーバーを選択してください。");
            valid(d.title.trim(),"公演名を入力してください。");
            const types = {};
            for (const row of this.targets()) types[row.key] = voice(row.c) ? "voice" : row.c.kind;
            const people = d.people.map(p => ({ name:p.name.trim(), user:p.user.trim(), pc:p.pc }));
            const result = await this.call("configure",{ title:d.title, date:d.date, gm:d.gm.trim(), people, types,
                category:d.category, channels:d.channels, revision:d.revision });
            this.conn.showId = result.id;
            this.data = result;
            this.dirty = false;
            this.render();
            this.status("公演を保存しました。");
        }
        render() {
            const d = this.data;
            this.body.textContent = "";
            const bar = element(this.body,"div","","flex");
            if (!this.inGame) this.button(bar,"‹ 公演一覧",() => this.list());
            element(bar,"strong",d.title || "新規公演","grow");
            this.button(bar,"再読込",async () => { if (this.leave()) await this.read(); }).disabled = !d.id;
            this.button(bar,"公演を保存",() => this.save(),"primary");
            if (!this.inGame) {
                this.button(bar,"この公演で開始",async () => { this.saved(); await this.startGame(); }).disabled = !d.id;
            } else {
                this.button(bar,"切断",() => { if (this.leave()) reset(); });
            }
            const nav = element(this.body,"nav");
            const pages = [["公演設定",this.settings],["参加者・配役",this.people],["チャンネル",this.mapping],
                ["事前資料",this.materials],["配布履歴",this.history]];
            if (!this.inGame) pages.push(["チャンネル整理",this.cleanup]);
            pages.forEach(([title],i) => this.button(nav,title,() => {
                this.page = i;
                this.render();
            },this.page === i ? "active" : ""));
            const page = element(this.body,"div","","page");
            pages[this.page][1].call(this,page,d);
        }
        settings(page,d) {
            const form = element(page,"div","","fields");
            const field = name => {
                const node = element(form,"label");
                element(node,"span",name);
                return node;
            };
            this.input(field("公演名"),"公演名",d.title,v => d.title = v);
            this.input(field("開催日時"),"開催日時",d.date,v => d.date = v,"datetime-local");
            const select = this.select(field("Discordサーバー"),"サーバーを選択",
                (this.guilds || []).map(g => [g.id,g.name]),this.conn.guild, async id => {
                    this.conn.guild = id;
                    d.category = "";
                    d.channels = {};
                    await this.catalog();
                    this.render();
                });
            select.disabled = !!d.id;
            this.input(field("GM本人のDiscordユーザーID"),"数字で入力",d.gm,v => d.gm = v);
            const categories = this.catalogRows.filter(c => c.type === 4).map(c => [c.id,c.name]);
            this.select(field("公演カテゴリ"),"未設定（新規作成も可能）",categories,d.category,id => {
                d.category = id;
                this.render();
            });
            if (!d.category) {
                const row = element(field("新規カテゴリ名"),"div","","flex");
                const name = this.input(row,"公演名を使用",this.categoryName);
                name.oninput = () => this.categoryName = name.value;
                this.button(row,"作成",async () => {
                    this.saved();
                    const value = name.value.trim() || d.title;
                    if (!window.confirm("カテゴリ「" + value + "」を作成し、GMと登録済みの参加者に公開しますか？")) return;
                    this.data = await this.call("category",{ name:value });
                    await this.catalog();
                    this.render();
                }).disabled = !d.id;
            } else if (d.owned[d.category]?.kind === "category") {
                this.button(page,"カテゴリの権限を更新",async () => {
                    this.saved();
                    const members = [d.gm, ...d.people.map(p => p.name + " " + p.user)];
                    if (!window.confirm("カテゴリと同期先の権限を置き換えます。手動設定は失われます。\n" +
                        "Botと次のメンバーに公開しますか？\n" + members.join("\n"))) return;
                    await this.call("syncCategory",{ id:d.category, revision:d.revision });
                    this.status("カテゴリの権限を更新しました。");
                });
            }
            element(page,"p","公演を保存してからカテゴリを新規作成できます。既存カテゴリの権限は変更しません。");
            element(page,"p","サーバーは初回保存後に固定されます。別のサーバーに変更する場合は、公演一覧から複製してください。");
        }
        people(page,d) {
            element(page,"p","参加者を登録し、配役が決まったら担当PCを選択します。PL個別チャンネルは配役を変更しても本人に紐づきます。");
            if (d.category || Object.keys(d.channels).length) {
                element(page,"p","メンバーの変更後は、公演設定でカテゴリの権限を更新してください。個別チャンネルや既存の権限はDiscordで確認してください。");
            }
            const pcs = Array.from({ length:count },(_,i) => [String(i+1),"PC" + (i+1) + " " + ($dataActors[i+1]?.name || "")])
                .filter(([id]) => Number(id) !== gmPc);
            for (const p of d.people) {
                const row = element(page,"div","","flex item");
                this.input(row,"PL名",p.name,v => p.name = v);
                this.input(row,"DiscordユーザーID",p.user,v => p.user = v);
                this.select(row,"配役未定",pcs,p.pc,id => p.pc = id);
                this.button(row,"外す",() => {
                    d.people.splice(d.people.indexOf(p),1);
                    this.dirty = true;
                    this.render();
                },"danger");
            }
            this.button(page,"＋ 参加者を追加",() => {
                d.people.push({name:"",user:"",pc:""});
                this.dirty = true;
                this.render();
                this.body.querySelector(".page .item:last-of-type input")?.focus();
            });
        }
        targets() {
            const result = [];
            for (const c of channels.values()) {
                if (c.access === "individual") {
                    for (const p of this.data.people) {
                        if (p.user.trim()) result.push({ c, key:channelKey(c) + ":" + p.user.trim(), person:p });
                    }
                } else result.push({ c, key:channelKey(c) });
            }
            return result;
        }
        mapping(page,d) {
            const targets = this.targets();
            if (!targets.length) element(page,"p","DiscordLinkのチャンネルリストと参加者を登録してください。");
            const missing = targets.filter(t => !d.channels[t.key] && !t.c.event);
            const create = async rows => {
                this.saved();
                if (!window.confirm("次のチャンネルを作成しますか？\n" + rows.map(t => this.targetTitle(t)).join("\n"))) return;
                try {
                    for (const { c,person } of rows) {
                        this.status("作成中　" + label(c));
                        const args = creation(c,{ user:person?.user, playerName:person?.name || person?.user });
                        this.data = await this.call("create",args);
                    }
                } finally {
                    await this.catalog();
                    this.render();
                }
            };
            const bar = element(page,"div","","flex");
            element(bar,"p","既存チャンネルは選択して保存します。権限は変更されないため、配布前に閲覧者を確認してください。","grow");
            this.button(bar,"未作成を一括作成（" + missing.length + "）",() => create(missing),"primary").disabled = !missing.length;
            for (const target of targets) {
                const { c,key } = target;
                const row = element(page,"div","","flex item");
                const info = element(row,"div","","grow");
                element(info,"strong",this.targetTitle(target));
                element(info,"small",({text:"テキスト",voice:"VC",temporary:"一時VC",thread:"スレッド"})[c.kind] +
                    "　" + ({sync:"カテゴリ同期",individual:"PL個別",limited:"GM＋指定PC",gm:"GM専用"})[c.access] +
                    (c.event ? "　イベント用" : "") + (c.description ? "\n" + c.description : ""));
                if (d.temporary[key]) {
                    element(row,"span","一時VC　" + d.temporary[key]);
                    continue;
                }
                const options = this.catalogRows.filter(item => voice(c) ? item.type === 2 : [0,5].includes(item.type))
                    .map(item => [item.id,(this.catalogRows.find(x => x.id === item.parent_id)?.name || "未分類") + " / " + item.name]);
                if (c.kind === "thread") {
                    this.input(row,"スレッドID",d.channels[key],id => id.trim() ? d.channels[key] = id.trim() : delete d.channels[key]);
                } else {
                    this.select(row,"未割当",options,d.channels[key],id => {
                        if (id) d.channels[key] = id;
                        else delete d.channels[key];
                        this.render();
                    });
                }
                if (!c.event && !d.channels[key]) this.button(row,"作成",() => create([target]));
            }
        }
        targetTitle({ c,person }) {
            return label(c) + (person ? " ／ " + (person.name || person.user) : "");
        }
        materials(page,d) {
            const items = [...documents.values()].filter(doc => doc.timing !== "event");
            if (!items.length) element(page,"p","事前配布の資料が登録されていません。");
            const pending = [];
            const send = async list => {
                this.saved();
                const preview = list.map(item => label(item.doc) + " → " + item.target + " (" + item.id + ")");
                if (!window.confirm("Discordに配布します。送信先を確認してください。\n" + preview.join("\n"))) return;
                try {
                    for (const item of list) {
                        this.status("配布中　" + label(item.doc));
                        this.data = await this.call("send",{ ...delivery(item.doc), expectedChannel:item.id });
                    }
                } finally { this.render(); }
            };
            const bar = element(page,"div","","flex");
            for (const doc of items) {
                const c = channels.get(doc.channel);
                const person = d.people.find(p => p.pc === doc.pc);
                const key = channelKey(c) + (c.access === "individual" ? ":" + person?.user : "");
                const id = d.channels[key];
                const target = this.targetTitle({ c, person:c.access === "individual" ? person : null });
                const sent = d.history.some(h => h.document === doc.id && h.channel === id);
                const item = { doc, target, id };
                if (!sent && id) pending.push(item);
                const row = element(page,"div","","flex item");
                const info = element(row,"div","","grow");
                element(info,"strong",label(doc) + " → " + target);
                element(info,"small",doc.file + (doc.content ? "\n" + doc.content : ""));
                this.button(row,id ? (sent ? "再配布" : "配布") : "配役・宛先未設定",() => send([item])).disabled = !id;
            }
            this.button(bar,"未配布分を一括配布（" + pending.length + "）",() => send(pending),"primary").disabled = !pending.length;
        }
        history(page,d) {
            if (!d.history.length) element(page,"p","配布履歴はありません。");
            for (const h of [...d.history].reverse()) {
                const doc = documents.get(h.document);
                const item = element(page,"div","","item");
                element(item,"strong",new Date(h.at).toLocaleString() + "　" + (doc ? label(doc) : "資料ID " + h.document));
                element(item,"small","送信先 " + h.channel + (h.recipient ? "　PC" + h.pc + " / " + h.recipient : ""));
            }
        }
        cleanup(page,d) {
            element(page,"p","この公演でBotが作成したものだけが対象です。既存チャンネルや他の公演で使用中のチャンネルは削除できません。");
            const entries = [];
            for (const [id,record] of Object.entries(d.owned)) {
                const name = this.catalogRows.find(c => c.id === id)?.name || record.name;
                const row = element(page,"label","","flex item");
                const box = element(row,"input");
                box.type = "checkbox";
                element(row,"span",name + "　" + id);
                entries.push({ id,name,box,kind:record.kind });
            }
            if (!entries.length) return;
            this.button(page,"選択したチャンネルを削除",async () => {
                this.saved();
                const order = { thread:0, text:1, voice:1, temporary:1, category:2 };
                const list = entries.filter(e => e.box.checked).sort((a,b) => order[a.kind] - order[b.kind]);
                if (!list.length || !window.confirm("メッセージや配下のスレッドも含めてDiscordから完全に削除します。よろしいですか？\n" +
                    list.map(e => e.name + " (" + e.id + ")").join("\n"))) return;
                try {
                    for (const {id,name} of list) this.data = await this.call("deleteOwned",{ id,name });
                } finally {
                    await this.catalog();
                    this.render();
                }
            },"danger");
        }
    }

    let pendingShow;
    class Scene_DiscordManager extends Scene_Base {
        start() {
            super.start();
            Input.clear();
            TouchInput.clear();
            const host = this.host = element(document.body,"div","","discord-screen");
            const root = host.attachShadow({mode:"open"});
            this.connection = { controller:new AbortController(), manager:this };
            this.editor = new ShowEditor(root, this.connection);
            for (const type of ["keydown","keyup","mousedown","mousemove","mouseup","touchstart","touchend",
                "touchmove","touchcancel","wheel","contextmenu","click"]) {
                host.addEventListener(type,e => e.stopPropagation());
            }
            host.addEventListener("keydown",e => {
                if (e.key === "Escape" && !e.isComposing && !this.editor.busy && this.editor.leave()) SceneManager.pop();
            });
        }
        terminate() {
            this.connection.controller.abort();
            this.host.remove();
            Input.clear();
            TouchInput.clear();
            super.terminate();
        }
    }

    // ルームの発行・復元処理はFirebaseSyncに任せ、成功した新規ルームだけに公演を結び付ける。
    const titleStart = Scene_Title.prototype.start;
    Scene_Title.prototype.start = function() {
        titleStart.call(this);
        reset();
        if (!pendingShow) return;
        const ticket = pendingShow;
        pendingShow = null;
        const proceed = this.proceedToGame;
        this.proceedToGame = async function() {
            this.proceedToGame = proceed;
            await proceed.call(this);
            if (SceneManager.isNextScene(Scene_Map) && room()) {
                startingSession = { ...ticket, system:$gameSystem, room:room() };
                authorized();
            }
        };
        this.commandCreateRoom().catch(error => {
            window.alert(error.message);
            this._commandWindow.activate();
        }).finally(() => { this.proceedToGame = proceed; });
    };


    class Panel {
        constructor(parent) {
            this.parent = parent;
            this.element = document.createElement("section");
            this.element.className = "discord";
            this.element.innerHTML = `
                <style>
                    .discord { width:100%; font-size:20px }
                    .discord h2 { display:flex; align-items:center; justify-content:space-between }
                    .discord h2 small { font-size:18px; font-weight:normal }
                    .discord h3 { margin:22px 0 9px; font-size:21px; color:#bce6ff }
                    .discord p { margin:8px 0; color:#c6d4e7 }
                    .discord label,.discord .line { display:flex; align-items:center; gap:10px; margin:7px 0 }
                    .discord label span { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap }
                    .discord input { width:47%; font-variant-numeric:tabular-nums }
                    .discord .line input:first-child { flex:1 }
                    .discord .line button { flex-shrink:0 }
                    .discord .primary { background:#3f588c }
                    .discord output { display:block; color:#9ce2ce; overflow-wrap:anywhere }
                    .discord output.bad { color:#ffb8ab }
                    .discord footer { display:flex; gap:10px; margin-top:18px; flex-wrap:wrap }
                </style>
                <h2>Discord連携 <small>GM専用</small></h2>
                <div class="connect">
                    <p>GM端末でBotを起動し、表示された接続キーを入力してください。</p>
                    <div class="line"><input type="password" autocomplete="off" placeholder="GM接続キー">
                    <button>接続</button></div>
                    <button class="primary choose">保存済みの公演を選ぶ</button>
                    <div class="savedShows"></div>
                    <p>「接続」は固定サーバーでルームごとに手入力する場合に使用します。</p>
                </div>
                <div class="settings" hidden>
                    <small class="server"></small>
                    <label><span>作成先の標準カテゴリID</span><input class="category" inputmode="numeric"></label>
                    <h3>PCとユーザーID</h3><div class="players"></div>
                    <h3>使用名とチャンネルID</h3><div class="channels"></div>
                    <button class="add">＋ チャンネルを追加</button>
                    <footer><button class="save primary">設定を保存</button><button class="reload">再読込</button>
                    <button class="disconnect">切断</button></footer>
                </div>
                <output role="status"></output>`;
            parent.appendChild(this.element);
            const find = this.find = s => this.element.querySelector(s);
            const key = find(".connect input");
            const connect = async selecting => {
                if (!isGM() || this.busy) return;
                if (!room()) return this.status("ルームに入室してから接続してください。", true);
                if (!key.value.trim()) return this.status("接続キーを入力してください。", true);
                const list = find(".savedShows");
                list.textContent = "";
                session?.controller.abort();
                const conn = session = { system:$gameSystem, room:room(), key:key.value.trim(),
                    controller:new AbortController(), selecting };
                key.value = "";
                if (!selecting) return this.load();
                this.busy = true;
                this.status("公演を確認中…");
                try {
                    const { shows, guilds } = await request("shows", {}, conn);
                    this.status(shows.length ? "このルームに紐づける公演を選択してください。" : "保存済みの公演がありません。");
                    for (const show of shows) {
                        const row = element(list,"div","","line");
                        const guild = guilds.find(g => g.id === show.guild);
                        const button = element(row,"button",show.title + " ／ " + (guild?.name || show.guild) + " " + show.date.replace("T"," "));
                        button.onclick = () => {
                            if (!authorized() || session !== conn || panel !== this) return;
                            Object.assign(conn, { showId:show.id, guild:show.guild, selecting:false });
                            this.element.remove();
                            panel = new ShowEditor(this.parent, conn);
                        };
                    }
                } catch (error) {
                    this.status(error.message,true);
                    if (session === conn) session = null;
                } finally {
                    this.busy = false;
                }
            };
            find(".connect button").onclick = () => connect(false);
            find(".choose").onclick = () => connect(true);
            key.onkeydown = e => { if (e.key === "Enter" && !e.isComposing) find(".connect button").click(); };
            find(".add").onclick = () => this.channel("", "");
            find(".save").onclick = () => this.load(true);
            find(".reload").onclick = () => this.load();
            find(".disconnect").onclick = reset;
            if (authorized() && !session.selecting) this.load();
        }

        status(text, error = false) {
            const out = this.find("output");
            out.classList.toggle("bad", error);
            out.textContent = text;
        }

        channel(name, id, temporary = false) {
            const row = document.createElement("div");
            row.className = "line";
            row.innerHTML = '<input placeholder="使用名（例：全体）"><input inputmode="numeric" placeholder="チャンネルID"><button>解除</button>';
            const [key, value, remove] = row.children;
            key.value = name;
            value.value = id;
            remove.onclick = () => row.remove();
            if (temporary) {
                key.readOnly = value.readOnly = remove.disabled = true;
                remove.textContent = "一時VC";
            }
            this.find(".channels").appendChild(row);
        }

        render(data) {
            this.revision = data.revision;
            this.find(".connect").hidden = true;
            this.find(".settings").hidden = false;
            this.find(".server").textContent = "サーバー " + data.guild + "　ルーム " + room();
            this.find(".category").value = data.category;
            const list = this.find(".players");
            list.textContent = "";
            const total = Math.max(count, ...Object.keys(data.players).map(Number));
            for (let i = 1; i <= total; i++) {
                const label = document.createElement("label");
                label.innerHTML = '<span></span><input inputmode="numeric" placeholder="DiscordユーザーID">';
                label.firstChild.textContent = "PC " + i + "　" + ($dataActors[i]?.name || "");
                label.lastChild.value = data.players[i] || "";
                list.appendChild(label);
            }
            this.find(".channels").textContent = "";
            for (const [key, id] of Object.entries(data.channels)) this.channel(key, id, !!data.temporary[key]);
            if (!Object.keys(data.channels).length) this.channel("", "");
        }

        values() {
            const players = {}, channels = Object.create(null);
            Array.from(this.find(".players").children).forEach((row, i) => {
                const id = row.lastChild.value.trim();
                if (id) players[i + 1] = id;
            });
            for (const row of this.find(".channels").children) {
                const key = row.children[0].value.trim();
                const id = row.children[1].value.trim();
                if (!key && !id) continue;
                if (!key || !id || key in channels) throw new Error("チャンネルの使用名とID、使用名の重複を確認してください。");
                channels[key] = id;
            }
            return { players, channels, category:this.find(".category").value.trim(), revision:this.revision };
        }

        async load(save = false) {
            if (this.busy || !authorized()) return;
            this.busy = true;
            this.status("確認中…");
            const fields = this.element.querySelectorAll("input, button:not(:disabled):not(.disconnect)");
            fields.forEach(field => field.disabled = true);
            try {
                const data = save ? await request("configure", this.values()) : await request("read");
                this.render(data);
                this.status(save ? "設定を保存しました。" : "接続しました。");
            } catch (e) {
                this.status(e.message, true);
                if (this.find(".settings").hidden && this.element.isConnected) session = null;
            } finally {
                fields.forEach(field => field.disabled = false);
                this.busy = false;
            }
        }
    }

    function delivery(d) {
        const c = channels.get(d.channel);
        return { channel:channelKey(c), individual:c.access === "individual", pc:d.pc,
            content:format(d.content), files:d.file, document:d.id };
    }
    function creation(c, args = {}) {
        const individual = c.access === "individual";
        const name = c.display.replace(/\{PL名\}/g, () => args.playerName || "PC" + args.pc);
        return { key:channelKey(c), name, kind:c.kind, access:c.access, description:c.description || "", individual,
            pc:args.pc, user:args.user, pcs:c.access === "limited" || args.move === "true" ? args.pcs : "",
            move:args.move || "false" };
    }
    function selectedCommand(action, args) {
        if (["botPlay","botStop","botDisconnect"].includes(action)) return [action,args];
        valid(!definitionError, definitionError);
        if (action === "document") return ["send", delivery(lookup(documents,args.document,() => true,"資料"))];
        if (action === "create") {
            const c = lookup(channels,args.key,c => c.kind !== "thread","作成先");
            return [action, creation(c,args)];
        }
        if (action === "thread") {
            const parent = lookup(channels,args.parent,c => c.kind === "text","親チャンネル");
            const c = lookup(channels,args.key,c => c.kind === "thread","スレッド");
            return [action,{ ...creation(c,args), parent:channelKey(parent), individual:parent.access === "individual" }];
        }
        if (action === "voice" && args.channel === "0") return [action,{ ...args, channel:"" }];
        const filter = { send:text, voice, botConnect:voice, visibility:c => c.kind !== "thread", deleteTemporary:c => c.kind === "temporary" };
        const c = lookup(channels,args.channel,filter[action],"チャンネル");
        return [action,{ ...args, channel:channelKey(c), individual:c.access === "individual" }];
    }
    window.Madamis_DiscordLink = {
        registerCommands() { register("DiscordCommands"); },
        openManager() { SceneManager.push(Scene_DiscordManager); },
        detach(parent) {
            if (panel?.parent === parent) panel = null;
        },
        sync(parent, active) {
            const connected = authorized();
            if (!isGM() || (session && !connected)) {
                if (panel || session) reset();
                return;
            }
            if (active && panel?.parent !== parent) {
                panel = session?.showId ? new ShowEditor(parent, session) : new Panel(parent);
            }
        }
    };

    const updateWaitMode = Game_Interpreter.prototype.updateWaitMode;
    Game_Interpreter.prototype.updateWaitMode = function() {
        if (this._waitMode === waitMode) {
            if (this._discordPending) return true;
            this._waitMode = "";
            return false;
        }
        return updateWaitMode.call(this);
    };

    function register(plugin) {
        const commands = ["send","voice","botConnect","botPlay","botStop","botDisconnect",
            "visibility","create","thread","deleteTemporary"];
        if (plugin === "DiscordCommands") commands.push("document");
        for (const action of commands) PluginManager.registerCommand(plugin, action, function(args) {
            this._discordSuccess = false;
            this._discordSkipped = !authorized() || !!session.selecting;
            if (this._discordSkipped) return;
            const system = $gameSystem;
            const currentRoom = room();
            const expanded = {};
            for (const [key, value] of Object.entries(args)) {
                expanded[key] = String(value).replace(/\\V\[(\d+)\]/gi, (_, n) => $gameVariables.value(Number(n)));
            }
            this._discordPending = true;
            this.setWaitMode(waitMode);
            const execute = async () => {
                const [method, data] = plugin === "DiscordCommands" ? selectedCommand(action, expanded) : [action, expanded];
                return request(method, { ...data, skipUnconfigured:true });
            };
            execute().then(result => {
                if (result?.skipped) {
                    this._discordSkipped = true;
                    return;
                }
                this._discordSuccess = true;
                if (["create","thread","deleteTemporary"].includes(action)) {
                    panel?.status("チャンネル一覧が変わりました。再読込で更新できます。");
                }
            }).catch(e => {
                if (system === $gameSystem && isGM() && currentRoom === room()) {
                    console.error("DiscordLink", action, e.message);
                    window.alert("Discord連携　" + e.message);
                }
            }).finally(() => { this._discordPending = false; });
        });
    }
    register("DiscordLink");
})();
