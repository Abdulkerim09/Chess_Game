// Talks UCI with Stockfish and maps its answers to moves of this game.
import { PIECES, getValidMoves } from './chessLogic';

// skill: Stockfish's own "Skill Level" (0-20).
// Even skill 0 is too strong for a beginner, so the first levels search
// several moves and pick one at random; "spread" (in centipawns) says how
// readily a worse move is accepted.
export const LEVELS = [
    { id: 1, name: 'Yeni başlayan', skill: 20, depth: 1, time: 50, lines: 20, spread: 220 },
    { id: 2, name: 'Acemi', skill: 20, depth: 1, time: 50, lines: 20, spread: 130 },
    { id: 3, name: 'Meraklı', skill: 20, depth: 2, time: 100, lines: 20, spread: 80 },
    { id: 4, name: 'Orta', skill: 3, depth: 5, time: 200 },
    { id: 5, name: 'İyi', skill: 7, depth: 6, time: 300 },
    { id: 6, name: 'Çok iyi', skill: 11, depth: 8, time: 400 },
    { id: 7, name: 'Uzman', skill: 16, depth: 13, time: 500 },
    { id: 8, name: 'En güçlü', skill: 20, depth: 22, time: 1000 }
];

const LETTERS = {
    [PIECES.KING]: 'k', [PIECES.QUEEN]: 'q', [PIECES.ROOK]: 'r',
    [PIECES.BISHOP]: 'b', [PIECES.KNIGHT]: 'n', [PIECES.PAWN]: 'p'
};
const square = (row, col) => 'abcdefgh'[col] + (8 - row);

export function toFen(board, color, enPassantTarget) {
    const rows = board.map(row => row.map(piece => {
        if (!piece) return '1';
        const letter = LETTERS[piece.type];
        return piece.color === 'white' ? letter.toUpperCase() : letter;
    }).join('').replace(/1+/g, run => run.length));

    const unmoved = (row, col, type) => board[row][col]?.type === type && !board[row][col].hasMoved;
    const castling = [[7, 7, 'K'], [7, 0, 'Q'], [0, 7, 'k'], [0, 0, 'q']]
        .filter(([row, col]) => unmoved(row, 4, PIECES.KING) && unmoved(row, col, PIECES.ROOK))
        .map(([, , letter]) => letter).join('');

    return [
        rows.join('/'),
        color === 'white' ? 'w' : 'b',
        castling || '-',
        enPassantTarget ? square(enPassantTarget.row, enPassantTarget.col) : '-',
        '0 1'
    ].join(' ');
}

export const toUci = (fromRow, fromCol, toRow, toCol, promotion) =>
    square(fromRow, fromCol) + square(toRow, toCol) + (promotion ? LETTERS[promotion] : '');

// "e7e8q" -> move object as produced by getValidMoves, or null if illegal
export function fromUci(uci, board, enPassantTarget) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci || '')) return null;
    const at = i => ({ row: 8 - Number(uci[i + 1]), col: 'abcdefgh'.indexOf(uci[i]) });
    const from = at(0);
    const to = at(2);
    const move = getValidMoves(board, from.row, from.col, enPassantTarget)
        .find(m => m.row === to.row && m.col === to.col);
    if (!move) return null;
    const promotion = Object.keys(LETTERS).find(type => LETTERS[type] === uci[4]) || null;
    return { ...move, fromRow: from.row, fromCol: from.col, promotion };
}

function pickLine(lines, spread, random) {
    const best = Math.max(...lines.map(l => l.score));
    const weights = lines.map(l => Math.exp((l.score - best) / spread));
    let ticket = random() * weights.reduce((a, b) => a + b, 0);
    return lines.find((l, i) => (ticket -= weights[i]) <= 0) || lines[0];
}

// send(line) passes a command to the engine; feed receive() with its output
export function createEngine(send, random = Math.random) {
    let onLine = () => {};
    let queue = Promise.resolve();

    const search = (fen, level) => new Promise(resolve => {
        const lines = new Map();
        onLine = text => {
            const info = text.match(/ multipv (\d+) score (cp|mate) (-?\d+).* pv (\S+)/);
            if (info) {
                const value = Number(info[3]);
                const score = info[2] === 'cp' ? value : value > 0 ? 10000 - value : -10000 - value;
                lines.set(info[1], { score, move: info[4] });
            }
            if (!text.startsWith('bestmove')) return;
            onLine = () => {};
            resolve(level.spread && lines.size
                ? pickLine([...lines.values()], level.spread, random).move
                : text.split(' ')[1]);
        };
        send(`setoption name MultiPV value ${level.lines || 1}`);
        send(`setoption name Skill Level value ${level.skill}`);
        send(`position fen ${fen}`);
        send(`go depth ${level.depth} movetime ${level.time}`);
    });

    return {
        receive: text => onLine(text),
        // Searches run one after another
        bestMove(fen, level) {
            const result = queue.then(() => search(fen, level));
            queue = result;
            return result;
        }
    };
}

const REPLY_TIMEOUT = 15000; // covers loading the engine on a slow machine
let shared = null;

function startWorker() {
    const worker = new Worker(`${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`);
    const engine = createEngine(line => worker.postMessage(line));
    worker.onmessage = e => engine.receive(String(e.data));
    const failed = new Promise((_, reject) => {
        worker.onerror = e => reject(new Error(e.message || 'Stockfish could not be started'));
    });
    failed.catch(() => {});
    worker.postMessage('uci');
    return { worker, engine, failed };
}

export async function askStockfish(board, color, enPassantTarget, levelId) {
    shared ??= startWorker();
    const { worker, engine, failed } = shared;
    const level = LEVELS.find(l => l.id === levelId) || LEVELS[0];
    let timer;
    const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Stockfish did not answer')), REPLY_TIMEOUT);
    });
    try {
        const uci = await Promise.race([engine.bestMove(toFen(board, color, enPassantTarget), level), failed, timeout]);
        const move = fromUci(uci, board, enPassantTarget);
        if (!move) throw new Error(`Unexpected engine move: ${uci}`);
        return move;
    } catch (error) {
        // Start afresh next time
        worker.terminate();
        shared = null;
        throw error;
    } finally {
        clearTimeout(timer);
    }
}
