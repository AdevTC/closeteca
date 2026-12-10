import type { Locale } from '../types';
import { de } from './de';
import { en } from './en';
import { es, type Messages } from './es';
import { fr } from './fr';
import { it } from './it';
import { pt } from './pt';

/** Every language's copy, by locale. */
export const MESSAGES: Record<Locale, Messages> = { es, en, fr, it, de, pt };
