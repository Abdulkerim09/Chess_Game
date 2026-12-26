import { useGame } from '../context/GameContext';
import Icon from './Icon';
import Piece from './Piece';
import './StatusBar.css';

function PlayerCard({ color }) {
    const { currentPlayer, capturedPieces, isAI, aiColor, aiLevel, isTimed, whiteTime, blackTime, formatTime, isGameOver } = useGame();
    const time = color === 'white' ? whiteTime : blackTime;
    const opponent = color === 'white' ? 'black' : 'white';
    const colorName = color === 'white' ? 'Beyaz' : 'Siyah';
    const name = !isAI ? colorName : color === aiColor ? 'Stockfish' : 'Sen';
    const urgency = time < 30 ? 'critical' : time < 60 ? 'low' : '';

    return (
        <div className={`window player-card ${color} ${currentPlayer === color && !isGameOver ? 'active' : ''}`}>
            <div className="player-head">
                <Piece color={color} type="king" shape="short" />
                <span>
                    <span className="player-name">{name}</span>
                    {isAI && color === aiColor && <span className="player-level">Seviye {aiLevel}</span>}
                </span>
            </div>
            {isTimed && <div className={`timer ${urgency}`}>{formatTime(time)}</div>}
            <div className="captured">
                {capturedPieces[opponent].map((type, i) => (
                    <Piece key={i} color={opponent} type={type} shape="short" />
                ))}
            </div>
        </div>
    );
}

export default function StatusBar({ onBackToMenu, onOpenAppearance }) {
    const { currentPlayer, gameStatus, moveHistory, isAI, aiColor, isAIThinking, playerColor } = useGame();
    const bottom = isAI ? playerColor : 'white';
    const top = bottom === 'white' ? 'black' : 'white';

    const getStatusText = () => {
        switch (gameStatus) {
            case 'checkmate': return 'Şah mat!';
            case 'stalemate': return 'Pat, berabere';
            case 'timeout': return 'Süre doldu!';
            default:
        }
        if (isAIThinking) return 'Düşünüyor';
        if (gameStatus === 'check') return 'Şah!';
        if (isAI) return currentPlayer === aiColor ? 'Bilgisayarda' : 'Sıra sende';
        return currentPlayer === 'white' ? 'Sıra beyazda' : 'Sıra siyahta';
    };

    return (
        <aside className="side-panel">
            <PlayerCard color={top} />
            <div className={`turn-sign ${gameStatus} ${isAIThinking ? 'thinking' : ''}`} role="status">
                <span className="turn-text">{getStatusText()}</span>
                <span className="move-count">Hamle {Math.floor(moveHistory.length / 2) + 1}</span>
            </div>
            <PlayerCard color={bottom} />
            <div className="panel-actions">
                <button className="btn" onClick={onOpenAppearance}><Icon name="brush" />Görünüm</button>
                <button className="btn" onClick={onBackToMenu}><Icon name="home" />Ana menü</button>
            </div>
        </aside>
    );
}
