import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { AppearanceProvider } from './context/AppearanceContext.jsx'
import { prepareSprites } from './pixel/sprites.js'

// Sprites are recoloured from their pixel data, so they must be loaded first
prepareSprites().then(() => {
    createRoot(document.getElementById('root')).render(
        <StrictMode>
            <AppearanceProvider>
                <App />
            </AppearanceProvider>
        </StrictMode>,
    )
})
