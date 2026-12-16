export type ThemeId =
  | 'cyber_terminal'
  | 'bull_emerald'
  | 'bear_crimson'
  | 'royal_fintech'
  | 'saffron_market'
  | 'institutional_ivory'
  | 'copper_industrial';

export type BgMotif =
  | 'grid_pulse'
  | 'orbit_rings'
  | 'data_stream'
  | 'dot_matrix'
  | 'diagonal_beams';

export type LayoutType =
  | 'hero_stat'
  | 'breaking_ticker'
  | 'split_versus'
  | 'cascade_flow'
  | 'timeline_steps'
  | 'kpi_grid'
  | 'bar_comparison'
  | 'trend_curve'
  | 'deep_dive_cards'
  | 'takeaway_checklist';

export type HeaderStyle = 'editorial_badge' | 'ticker_bar' | 'minimal';

export interface MetricItem {
  label: string;
  value: string;
  delta?: string;
  positive?: boolean;
  icon?: string;
}

export interface FlowStep {
  title: string;
  detail: string;
  icon?: string;
}

export interface BarItem {
  label: string;
  value: number;
  displayValue: string;
  highlight?: boolean;
}

export interface CompareColumn {
  title: string;
  points: string[];
  tone?: 'positive' | 'negative' | 'neutral';
  icon?: string;
}

export interface SceneData {
  id: string;
  layout: LayoutType;
  variant?: 'left' | 'right' | 'center';
  badge: string;
  headline: string;
  subtitle?: string;
  icon?: string;
  heroNumber?: number;
  heroPrefix?: string;
  heroSuffix?: string;
  heroLabel?: string;
  bullets?: string[];
  metrics?: MetricItem[];
  steps?: FlowStep[];
  bars?: BarItem[];
  curvePoints?: number[];
  curveLabels?: string[];
  leftCol?: CompareColumn;
  rightCol?: CompareColumn;
  quoteText?: string;
  footerNote?: string;
}

export interface ManifestScene {
  id: string;
  file: string;
  durationSec: number;
  fromFrame: number;
  durationInFrames: number;
}

export interface VideoProps {
  title: string;
  company: string;
  sector: string;
  channelName: string;
  theme: ThemeId;
  bgMotif: BgMotif;
  headerStyle: HeaderStyle;
  disclaimer: string;
  fps: number;
  totalFrames: number;
  scenes: SceneData[];
  manifestScenes: ManifestScene[];
}
