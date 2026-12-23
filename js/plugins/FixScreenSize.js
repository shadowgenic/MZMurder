/*:
 * @target MZ
 * @plugindesc 画面のアスペクト比を保った自動拡縮と入力座標の補正を行います。
 * @author Shadowgenic & Google Gemini
 * 
 * @param HiDPIScale
 * @text imgHiDPIの画像倍率
 * @type number
 * @min 1
 * @default 2
 * @desc 通常画像に対する縦横の倍率を1以上の整数で指定します。例：通常の32×32が96×96なら3。img2xは常に2倍です。
 *
 * @help
 * 「画面の幅・高さ」は内部描画とイベント座標のサイズです。
 * 「UIエリアの幅・高さ」はNW.jsの起動時のウィンドウ内寸です。
 * 座標倍率は画面の高さ÷UIエリアの高さです。
 * ウィンドウのリサイズ時は縦横比を保って表示のみ拡縮します。
 * img2x、imgHiDPI、imgの順で検索します。img2xは2倍固定です。
 * imgHiDPIの全画像に同じ倍率を適用します。切り出しは通常画像の座標で指定します。
 * 利用規約：無断で改変、再配布が可能。クレジット表記不要。
 */

(() => {
    'use strict';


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
        const dx = config.uiAreaWidth - window.innerWidth;
        const dy = config.uiAreaHeight - window.innerHeight;
        window.moveBy(-dx / 2, -dy / 2);
        window.resizeBy(dx, dy);
    };

    const picturePoint = Game_Interpreter.prototype.picturePoint;
    Game_Interpreter.prototype.picturePoint = function(params) {
        const point = picturePoint.call(this, params);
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
    Bitmap.imageFolders = Object.freeze(["img2x", "imgHiDPI", "img"]);
    const hiDpiScale = Number(PluginManager.parameters("FixScreenSize").HiDPIScale);
    function imageDensity(url) {
        if (url.startsWith("img2x/")) return 2;
        if (url.startsWith("imgHiDPI/")) {
            return Number.isSafeInteger(hiDpiScale) && hiDpiScale > 0 ? hiDpiScale : 2;
        }
        return 1;
    }

    const startLoading = Bitmap.prototype._startLoading;
    const onError = Bitmap.prototype._onError;
    function loadCandidate(bitmap, index) {
        bitmap._folderIndex = index;
        const folder = Bitmap.imageFolders[index];
        bitmap._url = folder + bitmap._normalUrl.slice(3);
        bitmap._pixelDensity = imageDensity(bitmap._url);
        startLoading.call(bitmap);
    }

    Bitmap.prototype._startLoading = function() {
        if (!this._normalUrl && /^img\//.test(this._url)) {
            this._normalUrl = this._url;
        }
        if (this._normalUrl) {
            loadCandidate(this, 0);
        } else {
            this._pixelDensity = imageDensity(this._url);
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
        const scale = this._image ? 1 : Math.ceil(Graphics.eventScale);
        this._pixelDensity = this._pixelDensity || scale;
        createCanvas.call(this, Math.floor(width) * scale, Math.floor(height) * scale);
        this._context.scale(this._pixelDensity, this._pixelDensity);
    };

    const ensureCanvas = Bitmap.prototype._ensureCanvas;
    Bitmap.prototype._ensureCanvas = function() {
        if (!this._canvas && this._image && this._pixelDensity !== 1) {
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
