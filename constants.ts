export const DEFAULT_SETTINGS = {
    routeColor: '#dc2626', // Red-600
    unitSystem: 'metric',
    mapProvider: 'carto',
    enableAudio: true,
    speedLimit: 120,
    autoSaveInterval: 5 // minutes
};

export const MAP_PROVIDERS = {
    osm: {
        url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '&copy; OpenStreetMap contributors'
    },
    carto: {
        url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
        attribution: '&copy; CartoDB'
    }
};

// Islamic aesthetic palette helpers
export const THEME_COLORS = {
    primary: '#059669', // Emerald 600
    secondary: '#d97706', // Gold 600
    accent: '#0f766e', // Teal 700
    background: '#f8fafc',
};

export const MOCK_LOCATION_FALLBACK = {
    lat: 24.7136,
    lng: 46.6753 // Riyadh
};