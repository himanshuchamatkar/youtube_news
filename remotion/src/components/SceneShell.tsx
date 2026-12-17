import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { BgMotif, HeaderStyle } from '../types';
import { getFontForStyle, SANS_FONT, MONO_FONT, ThemePalette } from '../themes';
import { BackgroundLayer } from './BackgroundLayer';
import { VectorIcon } from './IconRegistry';

interface SceneShellProps {
  theme: ThemePalette;
  bgMotif: BgMotif;
  headerStyle: HeaderStyle;
  typographyStyle?: string;
  transitionStyle?: string;
  badge: string;
  headline: string;
  subtitle?: string;
  icon?: string;
  company?: string;
  sector?: string;
  channelName: string;
  headerAssetPath?: string;
  headerAssetLabel?: string;
  narration?: string;
  sceneIndex: number;
  totalScenes: number;
  children: React.ReactNode;
}

export const SceneShell: React.FC<SceneShellProps> = ({
  theme,
  bgMotif,
  headerStyle,
  typographyStyle,
  transitionStyle = 'fade',
  badge,
  headline,
  subtitle,
  icon = 'trending-up',
  company,
  sector,
  channelName,
  headerAssetPath,
  headerAssetLabel,
  narration,
  sceneIndex,
  totalScenes,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isPortrait = height > width;
  const headingFont = getFontForStyle(typographyStyle);

  // Split spoken narration into live timed chunks synchronized to the current frame
  const spokenChunks = React.useMemo(() => {
    const clean = (narration || '').replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    const words = clean.split(' ');
    const chunkLen = isPortrait ? 8 : 13;
    const chunks: string[] = [];
    for (let i = 0; i < words.length; i += chunkLen) {
      chunks.push(words.slice(i, i + chunkLen).join(' '));
    }
    return chunks;
  }, [narration, isPortrait]);

  const progressRatio = Math.min(0.999, Math.max(0, frame / Math.max(durationInFrames, 1)));
  const activeChunk =
    spokenChunks.length > 0 ? spokenChunks[Math.floor(progressRatio * spokenChunks.length)] : '';

  const headerEnter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 120 },
  });

  const contentFade = interpolate(frame, [4, 18], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const bodyTransform =
    transitionStyle === 'slide'
      ? `translateX(${interpolate(headerEnter, [0, 1], [36, 0])}px)`
      : transitionStyle === 'zoom'
      ? `scale(${interpolate(headerEnter, [0, 1], [0.95, 1])})`
      : 'none';

  return (
    <AbsoluteFill style={{ fontFamily: SANS_FONT, color: theme.textPrimary }}>
      <BackgroundLayer theme={theme} motif={bgMotif} />

      <div
        style={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          padding: isPortrait ? '58px 46px 50px 46px' : '48px 72px 42px 72px',
          boxSizing: 'border-box',
        }}
      >
        {/* Top Header */}
        <div
          style={{
            opacity: headerEnter,
            transform: `translateY(${interpolate(headerEnter, [0, 1], [-18, 0])}px)`,
          }}
        >
          {headerStyle === 'ticker_bar' ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '12px 22px',
                borderRadius: 14,
                backgroundColor: theme.surface,
                border: `1.5px solid ${theme.border}`,
                marginBottom: 20,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span
                  style={{
                    backgroundColor: theme.accent,
                    color: theme.isLight ? '#FFFFFF' : '#060A13',
                    padding: '4px 12px',
                    borderRadius: 8,
                    fontFamily: MONO_FONT,
                    fontSize: 15,
                    fontWeight: 800,
                    letterSpacing: 1,
                    textTransform: 'uppercase',
                  }}
                >
                  {badge}
                </span>
                {company && company !== 'N/A' && (
                  <span style={{ fontFamily: MONO_FONT, fontSize: 16, fontWeight: 700, color: theme.secondaryAccent }}>
                    {company}
                  </span>
                )}
                {sector && sector !== 'N/A' && (
                  <span style={{ fontSize: 15, color: theme.textMuted }}>• {sector}</span>
                )}
              </div>
              <span style={{ fontFamily: MONO_FONT, fontSize: 14, fontWeight: 700, color: theme.textMuted }}>
                {channelName}
              </span>
            </div>
          ) : headerStyle === 'minimal' ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    backgroundColor: theme.accent,
                    boxShadow: `0 0 12px ${theme.accent}`,
                  }}
                />
                <span
                  style={{
                    fontFamily: MONO_FONT,
                    fontSize: 16,
                    fontWeight: 800,
                    letterSpacing: 1.5,
                    color: theme.accent,
                    textTransform: 'uppercase',
                  }}
                >
                  {badge}
                </span>
              </div>
              <span style={{ fontFamily: MONO_FONT, fontSize: 14, color: theme.textMuted }}>
                {sceneIndex + 1} / {totalScenes}
              </span>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 18px',
                  borderRadius: 999,
                  backgroundColor: theme.accentSoft,
                  border: `1.5px solid ${theme.border}`,
                }}
              >
                <VectorIcon name={icon} size={20} color={theme.accent} />
                <span
                  style={{
                    fontFamily: MONO_FONT,
                    fontSize: 16,
                    fontWeight: 800,
                    color: theme.accent,
                    letterSpacing: 1,
                    textTransform: 'uppercase',
                  }}
                >
                  {badge}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                {headerAssetPath && (
                  <Img
                    src={staticFile(headerAssetPath)}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 6,
                      objectFit: 'contain',
                      backgroundColor: 'rgba(255,255,255,0.08)',
                      padding: 2,
                    }}
                  />
                )}
                {company && company !== 'N/A' && (
                  <span
                    style={{
                      fontFamily: MONO_FONT,
                      fontSize: 15,
                      fontWeight: 700,
                      padding: '6px 14px',
                      borderRadius: 8,
                      backgroundColor: theme.surface,
                      border: `1px solid ${theme.border}`,
                    }}
                  >
                    {headerAssetLabel || company}
                  </span>
                )}
                <span style={{ fontFamily: MONO_FONT, fontSize: 14, color: theme.textMuted }}>
                  {channelName}
                </span>
              </div>
            </div>
          )}

          <h1
            style={{
              margin: 0,
              fontFamily: headingFont,
              fontSize: isPortrait ? 38 : 48,
              fontWeight: 800,
              lineHeight: 1.15,
              letterSpacing: -0.8,
              color: theme.textPrimary,
              maxWidth: isPortrait ? 980 : 1680,
            }}
          >
            {headline}
          </h1>
          {subtitle && (
            <p
              style={{
                margin: '10px 0 0 0',
                fontSize: isPortrait ? 20 : 23,
                fontWeight: 500,
                color: theme.textMuted,
                lineHeight: 1.35,
                maxWidth: isPortrait ? 960 : 1580,
              }}
            >
              {subtitle}
            </p>
          )}
        </div>

        {/* Main Animated Body */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: contentFade,
            transform: bodyTransform,
            paddingTop: 22,
            paddingBottom: 18,
            minHeight: 0,
          }}
        >
          {children}
        </div>

        {/* Bottom Live Narration Subtitle & Segmented Scene Progress */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {activeChunk && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                padding: isPortrait ? '10px 14px' : '11px 18px',
                borderRadius: 12,
                backgroundColor: theme.surface,
                border: `1px solid ${theme.border}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 18 }}>
                {[0, 1, 2, 3, 4].map((barIdx) => {
                  const h = 6 + Math.abs(Math.sin(frame * 0.28 + barIdx * 1.1)) * 12;
                  return (
                    <div
                      key={barIdx}
                      style={{
                        width: 4,
                        height: h,
                        borderRadius: 2,
                        backgroundColor: theme.accent,
                      }}
                    />
                  );
                })}
              </div>
              <span
                style={{
                  fontSize: isPortrait ? 18 : 20,
                  fontWeight: 700,
                  color: theme.textPrimary,
                  letterSpacing: 0.1,
                }}
              >
                {activeChunk}
              </span>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {Array.from({ length: totalScenes }).map((_, idx) => {
            const active = idx === sceneIndex;
            const done = idx < sceneIndex;
            return (
              <div
                key={idx}
                style={{
                  flex: active ? 2.2 : 1,
                  height: 7,
                  borderRadius: 999,
                  backgroundColor: done
                    ? theme.accent
                    : active
                    ? theme.secondaryAccent
                    : theme.surfaceAlt,
                  border: `1px solid ${done || active ? 'transparent' : theme.border}`,
                  opacity: done || active ? 1 : 0.55,
                }}
              />
            );
          })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
