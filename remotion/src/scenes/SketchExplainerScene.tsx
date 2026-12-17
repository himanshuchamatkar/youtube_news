import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';

const SKETCH_PATHS: Record<string, { paths: string[]; caption: string }> = {
  security_shield: {
    caption: 'RUNTIME SECURITY ARCHITECTURE',
    paths: [
      'M130 28 L215 62 L215 135 C215 188 176 226 130 245 C84 226 45 188 45 135 L45 62 Z',
      'M95 134 L120 159 L172 104',
      'M130 48 L194 74 L194 132 C194 172 164 202 130 218',
      'M66 132 L82 132 M178 132 L194 132 M130 62 L130 78',
    ],
  },
  chip_circuit: {
    caption: 'SILICON & COMPUTE PIPELINE',
    paths: [
      'M72 72 L188 72 L188 188 L72 188 Z',
      'M100 100 L160 100 L160 160 L100 160 Z',
      'M95 40 L95 72 M130 40 L130 72 M165 40 L165 72',
      'M95 188 L95 220 M130 188 L130 220 M165 188 L165 220',
      'M40 95 L72 95 M40 130 L72 130 M40 165 L72 165',
      'M188 95 L220 95 M188 130 L220 130 M188 165 L220 165',
    ],
  },
  ai_brain: {
    caption: 'NEURAL MODEL WORKFLOW',
    paths: [
      'M60 130 C60 80 100 50 130 68 C160 50 200 80 200 130 C200 178 166 205 130 200 C94 205 60 178 60 130 Z',
      'M130 68 L130 200',
      'M78 108 L114 126 L88 158 M182 108 L146 126 L172 158',
      'M102 90 L130 112 L158 90',
    ],
  },
  market_pulse: {
    caption: 'LIVE FLOW & VALUE TRACE',
    paths: [
      'M35 205 L35 45 L225 205',
      'M45 180 L88 145 L118 162 L158 96 L186 118 L220 62',
      'M202 62 L220 62 L220 80',
      'M45 130 L220 130',
    ],
  },
  supply_chain: {
    caption: 'OPERATIONAL IMPACT GRAPH',
    paths: [
      'M38 130 L96 130 M164 130 L222 130 M130 60 L130 96 M130 164 L130 200',
      'M96 96 L164 96 L164 164 L96 164 Z',
      'M22 114 L54 114 L54 146 L22 146 Z',
      'M206 114 L238 114 L238 146 L206 146 Z',
      'M114 28 L146 28 L146 60 L114 60 Z',
    ],
  },
  globe_link: {
    caption: 'GLOBAL CORRIDOR SKETCH',
    paths: [
      'M130 40 A90 90 0 1 0 129.9 40 Z',
      'M40 130 L220 130 M130 40 L130 220',
      'M65 82 C105 98 155 98 195 82',
      'M65 178 C105 162 155 162 195 178',
      'M74 108 Q130 45 190 124',
    ],
  },
  trophy_arc: {
    caption: 'CHAMPIONSHIP MOMENTUM SKETCH',
    paths: [
      'M78 60 L182 60 L170 138 C164 162 148 176 130 176 C112 176 96 162 90 138 Z',
      'M130 176 L130 210 M96 210 L164 210',
      'M78 76 L50 76 L54 114 L84 122 M182 76 L210 76 L206 114 L176 122',
    ],
  },
  network_nodes: {
    caption: 'CONNECTED SYSTEM SKETCH',
    paths: [
      'M130 56 L62 172 L198 172 Z',
      'M130 56 L130 130 M62 172 L130 130 M198 172 L130 130',
      'M114 40 L146 40 L146 72 L114 72 Z',
      'M46 156 L78 156 L78 188 L46 188 Z',
      'M182 156 L214 156 L214 188 L182 188 Z',
    ],
  },
};

