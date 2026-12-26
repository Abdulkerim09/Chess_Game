import { useEffect, useState } from 'react';
import { useGame } from '../context/GameContext';
import Icon from './Icon';
import Piece from './Piece';
import './StatusBar.css';

function PlayerCard({ color }) {
    const { currentPlayer, capturedPieces, isAI, network, opponentColor, aiLevel, isTimed, whiteTime, blackTime, formatTime, isGameOver } = useGame();
    const time = color === 'white' ? whiteTime : blackTime;
    const opponent = color === 'white' ? 'black' : 'white';
    const colorName = color === 'white' ? 'Beyaz' : 'Siyah';
    const rival = network?.state.players[color];
    const name = rival ? rival.name : !isAI ? colorName : color === opponentColor ? 'Stockfish' : 'Sen';
    const urgency = time < 30 ? 'critical' : time < 60 ? 'low' : '';

    return (
        <div className={`window player-card ${color} ${currentPlayer === color && !isGameOver ? 'active' : ''}`}>
            <div className="player-head">
                <Piece color={color} type="king" shape="short" />
                <span>
                    <span className="player-name">{name}</span>
                    {rival && <span className="player-level">{color === opponentColor ? colorName : `${colorName}, sen`}</span>}
                    {rival && !rival.online && color === opponentColor && <span className="player-level offline">Bağlantısı koptu</span>}
                    {isAI && color === opponentColor && <span className="player-level">Seviye {aiLevel}</span>}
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

// Draw offers and resigning in a network game
function RoomActions() {
    const { network, opponentColor, playerColor, isGameOver } = useGame();
    const [confirming, setConfirming] = useState(false);
    const { drawOffer } = network.state;

    useEffect(() => {
        if (!confirming) return undefined;
        const timer = setTimeout(() => setConfirming(false), 3000);
        return () => clearTimeout(timer);
    }, [confirming]);

    if (drawOffer === opponentColor && !isGameOver) {
        return (
            <div className="offer" role="alert">
                <p>Rakip beraberlik istiyor</p>
                <div className="button-pair">
                    <button className="btn primary" onClick={() => network.act('offer')}>Kabul</button>
                    <button className="btn" onClick={() => network.act('decline')}>Reddet</button>
                </div>
            </div>
        );
    }

    return (
        <div className="button-pair">
            <button className="btn" disabled={isGameOver || drawOffer === playerColor} onClick={() => network.act('offer')}>
                {drawOffer === playerColor ? 'Soruldu' : 'Berabere'}
            </button>
            <button className={`btn ${confirming ? 'primary' : ''}`} disabled={isGameOver} onClick={() => (confirming ? network.act('resign') : setConfirming(true))}>
                {confirming ? 'Emin misin?' : 'Pes et'}
            </button>
        </div>
    );
}

export default function StatusBar({ onBackToMenu, onOpenAppearance }) {
    const { currentPlayer, gameStatus, moveHistory, isAI, hasOpponent, network, opponentColor, isAIThinking, playerColor } = useGame();
    const bottom = hasOpponent ? playerColor : 'white';
    const top = bottom === 'white' ? 'black' : 'white';

    const getStatusText = () => {
        switch (gameStatus) {
            case 'checkmate': return 'Şah mat!';
            case 'stalemate': return 'Pat, berabere';
            case 'timeout': return 'Süre doldu!';
            case 'resign': return 'Pes edildi';
            case 'draw': return 'Berabere';
            case 'left': return 'Rakip ayrıldı';
            default:
        }
        if (isAIThinking) return 'Düşünüyor';
        if (gameStatus === 'check') return 'Şah!';
        if (isAI) return currentPlayer === opponentColor ? 'Bilgisayarda' : 'Sıra sende';
        if (network) return currentPlayer === opponentColor ? 'Sıra rakipte' : 'Sıra sende';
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
                {network ? <RoomActions /> : <button className="btn" onClick={onBackToMenu}><Icon name="home" />Ana menü</button>}
            </div>
        </aside>
    );
}
