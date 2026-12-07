import * as THREE from 'three/webgpu';
function makeCanvasTexture(width, height, drawFn, repeatX = 1, repeatY = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Failed to acquire 2D canvas context for procedural texture');
    }
    drawFn(ctx, width, height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
}
// Deterministic pseudo-random generator for reproducible poster walls
function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
/**
 * High-density Shimokitazawa Indie Band Poster Wall Atlas (35+ overlapping flyers per tile)
 */
export function createPosterWallTexture(seed = 42) {
    return makeCanvasTexture(1024, 1024, (ctx, w, h) => {
        const rand = mulberry32(seed);
        // Concrete wall base
        ctx.fillStyle = '#333444';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 600; i++) {
            ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
            ctx.fillRect(rand() * w, rand() * h, 6 + rand() * 24, 4 + rand() * 14);
        }
        const palettes = [
            ['#ff4d79', '#fff4f7', '#1a1529'],
            ['#ffd43b', '#1a1a2e', '#ff5733'],
            ['#38d9a9', '#0f172a', '#fffbe6'],
            ['#4dabf7', '#ffffff', '#191c36'],
            ['#ff922b', '#1e1b2e', '#fff3bf'],
            ['#b197fc', '#161126', '#f8f0fc'],
            ['#f03e3e', '#fff5f5', '#18181b'],
            ['#f8f9fa', '#161622', '#ff2a6d'],
        ];
        const fallbackPalette = ['#ff4d79', '#fff4f7', '#1a1529'];
        const bandNames = [
            'STARRY NIGHT', '下北沢ROCK', 'MANGO BOX', 'FUZZ GIRL', 'B1F NOISE',
            'KESSOKU LIVE', 'OVERDRIVE', 'MIDNIGHT AMP', 'SHIMO-KITA', 'PUNK TEA',
            'PINK STRAT', 'BASEMENT 99', 'NEON CHORD', 'ACID MELON', 'ECHO CAT',
            '青春ROCK!', '爆音少女', '地下室LIVE', 'DISTORTION', 'TELECASTER',
        ];
        // Draw 44 layered indie posters with anime ink outlines, graphic shapes & tape
        for (let i = 0; i < 44; i++) {
            const pw = 118 + rand() * 96;
            const ph = 152 + rand() * 110;
            const px = (i % 7) * 142 + (rand() - 0.5) * 60;
            const py = Math.floor(i / 7) * 158 + (rand() - 0.5) * 55;
            const rot = (rand() - 0.5) * 0.24;
            const pal = palettes[Math.floor(rand() * palettes.length)] ?? fallbackPalette;
            const title = bandNames[Math.floor(rand() * bandNames.length)] ?? 'STARRY NIGHT';
            ctx.save();
            ctx.translate(px + pw * 0.5, py + ph * 0.5);
            ctx.rotate(rot);
            // Drop shadow
            ctx.fillStyle = 'rgba(10, 8, 22, 0.45)';
            ctx.fillRect(-pw * 0.5 + 5, -ph * 0.5 + 5, pw, ph);
            // Poster paper & crisp black border
            ctx.fillStyle = pal[0];
            ctx.fillRect(-pw * 0.5, -ph * 0.5, pw, ph);
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#151224';
            ctx.strokeRect(-pw * 0.5, -ph * 0.5, pw, ph);
            // Graphic motif inside poster
            const style = i % 4;
            if (style === 0) {
                // Diagonal lightning band
                ctx.fillStyle = pal[2];
                ctx.beginPath();
                ctx.moveTo(-pw * 0.5, -ph * 0.1);
                ctx.lineTo(pw * 0.5, -ph * 0.35);
                ctx.lineTo(pw * 0.5, ph * 0.15);
                ctx.lineTo(-pw * 0.5, ph * 0.32);
                ctx.closePath();
                ctx.fill();
            }
            else if (style === 1) {
                // Bold sunburst circle
                ctx.fillStyle = pal[1];
                ctx.beginPath();
                ctx.arc(0, -ph * 0.05, pw * 0.32, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
            else if (style === 2) {
                // Checkered punk footer
                ctx.fillStyle = pal[2];
                const sq = 16;
                for (let r = 0; r < 2; r++) {
                    for (let c = 0; c < Math.floor(pw / sq); c++) {
                        if ((r + c) % 2 === 0) {
                            ctx.fillRect(-pw * 0.5 + c * sq, ph * 0.5 - (r + 1) * sq, sq, sq);
                        }
                    }
                }
            }
            else {
                // Starburst badge
                ctx.fillStyle = pal[2];
                ctx.fillRect(-pw * 0.42, -ph * 0.25, pw * 0.84, ph * 0.42);
            }
            // Bold poster typography
            ctx.fillStyle = pal[1];
            ctx.font = '900 20px "Hiragino Sans", "Arial Black", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(title, 0, -ph * 0.28, pw - 14);
            ctx.fillStyle = style === 3 ? pal[0] : pal[2];
            ctx.font = '700 13px monospace';
            ctx.fillText('LIVE @ SHELTER B1F', 0, ph * 0.24, pw - 14);
            ctx.fillText('OPEN 18:30 / ¥2000', 0, ph * 0.38, pw - 14);
            // Masking tape strips on corners
            ctx.fillStyle = 'rgba(255, 245, 210, 0.72)';
            ctx.fillRect(-pw * 0.48, -ph * 0.54, 28, 12);
            ctx.fillRect(pw * 0.22, -ph * 0.54, 28, 12);
            ctx.restore();
        }
        // Extra round indie band stickers overlapping posters
        for (let s = 0; s < 22; s++) {
            const sx = rand() * w;
            const sy = rand() * h;
            const sr = 16 + rand() * 18;
            const pal = palettes[s % palettes.length] ?? fallbackPalette;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.fillStyle = pal[0];
            ctx.beginPath();
            ctx.arc(0, 0, sr, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = '#ffffff';
            ctx.stroke();
            ctx.fillStyle = '#151224';
            ctx.font = '900 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('ROCK', 0, 4);
            ctx.restore();
        }
    });
}
/**
 * Fruit-patterned "完熟マンゴー / RIPE MANGO" cardboard box texture (Safe Homage!)
 */
export function createMangoBoxTexture() {
    return makeCanvasTexture(512, 512, (ctx, w, h) => {
        // Warm kraft cardboard base
        ctx.fillStyle = '#cfa06b';
        ctx.fillRect(0, 0, w, h);
        // Subtle corrugated horizontal ribbing
        ctx.fillStyle = 'rgba(120, 74, 34, 0.10)';
        for (let y = 0; y < h; y += 8) {
            ctx.fillRect(0, y, w, 3);
        }
        // Thick anime cardboard border frame
        ctx.strokeStyle = '#5c3317';
        ctx.lineWidth = 10;
        ctx.strokeRect(20, 20, w - 40, h - 40);
        // Red-orange fruit crate top banner
        ctx.fillStyle = '#d9480f';
        ctx.fillRect(36, 40, w - 72, 82);
        ctx.fillStyle = '#fff9db';
        ctx.font = '900 50px "Hiragino Sans", "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('完熟マンゴー', w / 2, 98);
        // Stylized anime mango illustration in center
        ctx.save();
        ctx.translate(w / 2, 265);
        // Green leaves
        ctx.fillStyle = '#2b8a3e';
        ctx.strokeStyle = '#1b1a24';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.ellipse(-45, -75, 42, 18, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(25, -82, 34, 15, 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Juicy mango body
        const grad = ctx.createLinearGradient(-70, -60, 70, 70);
        grad.addColorStop(0, '#ff6b35');
        grad.addColorStop(0.5, '#ff9f1c');
        grad.addColorStop(1, '#ffd43b');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, 86, 68, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Anime glossy highlight on mango
        ctx.fillStyle = 'rgba(255, 255, 240, 0.65)';
        ctx.beginPath();
        ctx.ellipse(-28, -22, 24, 10, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Subtitle & crate stamps
        ctx.fillStyle = '#4a2511';
        ctx.font = '900 34px "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('RIPE MANGO · 2kg', w / 2, 392);
        ctx.fillStyle = '#2b8a3e';
        ctx.font = '800 22px sans-serif';
        ctx.fillText('太陽の恵み · 取扱注意', w / 2, 434);
        // Packing tape strip across top seam
        ctx.fillStyle = 'rgba(235, 210, 165, 0.55)';
        ctx.fillRect(0, 0, w, 26);
    });
}
/**
 * Iconic SHELTER Underground Livehouse Signboard Texture
 */
export function createShelterSignTexture() {
    return makeCanvasTexture(512, 256, (ctx, w, h) => {
        ctx.fillStyle = '#12111c';
        ctx.fillRect(0, 0, w, h);
        // Bold crimson red frame
        ctx.fillStyle = '#e0243c';
        ctx.fillRect(14, 14, w - 28, h - 28);
        ctx.fillStyle = '#12111c';
        ctx.fillRect(28, 28, w - 56, h - 56);
        // White high-contrast stencil text
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 88px "Arial Black", Impact, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SHELTER', w / 2, 134);
        // Sub-banner
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(46, 156, w - 92, 48);
        ctx.fillStyle = '#12111c';
        ctx.font = '900 30px "Hiragino Sans", sans-serif';
        ctx.fillText('LIVE HOUSE  B1F  ▼', w / 2, 191);
    });
}
/**
 * Iconic Black & White Checkered / Tiled SHELTER Stage Wall
 */
export function createCheckeredStageWallTexture() {
    return makeCanvasTexture(512, 512, (ctx, w, h) => {
        const cols = 8;
        const rows = 8;
        const cw = w / cols;
        const ch = h / rows;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                ctx.fillStyle = (r + c) % 2 === 0 ? '#1b1a26' : '#e6e4ee';
                ctx.fillRect(c * cw, r * ch, cw, ch);
            }
        }
        // Subtle dark grout lines & grime vignette
        ctx.strokeStyle = 'rgba(10, 8, 20, 0.45)';
        ctx.lineWidth = 3;
        for (let i = 0; i <= cols; i++) {
            ctx.beginPath();
            ctx.moveTo(i * cw, 0);
            ctx.lineTo(i * cw, h);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, i * ch);
            ctx.lineTo(w, i * ch);
            ctx.stroke();
        }
    }, 3, 2);
}
/**
 * Japanese Vending Machine Illuminated Front Texture
 */
export function createVendingFrontTexture() {
    return makeCanvasTexture(512, 1024, (ctx, w, h) => {
        // Classic white & sky-blue Japanese vending machine body
        ctx.fillStyle = '#f1f5fb';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#1c7ed6';
        ctx.fillRect(0, 0, w, 92);
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 44px "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SHIMO DRINK', w / 2, 62);
        // Illuminated drink display glass window
        ctx.fillStyle = '#dbeeff';
        ctx.fillRect(28, 114, w - 56, 440);
        ctx.strokeStyle = '#182035';
        ctx.lineWidth = 8;
        ctx.strokeRect(28, 114, w - 56, 440);
        const canColors = [
            '#339af0', '#51cf66', '#ff6b6b', '#fcc419', '#845ef7',
            '#20c997', '#ff922b', '#e64980', '#495057',
        ];
        for (let row = 0; row < 3; row++) {
            const sy = 148 + row * 140;
            // Shelf bar
            ctx.fillStyle = '#adb5bd';
            ctx.fillRect(36, sy + 94, w - 72, 10);
            // Price & cold/hot button strip
            ctx.fillStyle = row === 2 ? '#fa5252' : '#228be6';
            ctx.fillRect(36, sy + 104, w - 72, 22);
            for (let col = 0; col < 6; col++) {
                const cx = 56 + col * 68;
                ctx.fillStyle = canColors[(row * 6 + col) % canColors.length] ?? '#339af0';
                ctx.fillRect(cx, sy + 16, 46, 76);
                ctx.strokeStyle = '#151828';
                ctx.lineWidth = 3;
                ctx.strokeRect(cx, sy + 16, 46, 76);
                // White label band
                ctx.fillStyle = 'rgba(255,255,255,0.85)';
                ctx.fillRect(cx + 4, sy + 36, 38, 18);
            }
        }
        // Middle control panel (coin slot + bill validator + glow display)
        ctx.fillStyle = '#252b3d';
        ctx.fillRect(28, 584, w - 56, 130);
        ctx.fillStyle = '#51cf66';
        ctx.fillRect(56, 616, 110, 44);
        ctx.fillStyle = '#121622';
        ctx.font = '900 28px monospace';
        ctx.fillText('¥130', 111, 648);
        // Pickup flap at bottom
        ctx.fillStyle = '#1b2030';
        ctx.fillRect(46, 760, w - 92, 180);
        ctx.strokeStyle = '#868e96';
        ctx.lineWidth = 6;
        ctx.strokeRect(46, 760, w - 92, 180);
        ctx.fillStyle = '#ced4da';
        ctx.font = '800 26px sans-serif';
        ctx.fillText('とりだし口 PUSH', w / 2, 862);
    });
}
/**
 * Sticker-Bombed & Graffiti Side Panel for Vending Machine / Utility Pole (Safe Homage!)
 */
export function createStickerGraffitiTexture() {
    return makeCanvasTexture(512, 1024, (ctx, w, h) => {
        const rand = mulberry32(777);
        ctx.fillStyle = '#e7edf5';
        ctx.fillRect(0, 0, w, h);
        // Spray-paint neon doodle streaks
        ctx.strokeStyle = 'rgba(255, 77, 136, 0.72)';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(40, 220);
        ctx.bezierCurveTo(180, 140, 260, 360, 460, 280);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(42, 200, 240, 0.75)';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(60, 680);
        ctx.bezierCurveTo(220, 600, 310, 780, 450, 650);
        ctx.stroke();
        // 36 indie band stickers & hand-drawn star doodles
        const colors = ['#ff4d79', '#ffd43b', '#38d9a9', '#4dabf7', '#ff922b', '#b197fc', '#1a1a2e'];
        const labels = ['ROCK!', 'B1F', 'FUZZ', 'STAR', 'CAT', 'MANGO', 'LIVE', 'SHIMO'];
        for (let i = 0; i < 36; i++) {
            const sx = 50 + rand() * (w - 100);
            const sy = 60 + rand() * (h - 120);
            const rot = (rand() - 0.5) * 0.7;
            const stickerColor = colors[i % colors.length] ?? '#ff4d79';
            const label = labels[i % labels.length] ?? 'ROCK!';
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(rot);
            ctx.fillStyle = stickerColor;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 5;
            if (i % 2 === 0) {
                ctx.fillRect(-52, -26, 104, 52);
                ctx.strokeRect(-52, -26, 104, 52);
            }
            else {
                ctx.beginPath();
                ctx.arc(0, 0, 38, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
            ctx.fillStyle = stickerColor === '#1a1a2e' ? '#ffd43b' : '#151224';
            ctx.font = '900 22px "Arial Black", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(label, 0, 8);
            ctx.restore();
        }
    });
}
/**
 * Shop Signboard Factory (Vintage Shop / Music Shop / Chalkboard)
 */
export function createSignboardTexture({ bg = '#241b35', border = '#ffd43b', title = 'SHIMO-KITA', subtitle = 'VINTAGE', titleColor = '#ffffff', subColor = '#ffd43b', } = {}) {
    return makeCanvasTexture(512, 192, (ctx, w, h) => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = border;
        ctx.lineWidth = 10;
        ctx.strokeRect(10, 10, w - 20, h - 20);
        ctx.fillStyle = titleColor;
        ctx.font = '900 54px "Hiragino Sans", "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, w / 2, 92, w - 44);
        ctx.fillStyle = subColor;
        ctx.font = '800 32px "Hiragino Sans", sans-serif';
        ctx.fillText(subtitle, w / 2, 148, w - 44);
    });
}
/**
 * Shimokitazawa Evening Asphalt Street Texture
 */
export function createAsphaltTexture() {
    return makeCanvasTexture(512, 512, (ctx, w, h) => {
        const rand = mulberry32(101);
        ctx.fillStyle = '#2d2f42';
        ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 1800; i++) {
            ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(10,10,20,0.09)';
            ctx.fillRect(rand() * w, rand() * h, 3 + rand() * 5, 3 + rand() * 5);
        }
        // Crisp Japanese pedestrian alley white shoulder lines
        ctx.fillStyle = 'rgba(240, 244, 255, 0.85)';
        ctx.fillRect(0, 26, w, 16);
        ctx.fillRect(0, h - 42, w, 16);
        // Subtle puddle reflection highlights
        ctx.fillStyle = 'rgba(120, 165, 255, 0.08)';
        ctx.beginPath();
        ctx.ellipse(w * 0.35, h * 0.52, 84, 26, 0.1, 0, Math.PI * 2);
        ctx.fill();
    }, 4, 1);
}
/**
 * Japanese Tokyo Commercial Ceramic Tile Facade (SHELTER building upper stories)
 */
export function createTileFacadeTexture() {
    return makeCanvasTexture(512, 512, (ctx, w, h) => {
        const rand = mulberry32(303);
        ctx.fillStyle = '#ddd3c4';
        ctx.fillRect(0, 0, w, h);
        const cols = 8;
        const rows = 16;
        const tw = w / cols;
        const th = h / rows;
        for (let r = 0; r < rows; r++) {
            const offset = (r % 2) * (tw * 0.5);
            for (let c = -1; c <= cols; c++) {
                const shade = 212 + Math.floor((rand() - 0.5) * 26);
                ctx.fillStyle = `rgb(${shade}, ${shade - 10}, ${shade - 22})`;
                ctx.fillRect(c * tw + offset + 2, r * th + 2, tw - 4, th - 4);
            }
        }
        // Subtle rainwater weathering streaks from top
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, 'rgba(30, 26, 48, 0.22)');
        grad.addColorStop(0.35, 'rgba(30, 26, 48, 0.03)');
        grad.addColorStop(1, 'rgba(30, 26, 48, 0.14)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
    }, 2, 2);
}
/**
 * Retro Shimokitazawa Warm Brick Wall Texture (Vintage Clothing Shop)
 */
export function createBrickWallTexture() {
    return makeCanvasTexture(512, 512, (ctx, w, h) => {
        const rand = mulberry32(404);
        ctx.fillStyle = '#5c4648';
        ctx.fillRect(0, 0, w, h);
        const cols = 6;
        const rows = 12;
        const bw = w / cols;
        const bh = h / rows;
        const brickTones = ['#a84f47', '#96423c', '#b55b4e', '#873b38', '#ad5744'];
        for (let r = 0; r < rows; r++) {
            const offset = (r % 2) * (bw * 0.5);
            for (let c = -1; c <= cols; c++) {
                ctx.fillStyle = brickTones[Math.floor(rand() * brickTones.length)] ?? '#a84f47';
                ctx.fillRect(c * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
                // Subtle anime top edge highlight
                ctx.fillStyle = 'rgba(255, 225, 200, 0.14)';
                ctx.fillRect(c * bw + offset + 3, r * bh + 3, bw - 6, 4);
            }
        }
    }, 2, 2);
}
/**
 * Indie Music Shop Corrugated Teal Siding Texture
 */
export function createTealSidingTexture() {
    return makeCanvasTexture(512, 512, (ctx, w, h) => {
        ctx.fillStyle = '#255f6e';
        ctx.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 24) {
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(x, 0, 8, h);
            ctx.fillStyle = 'rgba(10, 14, 28, 0.22)';
            ctx.fillRect(x + 16, 0, 6, h);
        }
        // Horizontal trim seam
        ctx.fillStyle = '#183f4a';
        ctx.fillRect(0, h * 0.5, w, 10);
    }, 2, 2);
}
/**
 * Painted Anime Shop / Apartment Window Interior Texture
 * Adds warm depth (curtains, pendant lights, clothing silhouettes, vinyl shelves)
 */
export function createWindowInteriorTexture(variant = 'warm_cafe') {
    return makeCanvasTexture(256, 256, (ctx, w, h) => {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        if (variant === 'cool_studio') {
            grad.addColorStop(0, '#4f8fd6');
            grad.addColorStop(0.5, '#89d4ff');
            grad.addColorStop(1, '#31456e');
        }
        else if (variant === 'vintage_display') {
            grad.addColorStop(0, '#ffcf86');
            grad.addColorStop(0.65, '#f29f58');
            grad.addColorStop(1, '#6b3a2e');
        }
        else {
            grad.addColorStop(0, '#ffe8a3');
            grad.addColorStop(0.6, '#f7b267');
            grad.addColorStop(1, '#5c3844');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        // Hanging anime pendant light fixture
        ctx.strokeStyle = '#241c30';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 0);
        ctx.lineTo(w * 0.5, h * 0.28);
        ctx.stroke();
        ctx.fillStyle = '#fff9db';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.31, 20, 0, Math.PI * 2);
        ctx.fill();
        // Interior silhouettes (shelves / curtains / hanging coats)
        ctx.fillStyle = 'rgba(30, 22, 46, 0.42)';
        if (variant === 'vintage_display') {
            // Mannequin & shelf silhouettes
            ctx.fillRect(22, h * 0.56, 54, h * 0.44);
            ctx.fillRect(w - 76, h * 0.48, 54, h * 0.52);
            ctx.beginPath();
            ctx.arc(w * 0.5, h * 0.56, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(w * 0.5 - 22, h * 0.64, 44, 72);
        }
        else {
            // Curtains on sides + shelving
            ctx.fillRect(0, 0, 36, h);
            ctx.fillRect(w - 36, 0, 36, h);
            ctx.fillRect(42, h * 0.72, w - 84, 14);
        }
        // Window sash mullions + crisp diagonal anime glass shine
        ctx.strokeStyle = '#1e1c2e';
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 0);
        ctx.lineTo(w * 0.5, h);
        ctx.moveTo(0, h * 0.56);
        ctx.lineTo(w, h * 0.56);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(68, 0);
        ctx.lineTo(0, 120);
        ctx.lineTo(0, 62);
        ctx.closePath();
        ctx.fill();
    });
}