export const SketchExplainerScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames } = useVideoConfig();
  const isPortrait = height > width;

  const spec = SKETCH_PATHS[scene.sketchTopic || 'network_nodes'] || SKETCH_PATHS.network_nodes;
  const steps =
    scene.steps && scene.steps.length > 0
      ? scene.steps.slice(0, 3)
      : (scene.bullets || [scene.headline]).slice(0, 3).map((b, i) => ({
          title: `STEP 0${i + 1}`,
          detail: b,
        }));

  const progress = frame / Math.max(durationInFrames, 1);
  const activeStep = Math.min(steps.length - 1, Math.floor(progress * steps.length));
  const penPulse = Math.sin(frame * 0.16) * 0.5 + 0.5;

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: isPortrait ? 'column' : 'row',
        gap: isPortrait ? 20 : 34,
        alignItems: 'stretch',
      }}
    >
      {/* Left / Top Live Self-Drawing SVG Sketch Canvas */}
      <div
        style={{
          flex: 1,
          borderRadius: 26,
          backgroundColor: theme.surface,
          border: `2px solid ${theme.accent}`,
          padding: isPortrait ? 18 : 28,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          overflow: 'hidden',
          boxShadow: `0 0 ${20 + penPulse * 18}px ${theme.accentSoft}`,
        }}
      >
        <svg width={isPortrait ? 220 : 280} height={isPortrait ? 220 : 280} viewBox="0 0 260 260">
          {spec.paths.map((d, pIdx) => {
            const pathLen = 650;
            const startFrac = (pIdx / spec.paths.length) * 0.55;
            const endFrac = Math.min(0.92, startFrac + 0.35);
            const dashOffset = interpolate(progress, [startFrac, endFrac], [pathLen, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            return (
              <path
                key={pIdx}
                d={d}
                fill="none"
                stroke={pIdx % 2 === 0 ? theme.accent : theme.secondaryAccent}
                strokeWidth={5}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={pathLen}
                strokeDashoffset={dashOffset}
              />
            );
          })}
        </svg>

        <div
          style={{
            marginTop: 8,
            fontFamily: MONO_FONT,
            fontSize: 14,
            fontWeight: 800,
            color: theme.accent,
            letterSpacing: 1.2,
          }}
        >
          {spec.caption}
        </div>
      </div>

      {/* Right / Bottom Live Progressive Draw-On Diagram Steps */}
      <div
        style={{
          flex: 1.35,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 16,
        }}
      >
        {steps.map((st, idx) => {
          const triggerFrame = Math.floor((idx / Math.max(steps.length, 1)) * durationInFrames * 0.72);
          const stepSpring = spring({ frame: Math.max(0, frame - triggerFrame), fps, config: { damping: 14, stiffness: 120 } });
          const isActive = idx === activeStep;
          const isDone = idx < activeStep;
          const barWidth = interpolate(
            frame,
            [triggerFrame, triggerFrame + Math.floor(durationInFrames * 0.25)],
            [0, 100],
            { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
          );

          return (
            <div
              key={idx}
              style={{
                borderRadius: 18,
                padding: isPortrait ? '16px 20px' : '20px 26px',
                backgroundColor: isActive ? theme.accentSoft : theme.surface,
                border: `${isActive ? 2.5 : 1.5}px solid ${isActive ? theme.accent : theme.border}`,
                opacity: stepSpring,
                transform: `translateX(${interpolate(stepSpring, [0, 1], [28, 0])}px)`,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontFamily: MONO_FONT, fontSize: 14, fontWeight: 800, color: theme.accent }}>
                  0{idx + 1} · {st.title || 'EXPLANATION'}
                </span>
                <span style={{ fontFamily: MONO_FONT, fontSize: 12, fontWeight: 700, color: isActive ? theme.accent : theme.textMuted }}>
                  {isActive ? 'EXPLAINING NOW' : isDone ? 'COVERED' : 'NEXT'}
                </span>
              </div>
              <div style={{ fontSize: isPortrait ? 19 : 23, fontWeight: 700, color: theme.textPrimary, lineHeight: 1.32 }}>
                {st.detail}
              </div>
              <div
                style={{
                  position: 'absolute',
                  bottom: 0,
                  left: 0,
                  height: 4,
                  width: `${barWidth}%`,
                  backgroundColor: isActive ? theme.accent : theme.secondaryAccent,
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};
