import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const ScoreboardStatsScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const isPortrait = height > width;

  const boardEnter = spring({ frame: frame - 5, fps, config: { damping: 14, stiffness: 110 } });
  const board = scene.scoreboard || {
    leftName: 'Team A',
    leftScore: 'WIN',
    rightName: 'Team B',
    rightScore: '-',
    statusLabel: scene.badge || 'MATCH REPORT',
  };
  const bullets = (scene.bullets && scene.bullets.length > 0 ? scene.bullets : [scene.subtitle || 'Key match highlights']).slice(0, 3);

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 24,
      }}
    >
      {/* Scoreboard Banner */}
      <div
        style={{
          borderRadius: 26,
          backgroundColor: theme.surface,
          border: `2px solid ${theme.accent}`,
          padding: isPortrait ? '24px 20px' : '32px 44px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          opacity: boardEnter,
          transform: `scale(${interpolate(boardEnter, [0, 1], [0.94, 1])})`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
          <VectorIcon name="target" size={22} color={theme.secondaryAccent} />
          <span style={{ fontFamily: MONO_FONT, fontSize: 16, fontWeight: 800, color: theme.secondaryAccent, letterSpacing: 1.4 }}>
            {board.statusLabel}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: isPortrait ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 18,
          }}
        >
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontSize: isPortrait ? 24 : 32, fontWeight: 800, color: theme.textPrimary }}>{board.leftName}</div>
            <div style={{ fontFamily: MONO_FONT, fontSize: isPortrait ? 44 : 58, fontWeight: 900, color: theme.positive, marginTop: 6 }}>
              {board.leftScore}
            </div>
          </div>

          <div
            style={{
              padding: '10px 20px',
              borderRadius: 999,
              backgroundColor: theme.accentSoft,
              border: `1.5px solid ${theme.border}`,
              fontFamily: MONO_FONT,
              fontSize: 20,
              fontWeight: 800,
              color: theme.accent,
            }}
          >
            VS
          </div>

          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontSize: isPortrait ? 24 : 32, fontWeight: 800, color: theme.textPrimary }}>{board.rightName}</div>
            <div style={{ fontFamily: MONO_FONT, fontSize: isPortrait ? 44 : 58, fontWeight: 900, color: theme.textMuted, marginTop: 6 }}>
              {board.rightScore}
            </div>
          </div>
        </div>
      </div>

      {/* Key Match Stats Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isPortrait ? '1fr' : `repeat(${bullets.length}, 1fr)`,
          gap: 18,
        }}
      >
        {bullets.map((b, i) => (
          <div
            key={i}
            style={{
              padding: '20px 24px',
              borderRadius: 18,
              backgroundColor: theme.surfaceAlt,
              border: `1.5px solid ${theme.border}`,
              fontSize: isPortrait ? 20 : 22,
              fontWeight: 600,
              color: theme.textPrimary,
              textAlign: 'center',
            }}
          >
            {b}
          </div>
        ))}
      </div>
    </div>
  );
};
