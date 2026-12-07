import * as THREE from 'three/webgpu';
function makeCanvasTexture(width, height, drawFn, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        drawFn(ctx, width, height);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (srgb)
        tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
}
/**
 * Red-and-white diagonal striped crossing barrier arm texture (核心视觉符号: 红白栏杆)
 * Drawn along the V (vertical/cylinder-length) axis so rings wrap cleanly around the pole.
 */
export function createRedWhiteStripeTexture(repeatY = 9) {
    return makeCanvasTexture(128, 256, (ctx, w, h) => {
        ctx.fillStyle = '#fffaf2';
        ctx.fillRect(0, 0, w, h);
        // Diagonal red band wrapping seamlessly around cylinder U -> V
        ctx.fillStyle = '#e53535';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, h * 0.22);
        ctx.lineTo(w, h * 0.72);
        ctx.lineTo(0, h * 0.5);
        ctx.closePath();
        ctx.fill();
        // Only fill top wrap sliver
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, h * 0.22);
        ctx.closePath();
        ctx.fillStyle = '#fffaf2';
        ctx.fill();
        // Crisp anime ink seam lines
        ctx.strokeStyle = '#1b263d';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, h * 0.22);
        ctx.moveTo(0, h * 0.5);
        ctx.lineTo(w, h * 0.72);
        ctx.stroke();
    }, { repeatX: 1, repeatY });
}
/**
 * Yellow-and-black Japanese crossing mast & X-crossbuck stripe texture
 */
export function createYellowBlackStripeTexture(repeatY = 6) {
    return makeCanvasTexture(128, 128, (ctx, w, h) => {
        ctx.fillStyle = '#ffd026';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#1c2436';
        ctx.fillRect(0, 0, w, h * 0.48);
    }, { repeatX: 1, repeatY });
}
/**
 * Stylized anime asphalt texture for Route 134 (2-lane coastal highway)
 */
export function createRoute134AsphaltTexture() {
    return makeCanvasTexture(512, 512, (ctx, w, h) => {
        // Sun-bleached anime blue-grey coastal asphalt
        ctx.fillStyle = '#5a6678';
        ctx.fillRect(0, 0, w, h);
        // Subtle hand-painted anime brush grain
        for (let i = 0; i < 650; i++) {
            const x = (i * 73) % w;
            const y = (i * 139) % h;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(25,35,55,0.06)';
            ctx.fillRect(x, y, 8 + (i % 14), 3);
        }
        // Solid white shoulder lines (top & bottom edges of road)
        ctx.fillStyle = '#f5f8fc';
        ctx.fillRect(0, 26, w, 12);
        ctx.fillRect(0, h - 38, w, 12);
        // Orange-yellow Japanese no-passing center line (国道134号 iconic orange center line)
        ctx.fillStyle = '#f29e2e';
        ctx.fillRect(0, h * 0.5 - 7, w, 14);
    }, { repeatX: 16, repeatY: 1 });
}
/**
 * Stylized anime hill road asphalt with white side lines & "止まれ" / stop line near crossing
 */
export function createHillRoadTexture() {
    return makeCanvasTexture(512, 1024, (ctx, w, h) => {
        ctx.fillStyle = '#626f82';
        ctx.fillRect(0, 0, w, h);
        // Subtle sun-warmed anime asphalt streaks
        for (let i = 0; i < 500; i++) {
            const x = (i * 97) % w;
            const y = (i * 193) % h;
            ctx.fillStyle = i % 3 === 0 ? 'rgba(255,250,240,0.05)' : 'rgba(22,32,52,0.055)';
            ctx.fillRect(x, y, 4, 18 + (i % 24));
        }
        // Crisp white edge lines
        ctx.fillStyle = '#f8fbff';
        ctx.fillRect(28, 0, 14, h);
        ctx.fillRect(w - 42, 0, 14, h);
        // Dashed center guide
        ctx.fillStyle = 'rgba(248,251,255,0.75)';
        for (let y = 120; y < h; y += 96) {
            ctx.fillRect(w * 0.5 - 5, y, 10, 44);
        }
        // Stop line near the level crossing
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(36, 66, w - 72, 22);
        // Japanese road marking "止まれ" near crossing
        ctx.save();
        ctx.translate(w * 0.3, 168);
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = '900 44px "Hiragino Sans", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('止まれ', 0, 0);
        ctx.restore();
    }, { repeatX: 1, repeatY: 1 });
}
/**
 * Japanese concrete retaining wall / stone masonry block wall (ブロック塀)
 */
