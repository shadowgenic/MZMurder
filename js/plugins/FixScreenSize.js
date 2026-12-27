/*:
 * @target MZ
 * @plugindesc FixScreenSize v1.2 表示サイズに応じた描画解像度と画像の切り替え
 * @author Shadowgenic & Google Gemini & ChatGPT Codex
 * @param RenderMode
 * @text 描画解像度
 * @type select
 * @option 自動
 * @value auto
 * @option 通常解像度固定
 * @value normal
 * @option 最高解像度固定
 * @value maximum
 * @default auto
 * @param HiDPIScale
 * @text 通常画像がない場合の倍率
 * @type number
 * @min 1
 * @max 16
 * @default 2
 * @param WindowWidth
 * @text 起動時の幅（0でUIエリア）
 * @type number
 * @default 0
 * @param WindowHeight
 * @text 起動時の高さ（0でUIエリア）
 * @type number
 * @default 0
 * @help
 * RPG Editor EX 統合版。
 * 画面サイズはイベント座標と描画上限、UIエリアは論理画面と初期ウィンドウの基準です。
 * 自動では余白を除いた表示領域の実ピクセル数に合わせて描画します。
 * 基準以下は img → imgHiDPI → img2x、基準を超えると imgHiDPI → img2x → img。
 * 同名のPNGを通常画像との寸法比で表示します。座標は切り替えても変わりません。
 * ゲーム内の「高解像度対応」をOFFにすると、表示サイズにかかわらず通常描画です。
 * 通常解像度固定の作品ではこの項目を表示しません。
 * 通常画像がない場合は img2x は2倍、imgHiDPI は指定倍率を使います。
 * 配布時は使用する高解像度フォルダも含めてください。
 * 利用規約：無断で改変、再配布が可能。クレジット表記不要。
 */

