// Background scenes. draw() paints the static picture, animate() paints a
// sparse overlay a few times per second. All sizes are in art pixels.
import { createRandom, rect, ditherSky, glow, disc, ridge } from './draw';

const wave = (x, len, amp, phase = 0) => Math.sin(x / len + phase) * amp;

function stars(ctx, color, w, h, count, seed) {
    const rnd = createRandom(seed);
    for (let i = 0; i < count; i++) rect(ctx, color, rnd() * w, rnd() * h);
}

function cloud(ctx, light, shade, x, y, s) {
    rect(ctx, shade, x, y + 4 * s, 22 * s, 2 * s);
    rect(ctx, light, x + 1 * s, y + 2 * s, 20 * s, 3 * s);
    rect(ctx, light, x + 5 * s, y, 7 * s, 3 * s);
    rect(ctx, light, x + 12 * s, y + 1 * s, 5 * s, 2 * s);
}

function pine(ctx, x, base, h, [dark, mid, tip], trunk) {
    const stem = Math.max(3, Math.round(h * 0.07));
    const body = h - stem;
    const tiers = Math.max(3, Math.min(7, Math.round(h / 14)));
    const tierH = body / tiers;
    const maxHalf = h * 0.24;
    rect(ctx, trunk, x - Math.ceil(stem / 4), base - stem, Math.ceil(stem / 4) * 2, stem + 1);
    for (let i = 0; i < body; i++) {
        const tier = Math.floor(i / tierH);
        const inTier = (i - tier * tierH) / tierH; // 0 at the top of a bough
        const wide = maxHalf * ((tier + 1) / tiers);
        const half = Math.max(1, Math.round(wide * (0.4 + 0.6 * inTier) * (tier ? 1 : inTier + 0.1)));
        const y = base - h + i;
        rect(ctx, dark, x - half, y, half * 2, 1);
        rect(ctx, mid, x - half, y, half, 1);
        // Lit left edge of the bough
        rect(ctx, tip, x - half, y, Math.max(1, Math.round(half * 0.35)), 1);
    }
}

function brickWall(ctx, w, h, tones, mortar, seed) {
    const rnd = createRandom(seed);
    rect(ctx, mortar, 0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 8, row++) {
        for (let x = row % 2 ? -8 : 0; x < w; x += 16) {
            const tone = tones[Math.floor(rnd() * rnd() * tones.length)];
            rect(ctx, tone.base, x, y, 15, 7);
            rect(ctx, tone.hi, x, y, 15, 1);
            if (rnd() < 0.2) rect(ctx, mortar, x + 3 + rnd() * 8, y + 2 + rnd() * 3, 2, 1);
        }
    }
}

const torchSpots = (w, h) => {
    const y = Math.round(h * 0.42);
    return [[Math.round(w * 0.055) + 3, y], [w - Math.round(w * 0.055) - 4, y]];
};

function flame(ctx, x, y, f) {
    const sway = [0, 1, 0, -1][f % 4];
    const tall = [7, 8, 6, 8][f % 4];
    rect(ctx, '#c4512f', x - 2, y - 5, 5, 5);
    rect(ctx, '#c4512f', x - 1 + sway, y - tall, 3, 3);
    rect(ctx, '#e8a13c', x - 1, y - 5, 3, 5);
    rect(ctx, '#e8a13c', x + sway, y - tall + 2, 1, 2);
    rect(ctx, '#fbe79a', x, y - 3, 1, 3);
}

