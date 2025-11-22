export interface GeoPoint {
    lat: number;
    lng: number;
    timestamp: number;
    speed?: number | null; // m/s
    altitude?: number | null;
}

export interface POI {
    id: string;
    name: string;
    note: string;
    lat: number;
    lng: number;
    createdAt: number;
}

export interface RouteData {
    id: string;
    name: string;
    points: GeoPoint[];
    startTime: number;
    endTime?: number;
    distance: number; // meters
    pois: POI[];
    color?: string;
}

export interface AppSettings {
    routeColor: string;
    unitSystem: 'metric' | 'imperial';
    mapProvider: 'osm' | 'carto';
    enableAudio: boolean;
    speedLimit: number; // km/h
    autoSaveInterval: number; // minutes, 0 = disabled
}

export enum TrackingStatus {
    IDLE = 'IDLE',
    RECORDING = 'RECORDING',
    PAUSED = 'PAUSED'
}