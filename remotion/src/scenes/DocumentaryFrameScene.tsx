import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const DocumentaryFrameScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;

  const enter = spring({ frame: frame - 4, fps, config: { damping: 18, stiffness: 100 } });
  const pan = interpolate(frame, [0, 180], [1.02, 1.08], { extrapolateRight: 'clamp' });
  const bullets = (scene.bullets && scene.bullets.length > 0 ? scene.bullets : [scene.subtitle || scene.headline]).slice(0, 3);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        gap: isPortrait ? 20 : 34,
        alignItems: 'stretch',
        opacity: enter,
      }}
    >
      {/* Authentic Documentary Image Frame */}
      <div
        style={{
          flex: 1.35,
          borderRadius: 24,
          overflow: 'hidden',
          position: 'relative',
          border: `2px solid ${theme.border}`,
          backgroundColor: theme.surface,
        }}
      >
        {scene.assetPath ? (
          <Img
            src={staticFile(scene.assetPath)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${pan})`,
            }}
          />
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <VectorIcon name="globe" size={110} color={theme.accent} />
          </div>
        )}

        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            padding: '16px 20px',
            background: 'linear-gradient(transparent, rgba(0,0,0,0.86))',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}
        >
          <span style={{ fontFamily: MONO_FONT, fontSize: 13, fontWeight: 700, color: '#F8FAFC' }}>
            {scene.imageAttribution || 'Documentary Visual · Wikimedia Commons'}
          </span>
        </div>
      </div>

      {/* Editorial Context Cards */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 16,
        }}
      >
        {scene.quoteText && (
          <div
            style={{
              padding: '22px 24px',
              borderRadius: 18,
              backgroundColor: theme.accentSoft,
              borderLeft: `5px solid ${theme.accent}`,
              fontSize: isPortrait ? 20 : 23,
              fontWeight: 700,
              color: theme.textPrimary,
              lineHeight: 1.4,
            }}
          >
            {scene.quoteText}
          </div>
        )}
        {bullets.map((b, i) => (
          <div
            key={i}
            style={{
              padding: isPortrait ? '16px 20px' : '20px 24px',
              borderRadius: 16,
              backgroundColor: theme.surface,
              border: `1.5px solid ${theme.border}`,
              fontSize: isPortrait ? 19 : 22,
              fontWeight: 600,
              color: theme.textPrimary,
              lineHeight: 1.35,
            }}
          >
            {b}
          </div>
        ))}
      </div>
    </div>
  );
};