const castle = {
    draw(ctx, w, h) {
        brickWall(ctx, w, h, [
            { base: '#2f3240', hi: '#3b3f50' },
            { base: '#2a2d3a', hi: '#353948' },
            { base: '#363a4a', hi: '#444a5d' }
        ], '#1f1f29', 11);
        // Arched windows onto the night
        for (const cx of [Math.round(w * 0.2), Math.round(w * 0.8)]) {
            const top = Math.round(h * 0.1);
            const wh = Math.round(h * 0.3);
            disc(ctx, '#596070', cx, top + 10, 13);
            rect(ctx, '#596070', cx - 13, top + 10, 27, wh - 10);
            disc(ctx, '#171a2b', cx, top + 10, 10);
            rect(ctx, '#171a2b', cx - 10, top + 10, 21, wh - 12);
            rect(ctx, '#eaf0d8', cx - 6, top + 14);
            rect(ctx, '#96a2b3', cx + 5, top + 9);
            rect(ctx, '#96a2b3', cx - 4, top + wh - 9);
            rect(ctx, '#596070', cx, top, 1, wh);
            rect(ctx, '#596070', cx - 10, top + Math.round(wh * 0.55), 21, 1);
            rect(ctx, '#96a2b3', cx - 15, top + wh - 2, 31, 2);
        }
        // Banners
        for (const cx of [Math.round(w * 0.35), Math.round(w * 0.5), Math.round(w * 0.65)]) {
            const bh = Math.round(h * 0.34);
            rect(ctx, '#96a2b3', cx - 10, 4, 21, 2);
            rect(ctx, '#7c2f36', cx - 8, 6, 17, bh);
            rect(ctx, '#9e3f3f', cx - 8, 6, 13, bh);
            rect(ctx, '#d9a441', cx - 6, 6, 1, bh);
            rect(ctx, '#d9a441', cx + 6, 6, 1, bh);
            for (let i = 0; i < 8; i++) {
                rect(ctx, '#9e3f3f', cx - 8, 6 + bh + i, 8 - i, 1);
                rect(ctx, '#7c2f36', cx + 1 + i, 6 + bh + i, 8 - i, 1);
            }
        }
        // Floor
        const floor = Math.round(h * 0.84);
        rect(ctx, '#1f1f29', 0, floor - 2, w, 2);
        rect(ctx, '#413a42', 0, floor, w, h - floor);
        for (let y = floor, step = 5, row = 0; y < h; y += step, step += 2, row++) {
            for (let x = 0, i = row; x < w; x += 24, i++) {
                if (i % 2) rect(ctx, '#544c57', x, y, 24, step);
            }
            rect(ctx, '#2c2831', 0, y, w, 1);
        }
        for (const [x, y] of torchSpots(w, h)) {
            glow(ctx, '#6b5145', x, y - 4, 34, 0.7);
            glow(ctx, '#a9683f', x, y - 4, 18, 0.7);
            rect(ctx, '#1f1f29', x - 3, y, 7, 3);
            rect(ctx, '#784f48', x - 1, y + 2, 3, 11);
            rect(ctx, '#98645b', x - 1, y + 2, 1, 11);
            flame(ctx, x, y, 0);
        }
    },
    animate(ctx, w, h, f) {
        for (const [i, [x, y]] of torchSpots(w, h).entries()) {
            // Hide the static flame, then draw the current frame
            rect(ctx, '#a9683f', x - 3, y - 9, 7, 9);
            flame(ctx, x, y, f + i * 2);
        }
    }
};

