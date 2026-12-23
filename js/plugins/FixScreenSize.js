/*:
 * @target MZ
 * @plugindesc 画面のアスペクト比を保った自動拡縮と入力座標の補正を行います。
 * @author Shadowgenic & Google Gemini
 * 
 * @param InternalHeight
 * @text 内部描画の縦解像度
 * @type number
 * @min 0
 * @max 2160
 * @default 2160
 * @desc 0は表示領域の実ピクセルに自動追従（最大2160）。固定時は1080、1440、2160など。
 *
 * @help
 * 【使い方】プラグイン管理で有効化するだけで、画面をアスペクト比を維持して自動拡縮し、入力座標も補正します。
 * イベント座標は3840×2160、UIレイアウトは1920×1080のまま、img2x内の画像は縦横2倍の素材として扱います。
 * ゲーム画面をブラウザまたはウィンドウのサイズに合わせて拡大・縮小します。
 * 基準画面のアスペクト比を維持し、余った領域がある場合はゲームを中央に配置します。
 * 同時にマウスとタッチ入力の座標を実画面の倍率からゲーム座標へ補正します。

 *
 * 【使い方】
 * プラグイン管理画面で有効にしてください。画面サイズを変更すると次の描画更新で倍率が再計算されます。
 * 利用規約：無断で改変、再配布が可能。クレジット表記不要。
 */

(() => {
    'use strict';


    // イベントと画面設定は4K単位。既存UIはPIXIの論理座標で配置する。
    // 拡大はrenderer.resolutionのみで行い、入力・カード同期の座標系を維持。
    const layoutScale = 2;
    Scene_Boot.prototype.resizeScreen = function() {
        const config = $dataSystem.advanced;
        Graphics.resize(config.screenWidth / layoutScale, config.screenHeight / layoutScale);
        Graphics.defaultScale = this.screenScale();
        Graphics.boxWidth = config.uiAreaWidth / layoutScale - 8;
        Graphics.boxHeight = config.uiAreaHeight / layoutScale - 8;
        this.adjustWindow();
    };

    const picturePoint = Game_Interpreter.prototype.picturePoint;
    Game_Interpreter.prototype.picturePoint = function(params) {
        const point = picturePoint.call(this, params);
        point.x /= layoutScale;
        point.y /= layoutScale;
        return point;
    };

    const fixedHeight = Number(PluginManager.parameters("FixScreenSize").InternalHeight ?? 2160) || 0;
    const maxScale = 2;
    // 再描画されない文字や合成画像も、ウィンドウ拡大後に解像度を保つ。
    const cacheScale = fixedHeight ? Math.ceil(Math.min(maxScale, fixedHeight / 1080)) : maxScale;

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
            const pixels = fixedHeight || this._height * this._realScale * (window.devicePixelRatio || 1);
            const scale = Math.min(maxScale, Math.max(1, Math.round(pixels)) / 1080);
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

    // 原寸のAPNGだけは従来のデコーダに渡す。
    const load = Bitmap.load;
    Bitmap.load = function(url) {
        const path = url === "img/pictures/NEXT.png" ? url : url.replace(/^img\//, "img2x/");
        return load.call(this, path);
    };

    const onLoad = Bitmap.prototype._onLoad;
    Bitmap.prototype._onLoad = function() {
        this._pixelDensity = /^img2x\//i.test(this._url) ? 2 : 1;
        onLoad.call(this);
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
        const scale = this._image ? 1 : cacheScale;
        this._pixelDensity = this._pixelDensity || scale;
        createCanvas.call(this, Math.floor(width) * scale, Math.floor(height) * scale);
        this._context.scale(this._pixelDensity, this._pixelDensity);
    };

    const ensureCanvas = Bitmap.prototype._ensureCanvas;
    Bitmap.prototype._ensureCanvas = function() {
        if (!this._canvas && this._image && this._pixelDensity === 2) {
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