export function createRetainingWallTexture(repeatX = 8, repeatY = 2) {
    return makeCanvasTexture(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#d6d4cc';
        ctx.fillRect(0, 0, w, h);
        const rows = 4;
        const cols = 4;
        const rw = w / cols;
        const rh = h / rows;
        for (let r = 0; r < rows; r++) {
            const offset = (r % 2) * (rw * 0.5);
            for (let c = -1; c <= cols; c++) {
                const x = c * rw + offset;
                const y = r * rh;
                const shade = ((r * 7 + c * 13) % 5) * 4 - 8;
                ctx.fillStyle = `rgb(${214 + shade}, ${212 + shade}, ${204 + shade})`;
                ctx.fillRect(x + 2, y + 2, rw - 4, rh - 4);
                ctx.strokeStyle = '#6c7688';
                ctx.lineWidth = 3;
                ctx.strokeRect(x + 1.5, y + 1.5, rw - 3, rh - 3);
            }
        }
        // Subtle weathering tint near bottom
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, 'rgba(255,255,255,0.08)');
        grad.addColorStop(0.75, 'rgba(70,85,100,0.04)');
        grad.addColorStop(1, 'rgba(62,82,72,0.22)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
    }, { repeatX, repeatY });
}
/**
 * Enoden 300-Series Destination Rollsign Texture ("鎌倉" / "藤沢" + "305")
 */
export function createEnodenSignTexture(text = '鎌倉', bg = '#182438', fg = '#fffef2') {
    return makeCanvasTexture(256, 128, (ctx, w, h) => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#d9b54a';
        ctx.lineWidth = 8;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.fillStyle = fg;
        ctx.font = '900 72px "Hiragino Sans", "Noto Sans CJK JP", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, w / 2, h / 2 + 4);
    });
}
/**
 * Japanese Blue Coastal Highway Sign ("国道 134 · 江の島 / 鎌倉")
 */
export function createRoute134SignTexture() {
    return makeCanvasTexture(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#0f66c4';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 10;
        ctx.strokeRect(10, 10, w - 20, h - 20);
        // Route 134 shield
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 44px "Hiragino Sans", sans-serif';
        ctx.fillText('← 鎌倉 Kamakura', 32, 86);
        ctx.fillText('江の島 Enoshima →', 110, 178);
        // Mini blue route badge
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(30, 134, 62, 62, 12);
        ctx.fill();
        ctx.fillStyle = '#0f66c4';
        ctx.font = '900 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('134', 61, 174);
    });
}
/**
 * Japanese Red Triangle Stop Sign ("止まれ")
 */
export function createStopSignTexture() {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.beginPath();
        ctx.moveTo(16, 20);
        ctx.lineTo(w - 16, 20);
        ctx.lineTo(w / 2, h - 18);
        ctx.closePath();
        ctx.fillStyle = '#d92b2b';
        ctx.fill();
        ctx.lineWidth = 14;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 50px "Hiragino Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('止まれ', w / 2, 105);
        ctx.font = '800 24px sans-serif';
        ctx.fillText('STOP', w / 2, 148);
    });
}
/**
 * Japanese Kawara Roof Tile Texture (瓦屋根) for anime coastal houses
 */
