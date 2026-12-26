import { PIECES } from '../utils/chessLogic';
import Piece from './Piece';
import './Modals.css';

const PROMOTION_OPTIONS = [
    { type: PIECES.QUEEN, name: 'Vezir' },
    { type: PIECES.ROOK, name: 'Kale' },
    { type: PIECES.BISHOP, name: 'Fil' },
    { type: PIECES.KNIGHT, name: 'At' }
];

export default function PromotionModal({ color, onSelect }) {
    if (!color) return null;

    return (
        <div className="overlay">
            <div className="window modal" role="dialog" aria-label="Piyon terfisi">
                <h2 className="modal-title">Piyon terfi etti</h2>
                <p className="modal-text">Hangi taşa dönüşsün?</p>
                <div className="promotion-options">
                    {PROMOTION_OPTIONS.map(({ type, name }) => (
                        <button key={type} className="choice promotion-option" onClick={() => onSelect(type)}>
                            <Piece color={color} type={type} shape="tall" />
                            <span className="choice-name">{name}</span>
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
