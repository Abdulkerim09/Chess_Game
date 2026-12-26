import { useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { useAppearance } from '../context/AppearanceContext';
import { PIECES } from '../utils/chessLogic';
import { BOARD_THEMES, findById } from '../utils/theme';
import { BOARD_H, BOARD_W, BORDER, CELL, getBoardImage } from '../pixel/board';
import Piece from './Piece';
import './Board.css';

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
        moveHistory,
        hasOpponent,
        opponentColor,
        isGameOver
    } = useGame();

    const { settings, screen: { px } } = useAppearance();
    const cellSize = CELL * px;
    const border = BORDER * px;

    // Determine if board should be flipped (when we play black against an opponent)
    const isFlipped = hasOpponent && playerColor === 'black';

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
        const displayCol = Math.floor((clientX - rect.left - border) / cellSize);
        const displayRow = Math.floor((clientY - rect.top - border) / cellSize);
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

    const boardTheme = findById(BOARD_THEMES, settings.board);
    const lastMove = moveHistory[moveHistory.length - 1];

    // King of the side that is in check or mated
    const threatened = gameStatus === 'check' ? currentPlayer
        : gameStatus === 'checkmate' ? (currentPlayer === 'white' ? 'black' : 'white') : null;

    return (
        <div
            ref={boardRef}
            className={`board ${drag ? 'dragging' : ''}`}
            style={{
                width: BOARD_W * px,
                height: BOARD_H * px,
                backgroundImage: `url(${getBoardImage(boardTheme, isFlipped)})`,
                '--mark': boardTheme.mark
            }}
        >
            {Array.from({ length: 64 }).map((_, index) => {
                const displayRow = Math.floor(index / 8);
                const displayCol = index % 8;

                // Get actual board position (may be flipped)
                const { row, col } = getActualPosition(displayRow, displayCol);

                const piece = board[row][col];
                const valid = isValidMove(row, col);
                const capture = isCapture(row, col);
                const isDragged = drag?.row === row && drag?.col === col;
                const isDragOver = drag?.over?.row === row && drag?.over?.col === col;
                const className = [
                    'cell',
                    lastMove?.from.row === row && lastMove.from.col === col && 'last-from',
                    lastMove?.to.row === row && lastMove.to.col === col && 'last-to',
                    isSelected(row, col) && 'selected',
                    valid && 'valid-move',
                    capture && 'capture',
                    isDragOver && 'drag-over',
                    piece?.type === PIECES.KING && piece.color === threatened && 'in-check',
                    piece?.color === currentPlayer && !isGameOver && !(hasOpponent && currentPlayer === opponentColor) && 'can-select'
                ].filter(Boolean).join(' ');

                return (
                    <div
                        key={index}
                        className={className}
                        style={{
                            left: border + displayCol * cellSize,
                            top: border + displayRow * cellSize,
                            width: cellSize,
                            height: cellSize
                        }}
                        onClick={() => handleCellClick(row, col)}
                        onPointerDown={(e) => handlePointerDown(e, row, col)}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerCancel}
                    >
                        {piece && (
                            <Piece
                                color={piece.color}
                                type={piece.type}
                                className={`piece-img ${isDragged ? 'dragged' : ''}`}
                                style={isDragged ? { transform: `translate(${drag.dx}px, ${drag.dy}px)` } : undefined}
                            />
                        )}
                        {valid && !capture && <div className="move-indicator" />}
                        {capture && <div className="capture-indicator" />}
                    </div>
                );
            })}
        </div>
    );
}
