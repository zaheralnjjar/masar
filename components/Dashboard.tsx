
import React from 'react';
import { Save, Share2, Settings, Download, MapPin, MessageCircle } from 'lucide-react';
import { TrackingStatus } from '../types';

interface DashboardProps {
    distance: number;
    duration: number;
    speed: number;
    status: TrackingStatus;
    onSave: () => void;
    onShare: () => void;
    onWhatsAppShare: () => void;
    onExportPDF: () => void;
    onLocateMe: () => void;
    toggleSettings: () => void;
    nextAutoSave: number;
}

const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const StatCard: React.FC<{ label: string; value: string; unit: string; alert?: boolean }> = ({ label, value, unit, alert }) => (
    <div className={`bg-white/90 backdrop-blur-md p-2 md:p-3 rounded-lg shadow-sm border-r-4 flex flex-col items-start min-w-[90px] md:min-w-[110px] transition-all ${alert ? 'border-red-500 animate-pulse bg-red-50' : 'border-emerald-500'}`}>
        <span className="text-[10px] md:text-xs text-gray-500 font-semibold">{label}</span>
        <div className="flex items-baseline gap-1">
            <span className={`text-lg md:text-xl font-bold font-mono ${alert ? 'text-red-600' : 'text-slate-800'}`}>{value}</span>
            <span className="text-[10px] md:text-xs text-emerald-600">{unit}</span>
        </div>
    </div>
);

const Dashboard: React.FC<DashboardProps> = ({
    distance, duration, speed, status,
    onSave, onShare, onWhatsAppShare, onExportPDF, onLocateMe, toggleSettings, nextAutoSave
}) => {
    return (
        <div className="bg-white/95 shadow-lg p-3 md:p-4 rounded-2xl mb-4 border border-emerald-50 relative overflow-hidden">
            {/* Gradient Top Border */}
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 via-gold-500 to-emerald-600"></div>
            
            <div className="flex flex-col xl:flex-row justify-between items-center gap-4">
                {/* Metrics */}
                <div className="flex flex-wrap gap-2 justify-center w-full xl:w-auto">
                    <StatCard label="المسافة" value={(distance / 1000).toFixed(2)} unit="كم" />
                    <StatCard label="الوقت" value={formatTime(duration)} unit="س:د:ث" />
                    <StatCard label="السرعة" value={speed.toFixed(1)} unit="كم/س" alert={speed > 120} />
                    
                    {status === TrackingStatus.RECORDING && nextAutoSave > 0 && (
                         <div className="flex flex-col justify-center items-center px-2 text-[10px] text-gray-400">
                            <span>حفظ تلقائي خلال</span>
                            <span className="font-mono font-bold text-emerald-600">{nextAutoSave} ث</span>
                         </div>
                    )}
                </div>

                {/* Controls */}
                <div className="flex flex-wrap gap-2 justify-center items-center">
                    <button onClick={onLocateMe} title="موقعي" className="p-2.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-full transition-colors border border-emerald-100">
                        <MapPin size={18} />
                    </button>

                    <div className="h-6 w-px bg-gray-300 mx-1"></div>

                    <div className="flex gap-1 bg-slate-50 p-1 rounded-full border border-slate-200">
                        <button onClick={onSave} title="حفظ المسار" className="p-2 text-emerald-700 hover:bg-white rounded-full transition-all shadow-sm">
                            <Save size={18} />
                        </button>
                         <button onClick={onWhatsAppShare} title="إرسال واتساب" className="p-2 text-green-600 hover:bg-white rounded-full transition-all shadow-sm">
                            <MessageCircle size={18} />
                        </button>
                        <button onClick={onShare} title="نسخ الرابط" className="p-2 text-blue-600 hover:bg-white rounded-full transition-all shadow-sm">
                            <Share2 size={18} />
                        </button>
                        <button onClick={onExportPDF} title="تقرير PDF" className="p-2 text-red-600 hover:bg-white rounded-full transition-all shadow-sm">
                            <Download size={18} />
                        </button>
                    </div>
                    
                    <button onClick={toggleSettings} title="الإعدادات" className="p-2.5 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors">
                        <Settings size={18} />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
