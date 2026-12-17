import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const TechShowcaseScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;

  const enter = spring({ frame: frame - 5, fps, config: { damping: 14, stiffness: 105 } });
  const glow = Math.sin(frame * 0.1) * 0.5 + 0.5;

  const spec = scene.deviceSpec || {
    deviceLabel: scene.assetLabel || 'PLATFORM ARCHITECTURE',
    modelName: scene.headline,
    highlights: scene.bullets && scene.bullets.length > 0 ? scene.bullets : ['Next-Gen Release', 'Verified Benchmarks'],
  };
  const highlights = (spec.highlights || scene.bullets || []).slice(0, 4);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        gap: isPortrait ? 22 : 38,
        alignItems: 'center',
      }}
    >
      {/* Futuristic Device / Architecture Mockup Frame */}
      <div
        style={{
          flex: 1.15,
          width: '100%',
          borderRadius: 28,
          backgroundColor: theme.surface,
          border: `2px solid ${theme.accent}`,
          boxShadow: `0 0 ${26 + glow * 22}px ${theme.accentSoft}`,
          padding: isPortrait ? '24px' : '34px 36px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          opacity: enter,
          transform: `scale(${interpolate(enter, [0, 1], [0.94, 1])})`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <VectorIcon name="cpu" size={26} color={theme.accent} />
            <span style={{ fontFamily: MONO_FONT, fontSize: 15, fontWeight: 800, color: theme.accent, letterSpacing: 1 }}>
              {spec.deviceLabel}
            </span>
          </div>
          {scene.assetPath && (
            <Img
              src={staticFile(scene.assetPath)}
              style={{ width: 42, height: 42, objectFit: 'contain', borderRadius: 8, backgroundColor: '#FFF', padding: 3 }}
            />
          )}
        </div>

        <div
          style={{
            borderRadius: 18,
            backgroundColor: theme.bgSecondary,
            border: `1.5px solid ${theme.border}`,
            padding: isPortrait ? '22px' : '30px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', gap: 8 }}>
            <div style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: theme.negative }} />
            <div style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: theme.secondaryAccent }} />
            <div style={{ width: 11, height: 11, borderRadius: '50%', backgroundColor: theme.positive }} />
          </div>
          <div style={{ fontSize: isPortrait ? 24 : 30, fontWeight: 800, color: theme.textPrimary, lineHeight: 1.25 }}>
            {spec.modelName || scene.headline}
          </div>
          <div style={{ fontFamily: MONO_FONT, fontSize: 15, color: theme.textMuted }}>
            // STATUS: ANNOUNCED · SOURCE-VERIFIED SPEC BRIEF
          </div>
        </div>
      </div>

      {/* Feature / Technical Highlight Stack */}
      <div
        style={{
          flex: 1,
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {highlights.map((feat, i) => {
          const itemSpring = spring({ frame: frame - 10 - i * 6, fps, config: { damping: 16, stiffness: 120 } });
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: isPortrait ? '16px 20px' : '20px 24px',
                borderRadius: 16,
                backgroundColor: theme.surfaceAlt,
                borderLeft: `5px solid ${theme.accent}`,
                opacity: itemSpring,
                transform: `translateX(${interpolate(itemSpring, [0, 1], [22, 0])}px)`,
              }}
            >
              <VectorIcon name="zap" size={22} color={theme.secondaryAccent} />
              <span style={{ fontSize: isPortrait ? 19 : 22, fontWeight: 600, color: theme.textPrimary }}>
                {feat}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
