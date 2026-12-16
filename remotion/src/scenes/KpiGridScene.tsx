import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const KpiGridScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const metrics = scene.metrics && scene.metrics.length > 0
    ? scene.metrics.slice(0, 4)
    : (scene.bullets || ['Sector Momentum', 'Volume Activity', 'Valuation Watch', 'Policy Catalyst']).slice(0, 4).map((b, i) => ({
        label: `FACTOR 0${i + 1}`,
        value: b,
        delta: undefined,
        positive: true,
        icon: i % 2 === 0 ? 'bar-chart' : 'trending-up',
      }));

  const cols = metrics.length <= 2 ? 2 : metrics.length === 3 ? 3 : 2;

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gap: 28,
        width: '100%',
      }}
    >
      {metrics.map((m, idx) => {
        const enter = spring({
          frame: frame - (8 + idx * 14),
          fps,
          config: { damping: 15, stiffness: 110 },
        });
        const deltaColor = m.positive === false ? theme.negative : theme.positive;
        const deltaBg = m.positive === false ? theme.negativeSoft : theme.positiveSoft;

        return (
          <div
            key={idx}
            style={{
              padding: '32px 34px',
              borderRadius: 24,
              backgroundColor: theme.surface,
              border: `2px solid ${theme.border}`,
              opacity: enter,
              transform: `scale(${interpolate(enter, [0, 1], [0.92, 1])})`,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: 14,
                    backgroundColor: theme.accentSoft,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <VectorIcon name={m.icon || 'bar-chart'} size={26} color={theme.accent} />
                </div>
                <span
                  style={{
                    fontFamily: MONO_FONT,
                    fontSize: 17,
                    fontWeight: 800,
                    color: theme.textMuted,
                    textTransform: 'uppercase',
                    letterSpacing: 1,
                  }}
                >
                  {m.label}
                </span>
              </div>
              {m.delta && (
                <span
                  style={{
                    fontFamily: MONO_FONT,
                    fontSize: 16,
                    fontWeight: 800,
                    padding: '6px 14px',
                    borderRadius: 999,
                    backgroundColor: deltaBg,
                    color: deltaColor,
                  }}
                >
                  {m.delta}
                </span>
              )}
            </div>

            <div
              style={{
                fontSize: m.value.length > 22 ? 26 : 38,
                fontWeight: 800,
                color: theme.textPrimary,
                lineHeight: 1.2,
              }}
            >
              {m.value}
            </div>
          </div>
        );
      })}
    </div>
  );
};
