import React, { useState, useEffect } from 'react';
import { Bot, X, Mic, Send, Sparkles } from 'lucide-react';
import { GeminiService } from '../services/geminiService';
import { RouteData } from '../types';

interface AIAssistantProps {
    currentSpeed: number;
    currentDuration: number;
    currentDistance: number;
    currentRoute: RouteData | null;
}

const AIAssistant: React.FC<AIAssistantProps> = ({ currentSpeed, currentDuration, currentDistance, currentRoute }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState<{ type: 'user' | 'ai', text: string }[]>([
        { type: 'ai', text: 'أهلاً بك! أنا مساعدك الذكي "مسار". كيف يمكنني مساعدتك في رحلتك اليوم؟' }
    ]);
    const [input, setInput] = useState('');
    const [isThinking, setIsThinking] = useState(false);

    // Auto-suggestion hook
    useEffect(() => {
        if (currentDuration > 0 && currentDuration % 1800 === 0) { // Every 30 mins
             handleAutoSuggestion();
        }
    }, [currentDuration]);

    const handleAutoSuggestion = async () => {
        const suggestion = await GeminiService.analyzeRouteAndSuggest(currentSpeed, currentDuration, currentDistance);
        setMessages(prev => [...prev, { type: 'ai', text: `💡 ${suggestion}` }]);
    };

    const handleSendMessage = async () => {
        if (!input.trim()) return;
        
        const userMsg = input;
        setMessages(prev => [...prev, { type: 'user', text: userMsg }]);
        setInput('');
        setIsThinking(true);

        let context = `السياق الحالي: السرعة ${currentSpeed.toFixed(1)} كم/س، المسافة ${(currentDistance/1000).toFixed(1)} كم.`;
        if (currentRoute && currentRoute.pois.length > 0) {
            context += ` عدد النقاط المحفوظة: ${currentRoute.pois.length}.`;
        }

        try {
            const ai = new (await import('@google/genai')).GoogleGenAI({ apiKey: process.env.API_KEY });
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: `أنت مساعد تتبع مركبات ذكي. ${context}. المستخدم يقول: ${userMsg}. أجب باختصار وباللغة العربية.`
            });
            setMessages(prev => [...prev, { type: 'ai', text: response.text || "لم أتمكن من الرد." }]);
        } catch (e) {
            setMessages(prev => [...prev, { type: 'ai', text: "عذراً، حدث خطأ في الاتصال." }]);
        } finally {
            setIsThinking(false);
        }
    };

    const handleSmartAnalysis = async () => {
        if (!currentRoute) {
            setMessages(prev => [...prev, { type: 'ai', text: "لا يوجد مسار حالي لتحليله. ابدأ التتبع أولاً." }]);
            return;
        }
        setIsThinking(true);
        setIsOpen(true);
        const analysis = await GeminiService.getSmartSuggestions(currentRoute);
        setMessages(prev => [...prev, { type: 'ai', text: analysis }]);
        setIsThinking(false);
    };

    return (
        <>
            {/* Floating Trigger */}
            <div className="fixed bottom-6 left-6 z-[1000] flex flex-col gap-3">
                 <button 
                    onClick={handleSmartAnalysis}
                    className="bg-gold-500 hover:bg-gold-600 text-white p-3 rounded-full shadow-lg transition-all hover:scale-110 flex items-center justify-center"
                    title="تحليل ذكي للمسار"
                >
                    <Sparkles size={24} />
                </button>
                <button 
                    onClick={() => setIsOpen(!isOpen)}
                    className="bg-emerald-800 hover:bg-emerald-900 text-white p-4 rounded-full shadow-lg transition-all hover:scale-110 flex items-center justify-center"
                >
                    <Bot size={28} />
                </button>
            </div>

            {/* Chat Window */}
            {isOpen && (
                <div className="fixed bottom-24 left-6 w-80 md:w-96 h-[500px] bg-white rounded-2xl shadow-2xl border border-gray-200 z-[1000] flex flex-col overflow-hidden animate-fade-in-up font-cairo">
                    <div className="bg-emerald-800 p-4 text-white flex justify-between items-center bg-[url('data:image/svg+xml,...')]">
                        <div className="flex items-center gap-2">
                            <Bot size={20} />
                            <span className="font-bold">مساعد مسار الذكي</span>
                        </div>
                        <button onClick={() => setIsOpen(false)} className="hover:text-red-300"><X size={20} /></button>
                    </div>
                    
                    <div className="flex-1 overflow-y-auto p-4 bg-slate-50 space-y-4">
                        {messages.map((msg, i) => (
                            <div key={i} className={`flex ${msg.type === 'user' ? 'justify-start' : 'justify-end'}`}>
                                <div className={`max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed shadow-sm ${
                                    msg.type === 'user' 
                                    ? 'bg-white text-slate-800 rounded-tr-none border border-gray-200' 
                                    : 'bg-emerald-100 text-emerald-900 rounded-tl-none'
                                }`}>
                                    {msg.text}
                                </div>
                            </div>
                        ))}
                        {isThinking && <div className="text-center text-xs text-gray-400 animate-pulse">جاري التفكير...</div>}
                    </div>

                    <div className="p-3 bg-white border-t border-gray-100 flex items-center gap-2">
                        <button className="p-2 text-slate-400 hover:text-emerald-600"><Mic size={20} /></button>
                        <input 
                            type="text" 
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                            placeholder="اكتب رسالتك..."
                            className="flex-1 bg-slate-100 rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                        <button 
                            onClick={handleSendMessage}
                            className="p-2 bg-emerald-600 text-white rounded-full hover:bg-emerald-700"
                        >
                            <Send size={18} />
                        </button>
                    </div>
                </div>
            )}
        </>
    );
};

export default AIAssistant;