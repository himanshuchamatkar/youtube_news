import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const KineticHookScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isPortrait = height > width;

  const words = (scene.headline || 'MAJOR DEVELOPMENT').split(/\s+/).slice(0, 8);
  const pulse = Math.sin(frame * 0.14) * 0.5 + 0.5;
  const ringScale = interpolate(frame, [0, durationInFrames], [0.85, 1.35]);
  const keyBullet = (scene.bullets && scene.bullets[0]) || scene.subtitle || '';

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 28,
        backgroundColor: theme.surface,
        border: `2px solid ${theme.accent}`,
        padding: isPortrait ? '36px 26px' : '48px 64px',
        boxShadow: `0 0 ${30 + pulse * 24}px ${theme.accentSoft}`,
      }}
    >
      {/* Expanding radar shockwaves */}
      <div
        style={{
          position: 'absolute',
          width: isPortrait ? 440 : 620,
          height: isPortrait ? 440 : 620,
          borderRadius: '50%',
          border: `2px dashed ${theme.accentSoft}`,
          transform: `scale(${ringScale})`,
          pointerEvents: 'none',
        }}
      />

      {/* Verified Source Receipt Badge */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 18px',
          borderRadius: 999,
          backgroundColor: theme.accentSoft,
          border: `1.5px solid ${theme.accent}`,
          marginBottom: 26,
        }}
      >
        <VectorIcon name={scene.icon || 'zap'} size={20} color={theme.accent} />
        <span style={{ fontFamily: MONO_FONT, fontSize: 15, fontWeight: 800, color: theme.accent, letterSpacing: 1.4 }}>
          {(scene.sourceName ? `VERIFIED · ${scene.sourceName}` : scene.badge).toUpperCase()}
        </span>
      </div>

      {/* Word-by-Word Kinetic Pop Headline */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: isPortrait ? '10px 14px' : '12px 18px',
          maxWidth: isPortrait ? 900 : 1420,
          zIndex: 2,
        }}
      >
        {words.map((word, wIdx) => {
          const wSpring = spring({
            frame: Math.max(0, frame - wIdx * 4),
            fps,
            config: { damping: 12, stiffness: 150 },
          });
          const isAccentWord = wIdx === words.length - 1 || /\d|%|\$|₹/.test(word);
          return (
            <span
              key={wIdx}
              style={{
                fontSize: isPortrait ? 54 : 74,
                fontWeight: 900,
                lineHeight: 1.08,
                color: isAccentWord ? theme.accent : theme.textPrimary,
                opacity: wSpring,
                transform: `translateY(${interpolate(wSpring, [0, 1], [24, 0])}px) scale(${interpolate(wSpring, [0, 1], [0.85, 1])})`,
              }}
            >
              {word}
            </span>
          );
        })}
      </div>

      {/* Bottom Impact Pill */}
      {keyBullet && (
        <div
          style={{
            marginTop: 32,
            padding: '14px 28px',
            borderRadius: 16,
            backgroundColor: theme.bgSecondary,
            border: `1.5px solid ${theme.border}`,
            fontFamily: MONO_FONT,
            fontSize: isPortrait ? 20 : 24,
            fontWeight: 700,
            color: theme.secondaryAccent,
            textAlign: 'center',
            opacity: spring({ frame: Math.max(0, frame - 18), fps, config: { damping: 16, stiffness: 110 } }),
          }}
        >
          {keyBullet}
        </div>
      )}
    </div>
  );
};
