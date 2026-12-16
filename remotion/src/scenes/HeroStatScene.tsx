import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const HeroStatScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const cardEnter = spring({ frame: frame - 6, fps, config: { damping: 15, stiffness: 105 } });
  const targetNum = typeof scene.heroNumber === 'number' ? scene.heroNumber : 100;
  const rawVal = interpolate(frame, [16, 85], [0, targetNum], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const formattedVal = Number.isInteger(targetNum) ? Math.round(rawVal).toLocaleString('en-IN') : rawVal.toFixed(1);
  const pulse = Math.sin(frame * 0.12) * 0.5 + 0.5;
  const ringSweep = (frame * 2.4) % 360;

  const bullets = scene.bullets && scene.bullets.length > 0
    ? scene.bullets
    : [scene.subtitle || 'High-impact market development shaping investor sentiment.'];

  const isFlipped = scene.variant === 'right';

  const statPanel = (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '44px 40px',
        borderRadius: 28,
        backgroundColor: theme.surface,
        border: `2px solid ${theme.accent}`,
        boxShadow: `0 0 ${28 + pulse * 20}px ${theme.accentSoft}`,
        position: 'relative',
        overflow: 'hidden',
        opacity: cardEnter,
        transform: `scale(${interpolate(cardEnter, [0, 1], [0.92, 1])})`,
      }}
    >
      <svg
        width="300"
        height="300"
        viewBox="0 0 300 300"
        style={{ position: 'absolute', opacity: 0.25, transform: `rotate(${ringSweep}deg)` }}
      >
        <circle cx="150" cy="150" r="134" fill="none" stroke={theme.accent} strokeWidth="2.5" strokeDasharray="18 14" />
      </svg>

      <div
        style={{
          width: 74,
          height: 74,
          borderRadius: 20,
          backgroundColor: theme.accentSoft,
          border: `1.5px solid ${theme.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 20,
        }}
      >
        <VectorIcon name={scene.icon || 'trending-up'} size={38} color={theme.accent} />
      </div>

      <div
        style={{
          fontFamily: MONO_FONT,
          fontSize: 82,
          fontWeight: 900,
          color: theme.accent,
          lineHeight: 1.05,
          letterSpacing: -2,
        }}
      >
        {scene.heroPrefix || ''}
        {formattedVal}
        {scene.heroSuffix || ''}
      </div>

      <div
        style={{
          marginTop: 14,
          fontSize: 22,
          fontWeight: 700,
          color: theme.textMuted,
          textAlign: 'center',
          letterSpacing: 0.6,
          textTransform: 'uppercase',
          fontFamily: MONO_FONT,
        }}
      >
        {scene.heroLabel || 'KEY MARKET FIGURE'}
      </div>
    </div>
  );

  const pointsPanel = (
    <div style={{ flex: 1.15, display: 'flex', flexDirection: 'column', gap: 22 }}>
      {bullets.slice(0, 4).map((b, idx) => {
        const itemEnter = spring({
          frame: frame - (20 + idx * 18),
          fps,
          config: { damping: 16, stiffness: 110 },
        });
        return (
          <div
            key={idx}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              padding: '22px 26px',
              borderRadius: 20,
              backgroundColor: theme.surface,
              border: `1.5px solid ${theme.border}`,
              opacity: itemEnter,
              transform: `translateX(${interpolate(itemEnter, [0, 1], [isFlipped ? -36 : 36, 0])}px)`,
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                backgroundColor: theme.accentSoft,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <VectorIcon name={idx % 2 === 0 ? 'zap' : 'target'} size={22} color={theme.accent} />
            </div>
            <span style={{ fontSize: 24, fontWeight: 600, color: theme.textPrimary, lineHeight: 1.35 }}>
              {b}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <div style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 48 }}>
      {isFlipped ? (
        <>
          {pointsPanel}
          {statPanel}
        </>
      ) : (
        <>
          {statPanel}
          {pointsPanel}
        </>
      )}
    </div>
  );
};
