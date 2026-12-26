import { useEffect, useRef } from 'react';
import { BOARD_THEMES, DESIGNS, PIECE_SHAPES, PIECE_THEMES } from '../utils/theme';
import { BORDER, CELL, getBoardImage } from '../pixel/board';
import { createCanvas, loadImage } from '../pixel/draw';
import { useAppearance } from '../context/AppearanceContext';
import { SceneThumb } from './Scene';
import Piece from './Piece';
import Icon from './Icon';
import './AppearancePanel.css';

// The top left 2x2 squares of the real board
function BoardSwatch({ theme }) {
    const ref = useRef(null);
    useEffect(() => {
        let active = true;
        loadImage(getBoardImage(theme)).then(img => {
            if (!active || !ref.current) return;
            const [canvas, ctx] = createCanvas(CELL * 2, CELL);
            ctx.drawImage(img, -BORDER, -BORDER);
            ref.current.getContext('2d').drawImage(canvas, 0, 0);
        });
        return () => { active = false; };
    }, [theme]);
    return <canvas ref={ref} width={CELL * 2} height={CELL} className="board-swatch" />;
}

function Choice({ selected, onClick, name, children, className = '' }) {
    return (
        <button className={`choice ${className} ${selected ? 'selected' : ''}`} aria-pressed={selected} onClick={onClick}>
            {children}
            <span className="choice-name">{name}</span>
        </button>
    );
}

export default function AppearancePanel({ onClose }) {
    const { settings, update, chooseDesign } = useAppearance();

    return (
        <div className="window appearance">
            <h2 className="window-title">Görünüm</h2>

            <section>
                <h3>Tasarım</h3>
                <div className="design-grid">
                    {DESIGNS.map(d => (
                        <Choice key={d.id} name={d.name} className="design" selected={settings.design === d.id} onClick={() => chooseDesign(d.id)}>
                            <SceneThumb scene={d.scene} />
                        </Choice>
                    ))}
                </div>
            </section>

            <section>
                <h3>Tahta</h3>
                <div className="board-grid">
                    {BOARD_THEMES.map(b => (
                        <Choice key={b.id} name={b.name} selected={settings.board === b.id} onClick={() => update({ board: b.id })}>
                            <BoardSwatch theme={b} />
                        </Choice>
                    ))}
                </div>
            </section>

            <section>
                <h3>Taşlar</h3>
                <div className="piece-grid">
                    {PIECE_THEMES.map(p => (
                        <Choice key={p.id} name={p.name} selected={settings.pieces === p.id} onClick={() => update({ pieces: p.id })}>
                            <span className="piece-pair">
                                <Piece color="white" type="knight" theme={p.id} shape="short" />
                                <Piece color="black" type="queen" theme={p.id} shape="short" />
                            </span>
                        </Choice>
                    ))}
                </div>
            </section>

            <div className="toggle-row">
                <div className="toggle">
                    <h3>Taş boyu</h3>
                    {PIECE_SHAPES.map(s => (
                        <button key={s.id} className={`btn small ${settings.shape === s.id ? 'selected' : ''}`} aria-pressed={settings.shape === s.id} onClick={() => update({ shape: s.id })}>
                            {s.name}
                        </button>
                    ))}
                </div>
                <div className="toggle">
                    <h3>Hareketli arka plan</h3>
                    {[[true, 'Açık'], [false, 'Kapalı']].map(([value, name]) => (
                        <button key={name} className={`btn small ${settings.animated === value ? 'selected' : ''}`} aria-pressed={settings.animated === value} onClick={() => update({ animated: value })}>
                            {name}
                        </button>
                    ))}
                </div>
                <button className="btn primary" onClick={onClose}><Icon name="check" />Tamam</button>
            </div>
        </div>
    );
}
