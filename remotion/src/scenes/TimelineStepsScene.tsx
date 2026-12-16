import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const TimelineStepsScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const steps = scene.steps && scene.steps.length > 0
    ? scene.steps.slice(0, 4)
    : (scene.bullets || ['Initial announcement', 'Market digest', 'Sector rotation', 'Next catalyst']).slice(0, 4).map((b, i) => ({
        title: `Phase ${i + 1}`,
        detail: b,
        icon: 'clock',
      }));

  const lineProgress = interpolate(frame, [10, 95], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 34, position: 'relative' }}>
      {/* Horizontal animated connector bar */}
      <div
        style={{
          position: 'relative',
          height: 6,
          backgroundColor: theme.surfaceAlt,
          borderRadius: 999,
          margin: '0 60px',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${lineProgress}%`,
            borderRadius: 999,
            background: `linear-gradient(90deg, ${theme.accent}, ${theme.secondaryAccent})`,
            boxShadow: `0 0 14px ${theme.accentSoft}`,
          }}
        />
      </div>

      {/* Timeline Nodes */}
      <div style={{ display: 'flex', gap: 24, width: '100%' }}>
        {steps.map((step, idx) => {
          const enter = spring({
            frame: frame - (14 + idx * 20),
            fps,
            config: { damping: 15, stiffness: 110 },
          });

          return (
            <div
              key={idx}
              style={{
                flex: 1,
                borderRadius: 22,
                backgroundColor: theme.surface,
                border: `1.5px solid ${theme.border}`,
                padding: '28px 24px',
                opacity: enter,
                transform: `translateY(${interpolate(enter, [0, 1], [28, 0])}px)`,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: '50%',
                    backgroundColor: theme.accent,
                    color: theme.isLight ? '#FFFFFF' : '#060A13',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: MONO_FONT,
                    fontWeight: 900,
                    fontSize: 20,
                  }}
                >
                  {idx + 1}
                </div>
                <VectorIcon name={step.icon || 'clock'} size={24} color={theme.accent} />
              </div>
              <h3 style={{ margin: 0, fontSize: 25, fontWeight: 800, color: theme.textPrimary }}>{step.title}</h3>
              <p style={{ margin: 0, fontSize: 19, color: theme.textMuted, lineHeight: 1.4 }}>{step.detail}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
