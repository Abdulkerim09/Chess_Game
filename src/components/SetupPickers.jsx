import { PIECES } from '../utils/chessLogic';
import Piece from './Piece';

const COLOR_OPTIONS = [
    { id: 'white', name: 'Beyaz', desc: 'Sen başlarsın' },
    { id: 'random', name: 'Rastgele', desc: 'Kura çekilir' },
    { id: 'black', name: 'Siyah', desc: 'Rakip başlar' }
];

export const TIME_OPTIONS = [
    { id: 'untimed', name: 'Süresiz', seconds: 0 },
    { id: 'bullet1', name: '1 dk', seconds: 60 },
    { id: 'bullet3', name: '3 dk', seconds: 180 },
    { id: 'blitz5', name: '5 dk', seconds: 300 },
    { id: 'rapid10', name: '10 dk', seconds: 600 },
    { id: 'classical30', name: '30 dk', seconds: 1800 }
];

export function TimePicker({ value, onChange }) {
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

export function ColorPicker({ value, onChange }) {
    return (
        <section>
            <h3>Rengin</h3>
            <div className="color-grid">
                {COLOR_OPTIONS.map(opt => (
                    <button key={opt.id} className={`choice ${value === opt.id ? 'selected' : ''}`} aria-pressed={value === opt.id} onClick={() => onChange(opt.id)}>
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
    );
}