const forest = {
    draw(ctx, w, h) {
        const ground = Math.round(h * 0.76);
        ditherSky(ctx, ['#6fb0bd', '#93c9c0', '#c3dfb9', '#eaf0d0'], w, 0, ground);
        cloud(ctx, '#f6f7e4', '#c9e0cf', w * 0.05, h * 0.09, 2);
        cloud(ctx, '#f6f7e4', '#c9e0cf', w * 0.7, h * 0.05, 1);
        cloud(ctx, '#f6f7e4', '#c9e0cf', w * 0.84, h * 0.2, 2);
        cloud(ctx, '#f6f7e4', '#c9e0cf', w * 0.42, h * 0.16, 1);
        ridge(ctx, '#8fbd9f', w, h, x => h * 0.5 + wave(x, 31, 9) + wave(x, 13, 3, 1));
        ridge(ctx, '#6a9e7c', w, h, x => h * 0.6 + wave(x, 23, 7, 2) + wave(x, 9, 2));
        const rnd = createRandom(5);
        for (let x = -4; x < w + 8; x += 9 + rnd() * 6) {
            pine(ctx, Math.round(x), ground + 2, Math.round(h * (0.16 + rnd() * 0.1)), ['#2d5a49', '#3b7058', '#4d8765'], '#4b3a33');
        }
        rect(ctx, '#4f8a4a', 0, ground, w, h - ground);
        rect(ctx, '#8dbb5b', 0, ground, w, 1);
        rect(ctx, '#6fa552', 0, ground + 1, w, 3);
        for (let i = 0; i < w * 0.9; i++) {
            const x = rnd() * w;
            const y = ground + 4 + rnd() * (h - ground - 4);
            rect(ctx, rnd() < 0.5 ? '#6fa552' : '#3d7244', x, y, 1, 2);
            rect(ctx, rnd() < 0.5 ? '#6fa552' : '#3d7244', x + 1, y + 1, 1, 1);
        }
        for (let i = 0; i < w / 12; i++) {
            const x = rnd() * w;
            const y = ground + 6 + rnd() * (h - ground - 9);
            const petal = ['#f3f0cf', '#f0c04f', '#d97b6c'][Math.floor(rnd() * 3)];
            rect(ctx, petal, x - 1, y, 3, 1);
            rect(ctx, petal, x, y - 1, 1, 3);
            rect(ctx, '#7d5a35', x, y);
        }
        for (const [x, s] of [[0.04, 0.62], [0.12, 0.46], [0.9, 0.5], [0.975, 0.66]]) {
            pine(ctx, Math.round(w * x), ground + 9, Math.round(h * s), ['#1f4438', '#2d5a49', '#4d8765'], '#4b3a33');
        }
    },
    animate(ctx, w, h, f) {
        // Drifting leaves
        const rnd = createRandom(8);
        for (let i = 0; i < 16; i++) {
            const speed = 0.4 + rnd() * 0.5;
            const x = (rnd() * w + f * speed) % w;
            const y = (rnd() * h + f * speed * 0.7) % h;
            rect(ctx, i % 3 ? '#f0c04f' : '#d97b6c', x + wave(f, 5, 3, i), y, (f + i) % 6 < 3 ? 2 : 1, 1);
        }
    }
};

const lanternSpots = (w, h) => [[Math.round(w * 0.06) + 2, Math.round(h * 0.3)], [w - Math.round(w * 0.06) - 3, Math.round(h * 0.3)]];

