
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Menu, Map as MapIcon, List, Trash2, X, Edit, ExternalLink, Navigation, Flag, Bell, MapPin, Settings, Play, Square, Search, LocateFixed } from 'lucide-react';
import { jsPDF } from "jspdf";
import html2canvas from 'html2canvas';

import MapComponent from './components/MapComponent';
import Dashboard from './components/Dashboard';
import { StorageService } from './services/storageService';
import { GeoPoint, POI, RouteData, AppSettings, TrackingStatus } from './types';
import { DEFAULT_SETTINGS } from './constants';

// Calculate distance between two coords in meters (Haversine)
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371e3; // metres
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) *
        Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

function App() {
    // --- State ---
    const [status, setStatus] = useState<TrackingStatus>(TrackingStatus.IDLE);
    const [currentRoute, setCurrentRoute] = useState<GeoPoint[]>([]);
    const [currentPois, setCurrentPois] = useState<POI[]>([]);
    const [savedRoutes, setSavedRoutes] = useState<RouteData[]>([]);
    const [savedGlobalPois, setSavedGlobalPois] = useState<POI[]>([]); // POIs saved independently
    const [totalDistance, setTotalDistance] = useState(0);
    const [elapsedTime, setElapsedTime] = useState(0);
    const [currentSpeed, setCurrentSpeed] = useState(0);
    const [currentPosition, setCurrentPosition] = useState<GeoPoint | null>(null);
    
    // Navigation State
    const [destination, setDestination] = useState<GeoPoint | null>(null);
    const [isSelectingDestination, setIsSelectingDestination] = useState(false);

    const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [sidebarTab, setSidebarTab] = useState<'routes' | 'locations'>('routes');
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    
    // Modals
    const [poiModalOpen, setPoiModalOpen] = useState<{lat: number, lng: number, id?: string, name?: string, note?: string} | null>(null);
    const [editRouteModal, setEditRouteModal] = useState<{id: string, name: string} | null>(null);

    // Auto Save & Alerts
    const [autoSaveTimer, setAutoSaveTimer] = useState(0);
    const lastAudioAlert = useRef<number>(0);

    const watchId = useRef<number | null>(null);
    const timerRef = useRef<number | null>(null);

    // --- Initialization ---
    useEffect(() => {
        loadSavedData();
        checkUrlForSharedRoute();
    }, []);

    // Mouse movement for parallax
    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            const x = e.clientX / window.innerWidth;
            const y = e.clientY / window.innerHeight;
            document.body.style.backgroundPosition = `${x * 20}px ${y * 20}px`;
        };
        window.addEventListener('mousemove', handleMouseMove);
        return () => window.removeEventListener('mousemove', handleMouseMove);
    }, []);

    const loadSavedData = async () => {
        const routes = await StorageService.getAllRoutes();
        const pois = await StorageService.getAllPOIs();
        setSavedRoutes(routes);
        setSavedGlobalPois(pois);
    };

    const checkUrlForSharedRoute = () => {
        const hash = window.location.hash.substring(1); // Remove #
        if (hash) {
            try {
                const decoded = JSON.parse(atob(decodeURIComponent(hash)));
                if (decoded.points) {
                    setCurrentRoute(decoded.points);
                    setTotalDistance(decoded.distance || 0);
                    if(decoded.pois) setCurrentPois(decoded.pois);
                    alert("تم تحميل مسار مشترك بنجاح!");
                }
            } catch (e) {
                console.error("Invalid shared URL");
            }
        }
    };

    const playAlertSound = useCallback(() => {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'square';
        osc.frequency.value = 800;
        gain.gain.value = 0.1;
        osc.start();
        setTimeout(() => osc.stop(), 200);
    }, []);

    // --- Tracking Logic ---
    const startTracking = useCallback(() => {
        if (!navigator.geolocation) {
            alert("Geolocation is not supported by your browser");
            return;
        }

        setStatus(TrackingStatus.RECORDING);
        
        watchId.current = navigator.geolocation.watchPosition(
            (position) => {
                const { latitude, longitude, speed } = position.coords;
                const { timestamp } = position;
                const speedKmh = speed ? speed * 3.6 : 0;

                const newPoint: GeoPoint = {
                    lat: latitude,
                    lng: longitude,
                    timestamp,
                    speed: speed
                };

                setCurrentPosition(newPoint);
                setCurrentSpeed(speedKmh);

                // Speed Alert
                if (settings.enableAudio && speedKmh > settings.speedLimit) {
                    const now = Date.now();
                    if (now - lastAudioAlert.current > 5000) { // Alert every 5 seconds
                        playAlertSound();
                        lastAudioAlert.current = now;
                    }
                }

                setCurrentRoute(prev => {
                    if (prev.length > 0) {
                        const lastPoint = prev[prev.length - 1];
                        const dist = calculateDistance(lastPoint.lat, lastPoint.lng, latitude, longitude);
                        setTotalDistance(d => d + dist);
                    }
                    return [...prev, newPoint];
                });
            },
            (error) => console.error(error),
            { enableHighAccuracy: true }
        );

        // Use window.setInterval to avoid NodeJS.Timeout type issues
        timerRef.current = window.setInterval(() => {
            setElapsedTime(t => t + 1);
        }, 1000);
    }, [settings, playAlertSound]);

    // Separate Stop Logic from Action
    const stopTrackingProcess = useCallback(() => {
        if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
        if (timerRef.current) clearInterval(timerRef.current);
        setStatus(TrackingStatus.IDLE);
        setCurrentSpeed(0);
        setAutoSaveTimer(0);
    }, []);

    // Stop Action (triggered by user)
    const handleStopTracking = async () => {
        stopTrackingProcess();
        // Auto Save on Stop
        await saveRoute(true, true); // true=autoSave, true=isStopEvent
    };

    // --- Actions ---
    const saveRoute = async (isAutoSave = false, isStopEvent = false) => {
        if (currentRoute.length === 0) return;
        
        let name = "";
        if (isAutoSave) {
            name = isStopEvent 
                ? `رحلة مكتملة ${new Date().toLocaleString()}` 
                : `مسار تلقائي ${new Date().toLocaleString()}`;
        } else {
            name = prompt("أدخل اسم المسار:", `مسار ${new Date().toLocaleDateString()}`) || "";
        }

        if (!name && !isAutoSave) return;

        const routeData: RouteData = {
            id: Date.now().toString(),
            name,
            points: currentRoute,
            startTime: currentRoute[0].timestamp,
            endTime: Date.now(),
            distance: totalDistance,
            pois: currentPois
        };

        await StorageService.saveRoute(routeData);
        loadSavedData(); // Refresh list
        
        if (isStopEvent) {
             // Reset current route data if it was a stop event (finished trip)
             setCurrentRoute([]);
             setCurrentPois([]);
             setTotalDistance(0);
             setElapsedTime(0);
             alert("تم حفظ الرحلة تلقائياً.");
        } else if (!isAutoSave) {
            alert("تم حفظ المسار بنجاح!");
        }
    };

    // Auto Save Effect
    useEffect(() => {
        if (status === TrackingStatus.RECORDING && settings.autoSaveInterval > 0) {
            const interval = window.setInterval(() => {
                setAutoSaveTimer(prev => {
                    if (prev <= 1) {
                        // Time to save
                        saveRoute(true); // true = auto save (silent)
                        return settings.autoSaveInterval * 60;
                    }
                    return prev - 1;
                });
            }, 1000);
            
            // Initialize timer if 0
            if (autoSaveTimer === 0) setAutoSaveTimer(settings.autoSaveInterval * 60);

            return () => clearInterval(interval);
        }
    }, [status, settings.autoSaveInterval, currentRoute]); 

    const deleteRoute = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if(confirm("حذف هذا المسار؟")) {
            await StorageService.deleteRoute(id);
            loadSavedData();
        }
    }

    const updateRouteName = async () => {
        if (!editRouteModal) return;
        const routeToUpdate = savedRoutes.find(r => r.id === editRouteModal.id);
        if (routeToUpdate) {
            const updated = { ...routeToUpdate, name: editRouteModal.name };
            await StorageService.updateRoute(updated);
            loadSavedData();
            setEditRouteModal(null);
        }
    }

    const shareRoute = () => {
        const dataToShare = {
            points: currentRoute,
            distance: totalDistance,
            pois: currentPois
        };
        const encoded = encodeURIComponent(btoa(JSON.stringify(dataToShare)));
        const url = `${window.location.origin}${window.location.pathname}#${encoded}`;
        navigator.clipboard.writeText(url);
        alert("تم نسخ رابط المسار إلى الحافظة!");
    };
    
    const shareWhatsApp = () => {
         const dataToShare = {
            points: currentRoute,
            distance: totalDistance,
            pois: currentPois
        };
        const encoded = encodeURIComponent(btoa(JSON.stringify(dataToShare)));
        const url = `${window.location.origin}${window.location.pathname}#${encoded}`;
        const text = `تابع مساري على مسار الذكي: ${url}`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    };

    const exportPDF = async () => {
        const report = document.getElementById('root'); 
        if(!report) return;
        
        const canvas = await html2canvas(report, { scale: 1 });
        const imgData = canvas.toDataURL('image/png');
        
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        
        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
        pdf.addPage();
        pdf.setFont("helvetica", "bold");
        pdf.text("Trip Report", 20, 20);
        pdf.setFont("helvetica", "normal");
        pdf.text(`Date: ${new Date().toLocaleDateString()}`, 20, 30);
        pdf.text(`Distance: ${(totalDistance/1000).toFixed(2)} km`, 20, 40);
        pdf.text(`Duration: ${(elapsedTime/60).toFixed(1)} mins`, 20, 50);
        pdf.text(`Average Speed: ${(currentSpeed).toFixed(1)} km/h (Current)`, 20, 60);
        pdf.text(`Saved POIs: ${currentPois.length}`, 20, 70);

        pdf.save("masar-report.pdf");
    };

    const handleLocateMe = () => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(pos => {
                setCurrentPosition({
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                    timestamp: pos.timestamp
                });
            });
        }
    };

    // POI Management
    const savePoiToStorage = async (poiData: POI) => {
        if (status === TrackingStatus.RECORDING) {
            setCurrentPois(prev => [...prev, poiData]);
        }
        await StorageService.savePOI(poiData);
        loadSavedData();
    };

    const handleMapClick = (lat: number, lng: number) => {
        if (isSelectingDestination) {
            setDestination({ lat, lng, timestamp: Date.now() });
            setIsSelectingDestination(false); // Exit selection mode
        }
    };

    const handleMapDblClick = (lat: number, lng: number) => {
         setPoiModalOpen({ lat, lng, name: '', note: '' });
    };

    const handleSavePoiForm = async () => {
        if (!poiModalOpen) return;
        
        const poi: POI = {
            id: poiModalOpen.id || Date.now().toString(),
            name: poiModalOpen.name || 'نقطة بلا عنوان',
            note: poiModalOpen.note || '',
            lat: poiModalOpen.lat,
            lng: poiModalOpen.lng,
            createdAt: Date.now()
        };

        await savePoiToStorage(poi);
        setPoiModalOpen(null);
    };

    const deletePoi = async (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if(confirm("حذف هذا الموقع؟")) {
             await StorageService.deletePOI(id);
             loadSavedData();
        }
    };

    const editPoi = (poi: POI, e: React.MouseEvent) => {
        e.stopPropagation();
        setPoiModalOpen({
            lat: poi.lat,
            lng: poi.lng,
            id: poi.id,
            name: poi.name,
            note: poi.note
        });
        setIsSidebarOpen(false); 
    };

    const clearAll = async () => {
        if(confirm("هل أنت متأكد من حذف جميع البيانات؟")) {
            await StorageService.clearAllData();
            loadSavedData();
            setCurrentRoute([]);
            setTotalDistance(0);
            alert("تم الحذف.");
        }
    };

    // Calculate air distance to destination
    const distToDest = currentPosition && destination 
        ? calculateDistance(currentPosition.lat, currentPosition.lng, destination.lat, destination.lng) 
        : 0;

    // --- Render ---
    return (
        <div className="h-screen w-full flex flex-col bg-slate-50 overflow-hidden font-cairo animate-parallax bg-islamic-pattern bg-fixed">
            {/* Navbar */}
            <header className="bg-white/95 backdrop-blur-sm shadow-sm p-4 flex justify-between items-center z-20 border-b border-emerald-100">
                <div className="flex items-center gap-2">
                    <div className="w-10 h-10 bg-emerald-600 rounded-lg flex items-center justify-center text-white shadow-emerald-200 shadow-lg relative overflow-hidden">
                        <div className="absolute inset-0 bg-white/20 animate-pulse-slow"></div>
                        <MapIcon />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-emerald-900 leading-none">مسار الذكي</h1>
                        <span className="text-xs text-gold-600 font-medium">رفيقك الآمن في الطريق</span>
                    </div>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setIsSidebarOpen(true)} className="p-2 hover:bg-emerald-50 rounded-full md:hidden text-emerald-800">
                        <Menu />
                    </button>
                </div>
            </header>

            <div className="flex-1 flex relative overflow-hidden">
                {/* Sidebar */}
                <aside className={`
                    absolute md:relative z-30 h-full w-80 bg-white/95 backdrop-blur shadow-2xl transition-transform duration-300 ease-in-out transform
                    ${isSidebarOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}
                    right-0 border-l border-gray-100 flex flex-col
                `}>
                    <div className="p-4 border-b bg-emerald-800 text-white flex justify-between items-center">
                        <h2 className="font-bold text-lg flex items-center gap-2"><List size={18}/> المكتبة</h2>
                        <button onClick={() => setIsSidebarOpen(false)} className="md:hidden hover:text-gold-400"><X /></button>
                    </div>
                    
                    {/* Sidebar Tabs */}
                    <div className="flex border-b border-gray-200">
                        <button 
                            onClick={() => setSidebarTab('routes')}
                            className={`flex-1 py-3 font-bold text-sm transition-colors ${sidebarTab === 'routes' ? 'text-emerald-700 border-b-2 border-emerald-600 bg-emerald-50' : 'text-gray-500 hover:bg-gray-50'}`}
                        >
                            المسارات
                        </button>
                        <button 
                            onClick={() => setSidebarTab('locations')}
                             className={`flex-1 py-3 font-bold text-sm transition-colors ${sidebarTab === 'locations' ? 'text-emerald-700 border-b-2 border-emerald-600 bg-emerald-50' : 'text-gray-500 hover:bg-gray-50'}`}
                        >
                            المواقع
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
                        {sidebarTab === 'routes' ? (
                            <>
                                {savedRoutes.length === 0 && <p className="text-center text-gray-400 text-sm mt-10">لا توجد مسارات محفوظة.</p>}
                                {savedRoutes.map(route => (
                                    <div key={route.id} className="bg-white p-3 rounded-lg border border-slate-200 hover:border-emerald-400 transition-all shadow-sm group">
                                        <div className="flex justify-between items-start mb-2">
                                            <div onClick={() => { setCurrentRoute(route.points); setTotalDistance(route.distance); setIsSidebarOpen(false); }} className="cursor-pointer">
                                                <h3 className="font-bold text-slate-800 group-hover:text-emerald-700 transition-colors">{route.name}</h3>
                                                <span className="text-[10px] text-gray-400">{new Date(route.startTime).toLocaleDateString()}</span>
                                            </div>
                                            <div className="flex gap-1">
                                                <button onClick={() => setEditRouteModal({id: route.id, name: route.name})} className="text-gray-400 hover:text-blue-500 p-1"><Edit size={14}/></button>
                                                <button onClick={(e) => deleteRoute(route.id, e)} className="text-gray-400 hover:text-red-500 p-1"><Trash2 size={14}/></button>
                                            </div>
                                        </div>
                                        <div className="text-xs text-gray-600 flex gap-3 bg-slate-50 p-2 rounded">
                                            <span className="flex items-center gap-1"><Navigation size={12}/> {(route.distance/1000).toFixed(1)} كم</span>
                                            <span className="flex items-center gap-1"><Flag size={12}/> {route.pois.length} نقطة</span>
                                        </div>
                                    </div>
                                ))}
                            </>
                        ) : (
                            <>
                                {savedGlobalPois.length === 0 && <p className="text-center text-gray-400 text-sm mt-10">لا توجد مواقع محفوظة.</p>}
                                {savedGlobalPois.map(poi => (
                                    <div key={poi.id} className="bg-white p-3 rounded-lg border border-slate-200 hover:border-gold-400 transition-all shadow-sm">
                                        <div className="flex justify-between items-start mb-1">
                                            <div onClick={() => { handleLocateMe(); setDestination({lat: poi.lat, lng: poi.lng, timestamp: 0}); setIsSidebarOpen(false); }} className="cursor-pointer">
                                                <h3 className="font-bold text-slate-800">{poi.name}</h3>
                                                <p className="text-xs text-gray-500 truncate max-w-[150px]">{poi.note}</p>
                                            </div>
                                            <div className="flex gap-1">
                                                <button onClick={(e) => editPoi(poi, e)} className="text-gray-400 hover:text-blue-500 p-1"><Edit size={14}/></button>
                                                <button onClick={(e) => deletePoi(poi.id, e)} className="text-gray-400 hover:text-red-500 p-1"><Trash2 size={14}/></button>
                                            </div>
                                        </div>
                                        <div className="mt-2 text-[10px] text-emerald-600 flex justify-between">
                                             <span>{new Date(poi.createdAt).toLocaleDateString()}</span>
                                             <button onClick={() => window.open(`https://maps.google.com/?q=${poi.lat},${poi.lng}`)} className="flex items-center gap-1 hover:underline">
                                                <ExternalLink size={10}/> Google Maps
                                             </button>
                                        </div>
                                    </div>
                                ))}
                            </>
                        )}
                    </div>
                    
                    <div className="p-4 border-t bg-gray-50">
                        <button onClick={clearAll} className="w-full flex items-center justify-center gap-2 text-red-500 hover:text-red-700 text-sm font-bold py-2 hover:bg-red-50 rounded transition-colors">
                            <Trash2 size={16}/> مسح كافة البيانات
                        </button>
                    </div>
                </aside>

                {/* Main Content */}
                <main className="flex-1 relative flex flex-col h-full">
                    <div className="absolute top-4 left-4 right-4 md:right-8 z-10 max-w-5xl mx-auto w-full pointer-events-none">
                        <div className="pointer-events-auto">
                            <Dashboard 
                                distance={totalDistance}
                                duration={elapsedTime}
                                speed={currentSpeed}
                                status={status}
                                onSave={() => saveRoute(false)}
                                onShare={shareRoute}
                                onWhatsAppShare={shareWhatsApp}
                                onExportPDF={exportPDF}
                                onLocateMe={handleLocateMe}
                                toggleSettings={() => setIsSettingsOpen(!isSettingsOpen)}
                                nextAutoSave={autoSaveTimer}
                            />
                        </div>
                    </div>
                    
                    {/* Map Layer */}
                    <div className="flex-1 z-0">
                         <MapComponent 
                            currentPosition={currentPosition}
                            destination={destination}
                            routePoints={currentRoute}
                            pois={[...currentPois, ...savedGlobalPois]}
                            settings={settings}
                            onMapClick={handleMapClick}
                            onMapDblClick={handleMapDblClick}
                        />
                    </div>

                    {/* Navigation Info Floating Panel */}
                    {destination && (
                        <div className="absolute top-28 left-1/2 transform -translate-x-1/2 bg-white/90 backdrop-blur shadow-lg rounded-full px-6 py-2 flex items-center gap-4 z-10 animate-fade-in-down">
                            <div className="text-sm">
                                <span className="text-gray-500 block text-xs">المسافة للوجهة</span>
                                <span className="font-bold font-mono text-blue-600">{(distToDest/1000).toFixed(2)} كم</span>
                            </div>
                            <button 
                                onClick={() => setDestination(null)}
                                className="bg-gray-200 hover:bg-gray-300 text-gray-700 rounded-full p-1"
                            >
                                <X size={14} />
                            </button>
                        </div>
                    )}

                    {/* Bottom Right: Start/Stop FAB */}
                    <div className="absolute bottom-8 right-8 z-20">
                         {status === TrackingStatus.IDLE ? (
                            <button 
                                onClick={startTracking} 
                                className="w-16 h-16 bg-emerald-600 hover:bg-emerald-700 text-white rounded-full shadow-2xl flex items-center justify-center transition-all hover:scale-105 border-4 border-emerald-100"
                            >
                                <Play size={32} fill="currentColor" />
                            </button>
                        ) : (
                            <button 
                                onClick={handleStopTracking} 
                                className="w-16 h-16 bg-red-500 hover:bg-red-600 text-white rounded-full shadow-2xl flex items-center justify-center transition-all hover:scale-105 border-4 border-red-100 animate-pulse"
                            >
                                <Square size={32} fill="currentColor" />
                            </button>
                        )}
                    </div>

                    {/* Bottom Left: Location Selection FAB */}
                    <div className="absolute bottom-8 left-8 z-20 flex flex-col gap-4">
                        {isSelectingDestination && (
                             <div className="bg-blue-600 text-white px-4 py-2 rounded-lg shadow-lg animate-bounce text-sm">
                                اضغط على الخريطة لتحديد الوجهة
                             </div>
                        )}
                        <button 
                            onClick={() => setIsSelectingDestination(!isSelectingDestination)}
                            className={`w-14 h-14 rounded-full shadow-xl flex items-center justify-center transition-all hover:scale-105 border-4 ${isSelectingDestination ? 'bg-blue-600 text-white border-blue-200' : 'bg-white text-slate-700 border-gray-100 hover:bg-gray-50'}`}
                            title="تحديد وجهة"
                        >
                            {isSelectingDestination ? <LocateFixed size={24} /> : <Search size={24} />}
                        </button>
                    </div>
                </main>
            </div>

            {/* POI Modal (Create & Edit) */}
            {poiModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm px-4">
                    <div className="bg-white p-6 rounded-2xl shadow-2xl w-full max-w-md animate-fade-in-up">
                        <h3 className="text-xl font-bold mb-4 text-emerald-800 flex items-center gap-2">
                            <MapPin className="text-gold-500" /> 
                            {poiModalOpen.id ? 'تعديل الموقع' : 'إضافة نقطة اهتمام'}
                        </h3>
                        <label className="block text-sm text-gray-600 mb-1">اسم المكان</label>
                        <input 
                            className="w-full border bg-gray-50 p-3 rounded-lg mb-3 focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                            placeholder="مثال: استراحة المميز"
                            value={poiModalOpen.name}
                            onChange={e => setPoiModalOpen({...poiModalOpen, name: e.target.value})}
                        />
                        <label className="block text-sm text-gray-600 mb-1">ملاحظات</label>
                        <textarea 
                            className="w-full border bg-gray-50 p-3 rounded-lg mb-6 focus:ring-2 focus:ring-emerald-500 outline-none transition-all min-h-[100px]"
                            placeholder="مثال: قهوة جيدة، دورات مياه نظيفة..."
                            value={poiModalOpen.note}
                            onChange={e => setPoiModalOpen({...poiModalOpen, note: e.target.value})}
                        />
                        <div className="flex gap-3">
                            <button onClick={handleSavePoiForm} className="flex-1 bg-emerald-600 text-white py-3 rounded-xl hover:bg-emerald-700 font-bold shadow-lg shadow-emerald-200">حفظ</button>
                            <button onClick={() => setPoiModalOpen(null)} className="flex-1 bg-gray-100 text-gray-700 py-3 rounded-xl hover:bg-gray-200 font-bold">إلغاء</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Edit Route Modal */}
            {editRouteModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 backdrop-blur-sm px-4">
                    <div className="bg-white p-6 rounded-2xl shadow-2xl w-full max-w-sm animate-fade-in-up">
                        <h3 className="text-lg font-bold mb-4 text-emerald-800">تعديل اسم المسار</h3>
                        <input 
                            className="w-full border bg-gray-50 p-3 rounded-lg mb-4 focus:ring-2 focus:ring-emerald-500 outline-none"
                            value={editRouteModal.name}
                            onChange={e => setEditRouteModal({...editRouteModal, name: e.target.value})}
                        />
                        <div className="flex gap-3">
                            <button onClick={updateRouteName} className="flex-1 bg-emerald-600 text-white py-2 rounded-lg hover:bg-emerald-700">حفظ</button>
                            <button onClick={() => setEditRouteModal(null)} className="flex-1 bg-gray-100 text-gray-700 py-2 rounded-lg hover:bg-gray-200">إلغاء</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Settings Modal */}
            {isSettingsOpen && (
                <div className="fixed inset-0 bg-black/20 flex items-center justify-center z-50" onClick={() => setIsSettingsOpen(false)}>
                    <div className="bg-white p-6 rounded-2xl shadow-xl w-80 border-t-4 border-gold-500" onClick={e => e.stopPropagation()}>
                        <h3 className="font-bold text-xl mb-6 text-emerald-900 flex items-center gap-2"><Settings size={20}/> تفضيلات التطبيق</h3>
                        <div className="space-y-5">
                            
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">لون المسار</label>
                                <div className="flex gap-3 justify-center">
                                    {['#dc2626', '#059669', '#2563eb', '#d97706', '#7c3aed'].map(color => (
                                        <button 
                                            key={color}
                                            className={`w-8 h-8 rounded-full shadow-sm transition-transform hover:scale-110 ${settings.routeColor === color ? 'ring-2 ring-offset-2 ring-gray-400 scale-110' : ''}`}
                                            style={{ backgroundColor: color }}
                                            onClick={() => setSettings({...settings, routeColor: color})}
                                        />
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">حد السرعة (كم/س)</label>
                                <div className="flex items-center gap-2 bg-gray-50 p-2 rounded-lg border">
                                    <Bell size={16} className={settings.enableAudio ? "text-emerald-600" : "text-gray-400"} />
                                    <input 
                                        type="number" 
                                        value={settings.speedLimit}
                                        onChange={(e) => setSettings({...settings, speedLimit: Number(e.target.value)})}
                                        className="w-full bg-transparent outline-none font-mono text-center"
                                    />
                                </div>
                                <div className="mt-2 flex items-center gap-2">
                                    <input 
                                        type="checkbox" 
                                        id="audioCheck"
                                        checked={settings.enableAudio}
                                        onChange={(e) => setSettings({...settings, enableAudio: e.target.checked})}
                                        className="rounded text-emerald-600 focus:ring-emerald-500"
                                    />
                                    <label htmlFor="audioCheck" className="text-xs text-gray-600">تنبيه صوتي عند التجاوز</label>
                                </div>
                            </div>

                             <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">الحفظ التلقائي (دقائق)</label>
                                <select 
                                    value={settings.autoSaveInterval}
                                    onChange={(e) => setSettings({...settings, autoSaveInterval: Number(e.target.value)})}
                                    className="w-full border rounded-lg p-2 bg-gray-50 outline-none focus:border-emerald-500"
                                >
                                    <option value="0">معطل</option>
                                    <option value="1">كل دقيقة</option>
                                    <option value="5">كل 5 دقائق</option>
                                    <option value="15">كل 15 دقيقة</option>
                                    <option value="30">كل 30 دقيقة</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">مظهر الخريطة</label>
                                <select 
                                    value={settings.mapProvider}
                                    onChange={(e) => setSettings({...settings, mapProvider: e.target.value as 'osm' | 'carto'})}
                                    className="w-full border rounded-lg p-2 bg-gray-50 outline-none focus:border-emerald-500"
                                >
                                    <option value="carto">عصري (Carto Light)</option>
                                    <option value="osm">مفصل (OpenStreetMap)</option>
                                </select>
                            </div>
                        </div>
                        <button onClick={() => setIsSettingsOpen(false)} className="mt-6 w-full bg-emerald-600 text-white py-2 rounded-lg font-bold hover:bg-emerald-700">حفظ وإغلاق</button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default App;
