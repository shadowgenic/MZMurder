/*:
 * @target MZ
 * @plugindesc FixScreenSize v1.1 画面と高解像度画像の補正
 * @author Shadowgenic & Google Gemini / RPG Editor EX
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
 * 画面サイズは内部解像度、UIエリアは論理画面と初期ウィンドウの基準です。
 * imgHiDPI → img2x → img の順にPNGを選び、通常画像との寸法比を使います。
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


    // ウィンドウの手動変更ではイベント座標や描画密度を変えない。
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

    // MZ標準の_updateCanvasはresize後に描画バッファを論理サイズに戻す。
    // CSSと入力は従来の倍率を使い、バッファの寸法だけをPIXIに任せる。
    Graphics._updateCanvas = function() {
        const renderer = this._app && this._app.renderer;
        if (renderer && this._height && this._width) {
            const scale = Graphics.eventScale;
            if (renderer.resolution !== scale || renderer.screen.width !== this._width ||
                renderer.screen.height !== this._height) {
                renderer.resolution = scale;
                renderer.resize(this._width, this._height);
            }
            PIXI.settings.FILTER_RESOLUTION = scale;
        }
        this._canvas.style.zIndex = 1;
        this._centerElement(this._canvas);
        this._canvas.style.width = this._width * this._realScale + 'px';
        this._canvas.style.height = this._height * this._realScale + 'px';
    };

    // 画像と動的Bitmapの双方で、PIXIのフレーム指定を論理座標に統一。
    const createTexture = Bitmap.prototype._createBaseTexture;
    Bitmap.prototype._createBaseTexture = function(source) {
        createTexture.call(this, source);
        const density = this._pixelDensity || 1;
        this._baseTexture.setRealSize(source.width, source.height, density);
    };

    // ImageManagerのキャッシュキーは通常のimgのまま。欠けた画像だけ次の候補を試す。
    Bitmap.imageFolders = Object.freeze(["imgHiDPI", "img2x", "img"]);
    const startLoading = Bitmap.prototype._startLoading;
    const onError = Bitmap.prototype._onError;
    function loadCandidate(bitmap, index) {
        bitmap._folderIndex = index;
        const folder = Bitmap.imageFolders[index];
        bitmap._url = folder + bitmap._normalUrl.slice(3);
        bitmap._pixelDensity = folder==="img" ? 1 : folder==="img2x" ? 2 : density;
        if (local && folder!=="img" && !fs.existsSync(path.join(root,decodeURIComponent(bitmap._url)+(Utils.hasEncryptedImages()?"_":"")))) {
            return loadCandidate(bitmap,index+1);
        }
        startLoading.call(bitmap);
    }

    Bitmap.prototype._startLoading = function() {
        if (!this._normalUrl && /^img\/.*\.png$/i.test(this._url)) {
            this._normalUrl = this._url;
        }
        if (this._normalUrl) {
            loadCandidate(this, 0);
        } else {
            this._pixelDensity = /^(img2x|imgHiDPI)\//.test(this._url) ? 2 : 1;
            startLoading.call(this);
        }
    };

    Bitmap.prototype._onError = function() {
        const next = this._folderIndex + 1;
        if (this._normalUrl && next < Bitmap.imageFolders.length) {
            loadCandidate(this, next);
        } else {
            onError.call(this);
        }
    };

    const loaded = Bitmap.prototype._onLoad;
    const densities = new WeakMap();
    Bitmap.prototype._onLoad = function() {
        const source = this._image;
        const finish = () => {
            if (source !== this._image) return;
            densities.set(source,this._pixelDensity || 1);
            loaded.call(this);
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
            let fd;
            try {
                fd=fs.openSync(path.join(root,decodeURIComponent(this._normalUrl)),"r");
                const header=Buffer.alloc(24);
                if(fs.readSync(fd,header,0,24,0)===24 && header.toString("ascii",1,4)==="PNG")
                    return measure(header.readUInt32BE(16),header.readUInt32BE(20));
            } catch(e) { if(e.code!=="ENOENT") console.warn(e); }
            finally { if(fd!==undefined) fs.closeSync(fd); }
            return finish();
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
    // MZ uploads tiles directly to a 2x2 atlas, bypassing Bitmap.blt.
    const upload=Tilemap.Renderer.prototype.updateTextures;
    Tilemap.Renderer.prototype.updateTextures=function(renderer,images) {
        const gl=renderer.gl;
        const cap=Math.max(1,Math.min(Math.ceil(Graphics.eventScale),Math.floor(gl.getParameter(gl.MAX_TEXTURE_SIZE)/2048)));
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
        const scale = this._image ? 1 : Math.max(1,Math.ceil(Graphics.eventScale));
        this._pixelDensity = this._pixelDensity || scale;
        createCanvas.call(this, Math.floor(width) * scale, Math.floor(height) * scale);
        this._context.scale(this._pixelDensity, this._pixelDensity);
    };

    const ensureCanvas = Bitmap.prototype._ensureCanvas;
    Bitmap.prototype._ensureCanvas = function() {
        if (!this._canvas && this._image && this._pixelDensity > 1) {
            this._createCanvas(this._image.width, this._image.height);
            this._context.drawImage(this._image, 0, 0, this.width, this.height);
        } else {
            ensureCanvas.call(this);
        }
    };

    Bitmap.prototype.resize = function(width, height) {
        const canvas = this.canvas;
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