(() => {
    'use strict';
    if (Graphics.exHiDPI) return;
    Graphics.exHiDPI = true;
    const params = PluginManager.parameters("FixScreenSize");
    const density = Math.min(16, Math.max(1, Math.round(Number(params.HiDPIScale) || 2)));
    const local = Utils.isNwjs();
    const fs = local && require("fs");
    const path = local && require("path");
    const root = local && path.dirname(process.mainModule.filename);
    function side(name) {
        if (!local) return null;
        const file = path.join(root,"RPGEditorEX",name+".json");
        try { return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file,"utf8")) : null; }
        catch(e) { console.warn(e); return null; }
    }
    const defaults = side("Settings") || {};
    const corrections = side("Pictures") || [];
    const modes = new WeakMap();
    function bindList(owner,list) {
        if (!list) return;
        for (const rec of corrections) {
            if (rec.unresolved || rec.owner !== owner) continue;
            const target = JSON.stringify(rec.command);
            const same = list.filter(c => c.code===231 && JSON.stringify(c)===target);
            if (same.length !== rec.count || !same[rec.ordinal]) continue;
            if (same.length>1) {
                const json = JSON.stringify(list).replace(/[^\x20-\x7e]|[<>&'+`]/g,
                    c => "\\u"+c.charCodeAt(0).toString(16).toUpperCase().padStart(4,"0"));
                if (require("crypto").createHash("sha256").update(json).digest("hex").toUpperCase()!==rec.listHash) continue;
            }
            modes.set(same[rec.ordinal].parameters,rec.mode);
        }
    }
    const setup = Game_Map.prototype.setup;
    Game_Map.prototype.setup = function(id) {
        if (corrections.length) {
            const pages = (name,rows) => rows.forEach((row,i)=>row && row.pages.forEach((page,j)=>bindList(name+"/"+i+"/"+j,page.list)));
            pages("Map"+String(id).padStart(3,"0"),$dataMap.events);
            pages("Troops",$dataTroops);
            $dataCommonEvents.forEach((row,i)=>row && bindList("CommonEvents/"+i,row.list));
        }
        return setup.apply(this,arguments);
    };


    // イベント座標はセーブデータ・通信相手と共通。端末の描画倍率から独立させる。
    Object.defineProperty(Graphics, "eventScale", {
        get() {
            const config = $dataSystem?.advanced;
            return config?.uiAreaHeight > 0 ? config.screenHeight / config.uiAreaHeight : 1;
        },
        configurable: true
    });

    Scene_Boot.prototype.resizeScreen = function() {
        const config = $dataSystem.advanced;
        // 縦横比が異なるときも論理画面は内部解像度の比率を保つ。
        Graphics.resize(config.screenWidth / Graphics.eventScale, config.uiAreaHeight);
        Graphics.defaultScale = 1;
        Graphics.boxWidth = Graphics.width - 8;
        Graphics.boxHeight = Graphics.height - 8;
        this.adjustWindow();
    };

    Scene_Boot.prototype.adjustWindow = function() {
        if (!Utils.isNwjs()) return;
        const config = $dataSystem.advanced;
        const dx = (Number(params.WindowWidth) || config.uiAreaWidth) - window.innerWidth;
        const dy = (Number(params.WindowHeight) || config.uiAreaHeight) - window.innerHeight;
        window.moveBy(-dx / 2, -dy / 2);
        window.resizeBy(dx, dy);
    };

    const picturePoint = Game_Interpreter.prototype.picturePoint;
    Game_Interpreter.prototype.picturePoint = function(params) {
        const point = picturePoint.call(this, params);
        // command232 uses parameter 10 for duration.
        const sys = $dataSystem;
        const mode = params.length <= 11 && (params[10] || modes.get(params) || sys.mzePictureMode || defaults.mzePictureMode);
        if (mode === 1) {
            point.x = Math.round(point.x * sys.advanced.screenWidth / (sys.mzeBaseW || defaults.mzeBaseW || 816));
            point.y = Math.round(point.y * sys.advanced.screenHeight / (sys.mzeBaseH || defaults.mzeBaseH || 624));
        }
        point.x /= Graphics.eventScale;
        point.y /= Graphics.eventScale;
        return point;
    };

    Graphics._updateRealScale = function() {
        if (this._width && this._height) {
            this._realScale = Math.min(innerWidth / this._width, innerHeight / this._height);
        }
    };

    const normalFolders = Object.freeze(["img", "imgHiDPI", "img2x"]);
    const highFolders = Object.freeze(["imgHiDPI", "img2x", "img"]);
    Bitmap.imageFolders = normalFolders;
    Graphics.renderScale = 1;
    let resizeTimer, initialized = false, tileRevision = 0;

    // プレイヤーごとの設定。セーブデータや同期対象には含めない。
    Graphics.canToggleHighResolution = params.RenderMode !== "normal";
    let enabled = true;
    Object.defineProperty(ConfigManager, "highResolution", {
        configurable: true,
        get() { return enabled; },
        set(value) {
            if (enabled === !!value) return;
            enabled = !!value;
            if (initialized && Graphics._realScale > 0) {
                clearTimeout(resizeTimer);
                applyResolution();
            }
        }
    });
    const makeData = ConfigManager.makeData;
    ConfigManager.makeData = function() {
        const data = makeData.call(this);
        data.highResolution = this.highResolution;
        return data;
    };
    const applyData = ConfigManager.applyData;
    ConfigManager.applyData = function(data) {
        applyData.call(this, data);
        this.highResolution = this.readFlag(data, "highResolution", true);
    };
    // Options_change未使用時のMZ標準メニュー。
    const addGeneral = Window_Options.prototype.addGeneralOptions;
    Window_Options.prototype.addGeneralOptions = function() {
        addGeneral.call(this);
        if (Graphics.canToggleHighResolution) this.addCommand("高解像度対応", "highResolution");
    };
    const maxCommands = Scene_Options.prototype.maxCommands;
    Scene_Options.prototype.maxCommands = function() {
        return maxCommands.call(this) + Number(Graphics.canToggleHighResolution);
    };

    // MZの画面全体に掛かる色調フィルターも、生成時の倍率のままにしない。
    function updateFilters(node, scale) {
        if (!node) return;
        if (node.filters) {
            for (const filter of node.filters) {
                if (filter instanceof ColorFilter) filter.resolution = scale;
            }
        }
        if (node.children) {
            for (const child of node.children) updateFilters(child, scale);
        }
    }

    function applyResolution() {
        if (Graphics._realScale <= 0) return;
        const renderer = Graphics._app.renderer;
        const limit = Graphics.eventScale;
        const physical = Graphics._realScale * (window.devicePixelRatio || 1);
        const allowHigh = Graphics.canToggleHighResolution && ConfigManager.highResolution;
        const scale = !allowHigh ? Math.min(limit, 1) : params.RenderMode === "maximum" ?
            limit : Math.min(limit, Math.max(1, physical));
        const prev = Graphics.renderScale;
        Graphics.renderScale = scale;
        if (renderer.resolution !== scale || renderer.screen.width !== Graphics.width ||
            renderer.screen.height !== Graphics.height) {
            renderer.resolution = scale;
            renderer.resize(Graphics.width, Graphics.height);
        }
        const interaction = renderer.plugins.interaction;
        if (interaction) interaction.resolution = scale;
        PIXI.settings.FILTER_RESOLUTION = scale;
        if (prev !== scale) updateFilters(Graphics._app.stage, scale);
        if (Math.ceil(prev) !== Math.ceil(scale)) tileRevision++;
        const folders = scale > 1 ? highFolders : normalFolders;
        if (Bitmap.imageFolders !== folders) {
            Bitmap.imageFolders = folders;
            refreshImages();
        }
    }

    // リサイズ中もCSSと入力は即時に追従させ、GPUバッファの再確保だけを待つ。
    Graphics._updateCanvas = function() {
        const renderer = this._app && this._app.renderer;
        if (renderer && this._height && this._width && this._realScale > 0) {
            clearTimeout(resizeTimer);
            if (initialized) resizeTimer = setTimeout(applyResolution, 200);
            else applyResolution();
            initialized = true;
        }
        this._canvas.style.zIndex = 1;
        this._centerElement(this._canvas);
        this._canvas.style.width = this._width * this._realScale + 'px';
        this._canvas.style.height = this._height * this._realScale + 'px';
    };

    // モニター間の移動でCSS寸法を保ったままOSの表示倍率だけ変わる場合。
    function watchDensity() {
        const media = window.matchMedia("(resolution: " + window.devicePixelRatio + "dppx)");
        media.addEventListener("change", () => {
            watchDensity();
            if (initialized) Graphics._updateAllElements();
        }, { once: true });
    }
    if (window.matchMedia) watchDensity();

    // 画像と動的Bitmapの双方で、PIXIのフレーム指定を論理座標に統一。
    const createTexture = Bitmap.prototype._createBaseTexture;
    Bitmap.prototype._createBaseTexture = function(source) {
        createTexture.call(this, source);
        const density = this._pixelDensity || 1;
        this._baseTexture.setRealSize(source.width, source.height, density);
    };

    // ImageManagerのキャッシュキーは通常のimgのまま。欠けた画像だけ次の候補を試す。
    const startLoading = Bitmap.prototype._startLoading;
    const onError = Bitmap.prototype._onError;
    function loadCandidate(bitmap, index) {
        bitmap._folderIndex = index;
        const folder = bitmap._folders[index];
        bitmap._url = folder + bitmap._normalUrl.slice(3);
        // 再選択で現在の画像まで戻った場合、そのまま利用する。
        if (bitmap._url === bitmap._keepUrl) return bitmap._cancelSwap();
        bitmap._pixelDensity = folder==="img" ? 1 : folder==="img2x" ? 2 : density;
        if (local && index + 1 < bitmap._folders.length && !fs.existsSync(path.join(root,decodeURIComponent(bitmap._url)+(Utils.hasEncryptedImages()?"_":"")))) {
            return loadCandidate(bitmap,index+1);
        }
        startLoading.call(bitmap);
    }

    Bitmap.prototype._startLoading = function() {
        if (!this._normalUrl && /^img\/.*\.png$/i.test(this._url)) {
            this._normalUrl = this._url;
        }
        if (this._normalUrl) {
            this._folders = Bitmap.imageFolders;
            loadCandidate(this, 0);
        } else {
            this._pixelDensity = /^imgHiDPI\//.test(this._url) ? density : /^img2x\//.test(this._url) ? 2 : 1;
            startLoading.call(this);
        }
    };

    Bitmap.prototype._onError = function() {
        const next = this._folderIndex + 1;
        if (this._normalUrl && next < this._folders.length) {
            loadCandidate(this, next);
        } else if (this._cancelSwap) {
            this._cancelSwap();
        } else {
            onError.call(this);
        }
    };

    const loaded = Bitmap.prototype._onLoad;
    const densities = new WeakMap();
    Bitmap.prototype._resolveImageDensity = function(ready) {
        const source = this._image;
        const finish = () => {
            if (source !== this._image) return;
            densities.set(source,this._pixelDensity || 1);
            ready();
        };
        if (!this._normalUrl || this._url===this._normalUrl) return finish();
        const measure = (w,h) => {
            if (this._image!==source) return;
            const ratio = source.width / w;
            if (ratio<1 || !Number.isInteger(ratio) || source.height!==h*ratio) {
                if (Utils.hasEncryptedImages()) URL.revokeObjectURL(source.src);
                return this._onError();
            }
            this._pixelDensity=ratio;
            finish();
        };
        if (local && !Utils.hasEncryptedImages()) {
            let fd, size;
            try {
                fd=fs.openSync(path.join(root,decodeURIComponent(this._normalUrl)),"r");
                const header=Buffer.alloc(24);
                if(fs.readSync(fd,header,0,24,0)===24 && header.toString("ascii",1,4)==="PNG")
                    size = [header.readUInt32BE(16), header.readUInt32BE(20)];
            } catch(e) { if(e.code!=="ENOENT") console.warn(e); }
            finally { if(fd!==undefined) fs.closeSync(fd); }
            return size ? measure(...size) : finish();
        }
        const probe=new Bitmap();
        probe._url=this._normalUrl;
        probe._onError=finish;
        probe._onLoad=()=>{
            if (Utils.hasEncryptedImages()) URL.revokeObjectURL(probe._image.src);
            measure(probe._image.width,probe._image.height);
        };
        startLoading.call(probe);
    };

    Bitmap.prototype._onLoad = function() {
        this._resolveImageDensity(() => loaded.call(this));
    };

    // Spriteや切り出し済みTextureは同じBaseTextureを参照し続ける。
    // MZ同梱のPIXIではsetResourceに先立ち旧リソースのバインド解除が必要。
    function moveResource(base, from) {
        const old = base.resource;
        const resource = from.resource;
        resource.unbind(from);
        from.resource = null;
        old.unbind(base);
        base.resource = null;
        base.resolution = from.resolution;
        base.setResource(resource);
        if (old.internal) old.destroy();
    }

    function replaceImage(bitmap, next) {
        if (!bitmap._baseTexture || bitmap.width !== next.width || bitmap.height !== next.height) return;
        if (bitmap._apng || next._apng) {
            if (!bitmap._swapApng || !bitmap._swapApng(next)) return;
        }
        moveResource(bitmap._baseTexture, next._baseTexture);
        bitmap._destroyCanvas();
        bitmap._url = next._url;
        bitmap._pixelDensity = next._pixelDensity;
        bitmap._image = next._image;
        bitmap._image.onload = bitmap._image.onerror = null;
        bitmap._canvas = next._canvas;
        bitmap._context = next._context;
        next._canvas = next._context = next._image = null;
        if (bitmap._normalUrl.startsWith("img/tilesets/")) tileRevision++;
    }

    // 画像の読み直しはImageManagerの準備待ちに含めず、同時デコード数を制限。
    // 往復リサイズ、初回ロード中、マップ移動によるキャッシュ破棄にも対応する。
    let generation = 0;
    let active = 0;
    const pending = [];
    function pump() {
        while (active < 3 && pending.length) {
            const bitmap = pending.shift();
            if (!bitmap._baseTexture || bitmap._folders === Bitmap.imageFolders) continue;
            if (bitmap._url === Bitmap.imageFolders[0] + bitmap._normalUrl.slice(3)) {
                bitmap._folders = Bitmap.imageFolders;
                continue;
            }
            const token = generation;
            const next = new Bitmap();
            active++;
            next._url = bitmap._normalUrl;
            next._keepUrl = bitmap._url;
            function finish(success) {
                try {
                    if (token === generation && bitmap._baseTexture) {
                        if (success) replaceImage(bitmap, next);
                        bitmap._folders = next._folders;
                    }
                } finally {
                    next.destroy();
                    active--;
                    Promise.resolve().then(pump);
                }
            }
            next._cancelSwap = () => finish(false);
            next._loadListeners.push(() => finish(true));
            next._startLoading();
        }
    }

    function refreshImages() {
        const token = ++generation;
        pending.length = 0;
        for (const cache of [ImageManager._system, ImageManager._cache]) {
            for (const bitmap of Object.values(cache)) {
                if (!bitmap._normalUrl || bitmap.isError()) continue;
                bitmap.addLoadListener(() => {
                    if (token !== generation || cache !== ImageManager._system && cache !== ImageManager._cache) return;
                    pending.push(bitmap);
                    pump();
                });
            }
        }
    }

    // Tilemap.LayerはBitmapではなくHTMLImageElementの配列を保持する。
    const setTiles = Tilemap.Layer.prototype.setBitmaps;
    Tilemap.Layer.prototype.setBitmaps = function(bitmaps) {
        this._sourceBitmaps = bitmaps;
        this._tileRevision = tileRevision;
        setTiles.call(this, bitmaps);
    };
    const renderTiles = Tilemap.Layer.prototype.render;
    Tilemap.Layer.prototype.render = function(renderer) {
        if (this._sourceBitmaps && this._tileRevision !== tileRevision) {
            this.setBitmaps(this._sourceBitmaps);
        }
        return renderTiles.call(this, renderer);
    };

    // MZ uploads tiles directly to a 2x2 atlas, bypassing Bitmap.blt.
    const upload=Tilemap.Renderer.prototype.updateTextures;
    Tilemap.Renderer.prototype.updateTextures=function(renderer,images) {
        const gl=renderer.gl;
        const cap=Math.max(1,Math.min(Math.ceil(Graphics.renderScale),Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE)/2048)));
        const scales=this._internalTextures.map((texture,i)=>{
            const n=Math.min(cap,Math.max(1,...images.slice(i*4,i*4+4).map(im=>densities.get(im)||1)));
            if(texture.width!==2048*n)texture.resize(2048*n,2048*n);
            return n;
        });
        if(scales.every(s=>s===1)&&images.every(im=>(densities.get(im)||1)===1))return upload.call(this,renderer,images);
        const tile=document.createElement("canvas");
        const ctx=tile.getContext("2d");
        images.forEach((im,i)=>{
            const n=scales[i>>2],size=1024*n,d=densities.get(im)||1;
            tile.width=tile.height=size;
            if(im.width&&im.height)ctx.drawImage(im,0,0,im.width*n/d,im.height*n/d);
            renderer.texture.bind(this._internalTextures[i>>2],0);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,1);
            gl.texSubImage2D(gl.TEXTURE_2D,0,size*(i&1),size*((i>>1)&1),gl.RGBA,gl.UNSIGNED_BYTE,tile);
        });
        tile.width=tile.height=1;
    };

    for (const key of ["width", "height"]) {
        const descriptor = Object.getOwnPropertyDescriptor(Bitmap.prototype, key);
        const getSize = descriptor.get;
        descriptor.get = function() {
            return getSize.call(this) / (this._pixelDensity || 1);
        };
        Object.defineProperty(Bitmap.prototype, key, descriptor);
    }

    const createCanvas = Bitmap.prototype._createCanvas;
    Bitmap.prototype._createCanvas = function(width, height) {
        // _ensureCanvasとAPNGは実ピクセル寸法で呼ばれる。
        const scale = this._image ? 1 : Math.max(1,Math.ceil(Graphics.renderScale));
        this._pixelDensity = this._pixelDensity || scale;
        createCanvas.call(this, Math.floor(width) * scale, Math.floor(height) * scale);
        this._context.scale(this._pixelDensity, this._pixelDensity);
    };

    const ensureCanvas = Bitmap.prototype._ensureCanvas;
    Bitmap.prototype._ensureCanvas = function() {
        const previous = !this._canvas && this._baseTexture;
        if (!this._canvas && this._image && this._pixelDensity > 1) {
            this._createCanvas(this._image.width, this._image.height);
            this._context.drawImage(this._image, 0, 0, this.width, this.height);
        } else {
            ensureCanvas.call(this);
        }
        if (previous && previous !== this._baseTexture) {
            moveResource(previous, this._baseTexture);
            this._baseTexture.destroy();
            this._baseTexture = previous;
        }
    };

    // 手描き内容は勝手に消さず、全面を描き直すタイミングで新しい密度を使う。
    const clear = Bitmap.prototype.clear;
    Bitmap.prototype.clear = function() {
        if (this._canvas && !this._image && this._pixelDensity !== Math.ceil(Graphics.renderScale)) {
            this.resize(this.width, this.height);
        }
        clear.call(this);
    };

    Bitmap.prototype.resize = function(width, height) {
        const canvas = this.canvas;
        if (!this._image) this._pixelDensity = Math.max(1, Math.ceil(Graphics.renderScale));
        const scale = this._pixelDensity;
        canvas.width = Math.max(1, Math.floor(width || 0)) * scale;
        canvas.height = Math.max(1, Math.floor(height || 0)) * scale;
        this._context.scale(scale, scale);
        this.baseTexture.setRealSize(canvas.width, canvas.height, scale);
    };

    // drawImageの転送元とgetImageDataはコンテキストの拡大が効かない。
    const blt = Bitmap.prototype.blt;
    Bitmap.prototype.blt = function(source, sx, sy, sw, sh, dx, dy, dw, dh) {
        const scale = source._pixelDensity || 1;
        blt.call(this, source, sx * scale, sy * scale, sw * scale, sh * scale,
            dx, dy, dw || sw, dh || sh);
    };
    for (const method of ["getPixel", "getAlphaPixel"]) {
        const read = Bitmap.prototype[method];
        Bitmap.prototype[method] = function(x, y) {
            const scale = this._pixelDensity || 1;
            return read.call(this, x * scale, y * scale);
        };
    }
})();


