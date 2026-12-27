import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

function getApiKey(): string {
  return (process.env.GEMINI_API_KEY || '').trim();
}

let cachedAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;
let cachedKey = '';

function ensureClients(): { ai: GoogleGenAI; ttsAi: GoogleGenAI } {
  const key = getApiKey();
  if (!key || key === 'MY_GEMINI_API_KEY') {
    throw new Error('MISSING_API_KEY');
  }
  if (!cachedAi || !cachedTtsAi || cachedKey !== key) {
    cachedKey = key;
    cachedAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedTtsAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return { ai: cachedAi, ttsAi: cachedTtsAi };
}

export function isGeminiConfigured(): boolean {
  const key = getApiKey();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

export interface CategoryAdviceInput {
  userName: string;
  category: string;
  currency: string;
  budget: number;
  spent: number;
  transactions: Array<{ amount: number; date: string; note: string }>;
}

export interface CategoryAdviceResult {
  summary: string;
  tips: string[];
  suggestedBudget: number;
  watchout: string;
}

export async function generateCategoryAdvice(input: CategoryAdviceInput): Promise<CategoryAdviceResult> {
  const { ai } = ensureClients();
  const prompt = [
    `You are a practical personal finance coach advising ${input.userName} on their "${input.category}" spending category.`,
    `Base currency for all raw numbers: NGN (display currency preference: ${input.currency}).`,
    `This month's budget for ${input.category}: ${input.budget}.`,
    `Spent so far this month in ${input.category}: ${input.spent}.`,
    `Recent transactions in ${input.category}: ${JSON.stringify(input.transactions.slice(0, 15))}.`,
    `Provide: a concise 1-2 sentence summary, 3 concrete actionable tips tailored to ${input.category} and their actual notes/amounts, a realistic suggested monthly budget number in NGN, and 1 key watchout.`,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a warm, sharp financial advisor. Keep recommendations grounded in the provided numbers without inventing fake transactions.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          tips: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedBudget: { type: Type.NUMBER },
          watchout: { type: Type.STRING },
        },
        required: ['summary', 'tips', 'suggestedBudget', 'watchout'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw) as CategoryAdviceResult;
}

export interface InsightsInput {
  userName: string;
  currency: string;
  monthLabel: string;
  totalSpent: number;
  totalIncome: number;
  balance: number;
  dailyAllowance: number;
  daysLeft: number;
  categoryBreakdown: Array<{ category: string; spent: number; budget: number }>;
  goals: Array<{ name: string; saved: number; target: number; date: string }>;
  splits: Array<{ friend: string; amount: number; note: string }>;
  recentNotes: Array<{ category: string; amount: number; date: string; note: string }>;
}

export interface InsightsResult {
  headline: string;
  executiveSummary: string;
  categoryHighlights: string[];
  needToKnow: string[];
  voiceScript: string;
}

export async function generateFinancialInsights(input: InsightsInput): Promise<InsightsResult> {
  const { ai } = ensureClients();
  const prompt = [
    `Generate a personalized monthly financial briefing for ${input.userName} for ${input.monthLabel}.`,
    `All raw figures are in NGN (user display currency preference: ${input.currency}).`,
    `Totals -> Income: ${input.totalIncome}, Spent: ${input.totalSpent}, Balance: ${input.balance}, Daily Allowance: ${input.dailyAllowance.toFixed(0)} across ${input.daysLeft} days left.`,
    `Category breakdown vs budgets: ${JSON.stringify(input.categoryBreakdown)}.`,
    `Savings vaults/goals: ${JSON.stringify(input.goals)}.`,
    `Active bill splits owed to user: ${JSON.stringify(input.splits)}.`,
    `Recent spending items: ${JSON.stringify(input.recentNotes.slice(0, 12))}.`,
    `Return:`,
    `- headline: short 5-8 word headline`,
    `- executiveSummary: 2-3 clear sentences addressing ${input.userName} directly`,
    `- categoryHighlights: 3 concise insights about specific categories`,
    `- needToKnow: 3-4 critical "Need to Know" action items (budget pacing, upcoming tax dates like 14th VAT / 21st PAYE / 31st PIT if relevant, or savings vault opportunities)`,
    `- voiceScript: a natural, friendly 55-80 word spoken script written for text-to-speech reading (avoid symbols like ₦ or %, spell out currency words like "Naira" or "percent" naturally so voice reading sounds smooth).`,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are an insightful personal finance advisor. Write crisp, human prose with no jargon, and make voiceScript natural for spoken audio.',
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          executiveSummary: { type: Type.STRING },
          categoryHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
          needToKnow: { type: Type.ARRAY, items: { type: Type.STRING } },
          voiceScript: { type: Type.STRING },
        },
        required: ['headline', 'executiveSummary', 'categoryHighlights', 'needToKnow', 'voiceScript'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw) as InsightsResult;
}

const ALLOWED_VOICES = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'] as const;

export async function generateSpeechAudio(
  text: string,
  voiceName?: string,
  style?: string,
): Promise<{ audioBase64: string; mimeType: string }> {
  const { ttsAi } = ensureClients();
  const safeVoice = ALLOWED_VOICES.includes(voiceName as (typeof ALLOWED_VOICES)[number])
    ? (voiceName as string)
    : 'Kore';

  const cleanText = text.trim().slice(0, 2000);
  const response = await ttsAi.models.generateContent({
    model: 'gemini-3.8-flash-lite-tts',
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: cleanText,
            speechMetadata: {
              style: style?.trim() || 'Warm, calm, articulate personal finance advisor briefing',
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: safeVoice },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error('Audio generation returned empty output.');
  }

  return { audioBase64: base64Audio, mimeType: 'audio/wav' };
}

export async function parseNaturalTransaction(text: string, today: string) {
  const { ai } = ensureClients();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Today is ${today}. Parse this financial entry into structured JSON: "${text}". Allowed categories: Food, Transport, Rent, Data, Fun, Shopping, Health, Other. Type must be "expense" or "income". Expand shorthand like 50k=50000, 1.5m=1500000.`,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING },
          amount: { type: Type.NUMBER },
          category: { type: Type.STRING },
          date: { type: Type.STRING },
          note: { type: Type.STRING },
        },
        required: ['type', 'amount', 'category', 'date', 'note'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw) as {
    type: 'expense' | 'income';
    amount: number;
    category: string;
    date: string;
    note: string;
  };
}

export async function parseReceiptImage(imageBase64: string, mimeType: string, today: string) {
  const { ai } = ensureClients();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: imageBase64,
          },
        },
        {
          text: `Today is ${today}. Extract the total amount, best category (Food, Transport, Rent, Data, Fun, Shopping, Health, Other), date (YYYY-MM-DD, fallback ${today}), and concise merchant/item note from this receipt.`,
        },
      ],
    },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          amount: { type: Type.NUMBER },
          category: { type: Type.STRING },
          date: { type: Type.STRING },
          note: { type: Type.STRING },
        },
        required: ['amount', 'category', 'date', 'note'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  return JSON.parse(raw) as {
    amount: number;
    category: string;
    date: string;
    note: string;
  };
}