export function createKawaraRoofTexture(baseHex = '#364d6e', highlightHex = '#4f6d96') {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, w, h);
        const rows = 8;
        const cols = 8;
        const rh = h / rows;
        const cw = w / cols;
        for (let r = 0; r < rows; r++) {
            const y = r * rh;
            ctx.fillStyle = 'rgba(15, 24, 42, 0.34)';
            ctx.fillRect(0, y + rh - 5, w, 5);
            for (let c = 0; c < cols; c++) {
                const x = c * cw;
                ctx.fillStyle = highlightHex;
                ctx.fillRect(x + 4, y + 3, cw * 0.42, rh - 9);
                ctx.fillStyle = 'rgba(15, 24, 42, 0.25)';
                ctx.fillRect(x, y, 2, rh);
            }
        }
    }, { repeatX: 3, repeatY: 2 });
}
/**
 * Japanese Coastal House Siding / Clapboard & Stucco Wall Texture
 */
export function createJapaneseWallTexture(wallHex = '#f7f1e3', trimHex = '#d9d0be') {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        ctx.fillStyle = wallHex;
        ctx.fillRect(0, 0, w, h);
        // Subtle horizontal Japanese coastal siding planks (下見板張り)
        const planks = 12;
        const ph = h / planks;
        for (let i = 0; i < planks; i++) {
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(30,45,70,0.03)';
            ctx.fillRect(0, i * ph, w, ph);
            ctx.fillStyle = trimHex;
            ctx.fillRect(0, i * ph + ph - 2, w, 2);
        }
        // Subtle lower foundation concrete band
        ctx.fillStyle = '#c5ccd4';
        ctx.fillRect(0, h - 26, w, 26);
        ctx.fillStyle = '#5d6b7d';
        ctx.fillRect(0, h - 28, w, 3);
    }, { repeatX: 2, repeatY: 1 });
}
/**
 * Official Enoden Green & Cream Station Signboard Texture (e.g. "鎌倉 EN15", "七里ヶ浜 EN09")
 */
export function createStationSignTexture(jpName, enName, code, prevName = '', nextName = '') {
    return makeCanvasTexture(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#fffef6';
        ctx.fillRect(0, 0, w, h);
        // Enoden signature forest-green top & bottom bars + gold pinstripe
        ctx.fillStyle = '#1c6b43';
        ctx.fillRect(0, 0, w, 42);
        ctx.fillRect(0, h - 38, w, 38);
        ctx.fillStyle = '#f2c138';
        ctx.fillRect(0, 42, w, 7);
        ctx.fillRect(0, h - 45, w, 7);
        // Station Code Badge (ENxx)
        ctx.fillStyle = '#1c6b43';
        ctx.beginPath();
        ctx.roundRect(22, 62, 92, 46, 10);
        ctx.fill();
        ctx.fillStyle = '#fffef5';
        ctx.font = '900 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(code, 68, 95);
        // Main Japanese Station Name
        ctx.fillStyle = '#172238';
        ctx.font = '900 58px "Hiragino Sans", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(jpName, w * 0.56, 126);
        // Romanized subtitle
        ctx.fillStyle = '#3a506b';
        ctx.font = '700 24px sans-serif';
        ctx.fillText(enName, w * 0.56, 168);
        // Neighbor stations along bottom bar
        ctx.fillStyle = '#fffef5';
        ctx.font = '700 20px "Hiragino Sans", sans-serif';
        if (prevName) {
            ctx.textAlign = 'left';
            ctx.fillText(`← ${prevName}`, 18, h - 12);
        }
        if (nextName) {
            ctx.textAlign = 'right';
            ctx.fillText(`${nextName} →`, w - 18, h - 12);
        }
    });
}
/**
 * Retro Japanese Coastal Shop Signboard Texture (for Koshigoe & Enoshima Nakamise-dori)
 */
export function createShopBannerTexture(title, subtitle = '', bg = '#1e5c8a', fg = '#fffef5') {
    return makeCanvasTexture(256, 128, (ctx, w, h) => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = fg;
        ctx.lineWidth = 6;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = fg;
        ctx.font = '900 44px "Hiragino Sans", "PingFang SC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, w / 2, subtitle ? 64 : 78);
        if (subtitle) {
            ctx.font = '700 20px "Hiragino Sans", sans-serif';
            ctx.fillText(subtitle, w / 2, 102);
        }
    });
}
