// Designs. A design bundles a scene, an interface palette and a matching
// board and piece set; board and pieces can still be swapped one by one.

export const DESIGNS = [
    {
        id: 'castle', name: 'Kale', scene: 'castle', board: 'stone', pieces: 'granite',
        ui: {
            ink: '#1f1f29', panel: '#454d5f', hi: '#6d7890', lo: '#2f3546', well: '#363d4e',
            text: '#eaf0d8', muted: '#b3bdca', accent: '#e8b04a', accentHi: '#fbe08a', accentLo: '#a8682f'
        }
    },
    {
        id: 'forest', name: 'Orman', scene: 'forest', board: 'meadow', pieces: 'wood',
        ui: {
            ink: '#1b2b24', panel: '#386048', hi: '#6a9a62', lo: '#264538', well: '#2c4f3e',
            text: '#f3f0cf', muted: '#c0d3a8', accent: '#f0c04f', accentHi: '#fbe79a', accentLo: '#a9762f'
        }
    },
    {
        id: 'tavern', name: 'Han', scene: 'tavern', board: 'walnut', pieces: 'wood',
        ui: {
            ink: '#241718', panel: '#6b443f', hi: '#a8735a', lo: '#472c2b', well: '#553532',
            text: '#f5e8c0', muted: '#dcc09a', accent: '#e2a24a', accentHi: '#fbe08a', accentLo: '#98582f'
        }
    },
    {
        id: 'desert', name: 'Çöl', scene: 'desert', board: 'sandstone', pieces: 'gold',
        ui: {
            ink: '#2e1a2b', panel: '#84443f', hi: '#cf8052', lo: '#582d38', well: '#6b373b',
            text: '#fcebc0', muted: '#efc9a0', accent: '#f6c445', accentHi: '#fdf0b8', accentLo: '#b3692f'
        }
    },
    {
        id: 'winter', name: 'Kış Gecesi', scene: 'winter', board: 'ice', pieces: 'frost',
        ui: {
            ink: '#10162b', panel: '#30446b', hi: '#6785b0', lo: '#1f2d4d', well: '#26375a',
            text: '#eef6fb', muted: '#aec5de', accent: '#86d3dc', accentHi: '#dcf7f5', accentLo: '#3f7f9c'
        }
    },
    {
        id: 'handheld', name: 'El Konsolu', scene: 'handheld', board: 'lcd', pieces: 'lcd',
        ui: {
            ink: '#16301f', panel: '#c9dc7a', hi: '#dcea9c', lo: '#86a63a', well: '#b4cb62',
            text: '#16301f', muted: '#33552a', accent: '#3a5f2c', accentHi: '#86a63a', accentLo: '#16301f', accentText: '#dcea9c', alert: '#3a5f2c', alertHi: '#86a63a'
        }
    }
];

// light/dark: [base, highlight, shade]; mark: tint of the last move
export const BOARD_THEMES = [
    { id: 'stone', name: 'Taş', texture: 'stone', mark: '#e8b04a', light: ['#c9cdc0', '#dfe3d2', '#a9afaa'], dark: ['#7b8597', '#8d98aa', '#666f82'], frame: ['#454d5f', '#6d7890', '#2f3546'], line: '#1f1f29', label: '#eaf0d8' },
    { id: 'meadow', name: 'Çayır', texture: 'grass', mark: '#f0dc4f', light: ['#c5d68c', '#dbe7a6', '#a9bf72'], dark: ['#7aa65a', '#8fbb68', '#639049'], frame: ['#6b4a3a', '#94694c', '#49312b'], line: '#2a2420', label: '#f3f0cf' },
    { id: 'walnut', name: 'Ceviz', texture: 'wood', mark: '#a4b832', light: ['#e2c58f', '#efd8a8', '#cba970'], dark: ['#a8694e', '#ba7b5c', '#8f543f'], frame: ['#5f3a35', '#8a5a4d', '#40272a'], line: '#241718', label: '#f5e8c0' },
    { id: 'sandstone', name: 'Kumtaşı', texture: 'sand', mark: '#f8d23c', light: ['#f3d999', '#fbe8b5', '#dfbd78'], dark: ['#cf8a55', '#de9e68', '#b57245'], frame: ['#84443f', '#b8674c', '#582d38'], line: '#2e1a2b', label: '#fcebc0' },
    { id: 'ice', name: 'Buz', texture: 'ice', mark: '#2fbf9c', light: ['#d6e8f0', '#f4fbfd', '#b5cfdf'], dark: ['#7fa6c7', '#9dc0d9', '#668db1'], frame: ['#30446b', '#6785b0', '#1f2d4d'], line: '#10162b', label: '#eef6fb' },
    { id: 'marble', name: 'Mermer', texture: 'marble', mark: '#d9a441', light: ['#ece8df', '#faf7ef', '#cfc9c2'], dark: ['#8a7f8c', '#9d92a0', '#736877'], frame: ['#413a42', '#6b606d', '#2a252d'], line: '#1a171d', label: '#ece8df' },
    { id: 'lcd', name: 'LCD', texture: 'lcd', mark: '#3a5f2c', light: ['#c9dc7a', '#c9dc7a', '#b4cb62'], dark: ['#9dba4c', '#9dba4c', '#86a63a'], frame: ['#3a5f2c', '#86a63a', '#16301f'], line: '#16301f', label: '#c9dc7a' },
    { id: 'plain', name: 'Sade', texture: 'plain', mark: '#e8b04a', light: ['#eaf0d8', '#eaf0d8', '#eaf0d8'], dark: ['#7c89a0', '#7c89a0', '#7c89a0'], frame: ['#596070', '#96a2b3', '#413a42'], line: '#1f1f29', label: '#eaf0d8' }
];

// Colours replacing the original sprite tones: [shade, base, light]
export const PIECE_THEMES = [
    { id: 'granite', name: 'Granit', ink: '#1f1f29', white: ['#7c89a0', '#c6cfd6', '#f8fae9'], black: ['#302c38', '#4b5162', '#8792a5'] },
    { id: 'wood', name: 'Ahşap', ink: '#241718', white: ['#a8735a', '#ead9a4', '#fbf6dc'], black: ['#472c2b', '#84483f', '#d29a68'] },
    { id: 'gold', name: 'Altın ve Obsidyen', ink: '#21141f', white: ['#b3692f', '#f2bd48', '#fdf3b4'], black: ['#2b2036', '#4b3a60', '#9279ad'] },
    { id: 'frost', name: 'Buz ve Ateş', ink: '#141a30', white: ['#5d95bd', '#b9e2ec', '#fbffff'], black: ['#6b2338', '#b33f42', '#f5a05a'] },
    { id: 'jewel', name: 'Zümrüt ve Yakut', ink: '#1b1a26', white: ['#2c7a5e', '#58c088', '#d3f6b8'], black: ['#4f1c46', '#96295c', '#ec7f90'] },
    { id: 'lcd', name: 'LCD', ink: '#16301f', white: ['#86a63a', '#dcea9c', '#f1f8c6'], black: ['#16301f', '#3a5f2c', '#86a63a'] }
];

export const PIECE_SHAPES = [
    { id: 'tall', name: 'Uzun' },
    { id: 'short', name: 'Kısa' }
];

export const findById = (list, id) => list.find(item => item.id === id) || list[0];