const tavern = {
    draw(ctx, w, h) {
        const rnd = createRandom(21);
        const floor = Math.round(h * 0.82);
        for (let x = 0; x < w; x += 14) {
            rect(ctx, ['#54342f', '#5c3a33', '#4d302d'][Math.floor(rnd() * 3)], x, 0, 13, floor);
            rect(ctx, '#33201f', x + 13, 0, 1, floor);
            rect(ctx, '#6d463b', x, 0, 1, floor);
            for (let i = 0; i < 7; i++) rect(ctx, '#432926', x + 2 + rnd() * 9, rnd() * floor, 1, 5 + rnd() * 14);
        }
        for (const y of [0, Math.round(h * 0.56)]) {
            rect(ctx, '#33201f', 0, y, w, 11);
            rect(ctx, '#784f48', 0, y, w, 9);
            rect(ctx, '#98645b', 0, y, w, 2);
            for (let x = 5; x < w; x += 42) rect(ctx, '#33201f', x, y + 4, 2, 2);
        }
        // Shelves with bottles, jugs and books
        const shelf = Math.round(h * 0.47);
        for (const start of [Math.round(w * 0.14), Math.round(w * 0.68)]) {
            const end = start + Math.round(w * 0.18);
            for (let x = start + 2; x < end - 5;) {
                const kind = rnd();
                if (kind < 0.4) {
                    const c = ['#4f7a5a', '#8a3d3d', '#4b6584'][Math.floor(rnd() * 3)];
                    rect(ctx, c, x, shelf - 9, 5, 9);
                    rect(ctx, c, x + 1, shelf - 13, 3, 4);
                    rect(ctx, '#e2d5a1', x + 1, shelf - 6, 3, 3);
                    rect(ctx, '#c79a5b', x + 1, shelf - 14, 3, 1);
                    x += 8;
                } else if (kind < 0.8) {
                    const bh = 9 + Math.floor(rnd() * 4);
                    rect(ctx, ['#98645b', '#a8823f', '#596070'][Math.floor(rnd() * 3)], x, shelf - bh, 4, bh);
                    rect(ctx, '#e2d5a1', x, shelf - bh + 2, 4, 1);
                    x += 5;
                } else {
                    x += 6;
                }
            }
            rect(ctx, '#a8735a', start, shelf, end - start, 1);
            rect(ctx, '#784f48', start, shelf + 1, end - start, 2);
            rect(ctx, '#33201f', start, shelf + 3, end - start, 1);
        }
        // Window
        const cx = Math.round(w * 0.5);
        const wt = Math.round(h * 0.14);
        const wh = Math.round(h * 0.28);
        rect(ctx, '#98645b', cx - 26, wt - 3, 53, wh + 6);
        rect(ctx, '#232748', cx - 23, wt, 47, wh);
        disc(ctx, '#f5e8c0', cx + 12, wt + 9, 5);
        disc(ctx, '#232748', cx + 15, wt + 7, 4);
        rect(ctx, '#f5e8c0', cx - 16, wt + 7);
        rect(ctx, '#f5e8c0', cx - 7, wt + 15);
        rect(ctx, '#784f48', cx - 1, wt, 2, wh);
        rect(ctx, '#784f48', cx - 23, wt + Math.round(wh / 2), 47, 2);
        // Floorboards
        rect(ctx, '#33201f', 0, floor, w, h - floor);
        for (let y = floor + 1, row = 0; y < h; y += 7, row++) {
            for (let x = -((row * 37) % 60); x < w; x += 60) {
                rect(ctx, row % 2 ? '#6b443f' : '#744b43', x, y, 59, 6);
                rect(ctx, '#8a5a4d', x, y, 59, 1);
            }
        }
        for (const [x, y] of lanternSpots(w, h)) {
            glow(ctx, '#8c5a3c', x, y, 36, 0.8);
            glow(ctx, '#c98a45', x, y, 17, 0.7);
            rect(ctx, '#1f1f29', x, 0, 1, y - 7);
            rect(ctx, '#1f1f29', x - 4, y - 7, 9, 15);
            rect(ctx, '#e2a24a', x - 3, y - 5, 7, 11);
            rect(ctx, '#fbe79a', x - 1, y - 2, 3, 6);
        }
    },
    animate(ctx, w, h, f) {
        for (const [i, [x, y]] of lanternSpots(w, h).entries()) {
            const low = (f + i * 3) % 7 < 2;
            rect(ctx, '#e2a24a', x - 3, y - 5, 7, 11);
            rect(ctx, '#fbe79a', x - 1, low ? y : y - 2, 3, low ? 4 : 6);
        }
        // Dust in the light
        const rnd = createRandom(4);
        for (let i = 0; i < 12; i++) {
            const y = (rnd() * h - f * 0.25 + h * 100) % h;
            rect(ctx, '#c98a45', rnd() * w + wave(f, 9, 4, i), y);
        }
    }
};

