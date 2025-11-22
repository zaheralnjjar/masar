import { GoogleGenAI } from "@google/genai";
import { RouteData } from "../types";

const getAIClient = () => {
    if (!process.env.API_KEY) {
        console.error("API Key is missing");
        return null;
    }
    return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

export const GeminiService = {
    async analyzeRouteAndSuggest(currentSpeed: number, duration: number, distance: number): Promise<string> {
        const ai = getAIClient();
        if (!ai) return "عذراً، مفتاح API غير متوفر.";

        const prompt = `
        أنت مساعد ذكي لسائق مركبة. البيانات الحالية:
        السرعة: ${currentSpeed.toFixed(1)} كم/ساعة
        مدة القيادة: ${(duration / 60).toFixed(1)} دقيقة
        المسافة: ${(distance / 1000).toFixed(1)} كم

        بناءً على هذه البيانات، قدم نصيحة قصيرة جداً (جملة أو جملتين) للسائق باللغة العربية.
        إذا كانت مدة القيادة طويلة، اقترح استراحة.
        إذا كانت السرعة عالية، حذر بلطف.
        استخدم نبرة مهذبة وذكية.
        `;

        try {
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
            });
            return response.text || "نتمنى لك قيادة آمنة.";
        } catch (error) {
            console.error("GenAI Error:", error);
            return "نتمنى لك قيادة آمنة.";
        }
    },

    async getSmartSuggestions(route: RouteData): Promise<string> {
        const ai = getAIClient();
        if (!ai) return "خدمة الذكاء الاصطناعي غير متوفرة.";

        // Simplified sampling of points to avoid token limits
        const sampledPoints = route.points.filter((_, i) => i % 10 === 0).map(p => `${p.lat},${p.lng}`).join(' -> ');

        const prompt = `
        قم بتحليل مسار المركبة التالي:
        ${sampledPoints}

        المسافة الكلية: ${(route.distance / 1000).toFixed(2)} كم.

        أعط تقريراً مختصراً جداً وذكياً يتضمن:
        1. نمط القيادة (بناء على المسافة والنقاط).
        2. اقتراحات لتحسين الكفاءة أو السلامة.
        3. اقتراح أماكن سياحية أو محطات استراحة محتملة قريبة من هذا المسار الجغرافي.
        الرد باللغة العربية وتنسيق Markdown.
        `;

        try {
            const response = await ai.models.generateContent({
                model: 'gemini-2.5-flash',
                contents: prompt,
                config: {
                    thinkingConfig: { thinkingBudget: 1024 } // Give it some thought for good geo-analysis
                }
            });
            return response.text || "لا توجد اقتراحات حالياً.";
        } catch (error) {
            return "حدث خطأ أثناء تحليل المسار.";
        }
    }
};