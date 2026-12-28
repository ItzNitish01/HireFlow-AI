import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const BRAND_COLORS = {
  primary: '#4F46E5',
  primaryHover: '#4338CA',
  navy: '#0F172A',
  slate: '#475569',
  surface: '#F8FAFC',
} as const;