const desert = {
    draw(ctx, w, h) {
        const ground = Math.round(h * 0.7);
        ditherSky(ctx, ['#4a2a4f', '#8a3f57', '#cf6a4e', '#eea75a', '#f8d98a'], w, 0, ground + 7);
        stars(ctx, '#e9b7a0', w, h * 0.16, w / 14, 3);
        disc(ctx, '#fdf0b8', Math.round(w * 0.79), Math.round(h * 0.42), Math.round(h * 0.07));
        const pyramid = (cx, base, size, light, dark) => {
            for (let i = 0; i < size; i++) {
                rect(ctx, light, cx - i, base - size + i, i * 1.4 + 1, 1);
                rect(ctx, dark, cx + i * 0.4, base - size + i, i * 0.6 + 1, 1);
                if (i % 6 === 5) rect(ctx, dark, cx - i, base - size + i, i * 0.7, 1);
            }
        };
        pyramid(Math.round(w * 0.36), ground + 2, Math.round(h * 0.24), '#c9774f', '#8d4a49');
        pyramid(Math.round(w * 0.2), ground + 6, Math.round(h * 0.4), '#dc8f55', '#9c5049');
        pyramid(Math.round(w * 0.93), ground + 4, Math.round(h * 0.2), '#c9774f', '#8d4a49');
        ridge(ctx, '#d68d50', w, h, x => ground + wave(x, 37, 4) + 2);
        ridge(ctx, '#e8b265', w, h, x => ground + h * 0.08 + wave(x, 29, 5, 2));
        ridge(ctx, '#f0c878', w, h, x => ground + h * 0.17 + wave(x, 43, 5, 4));
        const rnd = createRandom(17);
        for (let i = 0; i < w / 5; i++) {
            const x = rnd() * w;
            const y = ground + h * 0.13 + rnd() * h * 0.17;
            rect(ctx, '#d99c56', x, y, 3 + rnd() * 7, 1);
        }
        const cactus = (x, base, s) => {
            const part = (px, py, pw, ph) => {
                rect(ctx, '#2f4b3c', x + px * s, base - py * s, pw * s, ph * s);
                rect(ctx, '#52805a', x + px * s, base - py * s, Math.max(1, (pw - 1) * s), ph * s);
                rect(ctx, '#7ba968', x + px * s, base - py * s, Math.max(1, s / 2), ph * s);
            };
            part(-2, 20, 4, 20);
            part(-7, 14, 3, 6);
            part(-5, 9, 4, 3);
            part(4, 17, 3, 7);
            part(2, 11, 4, 3);
        };
        cactus(Math.round(w * 0.05), Math.round(h * 0.95), 2);
        cactus(Math.round(w * 0.965), Math.round(h * 0.92), 2);
        cactus(Math.round(w * 0.7), Math.round(h * 0.82), 1);
    },
    animate(ctx, w, h, f) {
        const rnd = createRandom(6);
        for (let i = 0; i < 26; i++) {
            const speed = 1.5 + rnd() * 2;
            const x = (rnd() * w + f * speed) % w;
            rect(ctx, '#fbe3a4', x, h * (0.62 + rnd() * 0.36) + wave(f, 6, 2, i), 2 + (i % 2), 1);
        }
    }
};

const winter = {
    draw(ctx, w, h) {
        const ground = Math.round(h * 0.78);
        ditherSky(ctx, ['#11162d', '#1b2547', '#2c3f6b', '#4c6890'], w, 0, ground + 5);
        stars(ctx, '#dbe8f2', w, h * 0.5, w / 7, 9);
        stars(ctx, '#7f9cc0', w, h * 0.6, w / 6, 10);
        // Aurora: broken vertical strands along two waves
        for (const [base, c1, c2, phase] of [[0.17, '#4fb6a5', '#2b6a78', 0], [0.27, '#7d8fd0', '#3f4d8c', 2]]) {
            for (let x = 0; x < w; x++) {
                const top = Math.round(h * base + wave(x, 27, 9, phase) + wave(x, 11, 3, phase));
                const len = 14 + Math.round(wave(x, 5, 5) + wave(x, 17, 5));
                for (let y = 0; y < len; y++) {
                    if ((x + y) % 2 === 0 && (x * 7) % 5 !== 0) rect(ctx, y > len * 0.6 ? c1 : c2, x, top + y);
                }
            }
        }
        disc(ctx, '#eef6fb', Math.round(w * 0.86), Math.round(h * 0.13), 9);
        disc(ctx, '#c4d6e6', Math.round(w * 0.86) + 3, Math.round(h * 0.13) + 2, 2);
        disc(ctx, '#c4d6e6', Math.round(w * 0.86) - 4, Math.round(h * 0.13) - 2, 1);
        const peak = (cx, size, rock, shade, snow) => {
            for (let i = 0; i < size; i++) {
                const y = ground - size + i;
                rect(ctx, rock, cx - i, y, i * 2 + 1, 1);
                rect(ctx, shade, cx + (i % 5) - 1, y, i - (i % 5) + 2, 1);
                if (i < size * 0.4 + (i % 4)) {
                    rect(ctx, snow, cx - i, y, i + 1 + (i % 5), 1);
                    rect(ctx, '#9db8d3', cx + (i % 5), y, i - (i % 5) + 1, 1);
                }
            }
        };
        peak(Math.round(w * 0.6), Math.round(h * 0.3), '#3d5482', '#314670', '#dbe8f2');
        peak(Math.round(w * 0.12), Math.round(h * 0.42), '#48618f', '#354a75', '#eef6fb');
        peak(Math.round(w * 0.88), Math.round(h * 0.38), '#48618f', '#354a75', '#eef6fb');
        const rnd = createRandom(13);
        for (let x = 0; x < w; x += 10 + rnd() * 9) {
            pine(ctx, Math.round(x), ground + 3, Math.round(h * (0.12 + rnd() * 0.08)), ['#1d3350', '#2b4a68', '#b9d0e2'], '#2a2438');
        }
        ridge(ctx, '#a9c2dc', w, h, x => ground + wave(x, 31, 3));
        ridge(ctx, '#dbe8f2', w, h, x => ground + 2 + wave(x, 31, 3));
        ridge(ctx, '#eef6fb', w, h, x => ground + h * 0.1 + wave(x, 41, 4, 2));
        for (const [x, s] of [[0.045, 0.6], [0.13, 0.4], [0.9, 0.44], [0.97, 0.58]]) {
            pine(ctx, Math.round(w * x), Math.round(h * 0.9), Math.round(h * s), ['#182b45', '#28476a', '#eef6fb'], '#2a2438');
        }
    },
    animate(ctx, w, h, f) {
        const rnd = createRandom(2);
        for (let i = 0; i < w / 5; i++) {
            const speed = 0.5 + rnd() * 0.9;
            const x = (rnd() * w + wave(f, 10, 4, i) + w) % w;
            const y = (rnd() * h + f * speed) % h;
            const size = speed > 1.15 ? 2 : 1;
            rect(ctx, '#f7fbfd', x, y, size, size);
        }
    }
};

