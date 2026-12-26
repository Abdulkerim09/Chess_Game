import { useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { PIECE_IMAGES, BOARD_SIZE } from '../utils/chessLogic';
import { BOARD_THEMES, PIECE_THEMES } from '../utils/theme';
import './Board.css';

const CELL_SIZE = 64;
const PADDING = 24;
const DRAG_THRESHOLD = 5; // px before a press becomes a drag

export default function Board() {
    const {
        board,
        selectedPiece,
        validMoves,
        selectPiece,
        gameStatus,
        currentPlayer,
        playerColor,
        isAI,
        boardTheme,
        pieceTheme
    } = useGame();

    // Get active themes
    const activeBoardTheme = BOARD_THEMES.find(t => t.id === boardTheme) || BOARD_THEMES[0];
    const activePieceTheme = PIECE_THEMES.find(t => t.id === pieceTheme) || PIECE_THEMES[0];

    // Determine if board should be flipped (when player is black in AI mode)
    const isFlipped = isAI && playerColor === 'black';

    const boardRef = useRef(null);
    const pressRef = useRef(null); // active press on an own piece
    const suppressClickRef = useRef(false); // ignore the click that follows a drag
    const [drag, setDrag] = useState(null); // { row, col, dx, dy, over }

    const handleCellClick = (row, col) => {
        if (suppressClickRef.current) {
            suppressClickRef.current = false;
            return;
        }
        selectPiece(row, col);
    };

    // Board square under the pointer, or null when outside the board
    const getCellAt = (clientX, clientY) => {
        const rect = boardRef.current.getBoundingClientRect();
        const displayCol = Math.floor((clientX - rect.left - PADDING) / CELL_SIZE);
        const displayRow = Math.floor((clientY - rect.top - PADDING) / CELL_SIZE);
        if (displayRow < 0 || displayRow > 7 || displayCol < 0 || displayCol > 7) return null;
        return getActualPosition(displayRow, displayCol);
    };

    const handlePointerDown = (e, row, col) => {
        suppressClickRef.current = false;
        if (e.button !== 0 || !e.isPrimary) return;
        const piece = board[row][col];
        if (!piece || piece.color !== currentPlayer) return;
        if (!selectPiece(row, col)) return; // e.g. AI's turn or game over
        e.currentTarget.setPointerCapture(e.pointerId);
        pressRef.current = { row, col, x: e.clientX, y: e.clientY, dragging: false };
    };

    const handlePointerMove = (e) => {
        const press = pressRef.current;
        if (!press) return;
        const dx = e.clientX - press.x;
        const dy = e.clientY - press.y;
        if (!press.dragging && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        press.dragging = true;
        setDrag({ row: press.row, col: press.col, dx, dy, over: getCellAt(e.clientX, e.clientY) });
    };

    const handlePointerUp = (e) => {
        const press = pressRef.current;
        pressRef.current = null;
        if (!press?.dragging) return;
        suppressClickRef.current = true;
        setDrag(null);
        const target = getCellAt(e.clientX, e.clientY);
        if (target && isValidMove(target.row, target.col)) {
            selectPiece(target.row, target.col);
        }
    };

    const handlePointerCancel = () => {
        pressRef.current = null;
        setDrag(null);
    };

    const isSelected = (row, col) => {
        return selectedPiece && selectedPiece.row === row && selectedPiece.col === col;
    };

    const isValidMove = (row, col) => {
        return validMoves.some(m => m.row === row && m.col === col);
    };

    const isCapture = (row, col) => {
        return isValidMove(row, col) && board[row][col] !== null;
    };

    // File and rank labels - reverse if flipped
    const files = isFlipped
        ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a']
        : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const ranks = isFlipped
        ? ['1', '2', '3', '4', '5', '6', '7', '8']
        : ['8', '7', '6', '5', '4', '3', '2', '1'];

    const boardSize = BOARD_SIZE * CELL_SIZE + PADDING * 2;

    // Convert display position to actual board position
    const getActualPosition = (displayRow, displayCol) => {
        if (isFlipped) {
            return {
                row: 7 - displayRow,
                col: 7 - displayCol
            };
        }
        return { row: displayRow, col: displayCol };
    };

    return (
        <div className="board-wrapper">
            <div
                ref={boardRef}
                className={`board ${gameStatus === 'check' ? 'in-check' : ''} ${drag ? 'dragging' : ''}`}
                style={{
                    width: boardSize,
                    height: boardSize,
                    backgroundImage: `url(${activeBoardTheme.img})`,
                    '--theme-color': activeBoardTheme.color,
                    '--piece-filter-white': activePieceTheme.whiteFilter,
                    '--piece-filter-black': activePieceTheme.blackFilter
                }}
            >
                {/* Rank labels (1-8) */}
                <div className="rank-labels">
                    {ranks.map((rank, i) => (
                        <div
                            key={`rank-${i}`}
                            className="label"
                            style={{ top: PADDING + i * CELL_SIZE + CELL_SIZE / 2 }}
                        >
                            {rank}
                        </div>
                    ))}
                </div>

                {/* File labels (a-h) */}
                <div className="file-labels">
                    {files.map((file, i) => (
                        <div
                            key={`file-${i}`}
                            className="label"
                            style={{ left: PADDING + i * CELL_SIZE + CELL_SIZE / 2 }}
                        >
                            {file}
                        </div>
                    ))}
                </div>

                {/* Board cells */}
                {Array.from({ length: 64 }).map((_, index) => {
                    const displayRow = Math.floor(index / 8);
                    const displayCol = index % 8;

                    // Get actual board position (may be flipped)
                    const { row, col } = getActualPosition(displayRow, displayCol);

                    const piece = board[row][col];
                    const isLight = (row + col) % 2 === 0;
                    const selected = isSelected(row, col);
                    const valid = isValidMove(row, col);
                    const capture = isCapture(row, col);
                    const isDragged = drag?.row === row && drag?.col === col;
                    const isDragOver = drag?.over?.row === row && drag?.over?.col === col;

                    return (
                        <div
                            key={`cell-${displayRow}-${displayCol}`}
                            className={`
                                cell 
                                ${isLight ? 'light' : 'dark'}
                                ${selected ? 'selected' : ''}
                                ${valid ? 'valid-move' : ''}
                                ${capture ? 'capture' : ''}
                                ${isDragOver ? 'drag-over' : ''}
                                ${piece && piece.color === currentPlayer ? 'can-select' : ''}
                            `}
                            style={{
                                left: PADDING + displayCol * CELL_SIZE,
                                top: PADDING + displayRow * CELL_SIZE,
                                width: CELL_SIZE,
                                height: CELL_SIZE
                            }}
                            onClick={() => handleCellClick(row, col)}
                            onPointerDown={(e) => handlePointerDown(e, row, col)}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerCancel={handlePointerCancel}
                        >
                            {piece && (
                                <img
                                    src={PIECE_IMAGES[piece.color][piece.type]}
                                    alt={`${piece.color} ${piece.type}`}
                                    className={`piece-img ${piece.color} ${isDragged ? 'dragged' : ''}`}
                                    draggable={false}
                                    style={isDragged ? {
                                        transform: `translate(${drag.dx}px, ${drag.dy}px) scale(1.15) translateY(-20%)`
                                    } : undefined}
                                />
                            )}
                            {valid && !capture && (
                                <div className="move-indicator" />
                            )}
                            {capture && (
                                <div className="capture-indicator" />
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
