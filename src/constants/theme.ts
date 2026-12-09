import type { Status } from '@/lib/types';

export const C = {
  bg: '#0B0D11',
  card: '#151820',
  cardHigh: '#1C2029',
  border: '#252A35',
  text: '#F2F4F8',
  text2: '#9AA3B2',
  text3: '#6B7384',
  accent: '#FF9F43',
  accentSoft: 'rgba(255,159,67,0.14)',
  green: '#34D399',
  greenSoft: 'rgba(52,211,153,0.14)',
  red: '#F87171',
  redSoft: 'rgba(248,113,113,0.14)',
  yellow: '#FBBF24',
  yellowSoft: 'rgba(251,191,36,0.14)',
  blue: '#60A5FA',
  blueSoft: 'rgba(96,165,250,0.14)',
} as const;

export const statusColor: Record<Status, { fg: string; bg: string }> = {
  Angebot: { fg: C.blue, bg: C.blueSoft },
  Auftrag: { fg: C.yellow, bg: C.yellowSoft },
  Bezahlt: { fg: C.green, bg: C.greenSoft },
  Abgelehnt: { fg: C.text3, bg: 'rgba(107,115,132,0.16)' },
  Eigenbedarf: { fg: '#C084FC', bg: 'rgba(192,132,252,0.14)' },
};

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const R = { sm: 8, md: 12, lg: 16 } as const;
export const MaxWidth = 720;