const LCD = ['#16301f', '#3a5f2c', '#86a63a', '#c9dc7a'];

const handheld = {
    draw(ctx, w, h) {
        const [ink, dark, mid, light] = LCD;
        const ground = Math.round(h * 0.82);
        rect(ctx, light, 0, 0, w, h);
        for (const [x, y, s] of [[0.04, 0.1, 2], [0.3, 0.06, 1], [0.62, 0.12, 1], [0.82, 0.07, 2]]) {
            const cx = Math.round(w * x);
            const cy = Math.round(h * y);
            cloud(ctx, mid, mid, cx, cy, s);
            cloud(ctx, light, mid, cx + 1, cy + 1, s * 0.92);
        }
        // Castle skyline
        for (let x = 0, i = 0; x < w; x += 34, i++) {
            const top = Math.round(h * [0.5, 0.62, 0.44, 0.58][i % 4]);
            rect(ctx, mid, x, top, 34, h);
            for (let c = 0; c < 34; c += 8) rect(ctx, mid, x + c, top - 4, 5, 4);
            rect(ctx, light, x + 14, top + 9, 4, 8);
        }
        for (let x = -10, i = 0; x < w; x += 25, i++) {
            const r = [13, 9, 16][i % 3];
            disc(ctx, dark, x + 10, ground, r);
            disc(ctx, mid, x + 8, ground - 2, Math.round(r * 0.55));
        }
        rect(ctx, ink, 0, ground, w, h - ground);
        for (let y = ground + 1, row = 0; y < h; y += 8, row++) {
            for (let x = row % 2 ? -8 : 0; x < w; x += 16) {
                rect(ctx, row ? dark : mid, x, y, 15, 7);
                rect(ctx, row ? mid : light, x, y, 15, 1);
            }
        }
    },
    animate(ctx, w, h, f) {
        // A little bird crossing the sky
        const x = (f * 1.5) % (w + 30) - 10;
        const y = Math.round(h * 0.3 + wave(f, 8, 4));
        const up = f % 4 < 2;
        rect(ctx, LCD[0], x, y, 4, 2);
        rect(ctx, LCD[0], x + 4, y, 2, 1);
        rect(ctx, LCD[1], x - 1, up ? y - 2 : y + 1, 3, 2);
    }
};

export const SCENES = { castle, forest, tavern, desert, winter, handheld };
