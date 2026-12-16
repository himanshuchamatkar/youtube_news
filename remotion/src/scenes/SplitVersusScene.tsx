import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const SplitVersusScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const leftEnter = spring({ frame: frame - 8, fps, config: { damping: 16, stiffness: 105 } });
  const rightEnter = spring({ frame: frame - 22, fps, config: { damping: 16, stiffness: 105 } });

  const leftCol = scene.leftCol || {
    title: 'Growth Catalysts',
    points: scene.bullets?.slice(0, 2) || ['Strong order momentum', 'Margin expansion outlook'],
    tone: 'positive' as const,
    icon: 'trending-up',
  };

  const rightCol = scene.rightCol || {
    title: 'Key Risks to Watch',
    points: scene.bullets?.slice(2, 4) || ['Sector volatility', 'Valuation sensitivity'],
    tone: 'negative' as const,
    icon: 'alert',
  };

  const renderColumn = (col: typeof leftCol, enter: number, dir: number) => {
    const toneColor = col.tone === 'positive'
      ? theme.positive
      : col.tone === 'negative'
      ? theme.negative
      : theme.accent;
    const toneSoft = col.tone === 'positive'
      ? theme.positiveSoft
      : col.tone === 'negative'
      ? theme.negativeSoft
      : theme.accentSoft;

    return (
      <div
        style={{
          flex: 1,
          height: '100%',
          maxHeight: 540,
          borderRadius: 26,
          backgroundColor: theme.surface,
          border: `2px solid ${toneColor}`,
          padding: '32px 34px',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          opacity: enter,
          transform: `translateX(${interpolate(enter, [0, 1], [dir * 42, 0])}px)`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, borderBottom: `1px solid ${theme.border}`, paddingBottom: 18 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              backgroundColor: toneSoft,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <VectorIcon name={col.icon || (col.tone === 'negative' ? 'alert' : 'trending-up')} size={30} color={toneColor} />
          </div>
          <h3 style={{ margin: 0, fontSize: 30, fontWeight: 800, color: toneColor, fontFamily: MONO_FONT }}>
            {col.title}
          </h3>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {col.points.slice(0, 4).map((pt, i) => {
            const ptFade = interpolate(frame, [26 + i * 14, 42 + i * 14], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            return (
              <div
                key={i}
                style={{
                  padding: '16px 20px',
                  borderRadius: 14,
                  backgroundColor: theme.surfaceAlt,
                  borderLeft: `4px solid ${toneColor}`,
                  fontSize: 22,
                  fontWeight: 600,
                  color: theme.textPrimary,
                  lineHeight: 1.35,
                  opacity: ptFade,
                }}
              >
                {pt}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 36 }}>
      {renderColumn(leftCol, leftEnter, -1)}
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: '50%',
          backgroundColor: theme.surface,
          border: `2px solid ${theme.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: MONO_FONT,
          fontWeight: 900,
          fontSize: 20,
          color: theme.accent,
          flexShrink: 0,
        }}
      >
        VS
      </div>
      {renderColumn(rightCol, rightEnter, 1)}
    </div>
  );
};
