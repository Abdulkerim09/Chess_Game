import { useState, useCallback } from 'react';
import Scene from './components/Scene';
import AppearancePanel from './components/AppearancePanel';
import { GameProvider } from './context/GameContext';
import MainMenu from './components/MainMenu';
import Board from './components/Board';
import StatusBar from './components/StatusBar';
import GameOverModal from './components/GameOverModal';
import PromotionModal from './components/PromotionModal';
import { useGame } from './context/GameContext';
import './App.css';

// Game component that uses context
function Game({ onBackToMenu }) {
    const { pendingPromotion, handlePromotion } = useGame();
    const [showAppearance, setShowAppearance] = useState(false);

    return (
        <>
            <div className="game">
                <Board />
                <StatusBar onBackToMenu={onBackToMenu} onOpenAppearance={() => setShowAppearance(true)} />
            </div>
            <GameOverModal onBackToMenu={onBackToMenu} />
            {pendingPromotion && (
                <PromotionModal
                    color={pendingPromotion.color}
                    onSelect={handlePromotion}
                />
            )}
            {showAppearance && (
                <div className="overlay">
                    <AppearancePanel onClose={() => setShowAppearance(false)} />
                </div>
            )}
        </>
    );
}

function App() {
    const [gameMode, setGameMode] = useState('menu'); // menu, playing
    const [gameSettings, setGameSettings] = useState({});

    const handleStartGame = useCallback((settings) => {
        setGameSettings(settings);
        setGameMode('playing');
    }, []);

    const handleBackToMenu = useCallback(() => {
        setGameMode('menu');
        setGameSettings({});
    }, []);

    return (
        <div className="game-container">
            <Scene />
            {gameMode === 'menu' && (
                <MainMenu onStartGame={handleStartGame} />
            )}

            {gameMode === 'playing' && (
                <GameProvider gameSettings={gameSettings}>
                    <Game onBackToMenu={handleBackToMenu} />
                </GameProvider>
            )}
        </div>
    );
}

export default App;
