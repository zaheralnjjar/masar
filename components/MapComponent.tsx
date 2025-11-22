
import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Polyline, Marker, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { GeoPoint, POI, AppSettings } from '../types';
import { MAP_PROVIDERS } from '../constants';

// Fix Leaflet default icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom Destination Icon
const destinationIcon = new L.Icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
});

interface MapProps {
    currentPosition: GeoPoint | null;
    destination: GeoPoint | null;
    routePoints: GeoPoint[];
    pois: POI[];
    settings: AppSettings;
    onMapClick: (lat: number, lng: number) => void;
    onMapDblClick: (lat: number, lng: number) => void;
}

// Component to handle map centering
const MapController: React.FC<{ center: GeoPoint | null }> = ({ center }) => {
    const map = useMap();
    useEffect(() => {
        if (center) {
            map.setView([center.lat, center.lng], map.getZoom() > 15 ? map.getZoom() : 15);
        }
    }, [center, map]);
    return null;
};

// Component to handle clicks
const MapEvents: React.FC<{ 
    onClick: (lat: number, lng: number) => void;
    onDblClick: (lat: number, lng: number) => void;
}> = ({ onClick, onDblClick }) => {
    const map = useMap();
    
    useEffect(() => {
        map.doubleClickZoom.disable(); // Disable zoom on dblclick to allow POI addition
        return () => {
            map.doubleClickZoom.enable();
        }
    }, [map]);

    useMapEvents({
        click(e) {
            onClick(e.latlng.lat, e.latlng.lng);
        },
        dblclick(e) {
            onDblClick(e.latlng.lat, e.latlng.lng);
        }
    });
    return null;
};

const MapComponent: React.FC<MapProps> = ({ currentPosition, destination, routePoints, pois, settings, onMapClick, onMapDblClick }) => {
    const polylinePoints = routePoints.map(p => [p.lat, p.lng] as [number, number]);
    const centerPosition: [number, number] = currentPosition
        ? [currentPosition.lat, currentPosition.lng]
        : [24.7136, 46.6753]; // Default Riyadh

    const provider = settings.mapProvider === 'osm' ? MAP_PROVIDERS.osm : MAP_PROVIDERS.carto;

    return (
        <MapContainer 
            center={centerPosition} 
            zoom={13} 
            className="h-full w-full z-0 rounded-lg shadow-inner"
            doubleClickZoom={false} // Important prop
        >
            <TileLayer
                attribution={provider.attribution}
                url={provider.url}
            />
            <MapController center={currentPosition} />
            <MapEvents onClick={onMapClick} onDblClick={onMapDblClick} />

            <Polyline
                positions={polylinePoints}
                pathOptions={{ color: settings.routeColor, weight: 4, opacity: 0.8 }}
            />

            {/* Internal Navigation Line (Direct Line) */}
            {currentPosition && destination && (
                <Polyline
                    positions={[
                        [currentPosition.lat, currentPosition.lng],
                        [destination.lat, destination.lng]
                    ]}
                    pathOptions={{ color: '#3b82f6', weight: 3, opacity: 0.6, dashArray: '10, 10' }}
                />
            )}

            {currentPosition && (
                <Marker position={[currentPosition.lat, currentPosition.lng]}>
                    <Popup>موقعك الحالي</Popup>
                </Marker>
            )}

            {destination && (
                <Marker position={[destination.lat, destination.lng]} icon={destinationIcon}>
                    <Popup>
                        <div className="text-right font-cairo">
                            <h3 className="font-bold text-red-800">الوجهة المحددة</h3>
                            <div className="mt-2">
                                <a 
                                    href={`https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block bg-blue-600 text-white text-center py-1 px-2 rounded text-sm hover:bg-blue-700"
                                >
                                    فتح في Google Maps
                                </a>
                            </div>
                        </div>
                    </Popup>
                </Marker>
            )}

            {pois.map(poi => (
                <Marker key={poi.id} position={[poi.lat, poi.lng]}>
                    <Popup>
                        <div className="text-right font-cairo">
                            <h3 className="font-bold text-emerald-800">{poi.name}</h3>
                            <p className="text-sm text-gray-600">{poi.note}</p>
                        </div>
                    </Popup>
                </Marker>
            ))}
        </MapContainer>
    );
};

export default MapComponent;
