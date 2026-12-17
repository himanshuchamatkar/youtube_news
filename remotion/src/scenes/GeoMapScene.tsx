import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const GeoMapScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;

  const enter = spring({ frame: frame - 5, fps, config: { damping: 16, stiffness: 105 } });
  const zoom = interpolate(frame, [0, 180], [1.0, 1.05], { extrapolateRight: 'clamp' });
  const bullets = (scene.bullets && scene.bullets.length > 0 ? scene.bullets : [scene.subtitle || 'Regional development briefing.']).slice(0, 4);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        gap: isPortrait ? 22 : 34,
        alignItems: 'stretch',
        opacity: enter,
      }}
    >
      {/* Left / Top Map Frame */}
      <div
        style={{
          flex: isPortrait ? 1.2 : 1.4,
          borderRadius: 24,
          backgroundColor: theme.surface,
          border: `2px solid ${theme.accent}`,
          overflow: 'hidden',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {scene.assetPath ? (
          <Img
            src={staticFile(scene.assetPath)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              transform: `scale(${zoom})`,
            }}
          />
        ) : (
          <VectorIcon name="globe" size={140} color={theme.accent} />
        )}

        <div
          style={{
            position: 'absolute',
            bottom: 14,
            left: 16,
            right: 16,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <span
            style={{
              fontFamily: MONO_FONT,
              fontSize: 13,
              fontWeight: 700,
              padding: '5px 12px',
              borderRadius: 8,
              backgroundColor: 'rgba(6, 10, 19, 0.84)',
              color: '#F8FAFC',
              border: `1px solid ${theme.border}`,
            }}
          >
            {scene.imageAttribution || 'Illustrative Geographic Visualization'}
          </span>
          {scene.secondaryAssetPath && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, backgroundColor: 'rgba(6, 10, 19, 0.84)', padding: '4px 10px', borderRadius: 8 }}>
              <Img src={staticFile(scene.secondaryAssetPath)} style={{ width: 32, height: 22, objectFit: 'contain', borderRadius: 3 }} />
              {scene.secondaryAssetLabel && (
                <span style={{ fontFamily: MONO_FONT, fontSize: 13, fontWeight: 700, color: '#F8FAFC' }}>
                  {scene.secondaryAssetLabel}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right / Bottom Key Facts */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 16,
        }}
      >
        {scene.assetLabel && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 16px',
              borderRadius: 12,
              backgroundColor: theme.accentSoft,
              border: `1px solid ${theme.border}`,
              fontFamily: MONO_FONT,
              fontSize: 16,
              fontWeight: 700,
              color: theme.accent,
            }}
          >
            <VectorIcon name="globe" size={20} color={theme.accent} />
            <span>{scene.assetLabel}</span>
          </div>
        )}
        {bullets.map((b, i) => {
          const itemSpring = spring({ frame: frame - 10 - i * 6, fps, config: { damping: 16, stiffness: 120 } });
          return (
            <div
              key={i}
              style={{
                padding: isPortrait ? '16px 20px' : '20px 24px',
                borderRadius: 16,
                backgroundColor: theme.surface,
                border: `1.5px solid ${theme.border}`,
                fontSize: isPortrait ? 20 : 23,
                fontWeight: 600,
                lineHeight: 1.35,
                color: theme.textPrimary,
                opacity: itemSpring,
                transform: `translateY(${interpolate(itemSpring, [0, 1], [16, 0])}px)`,
              }}
            >
              {b}
            </div>
          );
        })}
      </div>
    </div>
  );
};
