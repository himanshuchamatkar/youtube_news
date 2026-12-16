import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const TakeawayChecklistScene: React.FC<{ scene: SceneData; theme: ThemePalette; disclaimer?: string }> = ({
  scene,
  theme,
  disclaimer,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bullets = scene.bullets && scene.bullets.length > 0
    ? scene.bullets.slice(0, 4)
    : [
        'Track quarterly margins & official exchange filings',
        'Watch institutional volume and sector peer response',
        'Subscribe for daily data-backed market updates',
      ];

  const ctaEnter = spring({ frame: frame - 42, fps, config: { damping: 16, stiffness: 105 } });

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 22 }}>
        {bullets.map((pt, idx) => {
          const enter = spring({
            frame: frame - (10 + idx * 14),
            fps,
            config: { damping: 15, stiffness: 110 },
          });

          return (
            <div
              key={idx}
              style={{
                padding: '24px 28px',
                borderRadius: 20,
                backgroundColor: theme.surface,
                border: `1.5px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                opacity: enter,
                transform: `translateY(${interpolate(enter, [0, 1], [24, 0])}px)`,
              }}
            >
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: theme.positiveSoft,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <VectorIcon name="check" size={26} color={theme.positive} />
              </div>
              <span style={{ fontSize: 23, fontWeight: 600, color: theme.textPrimary, lineHeight: 1.35 }}>
                {pt}
              </span>
            </div>
          );
        })}
      </div>

      {/* Bottom CTA & Disclaimer Strip */}
      <div
        style={{
          marginTop: 8,
          padding: '22px 32px',
          borderRadius: 20,
          backgroundColor: theme.accentSoft,
          border: `1.5px solid ${theme.accent}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 24,
          opacity: ctaEnter,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <VectorIcon name="bell" size={28} color={theme.accent} />
          <span style={{ fontSize: 22, fontWeight: 800, color: theme.textPrimary }}>
            Like, Share & Subscribe for Daily Indian Market Insights
          </span>
        </div>
        <span style={{ fontFamily: MONO_FONT, fontSize: 13, color: theme.textMuted, maxWidth: 620, textAlign: 'right' }}>
          {disclaimer || 'For informational purposes only. Not investment advice.'}
        </span>
      </div>
    </div>
  );
};
