import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';

export const BarComparisonScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bars = scene.bars && scene.bars.length > 0
    ? scene.bars.slice(0, 5)
    : [
        { label: 'Core Segment', value: 85, displayValue: '85%', highlight: true },
        { label: 'Peer Average', value: 58, displayValue: '58%', highlight: false },
        { label: 'Sector Benchmark', value: 44, displayValue: '44%', highlight: false },
      ];

  const maxVal = Math.max(...bars.map((b) => Math.abs(b.value) || 1), 1);

  return (
    <div
      style={{
        width: '100%',
        padding: '38px 46px',
        borderRadius: 28,
        backgroundColor: theme.surface,
        border: `2px solid ${theme.border}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 28,
      }}
    >
      {bars.map((bar, idx) => {
        const enter = spring({
          frame: frame - (10 + idx * 14),
          fps,
          config: { damping: 16, stiffness: 100 },
        });
        const widthPct = interpolate(enter, [0, 1], [0, Math.max((Math.abs(bar.value) / maxVal) * 100, 12)]);

        return (
          <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 10, opacity: enter }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: 24, fontWeight: 700, color: theme.textPrimary }}>{bar.label}</span>
              <span
                style={{
                  fontFamily: MONO_FONT,
                  fontSize: 24,
                  fontWeight: 900,
                  color: bar.highlight ? theme.accent : theme.secondaryAccent,
                }}
              >
                {bar.displayValue}
              </span>
            </div>
            <div
              style={{
                width: '100%',
                height: 28,
                borderRadius: 999,
                backgroundColor: theme.surfaceAlt,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${widthPct}%`,
                  borderRadius: 999,
                  background: bar.highlight
                    ? `linear-gradient(90deg, ${theme.accent}, ${theme.secondaryAccent})`
                    : theme.accent,
                  opacity: bar.highlight ? 1 : 0.72,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
