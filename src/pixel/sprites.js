// Loads the piece sprites once and recolours them pixel by pixel.
import { PIECE_IMAGES } from '../utils/chessLogic';
import { PIECE_THEMES, findById } from '../utils/theme';
import { createCanvas, loadImage, toHex } from './draw';
import whiteShort from '../assets/pieces/white_short.png';
import blackShort from '../assets/pieces/black_short.png';
import cursorSheet from '../assets/cursor.png';

const INK = '#1f1f29';
const SOURCE_TONES = {
    white: ['#596070', '#96a2b3', '#eaf0d8'],
    black: ['#413a42', '#596070', '#96a2b3']
};
const SHORT_ORDER = ['pawn', 'knight', 'rook', 'bishop', 'queen', 'king'];
const TYPES = SHORT_ORDER;

const sources = { tall: { white: {}, black: {} }, short: { white: {}, black: {} } };
const cache = new Map();

function grab(img, sx, w, h) {
    const [, ctx] = createCanvas(w, h);
    ctx.drawImage(img, sx, 0, w, h, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
}

export async function prepareSprites() {
    const [white, black, cursors] = await Promise.all([whiteShort, blackShort, cursorSheet].map(loadImage));
    await Promise.all(['white', 'black'].flatMap(color => TYPES.map(async type => {
        const img = await loadImage(PIECE_IMAGES[color][type]);
        sources.tall[color][type] = grab(img, 0, 16, 32);
    })));
    SHORT_ORDER.forEach((type, i) => {
        sources.short.white[type] = grab(white, i * 16, 16, 16);
        sources.short.black[type] = grab(black, i * 16, 16, 16);
    });

    // Hand cursors, doubled in size: pointing, open and closed
    const root = document.documentElement.style;
    [['point', 13, 5, 'pointer'], ['grab', 16, 16, 'grab'], ['grabbing', 16, 18, 'grabbing']].forEach(([name, x, y, fallback], i) => {
        const [canvas, ctx] = createCanvas(32, 32);
        ctx.drawImage(cursors, i * 16, 0, 16, 16, 0, 0, 32, 32);
        root.setProperty(`--cursor-${name}`, `url(${canvas.toDataURL()}) ${x} ${y}, ${fallback}`);
    });
}

export function getPieceImage(themeId, shape, color, type) {
    const key = `${themeId}/${shape}/${color}/${type}`;
    if (!cache.has(key)) {
        const theme = findById(PIECE_THEMES, themeId);
        const source = sources[shape][color][type];
        const swap = { [INK]: theme.ink };
        SOURCE_TONES[color].forEach((tone, i) => { swap[tone] = theme[color][i]; });
        // White sprites use the darkest black tone only as extra shade
        if (color === 'white') swap['#413a42'] = theme.white[0];

        const [canvas, ctx] = createCanvas(source.width, source.height);
        const out = ctx.createImageData(source.width, source.height);
        for (let i = 0; i < source.data.length; i += 4) {
            const [r, g, b, a] = source.data.subarray(i, i + 4);
            if (!a) continue;
            const hex = toHex(r, g, b);
            const n = parseInt((swap[hex] || hex).slice(1), 16);
            out.data.set([n >> 16, (n >> 8) & 255, n & 255, a], i);
        }
        ctx.putImageData(out, 0, 0);
        cache.set(key, canvas.toDataURL());
    }
    return cache.get(key);
}
