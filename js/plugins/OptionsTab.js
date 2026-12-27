/*:
 * @target MZ
 * @plugindesc ログの左の歯車から、プレイ中にオプションタブを開きます。
 * @base TabUI
 * @orderAfter TabUI
 * @orderAfter Options_change
 * @orderAfter FloatingMessageLog
 * @command open
 * @text オプションタブを開く
 * @help
 * TabUI、Options_change、FloatingMessageLog などの下に配置します。
 * タイトルと同じ設定項目を表示します。変更はこの端末に保存されます。
 * 歯車で再表示、×またはEscで閉じます。メインへの切替では閉じません。
 * DiscordLinkを併用すると、GMだけが右側で連携設定を行えます。
 */
(() => {
    "use strict";
    const id = "madamis_options";
    const log = PluginManager.parameters("FloatingMessageLog");
    const active = () => $gameSystem?._activeTabId === id;
    const style = `
        :host { position:fixed; z-index:3; pointer-events:none; transform-origin:0 0;
            font:22px/1.45 "Yu Gothic UI",sans-serif; color:#edf4ff; color-scheme:dark }
        * { box-sizing:border-box }
        [hidden] { display:none!important }
        button,input,select { font:inherit; color:inherit; border:1px solid #59677c;
            background:#1b283c; border-radius:8px; padding:7px 12px; min-width:0 }
        button { cursor:pointer; background:#2c405b }
        button:hover { background:#405a7b }
        button:disabled { opacity:.55; cursor:default }
        :focus-visible { outline:3px solid #99d6ff; outline-offset:1px }
        input { user-select:text; -webkit-user-select:text; accent-color:#89cfff }
        #gear { position:absolute; width:24px; height:24px; padding:0; border:none;
            background:none; pointer-events:auto; filter:drop-shadow(0 1px 2px black) }
        #gear:hover { color:#9adfff }
        main { position:absolute; top:50px; right:0; bottom:0; left:0; background:rgba(9,15,25,.96);
            pointer-events:auto; overflow:auto; padding:56px 5%; display:flex;
            align-items:flex-start; justify-content:center; gap:4%; flex-wrap:wrap }
        section { width:650px; max-width:100%; background:#162234; border:1px solid #58667c;
            border-radius:16px; padding:26px 32px; margin-bottom:20px }
        h2 { font-size:30px; margin:0 0 22px; letter-spacing:2px }
        .row { display:grid; grid-template-columns:1fr 46px 210px 46px; align-items:center;
            gap:8px; border-top:1px solid #344358; padding:16px 0 }
        .row input { grid-column:1/-1; width:100%; padding:0; margin:4px 0 }
        .row button { padding:7px 0 }
        .row button:nth-child(3) { color:#bce6ff }
        small { color:#bacade }
        #extra { width:810px; max-width:100% }
        #extra:empty { display:none }
    `;

    function open(scene) {
        if (scene instanceof Scene_Map && scene._tabGroup) {
            scene.openTab({ id, name:"オプション" });
        }
    }
    PluginManager.registerCommand("OptionsTab", "open", () => open(SceneManager._scene));

    class OptionsView {
        constructor(scene) {
            this.scene = scene;
            this.host = document.createElement("div");
            const root = this.root = this.host.attachShadow({ mode:"open" });
            root.innerHTML = `<style>${style}</style>
                <button id="gear" aria-label="オプション" title="オプション">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor">
                        <circle cx="12" cy="12" r="7" stroke-width="4"/>
                        <circle cx="12" cy="12" r="9" stroke-width="5" stroke-dasharray="3.6 3.469"/>
                    </svg>
                </button>
                <main hidden><section><h2>オプション</h2><div id="rows"></div>
                    <small>変更はこの端末に保存されます。</small></section><div id="extra"></div></main>`;
            this.main = root.querySelector("main");
            this.gear = root.querySelector("#gear");
            this.gear.style.left = (Number(log.IconX || 1640) - 30) + "px";
            this.gear.style.top = Number(log.IconY || 12) + "px";
            this.gear.onclick = () => { SoundManager.playOk(); open(scene); this.sync(); };
            // MZ と InputTriggerRelease は document でイベントを受け取る。
            // タブバーの通常操作だけはそのままキャンバスに渡す。
            for (const name of ["mousedown","mouseup","mousemove","touchstart","touchmove",
                "touchend","touchcancel","wheel","click","keydown","keyup","contextmenu"]) {
                this.host.addEventListener(name, event => event.stopPropagation());
            }
            this.host.oncontextmenu = event => event.preventDefault();
            // ドラッグ中にイベントがメインへ戻しても、離した操作を盤面に渡さない。
            this.onMouseDown = event => {
                if (event.button === 0) this.ownsMouse = event.target === this.host;
            };
            this.onMouseUp = event => {
                if (event.button !== 0) return;
                if (this.ownsMouse && event.target !== this.host) event.stopImmediatePropagation();
                this.ownsMouse = false;
            };
            window.addEventListener("mousedown", this.onMouseDown, true);
            window.addEventListener("mouseup", this.onMouseUp, true);
            this.held = new Set();
            this.keyUp = event => this.held.delete(event.code);
            this.key = event => {
                if (!active()) {
                    if (event.repeat && this.held.has(event.code)) event.stopImmediatePropagation();
                    return;
                }
                this.held.add(event.code);
                if (event.key === "Escape" && !event.isComposing) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    this.close();
                } else if (event.target !== this.host && !/^F\d+$/.test(event.key)) {
                    event.stopImmediatePropagation();
                }
            };
            window.addEventListener("keydown", this.key, true);
            window.addEventListener("keyup", this.keyUp, true);
            document.body.appendChild(this.host);
            this.sync();
        }

        close() {
            this.scene._tabGroup.removeTab(id);
            SoundManager.playCancel();
        }

        createRows() {
            // 項目・値の表示・変更処理はタイトルの Window_Options に合わせる。
            const model = this.model = new Window_Options(new Rectangle(0, 0, 600, 480));
            const rows = this.root.querySelector("#rows");
            this.buttons = [];
            this.refreshers = [];
            for (let i = 0; i < model.maxItems(); i++) {
                const symbol = model.commandSymbol(i);
                const row = document.createElement("div");
                row.className = "row";
                row.innerHTML = '<span></span><button>−</button><button></button><button>＋</button>';
                const label = model.commandName(i);
                row.firstChild.textContent = label;
                const [minus, value, plus] = row.querySelectorAll("button");
                this.buttons.push(value);
                const volume = model.isVolumeSymbol(symbol);
                const slider = volume ? document.createElement("input") : null;
                const refresh = () => {
                    value.textContent = model.statusText(i);
                    if (slider) slider.value = model.getConfigValue(symbol);
                };
                this.refreshers.push(refresh);
                const change = direction => {
                    model.select(i);
                    if (!direction) model.processOk();
                    else if (!volume && symbol !== "fontIndex") model.changeValue(symbol, direction > 0);
                    else if (direction < 0) model.cursorLeft();
                    else model.cursorRight();
                    refresh();
                    this.saveSoon();
                };
                minus.onclick = () => change(-1);
                value.onclick = () => change(0);
                plus.onclick = () => change(1);
                row.onkeydown = e => {
                    if (e.target === slider) return;
                    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                        e.preventDefault();
                        change(e.key === "ArrowLeft" ? -1 : 1);
                    }
                };
                if (slider) {
                    slider.type = "range";
                    slider.setAttribute("aria-label", label);
                    slider.oninput = () => {
                        model.setConfigValue(symbol, Number(slider.value));
                        refresh();
                        this.saveSoon();
                    };
                    row.appendChild(slider);
                }
                rows.appendChild(row);
            }
        }

        saveSoon() {
            clearTimeout(this.timer);
            this.timer = setTimeout(() => this.save(), 300);
        }

        save() {
            if (!this.timer) return;
            clearTimeout(this.timer);
            this.timer = null;
            ConfigManager.save();
        }

        sync() {
            const rect = Graphics._canvas.getBoundingClientRect();
            const w = Graphics.width, h = Graphics.height;
            const geometry = [rect.left, rect.top, rect.width, rect.height, w, h].join();
            if (geometry !== this.geometry) {
                this.geometry = geometry;
                Object.assign(this.host.style, {
                    left:rect.left+"px", top:rect.top+"px", width:w+"px", height:h+"px",
                    transform:`scale(${rect.width/w},${rect.height/h})`
                });
            }
            if (active() && this.main.hidden) {
                Input.clear();
                TouchInput.clear();
                if (!this.model) this.createRows();
                this.refreshers.forEach(refresh => refresh());
                this.main.hidden = false;
                this.buttons[0]?.focus({preventScroll:true});
            } else if (!active() && !this.main.hidden) {
                this.save();
                this.main.hidden = true;
                this.root.activeElement?.blur();
                const pads = Input._gamepadStates;
                Input.clear();
                Input._gamepadStates = pads;
            }
            window.Madamis_DiscordLink?.sync(this.root.querySelector("#extra"), active());
        }

        destroy() {
            this.save();
            window.removeEventListener("keydown", this.key, true);
            window.removeEventListener("keyup", this.keyUp, true);
            window.removeEventListener("mousedown", this.onMouseDown, true);
            window.removeEventListener("mouseup", this.onMouseUp, true);
            window.Madamis_DiscordLink?.detach(this.root.querySelector("#extra"));
            this.host.remove();
            this.model?.destroy();
        }
    }

    const start = Scene_Map.prototype.start;
    Scene_Map.prototype.start = function() {
        start.call(this);
        this._optionsView = new OptionsView(this);
    };
    const update = Scene_Map.prototype.update;
    Scene_Map.prototype.update = function() {
        const view = this._optionsView;
        // ゲームパッドも設定側だけで扱い、イベントやタイマーの更新は続ける。
        if (view && active()) {
            const buttons = view.buttons || [];
            const index = buttons.indexOf(view.root.activeElement);
            if (Input.isTriggered("cancel")) view.close();
            else if (index >= 0) {
                if (Input.isRepeated("down")) buttons[(index + 1) % buttons.length].focus();
                if (Input.isRepeated("up")) buttons[(index + buttons.length - 1) % buttons.length].focus();
                if (Input.isTriggered("ok")) buttons[index].click();
                if (Input.isRepeated("left")) buttons[index].previousElementSibling.click();
                if (Input.isRepeated("right")) buttons[index].nextElementSibling.click();
            }
            const keys = Input._currentState, latest = Input._latestButton;
            Input._currentState = {};
            Input._latestButton = null;
            Input._dir4 = Input._dir8 = 0;
            try {
                update.call(this);
            } finally {
                Input._currentState = keys;
                Input._latestButton = latest;
            }
        } else {
            update.call(this);
        }
        view?.sync();
    };
    const terminate = Scene_Map.prototype.terminate;
    Scene_Map.prototype.terminate = function() {
        this._optionsView?.destroy();
        this._optionsView = null;
        terminate.call(this);
    };
})();
