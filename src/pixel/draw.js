// Small helpers for drawing pixel art on low resolution canvases.

export function createCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    return [canvas, ctx];
}

// Deterministic random numbers, so a texture looks the same on every render
export function createRandom(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function rect(ctx, color, x, y, w = 1, h = 1) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// 0..1 threshold of a 4x4 ordered dither
export const threshold = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

// Vertical gradient made of solid colour bands with dithered seams
export function ditherSky(ctx, colors, w, top, bottom) {
    const h = bottom - top;
    for (let y = 0; y < h; y++) {
        const pos = (y / h) * (colors.length - 1);
        const band = Math.min(Math.floor(pos), colors.length - 2);
        // Only the middle of a band is dithered, the rest stays solid
        const mix = Math.min(1, Math.max(0, (pos - band - 0.3) / 0.4));
        rect(ctx, colors[band], 0, top + y, w, 1);
        if (mix <= 0) continue;
        ctx.fillStyle = colors[band + 1];
        for (let x = 0; x < w; x++) {
            if (threshold(x, y) < mix) ctx.fillRect(x, top + y, 1, 1);
        }
    }
}

// Dithered round glow around a light source
export function glow(ctx, color, cx, cy, radius, strength = 0.6) {
    ctx.fillStyle = color;
    for (let y = -radius; y <= radius; y++) {
        for (let x = -radius; x <= radius; x++) {
            const d = Math.hypot(x, y) / radius;
            if (d < 1 && threshold(cx + x + 64, cy + y + 64) < (1 - d) * strength) {
                ctx.fillRect(cx + x, cy + y, 1, 1);
            }
        }
    }
}

export function disc(ctx, color, cx, cy, r) {
    ctx.fillStyle = color;
    for (let y = -r; y <= r; y++) {
        const half = Math.floor(Math.sqrt(r * r - y * y + r * 0.6));
        ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
    }
}

// Filled silhouette; heightAt(x) gives the top edge
export function ridge(ctx, color, w, bottom, heightAt) {
    ctx.fillStyle = color;
    for (let x = 0; x < w; x++) {
        const top = Math.round(heightAt(x));
        ctx.fillRect(x, top, 1, Math.max(0, bottom - top));
    }
}

export function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

export function toHex(r, g, b) {
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}
