import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const EntitySpotlightScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;

  const cardSpring = spring({ frame: frame - 6, fps, config: { damping: 15, stiffness: 110 } });
  const bullets = (scene.bullets && scene.bullets.length > 0 ? scene.bullets : [scene.subtitle || 'Core entity developments']).slice(0, 4);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        gap: isPortrait ? 24 : 36,
        alignItems: 'stretch',
      }}
    >
      {/* Entity Visual Card */}
      <div
        style={{
          flex: 1,
          borderRadius: 26,
          backgroundColor: theme.surface,
          border: `2px solid ${theme.accent}`,
          padding: isPortrait ? '28px 24px' : '38px 34px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 18,
          opacity: cardSpring,
          transform: `scale(${interpolate(cardSpring, [0, 1], [0.92, 1])})`,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 24,
            flexWrap: 'wrap',
          }}
        >
          {scene.assetPath ? (
            <div
              style={{
                padding: 18,
                borderRadius: 22,
                backgroundColor: theme.isLight ? '#FFFFFF' : 'rgba(255,255,255,0.94)',
                boxShadow: `0 12px 32px ${theme.accentSoft}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                maxWidth: 260,
                maxHeight: 170,
              }}
            >
              <Img
                src={staticFile(scene.assetPath)}
                style={{
                  maxWidth: 220,
                  maxHeight: 130,
                  objectFit: 'contain',
                }}
              />
            </div>
          ) : (
            <div
              style={{
                width: 110,
                height: 110,
                borderRadius: 26,
                backgroundColor: theme.accentSoft,
                border: `1.5px solid ${theme.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <VectorIcon name={scene.icon || 'building'} size={54} color={theme.accent} />
            </div>
          )}

          {scene.secondaryAssetPath && (
            <div
              style={{
                padding: 16,
                borderRadius: 20,
                backgroundColor: 'rgba(255,255,255,0.94)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                maxWidth: 200,
                maxHeight: 140,
              }}
            >
              <Img
                src={staticFile(scene.secondaryAssetPath)}
                style={{ maxWidth: 160, maxHeight: 105, objectFit: 'contain' }}
              />
            </div>
          )}
        </div>

        <div
          style={{
            fontFamily: MONO_FONT,
            fontSize: isPortrait ? 22 : 26,
            fontWeight: 800,
            color: theme.accent,
            textAlign: 'center',
            letterSpacing: 0.4,
          }}
        >
          {scene.assetLabel || scene.badge}
        </div>
        {scene.imageAttribution && (
          <div style={{ fontFamily: MONO_FONT, fontSize: 13, color: theme.textMuted }}>
            {scene.imageAttribution}
          </div>
        )}
      </div>

      {/* Supporting Analytical Points */}
      <div
        style={{
          flex: 1.25,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 16,
        }}
      >
        {bullets.map((b, i) => {
          const itemSpring = spring({ frame: frame - 10 - i * 6, fps, config: { damping: 16, stiffness: 115 } });
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 16,
                padding: isPortrait ? '16px 20px' : '22px 26px',
                borderRadius: 18,
                backgroundColor: theme.surface,
                border: `1.5px solid ${theme.border}`,
                opacity: itemSpring,
                transform: `translateX(${interpolate(itemSpring, [0, 1], [24, 0])}px)`,
              }}
            >
              <div
                style={{
                  minWidth: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: theme.accentSoft,
                  color: theme.accent,
                  fontFamily: MONO_FONT,
                  fontSize: 16,
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                0{i + 1}
              </div>
              <div style={{ fontSize: isPortrait ? 20 : 24, fontWeight: 600, color: theme.textPrimary, lineHeight: 1.35 }}>
                {b}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
