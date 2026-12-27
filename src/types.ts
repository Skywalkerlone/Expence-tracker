export type CurrencyCode = 'NGN' | 'USD' | 'EUR' | 'GBP';

export type PageId =
  | 'dashboard'
  | 'add'
  | 'transactions'
  | 'budget'
  | 'tax'
  | 'goals'
  | 'split'
  | 'insights'
  | 'settings';

export type CategoryName =
  | 'Food'
  | 'Transport'
  | 'Rent'
  | 'Data'
  | 'Fun'
  | 'Shopping'
  | 'Health'
  | 'Other';

export const CATEGORIES: CategoryName[] = [
  'Food',
  'Transport',
  'Rent',
  'Data',
  'Fun',
  'Shopping',
  'Health',
  'Other',
];

export const VOICE_OPTIONS = ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'] as const;
export type VoiceOption = (typeof VOICE_OPTIONS)[number];

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}

export interface Transaction {
  id: string;
  type: 'expense' | 'income';
  amount: number;
  category: CategoryName | string;
  date: string;
  note: string;
  recurring: boolean;
}

export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
  date: string;
}

export interface Split {
  id: string;
  friend: string;
  amount: number;
  note: string;
  settled?: number;
}

export interface UserSettings {
  currency: CurrencyCode;
  dark: boolean;
  voice: VoiceOption;
}

export interface CategoryAdvice {
  summary: string;
  tips: string[];
  suggestedBudget: number;
  watchout: string;
}

export interface AiInsights {
  headline: string;
  executiveSummary: string;
  categoryHighlights: string[];
  needToKnow: string[];
  voiceScript: string;
}
