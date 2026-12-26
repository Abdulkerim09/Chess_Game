import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BOARD_THEMES, DESIGNS, PIECE_THEMES, findById } from '../utils/theme';
import { BOARD_H, BOARD_W } from '../pixel/board';

const STORAGE_KEY = 'satranc.appearance';
const PANEL_W = 104;
const AppearanceContext = createContext(null);

function loadSettings() {
    let saved = {};
    try {
        saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
        // Storage can be unavailable or damaged; defaults are fine
    }
    const design = findById(DESIGNS, saved.design);
    return {
        design: design.id,
        board: findById(BOARD_THEMES, saved.board || design.board).id,
        pieces: findById(PIECE_THEMES, saved.pieces || design.pieces).id,
        shape: saved.shape === 'short' ? 'short' : 'tall',
        animated: saved.animated ?? !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    };
}

// Screen pixels per art pixel. Always a whole number of device pixels, so
// every art pixel on the screen has the same size.
function measure() {
    const { innerWidth: w, innerHeight: h, devicePixelRatio: dpr = 1 } = window;
    const wide = w > h;
    const fit = wide
        ? Math.min(w / (BOARD_W + PANEL_W + 24), h / (BOARD_H + 10))
        : Math.min(w / (BOARD_W + 4), h / (BOARD_H + 90));
    const px = Math.max(1, Math.floor(fit * dpr) / dpr);
    return { px, wide, w, h };
}

export function AppearanceProvider({ children }) {
    const [settings, setSettings] = useState(loadSettings);
    const [screen, setScreen] = useState(measure);

    useEffect(() => {
        const onResize = () => setScreen(measure());
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch {
            // Not saved; the choice still holds for this session
        }
    }, [settings]);

    const design = findById(DESIGNS, settings.design);

    useEffect(() => {
        const root = document.documentElement;
        Object.entries({ accentText: design.ui.ink, alert: '#b8382f', alertHi: '#f2937a', ...design.ui }).forEach(([name, value]) => {
            root.style.setProperty(`--${name}`, value);
        });
        root.style.setProperty('--px', `${screen.px}px`);
        root.dataset.layout = screen.wide ? 'wide' : 'tall';
    }, [design, screen]);

    const update = useCallback(patch => setSettings(prev => ({ ...prev, ...patch })), []);
    const chooseDesign = useCallback(id => {
        const { board, pieces } = findById(DESIGNS, id);
        update({ design: id, board, pieces });
    }, [update]);

    const value = useMemo(
        () => ({ settings, design, screen, update, chooseDesign }),
        [settings, design, screen, update, chooseDesign]
    );

    return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
    const context = useContext(AppearanceContext);
    if (!context) throw new Error('useAppearance must be used within an AppearanceProvider');
    return context;
}
