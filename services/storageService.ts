import { RouteData, POI } from '../types';

const DB_NAME = 'MasarAlZakkiDB';
const DB_VERSION = 1;
const STORE_ROUTES = 'routes';
const STORE_POIS = 'pois';

// Helper to open DB
const openDB = (): Promise<IDBDatabase> => {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onerror = (event) => reject('Database error: ' + (event.target as IDBOpenDBRequest).error);

        request.onsuccess = (event) => resolve((event.target as IDBOpenDBRequest).result);

        request.onupgradeneeded = (event) => {
            const db = (event.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains(STORE_ROUTES)) {
                db.createObjectStore(STORE_ROUTES, { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains(STORE_POIS)) {
                db.createObjectStore(STORE_POIS, { keyPath: 'id' });
            }
        };
    });
};

export const StorageService = {
    async saveRoute(route: RouteData): Promise<void> {
        const db = await openDB();
        const tx = db.transaction(STORE_ROUTES, 'readwrite');
        tx.objectStore(STORE_ROUTES).put(route);
        return new Promise((resolve) => {
            tx.oncomplete = () => resolve();
        });
    },
    
    async updateRoute(route: RouteData): Promise<void> {
        return this.saveRoute(route);
    },
    
    async deleteRoute(id: string): Promise<void> {
        const db = await openDB();
        const tx = db.transaction(STORE_ROUTES, 'readwrite');
        tx.objectStore(STORE_ROUTES).delete(id);
        return new Promise((resolve) => resolve());
    },

    async getAllRoutes(): Promise<RouteData[]> {
        const db = await openDB();
        const tx = db.transaction(STORE_ROUTES, 'readonly');
        const request = tx.objectStore(STORE_ROUTES).getAll();
        return new Promise((resolve) => {
            request.onsuccess = () => resolve(request.result);
        });
    },

    async savePOI(poi: POI): Promise<void> {
        const db = await openDB();
        const tx = db.transaction(STORE_POIS, 'readwrite');
        tx.objectStore(STORE_POIS).put(poi);
        return new Promise((resolve) => {
            tx.oncomplete = () => resolve();
        });
    },
    
    async updatePOI(poi: POI): Promise<void> {
        return this.savePOI(poi);
    },
    
    async deletePOI(id: string): Promise<void> {
        const db = await openDB();
        const tx = db.transaction(STORE_POIS, 'readwrite');
        tx.objectStore(STORE_POIS).delete(id);
        return new Promise((resolve) => resolve());
    },

    async getAllPOIs(): Promise<POI[]> {
        const db = await openDB();
        const tx = db.transaction(STORE_POIS, 'readonly');
        const request = tx.objectStore(STORE_POIS).getAll();
        return new Promise((resolve) => {
            request.onsuccess = () => resolve(request.result);
        });
    },

    async clearAllData(): Promise<void> {
        const db = await openDB();
        const tx = db.transaction([STORE_ROUTES, STORE_POIS], 'readwrite');
        tx.objectStore(STORE_ROUTES).clear();
        tx.objectStore(STORE_POIS).clear();
        return new Promise((resolve) => {
            tx.oncomplete = () => resolve();
        });
    }
};