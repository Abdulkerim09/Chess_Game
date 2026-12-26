import { useGame } from '../context/GameContext';
import Icon from './Icon';
import Piece from './Piece';
import './Modals.css';

export default function GameOverModal({ onBackToMenu }) {
    const { isGameOver, winner, gameStatus, restartGame, hasOpponent, network, playerColor, opponentColor } = useGame();

    if (!isGameOver) return null;

    const isDraw = winner === 'draw';
    const title = isDraw ? 'Berabere'
        : hasOpponent ? (winner === opponentColor ? 'Kaybettin' : 'Kazandın!')
            : winner === 'white' ? 'Beyaz kazandı!' : 'Siyah kazandı!';
    const reason = {
        stalemate: 'Pat: oynanacak hamle kalmadı',
        draw: 'Anlaşmayla beraberlik',
        timeout: 'Süre doldu',
        resign: winner === opponentColor ? 'Pes ettin' : 'Rakip pes etti',
        left: 'Rakip oyundan ayrıldı'
    }[gameStatus] || 'Şah mat';

    const room = network?.state;
    const asked = room?.rematch.includes(playerColor);
    const roomNote = !room ? null
        : room.left ? 'Rakip odadan ayrıldı.'
            : asked ? 'Rakibin cevabı bekleniyor.'
                : room.rematch.length ? 'Rakip rövanş istiyor!' : null;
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
                {roomNote && <p className="modal-text" role="status">{roomNote}</p>}
                <div className="modal-actions">
                    <button className="btn" onClick={onBackToMenu}><Icon name="home" />Ana menü</button>
                    {room
                        ? <button className="btn primary" disabled={asked || Boolean(room.left)} onClick={() => network.act('rematch')}><Icon name="play" />Rövanş</button>
                        : <button className="btn primary" onClick={restartGame}><Icon name="play" />Tekrar oyna</button>}
                </div>
            </div>
        </div>
    );
}
