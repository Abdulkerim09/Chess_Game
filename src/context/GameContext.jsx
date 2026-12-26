import { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import {
    createInitialBoard,
    getValidMoves,
    makeMove,
    getGameStatus,
    getCapturedPieces,
    PIECES
} from '../utils/chessLogic';
import { askStockfish, fromUci, toUci } from '../utils/engine';
import { useRemoteClocks } from '../utils/lan';
import { getBestMove, isPromotionMove } from '../utils/chessAI';

const GameContext = createContext(null);

const MIN_THINKING_MS = 500; // an instant answer feels unnatural

const resolveColor = choice => (choice === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : choice);

// network: the room from useRoom() when the opponent plays on another computer
export function GameProvider({ children, gameSettings = {}, network = null }) {
    const {
        isAI = false,
        aiLevel = 1,
        isTimed = false,
        timePerPlayer = 600, // 10 minutes in seconds
        colorChoice = 'white' // white, black or random
    } = gameSettings;

    const [playerColor, setPlayerColor] = useState(() => resolveColor(colorChoice));
    const opponentColor = playerColor === 'white' ? 'black' : 'white';

    const hasOpponent = isAI || Boolean(network);
    const remote = network?.state;
    const remoteClocks = useRemoteClocks(remote);

    const initialBoard = createInitialBoard();

    const [board, setBoard] = useState(initialBoard);
    const [currentPlayer, setCurrentPlayer] = useState('white');
    const [selectedPiece, setSelectedPiece] = useState(null);
    const [validMoves, setValidMoves] = useState([]);
    const [gameStatus, setGameStatus] = useState('playing');
    const [winner, setWinner] = useState(null);
    const [enPassantTarget, setEnPassantTarget] = useState(null);
    const [moveHistory, setMoveHistory] = useState([]);
    const [capturedPieces, setCapturedPieces] = useState({ white: [], black: [] });

    // Promotion state
    const [pendingPromotion, setPendingPromotion] = useState(null);

    // AI state
    const [isAIThinking, setIsAIThinking] = useState(false);

    // Timer state
    const [whiteTime, setWhiteTime] = useState(timePerPlayer);
    const [blackTime, setBlackTime] = useState(timePerPlayer);
    const timerRef = useRef(null);

    // Check if game is still active (not ended)
    const isGameActive = gameStatus === 'playing' || gameStatus === 'check';

    // Timer effect
    useEffect(() => {
        if (network || !isTimed || !isGameActive || pendingPromotion || isAIThinking) {
            if (timerRef.current) {
                clearInterval(timerRef.current);
                timerRef.current = null;
            }
            return;
        }

        timerRef.current = setInterval(() => {
            if (currentPlayer === 'white') {
                setWhiteTime(prev => {
                    if (prev <= 1) {
                        clearInterval(timerRef.current);
                        setGameStatus('timeout');
                        setWinner('black');
                        return 0;
                    }
                    return prev - 1;
                });
            } else {
                setBlackTime(prev => {
                    if (prev <= 1) {
                        clearInterval(timerRef.current);
                        setGameStatus('timeout');
                        setWinner('white');
                        return 0;
                    }
                    return prev - 1;
                });
            }
        }, 1000);

        return () => {
            if (timerRef.current) {
                clearInterval(timerRef.current);
            }
        };
    }, [isTimed, currentPlayer, gameStatus, pendingPromotion, isAIThinking]);

    // AI move effect
    useEffect(() => {
        // AI can move when game is playing or in check (but not checkmate/stalemate/timeout)
        if (!isAI || currentPlayer !== opponentColor || !isGameActive || pendingPromotion) {
            return;
        }

        setIsAIThinking(true);

        let cancelled = false;
        const pause = new Promise(resolve => setTimeout(resolve, MIN_THINKING_MS));
        const search = askStockfish(board, opponentColor, enPassantTarget, aiLevel).catch(error => {
            console.error('Stockfish failed, using the built-in engine:', error);
            return getBestMove(board, opponentColor, enPassantTarget, 'medium');
        });

        Promise.all([search, pause]).then(([aiMove]) => {
            if (cancelled) return;
            if (aiMove) {
                const { fromRow, fromCol, row, col, promotion } = aiMove;
                const promotionType = isPromotionMove(board, fromRow, fromCol, row) ? promotion || PIECES.QUEEN : null;
                executeMove(fromRow, fromCol, row, col, aiMove, promotionType);
            }
            setIsAIThinking(false);
        });

        return () => { cancelled = true; };
    }, [isAI, currentPlayer, opponentColor, gameStatus, board, enPassantTarget, aiLevel, pendingPromotion]);

    // Play the moves that arrived from the room, one per render
    useEffect(() => {
        const uci = remote?.moves[moveHistory.length];
        if (!uci) return;
        const move = fromUci(uci, board, enPassantTarget);
        if (move) executeMove(move.fromRow, move.fromCol, move.row, move.col, move, move.promotion);
        else console.error('Illegal move from the room:', uci);
    }, [remote?.moves, moveHistory, board, enPassantTarget]);

    // The room decides when a game is over (time, resignation, agreed draw...)
    useEffect(() => {
        if (remote?.status !== 'over' || moveHistory.length < remote.moves.length) return;
        setGameStatus(remote.result.reason);
        setWinner(remote.result.winner || 'draw');
        setPendingPromotion(null);
        setSelectedPiece(null);
        setValidMoves([]);
    }, [remote, moveHistory]);

    const selectPiece = useCallback((row, col) => {
        if (gameStatus !== 'playing' && gameStatus !== 'check') return;
        if (pendingPromotion) return;
        if (hasOpponent && currentPlayer === opponentColor) return; // Not our turn

        const piece = board[row][col];

        // If clicking on own piece, select it
        if (piece && piece.color === currentPlayer) {
            setSelectedPiece({ row, col });
            const moves = getValidMoves(board, row, col, enPassantTarget);
            setValidMoves(moves);
            return true;
        }

        // If a piece is selected and clicking on a valid move, make the move
        if (selectedPiece) {
            const move = validMoves.find(m => m.row === row && m.col === col);
            if (move) {
                movePiece(row, col, move);
                return true;
            }
        }

        // Deselect
        setSelectedPiece(null);
        setValidMoves([]);
        return false;
    }, [board, currentPlayer, selectedPiece, validMoves, gameStatus, enPassantTarget, pendingPromotion, hasOpponent, opponentColor, network, moveHistory]);

    const movePiece = useCallback((toRow, toCol, move = {}) => {
        if (!selectedPiece) return false;

        const { row: fromRow, col: fromCol } = selectedPiece;
        const piece = board[fromRow][fromCol];

        // Check if this is a pawn promotion move
        const isPromotion = piece.type === PIECES.PAWN && (toRow === 0 || toRow === 7);

        if (isPromotion) {
            // Store the pending promotion and wait for user selection
            setPendingPromotion({
                fromRow,
                fromCol,
                toRow,
                toCol,
                move,
                color: piece.color
            });
            return true;
        }

        // Execute the move
        executeMove(fromRow, fromCol, toRow, toCol, move);
        return true;
    }, [board, selectedPiece, currentPlayer, network, moveHistory]);

    const executeMove = useCallback((fromRow, fromCol, toRow, toCol, move = {}, promotionType = null) => {
        const piece = board[fromRow][fromCol];

        // Make the move
        const newBoard = makeMove(board, fromRow, fromCol, toRow, toCol, move, promotionType);

        // Calculate en passant target for next move
        let newEnPassantTarget = null;
        if (piece.type === PIECES.PAWN && Math.abs(toRow - fromRow) === 2) {
            newEnPassantTarget = {
                row: (fromRow + toRow) / 2,
                col: fromCol
            };
        }

        // Update state
        setBoard(newBoard);
        setEnPassantTarget(newEnPassantTarget);

        // Record move
        const moveRecord = {
            from: { row: fromRow, col: fromCol },
            to: { row: toRow, col: toCol },
            piece: piece.type,
            color: piece.color,
            captured: board[toRow][toCol],
            promotionType,
            ...move
        };
        setMoveHistory(prev => [...prev, moveRecord]);

        // Update captured pieces
        setCapturedPieces(getCapturedPieces(initialBoard, newBoard));

        // Check game status
        const nextPlayer = currentPlayer === 'white' ? 'black' : 'white';
        const status = getGameStatus(newBoard, nextPlayer, newEnPassantTarget);
        setGameStatus(status);

        // Our own new move goes to the room; replayed ones are already there
        if (network && moveHistory.length >= remote.moves.length) {
            network.sendMove({
                game: remote.game,
                ply: moveHistory.length,
                uci: toUci(fromRow, fromCol, toRow, toCol, promotionType),
                over: status === 'checkmate' || status === 'stalemate' ? status : null
            });
        }

        if (status === 'checkmate') {
            setWinner(currentPlayer);
        } else if (status === 'stalemate') {
            setWinner('draw');
        } else {
            setCurrentPlayer(nextPlayer);
        }

        // Clear selection
        setSelectedPiece(null);
        setValidMoves([]);
    }, [board, currentPlayer, initialBoard, network, remote, moveHistory]);

    const handlePromotion = useCallback((pieceType) => {
        if (!pendingPromotion) return;

        const { fromRow, fromCol, toRow, toCol, move } = pendingPromotion;

        // Execute the move with the selected promotion piece
        executeMove(fromRow, fromCol, toRow, toCol, move, pieceType);

        // Clear pending promotion
        setPendingPromotion(null);
    }, [pendingPromotion, executeMove]);

    const cancelPromotion = useCallback(() => {
        setPendingPromotion(null);
        setSelectedPiece(null);
        setValidMoves([]);
    }, []);

    const restartGame = useCallback(() => {
        const newBoard = createInitialBoard();
        setPlayerColor(resolveColor(colorChoice));
        setBoard(newBoard);
        setCurrentPlayer('white');
        setSelectedPiece(null);
        setValidMoves([]);
        setGameStatus('playing');
        setWinner(null);
        setEnPassantTarget(null);
        setMoveHistory([]);
        setCapturedPieces({ white: [], black: [] });
        setPendingPromotion(null);
        setIsAIThinking(false);
        setWhiteTime(timePerPlayer);
        setBlackTime(timePerPlayer);
    }, [timePerPlayer, colorChoice]);

    // Format time as MM:SS
    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    const value = {
        board,
        currentPlayer,
        selectedPiece,
        validMoves,
        gameStatus,
        winner,
        capturedPieces,
        moveHistory,
        selectPiece,
        restartGame,
        isGameOver: !isGameActive,
        // Promotion
        pendingPromotion,
        handlePromotion,
        cancelPromotion,
        // AI
        isAI,
        hasOpponent,
        network,
        opponentColor,
        aiLevel,
        isAIThinking,
        // Timer
        isTimed,
        whiteTime: network ? remoteClocks.white : whiteTime,
        blackTime: network ? remoteClocks.black : blackTime,
        formatTime,
        // Player color (for board orientation)
        playerColor
    };

    return (
        <GameContext.Provider value={value}>
            {children}
        </GameContext.Provider>
    );
}

export function useGame() {
    const context = useContext(GameContext);
    if (!context) {
        throw new Error('useGame must be used within a GameProvider');
    }
    return context;
}
