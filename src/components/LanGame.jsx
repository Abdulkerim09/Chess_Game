import { useEffect } from 'react';
import { GameProvider } from '../context/GameContext';
import { useRoom } from '../utils/lan';
import Icon from './Icon';
import Piece from './Piece';
import './Lan.css';

function Notice({ title, children, onLeave }) {
    return (
        <div className="overlay">
            <div className="window modal" role="alertdialog" aria-label={title}>
                <h2 className="modal-title">{title}</h2>
                <p className="modal-text">{children}</p>
                <div className="modal-actions">
                    <button className="btn" onClick={onLeave}><Icon name="home" />Ana menü</button>
                </div>
            </div>
        </div>
    );
}

export default function LanGame({ session, onLeave, children }) {
    const network = useRoom(session);
    const { state, connected, gone, resets, act } = network;

    const leave = () => {
        act('leave');
        onLeave();
    };

    // Nothing to come back to when the room is closed
    useEffect(() => {
        if (gone && !state) onLeave();
    }, [gone, state, onLeave]);

    if (!state) {
        return connected ? null : <Notice title="Bağlanılıyor" onLeave={leave}>Odaya ulaşılmaya çalışılıyor<span className="dots" /></Notice>;
    }

    return (
        <>
            {state.status === 'waiting' ? (
                <div className="window waiting-room">
                    <h2 className="window-title">Rakip bekleniyor<span className="dots" /></h2>
                    <div className="waiting-pieces" aria-hidden="true">
                        <Piece color="white" type="king" shape="tall" zoom={2} />
                        <Piece color="black" type="king" shape="tall" zoom={2} />
                    </div>
                    <p className="lan-text">Aynı ağdaki bilgisayarlarda odan listede görünür. Telefondan ya da tarayıcıdan katılmak için şu adresi açın:</p>
                    <p className="address">http://{session.address}</p>
                    <p className="lan-text small">Bağlanamıyorlarsa bu bilgisayarın güvenlik duvarında 8765 portuna izin ver.</p>
                    <div className="setup-actions">
                        <button className="btn" onClick={leave}><Icon name="back" />Odayı kapat</button>
                    </div>
                </div>
            ) : (
                <GameProvider
                    key={`${state.game}/${resets}`}
                    gameSettings={{ colorChoice: state.you, isTimed: state.seconds > 0, timePerPlayer: state.seconds }}
                    network={network}
                >
                    {children(leave)}
                </GameProvider>
            )}
            {gone ? <Notice title="Oda kapandı" onLeave={onLeave}>Bu oda artık yok.</Notice>
                : !connected && <Notice title="Bağlantı koptu" onLeave={leave}>Yeniden bağlanılıyor<span className="dots" /></Notice>}
        </>
    );
}
