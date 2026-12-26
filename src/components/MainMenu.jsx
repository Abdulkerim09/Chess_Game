import { useEffect, useState } from 'react';
import { PIECES } from '../utils/chessLogic';
import { LEVELS } from '../utils/engine';
import AppearancePanel from './AppearancePanel';
import Icon from './Icon';
import Piece from './Piece';
import './MainMenu.css';

const COLOR_OPTIONS = [
    { id: 'white', name: 'Beyaz', desc: 'Sen başlarsın' },
    { id: 'random', name: 'Rastgele', desc: 'Kura çekilir' },
    { id: 'black', name: 'Siyah', desc: 'Rakip başlar' }
];

const TIME_OPTIONS = [
    { id: 'untimed', name: 'Süresiz', seconds: 0 },
    { id: 'bullet1', name: '1 dk', seconds: 60 },
    { id: 'bullet3', name: '3 dk', seconds: 180 },
    { id: 'blitz5', name: '5 dk', seconds: 300 },
    { id: 'rapid10', name: '10 dk', seconds: 600 },
    { id: 'classical30', name: '30 dk', seconds: 1800 }
];

const LINEUP = [PIECES.PAWN, PIECES.KNIGHT, PIECES.BISHOP, PIECES.ROOK, PIECES.QUEEN, PIECES.KING];

// Arrow keys walk through the menu entries
function handleMenuKeys(e) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const items = [...e.currentTarget.querySelectorAll('button:not(:disabled)')];
    const index = items.indexOf(document.activeElement);
    items[(index + step + items.length) % items.length].focus();
}

function TimePicker({ value, onChange }) {
    return (
        <section>
            <h3>Süre</h3>
            <div className="time-grid">
                {TIME_OPTIONS.map(opt => (
                    <button key={opt.id} className={`btn small ${value === opt.id ? 'selected' : ''}`} aria-pressed={value === opt.id} onClick={() => onChange(opt.id)}>
                        {opt.name}
                    </button>
                ))}
            </div>
        </section>
    );
}

// Eight steps; every step up to the chosen one is lit
function LevelPicker({ value, onChange }) {
    return (
        <section>
            <h3>Stockfish seviyesi</h3>
            <div className="level-steps">
                {LEVELS.map(({ id, name }) => (
                    <button
                        key={id}
                        className={`btn level-step ${id <= value ? 'selected' : ''}`}
                        style={{ '--step': id }}
                        aria-pressed={id === value}
                        aria-label={`Seviye ${id}, ${name}`}
                        onClick={() => onChange(id)}
                    >
                        {id}
                    </button>
                ))}
            </div>
            <p className="level-name">Seviye {value}: {LEVELS[value - 1].name}</p>
        </section>
    );
}

export default function MainMenu({ onStartGame }) {
    const [view, setView] = useState('main'); // main, ai-setup, local-setup, settings
    const [level, setLevel] = useState(1);
    const [timeControl, setTimeControl] = useState('untimed');
    const [colorChoice, setColorChoice] = useState('white');

    const goBack = () => setView('main');

    useEffect(() => {
        const onKey = e => { if (e.key === 'Escape') setView('main'); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const start = (isAI) => {
        const { seconds } = TIME_OPTIONS.find(t => t.id === timeControl);
        onStartGame({
            mode: isAI ? 'ai' : 'local',
            isAI,
            isTimed: seconds > 0,
            timePerPlayer: seconds,
            ...(isAI && { aiLevel: level, colorChoice })
        });
    };

    if (view === 'settings') {
        return <AppearancePanel onClose={goBack} />;
    }

    const actions = (isAI) => (
        <div className="setup-actions">
            <button className="btn" onClick={goBack}><Icon name="back" />Geri</button>
            <button className="btn primary" onClick={() => start(isAI)}><Icon name="play" />Oyunu başlat</button>
        </div>
    );

    return (
        <div className="main-menu">
            {view === 'main' && <h1 className="logo">SATRANÇ</h1>}
            <div className="lineup" aria-hidden="true">
                {LINEUP.map(type => <Piece key={`w-${type}`} color="white" type={type} shape="tall" />)}
                {[...LINEUP].reverse().map(type => <Piece key={`b-${type}`} color="black" type={type} shape="tall" />)}
            </div>

            <div className="window">
                {view === 'main' && (
                    <nav className="menu-list" onKeyDown={handleMenuKeys}>
                        <button className="menu-item" onClick={() => setView('ai-setup')}>
                            <Icon name="computer" />
                            <span className="menu-item-name">Bilgisayara karşı</span>
                            <span className="menu-item-hint">8 seviye</span>
                        </button>
                        <button className="menu-item" onClick={() => setView('local-setup')}>
                            <Icon name="duo" />
                            <span className="menu-item-name">Yerel oyun</span>
                            <span className="menu-item-hint">2 oyuncu</span>
                        </button>
                        <button className="menu-item" disabled>
                            <Icon name="globe" />
                            <span className="menu-item-name">Çevrimiçi</span>
                            <span className="menu-item-hint">Yakında</span>
                        </button>
                        <button className="menu-item" onClick={() => setView('settings')}>
                            <Icon name="brush" />
                            <span className="menu-item-name">Görünüm</span>
                            <span className="menu-item-hint">Tasarım, tahta, taşlar</span>
                        </button>
                    </nav>
                )}

                {view === 'ai-setup' && (
                    <>
                        <h2 className="window-title">Bilgisayara karşı</h2>
                        <LevelPicker value={level} onChange={setLevel} />
                        <section>
                            <h3>Rengin</h3>
                            <div className="color-grid">
                                {COLOR_OPTIONS.map(opt => (
                                    <button key={opt.id} className={`choice ${colorChoice === opt.id ? 'selected' : ''}`} aria-pressed={colorChoice === opt.id} onClick={() => setColorChoice(opt.id)}>
                                        {opt.id === 'random' ? (
                                            <span className="half-king">
                                                <Piece color="white" type={PIECES.KING} shape="short" />
                                                <Piece color="black" type={PIECES.KING} shape="short" />
                                            </span>
                                        ) : <Piece color={opt.id} type={PIECES.KING} shape="short" />}
                                        <span className="choice-name">{opt.name}</span>
                                        <span className="choice-desc">{opt.desc}</span>
                                    </button>
                                ))}
                            </div>
                        </section>
                        <TimePicker value={timeControl} onChange={setTimeControl} />
                        {actions(true)}
                    </>
                )}

                {view === 'local-setup' && (
                    <>
                        <h2 className="window-title">Yerel oyun</h2>
                        <TimePicker value={timeControl} onChange={setTimeControl} />
                        {actions(false)}
                    </>
                )}
            </div>
        </div>
    );
}
