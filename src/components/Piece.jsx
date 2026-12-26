import { getPieceImage } from '../pixel/sprites';
import { useAppearance } from '../context/AppearanceContext';

// A piece sprite at the global pixel scale (or a multiple of it)
export default function Piece({ color, type, shape, theme, zoom = 1, className = '', ...rest }) {
    const { settings, screen } = useAppearance();
    const form = shape || settings.shape;
    return (
        <img
            src={getPieceImage(theme || settings.pieces, form, color, type)}
            alt={`${color} ${type}`}
            width={16 * zoom * screen.px}
            height={(form === 'tall' ? 32 : 16) * zoom * screen.px}
            draggable={false}
            className={`sprite ${className}`}
            {...rest}
        />
    );
}
