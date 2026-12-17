import React from 'react';
import { AbsoluteFill, OffthreadVideo, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const VideoBrollScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isPortrait = height > width;

  const videoSrc = scene.videoPath || scene.assetPath;
  const zoom = interpolate(frame, [0, Math.max(durationInFrames, 60)], [1.0, 1.08], {
    extrapolateRight: 'clamp',
  });
  const bullets = (scene.bullets && scene.bullets.length > 0 ? scene.bullets : [scene.subtitle || scene.headline]).slice(0, 3);
  const progress = frame / Math.max(durationInFrames, 1);
  const activeIdx = Math.min(bullets.length - 1, Math.floor(progress * bullets.length));

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        gap: isPortrait ? 18 : 30,
        alignItems: 'stretch',
      }}
    >
      {/* Left / Top Live Motion B-Roll Video Frame */}
      <div
        style={{
          flex: isPortrait ? 1.25 : 1.45,
          borderRadius: 24,
          overflow: 'hidden',
          position: 'relative',
          border: `2px solid ${theme.accent}`,
          backgroundColor: theme.bgSecondary,
          boxShadow: `0 18px 44px ${theme.accentSoft}`,
        }}
      >
        {videoSrc ? (
          <OffthreadVideo
            src={staticFile(videoSrc)}
            muted
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${zoom})`,
            }}
          />
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <VectorIcon name={scene.icon || 'globe'} size={120} color={theme.accent} />
          </div>
        )}

        {/* Broadcast HUD Vignette + Corner Framing */}
        <AbsoluteFill
          style={{
            background: 'linear-gradient(180deg, rgba(6,10,19,0.12) 0%, rgba(6,10,19,0.08) 55%, rgba(6,10,19,0.82) 100%)',
            pointerEvents: 'none',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 16,
            left: 16,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 14px',
            borderRadius: 999,
            backgroundColor: 'rgba(6, 10, 19, 0.78)',
            border: `1px solid ${theme.accent}`,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: '50%',
              backgroundColor: theme.accent,
              opacity: Math.sin(frame * 0.25) * 0.4 + 0.6,
            }}
          />
          <span style={{ fontFamily: MONO_FONT, fontSize: 13, fontWeight: 800, color: '#F8FAFC', letterSpacing: 1 }}>
            LIVE CONTEXT VISUAL
          </span>
        </div>

        <div
          style={{
            position: 'absolute',
            bottom: 14,
            left: 18,
            right: 18,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontFamily: MONO_FONT, fontSize: 13, fontWeight: 700, color: '#E2E8F0' }}>
            {scene.imageAttribution || 'Stock Footage · Pexels'}
          </span>
          {scene.assetLabel && (
            <span
              style={{
                fontFamily: MONO_FONT,
                fontSize: 12,
                color: theme.accent,
                backgroundColor: 'rgba(6,10,19,0.75)',
                padding: '4px 10px',
                borderRadius: 6,
              }}
            >
              {scene.assetLabel.slice(0, 32)}
            </span>
          )}
        </div>
      </div>

      {/* Right / Bottom Synchronized Kinetic Callouts (light up progressively with narration!) */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 14,
        }}
      >
        {bullets.map((b, i) => {
          const isCurrent = i === activeIdx;
          const isPast = i < activeIdx;
          const enter = spring({ frame: frame - i * 8, fps, config: { damping: 16, stiffness: 120 } });
          return (
            <div
              key={i}
              style={{
                padding: isPortrait ? '14px 18px' : '20px 24px',
                borderRadius: 18,
                backgroundColor: isCurrent ? theme.accentSoft : theme.surface,
                border: `${isCurrent ? 2.5 : 1.5}px solid ${isCurrent ? theme.accent : theme.border}`,
                boxShadow: isCurrent ? `0 8px 26px ${theme.accentSoft}` : 'none',
                transform: `scale(${isCurrent ? 1.03 : 1}) translateY(${interpolate(enter, [0, 1], [16, 0])}px)`,
                opacity: enter * (isCurrent || isPast ? 1 : 0.72),
                display: 'flex',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div
                style={{
                  minWidth: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: isCurrent ? theme.accent : theme.surfaceAlt,
                  color: isCurrent ? (theme.isLight ? '#FFFFFF' : '#060A13') : theme.accent,
                  fontFamily: MONO_FONT,
                  fontSize: 16,
                  fontWeight: 900,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                0{i + 1}
              </div>
              <div
                style={{
                  fontSize: isPortrait ? 19 : 22,
                  fontWeight: isCurrent ? 800 : 600,
                  color: theme.textPrimary,
                  lineHeight: 1.32,
                }}
              >
                {b}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
