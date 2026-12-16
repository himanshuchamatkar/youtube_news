import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const BreakingTickerScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const sweepAngle = (frame * 3.8) % 360;
  const pulse = Math.sin(frame * 0.14) * 0.5 + 0.5;
  const bullets = scene.bullets && scene.bullets.length > 0
    ? scene.bullets
    : ['Market Alert Triggered', 'Institutional Flow Monitored', 'Sector Volatility Elevated'];

  const radarEnter = spring({ frame: frame - 8, fps, config: { damping: 16, stiffness: 110 } });

  return (
    <div style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 56 }}>
      {/* Left: Animated Radar HUD */}
      <div
        style={{
          width: 440,
          height: 440,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          flexShrink: 0,
          opacity: radarEnter,
          transform: `scale(${interpolate(radarEnter, [0, 1], [0.88, 1])})`,
        }}
      >
        <svg width="420" height="420" viewBox="0 0 420 420">
          <circle cx="210" cy="210" r="195" fill={theme.surface} stroke={theme.border} strokeWidth="2.5" />
          <circle cx="210" cy="210" r="145" fill="none" stroke={theme.gridColor} strokeWidth="2" strokeDasharray="8 8" />
          <circle cx="210" cy="210" r="95" fill="none" stroke={theme.border} strokeWidth="2" />
          <line x1="15" y1="210" x2="405" y2="210" stroke={theme.gridColor} strokeWidth="1.5" />
          <line x1="210" y1="15" x2="210" y2="405" stroke={theme.gridColor} strokeWidth="1.5" />
          <g transform={`translate(210, 210) rotate(${sweepAngle})`}>
            <path d="M 0 0 L 185 -50 A 192 192 0 0 1 185 50 Z" fill={theme.accentSoft} />
            <line x1="0" y1="0" x2="190" y2="0" stroke={theme.accent} strokeWidth="3" />
          </g>
          <circle cx="210" cy="210" r={32 + pulse * 6} fill={theme.accentSoft} stroke={theme.accent} strokeWidth="2.5" />
        </svg>
        <div style={{ position: 'absolute', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <VectorIcon name={scene.icon || 'alert'} size={36} color={theme.accent} />
        </div>
      </div>

      {/* Right: Alert Pills & Takeaway Cards */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 12,
            padding: '12px 22px',
            borderRadius: 14,
            backgroundColor: theme.accentSoft,
            border: `1.5px solid ${theme.accent}`,
            alignSelf: 'flex-start',
          }}
        >
          <span
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              backgroundColor: theme.accent,
              opacity: 0.4 + pulse * 0.6,
            }}
          />
          <span style={{ fontFamily: MONO_FONT, fontSize: 18, fontWeight: 800, color: theme.accent, letterSpacing: 1.2 }}>
            LIVE MARKET BRIEFING
          </span>
        </div>

        {bullets.slice(0, 4).map((item, idx) => {
          const itemSpring = spring({
            frame: frame - (14 + idx * 18),
            fps,
            config: { damping: 16, stiffness: 110 },
          });
          return (
            <div
              key={idx}
              style={{
                padding: '22px 28px',
                borderRadius: 18,
                backgroundColor: theme.surface,
                borderLeft: `6px solid ${idx % 2 === 0 ? theme.accent : theme.secondaryAccent}`,
                borderTop: `1px solid ${theme.border}`,
                borderRight: `1px solid ${theme.border}`,
                borderBottom: `1px solid ${theme.border}`,
                opacity: itemSpring,
                transform: `translateX(${interpolate(itemSpring, [0, 1], [44, 0])}px)`,
                fontSize: 25,
                fontWeight: 600,
                color: theme.textPrimary,
                lineHeight: 1.35,
              }}
            >
              {item}
            </div>
          );
        })}
      </div>
    </div>
  );
};
