import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const CascadeFlowScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const steps = scene.steps && scene.steps.length > 0
    ? scene.steps.slice(0, 4)
    : [
        { title: 'Trigger Event', detail: scene.headline, icon: 'zap' },
        { title: 'Sector Impact', detail: 'Immediate repricing across peer stocks', icon: 'layers' },
        { title: 'Investor Reaction', detail: 'Volume spikes as traders adjust positions', icon: 'trending-up' },
      ];

  const pulseProgress = (frame % 70) / 70;

  return (
    <div style={{ display: 'flex', width: '100%', alignItems: 'stretch', justifyContent: 'space-between', gap: 18 }}>
      {steps.map((step, idx) => {
        const enter = spring({
          frame: frame - (10 + idx * 20),
          fps,
          config: { damping: 15, stiffness: 105 },
        });
        const isLast = idx === steps.length - 1;

        return (
          <React.Fragment key={idx}>
            <div
              style={{
                flex: 1,
                borderRadius: 24,
                backgroundColor: theme.surface,
                border: `2px solid ${idx === 0 ? theme.accent : theme.border}`,
                padding: '32px 26px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                opacity: enter,
                transform: `translateY(${interpolate(enter, [0, 1], [34, 0])}px)`,
                boxShadow: idx === 0 ? `0 0 28px ${theme.accentSoft}` : 'none',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
                  <div
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 16,
                      backgroundColor: theme.accentSoft,
                      border: `1.5px solid ${theme.border}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <VectorIcon name={step.icon || 'layers'} size={30} color={theme.accent} />
                  </div>
                  <span
                    style={{
                      fontFamily: MONO_FONT,
                      fontSize: 18,
                      fontWeight: 800,
                      color: theme.secondaryAccent,
                      backgroundColor: theme.surfaceAlt,
                      padding: '6px 12px',
                      borderRadius: 999,
                    }}
                  >
                    0{idx + 1}
                  </span>
                </div>

                <h3 style={{ margin: '0 0 12px 0', fontSize: 27, fontWeight: 800, color: theme.textPrimary, lineHeight: 1.25 }}>
                  {step.title}
                </h3>
                <p style={{ margin: 0, fontSize: 20, fontWeight: 500, color: theme.textMuted, lineHeight: 1.45 }}>
                  {step.detail}
                </p>
              </div>

              <div
                style={{
                  marginTop: 24,
                  height: 5,
                  borderRadius: 999,
                  background: `linear-gradient(90deg, ${theme.accent}, ${theme.secondaryAccent})`,
                  width: `${interpolate(enter, [0, 1], [0, 100])}%`,
                }}
              />
            </div>

            {!isLast && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 54, flexShrink: 0 }}>
                <svg width="54" height="40" viewBox="0 0 54 40">
                  <line
                    x1="2"
                    y1="20"
                    x2="44"
                    y2="20"
                    stroke={theme.accent}
                    strokeWidth="3"
                    strokeDasharray="6 6"
                    strokeDashoffset={-frame * 0.8}
                  />
                  <polyline points="36,11 47,20 36,29" fill="none" stroke={theme.accent} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                  <circle cx={6 + pulseProgress * 36} cy="20" r="4.5" fill={theme.secondaryAccent} />
                </svg>
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
