import { useGame } from '../context/GameContext';
import Icon from './Icon';
import Piece from './Piece';
import './Modals.css';

export default function GameOverModal({ onBackToMenu }) {
    const { isGameOver, winner, gameStatus, restartGame, isAI, aiColor } = useGame();

    if (!isGameOver) return null;

    const isDraw = gameStatus === 'stalemate';
    const title = isDraw ? 'Berabere'
        : isAI ? (winner === aiColor ? 'Kaybettin' : 'Kazandın!')
            : winner === 'white' ? 'Beyaz kazandı!' : 'Siyah kazandı!';
    const reason = isDraw ? 'Pat: oynanacak hamle kalmadı'
        : gameStatus === 'timeout' ? 'Süre doldu' : 'Şah mat';
    const loser = winner === 'white' ? 'black' : 'white';

    return (
        <div className="overlay">
            <div className="window modal" role="dialog" aria-label={title}>
                <div className={`podium ${isDraw ? 'draw' : ''}`} aria-hidden="true">
                    <Piece color={isDraw ? 'white' : winner} type="king" shape="tall" zoom={2} />
                    <Piece color={isDraw ? 'black' : loser} type="king" shape="tall" zoom={2} className="fallen" />
                </div>
                <h2 className="modal-title">{title}</h2>
                <p className="modal-text">{reason}</p>
                <div className="modal-actions">
                    <button className="btn" onClick={onBackToMenu}><Icon name="home" />Ana menü</button>
                    <button className="btn primary" onClick={restartGame}><Icon name="play" />Tekrar oyna</button>
                </div>
            </div>
        </div>
    );
}
