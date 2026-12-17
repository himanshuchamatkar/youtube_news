import { ThemeId } from './types';

export interface ThemePalette {
  id: ThemeId;
  isLight: boolean;
  bg: string;
  bgSecondary: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  textPrimary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  secondaryAccent: string;
  positive: string;
  positiveSoft: string;
  negative: string;
  negativeSoft: string;
  gridColor: string;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  cyber_terminal: {
    id: 'cyber_terminal',
    isLight: false,
    bg: '#060A13',
    bgSecondary: '#0C1324',
    surface: 'rgba(15, 23, 42, 0.85)',
    surfaceAlt: 'rgba(30, 41, 59, 0.65)',
    border: 'rgba(56, 189, 248, 0.25)',
    textPrimary: '#F8FAFC',
    textMuted: '#94A3B8',
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    secondaryAccent: '#818CF8',
    positive: '#10B981',
    positiveSoft: 'rgba(16, 185, 129, 0.14)',
    negative: '#EF4444',
    negativeSoft: 'rgba(239, 68, 68, 0.14)',
    gridColor: 'rgba(56, 189, 248, 0.07)',
  },
  bull_emerald: {
    id: 'bull_emerald',
    isLight: false,
    bg: '#05110C',
    bgSecondary: '#0A1F16',
    surface: 'rgba(10, 28, 20, 0.86)',
    surfaceAlt: 'rgba(16, 42, 30, 0.68)',
    border: 'rgba(16, 185, 129, 0.28)',
    textPrimary: '#F0FDF4',
    textMuted: '#9CA3AF',
    accent: '#10B981',
    accentSoft: 'rgba(16, 185, 129, 0.15)',
    secondaryAccent: '#FBBF24',
    positive: '#34D399',
    positiveSoft: 'rgba(52, 211, 153, 0.15)',
    negative: '#F87171',
    negativeSoft: 'rgba(248, 113, 113, 0.15)',
    gridColor: 'rgba(16, 185, 129, 0.07)',
  },
  bear_crimson: {
    id: 'bear_crimson',
    isLight: false,
    bg: '#12070A',
    bgSecondary: '#1E0D12',
    surface: 'rgba(28, 12, 16, 0.88)',
    surfaceAlt: 'rgba(42, 18, 24, 0.68)',
    border: 'rgba(244, 63, 94, 0.28)',
    textPrimary: '#FFF1F2',
    textMuted: '#FDA4AF',
    accent: '#F43F5E',
    accentSoft: 'rgba(244, 63, 94, 0.15)',
    secondaryAccent: '#F59E0B',
    positive: '#10B981',
    positiveSoft: 'rgba(16, 185, 129, 0.15)',
    negative: '#FB7185',
    negativeSoft: 'rgba(251, 113, 133, 0.15)',
    gridColor: 'rgba(244, 63, 94, 0.07)',
  },
  royal_fintech: {
    id: 'royal_fintech',
    isLight: false,
    bg: '#090717',
    bgSecondary: '#14102B',
    surface: 'rgba(20, 16, 44, 0.86)',
    surfaceAlt: 'rgba(34, 27, 68, 0.68)',
    border: 'rgba(168, 85, 247, 0.28)',
    textPrimary: '#FAF5FF',
    textMuted: '#C4B5FD',
    accent: '#A855F7',
    accentSoft: 'rgba(168, 85, 247, 0.16)',
    secondaryAccent: '#FBBF24',
    positive: '#34D399',
    positiveSoft: 'rgba(52, 211, 153, 0.15)',
    negative: '#FB7185',
    negativeSoft: 'rgba(251, 113, 133, 0.15)',
    gridColor: 'rgba(168, 85, 247, 0.08)',
  },
  saffron_market: {
    id: 'saffron_market',
    isLight: false,
    bg: '#110D06',
    bgSecondary: '#1C160B',
    surface: 'rgba(28, 22, 11, 0.88)',
    surfaceAlt: 'rgba(42, 33, 17, 0.7)',
    border: 'rgba(249, 115, 22, 0.28)',
    textPrimary: '#FFFBEB',
    textMuted: '#D6D3D1',
    accent: '#F97316',
    accentSoft: 'rgba(249, 115, 22, 0.15)',
    secondaryAccent: '#38BDF8',
    positive: '#22C55E',
    positiveSoft: 'rgba(34, 197, 94, 0.15)',
    negative: '#EF4444',
    negativeSoft: 'rgba(239, 68, 68, 0.15)',
    gridColor: 'rgba(249, 115, 22, 0.07)',
  },
  institutional_ivory: {
    id: 'institutional_ivory',
    isLight: true,
    bg: '#F8FAFC',
    bgSecondary: '#E2E8F0',
    surface: 'rgba(255, 255, 255, 0.94)',
    surfaceAlt: 'rgba(241, 245, 249, 0.9)',
    border: 'rgba(37, 99, 235, 0.22)',
    textPrimary: '#0F172A',
    textMuted: '#475569',
    accent: '#2563EB',
    accentSoft: 'rgba(37, 99, 235, 0.10)',
    secondaryAccent: '#0D9488',
    positive: '#059669',
    positiveSoft: 'rgba(5, 150, 105, 0.12)',
    negative: '#DC2626',
    negativeSoft: 'rgba(220, 38, 38, 0.12)',
    gridColor: 'rgba(15, 23, 42, 0.05)',
  },
  copper_industrial: {
    id: 'copper_industrial',
    isLight: false,
    bg: '#061215',
    bgSecondary: '#0C1E23',
    surface: 'rgba(12, 30, 35, 0.88)',
    surfaceAlt: 'rgba(18, 44, 52, 0.7)',
    border: 'rgba(45, 212, 191, 0.25)',
    textPrimary: '#F0FDFA',
    textMuted: '#99F6E4',
    accent: '#2DD4BF',
    accentSoft: 'rgba(45, 212, 191, 0.14)',
    secondaryAccent: '#FB923C',
    positive: '#34D399',
    positiveSoft: 'rgba(52, 211, 153, 0.14)',
    negative: '#F87171',
    negativeSoft: 'rgba(248, 113, 113, 0.14)',
    gridColor: 'rgba(45, 212, 191, 0.07)',
  },
};

export const SANS_FONT = '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif';
export const SERIF_FONT = '"Georgia", "Playfair Display", "Times New Roman", serif';
export const MONO_FONT = '"JetBrains Mono", "Cascadia Code", "Consolas", monospace';

export const getFontForStyle = (style?: string): string => {
  if (style === 'editorial_serif') return SERIF_FONT;
  if (style === 'terminal_mono') return MONO_FONT;
  return SANS_FONT;
};
