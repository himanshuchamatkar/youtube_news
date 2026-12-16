import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';

export const TrendCurveScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const pts = scene.curvePoints && scene.curvePoints.length >= 3
    ? scene.curvePoints.slice(0, 8)
    : [32, 38, 35, 52, 61, 78, 86];
  const labels = scene.curveLabels && scene.curveLabels.length === pts.length
    ? scene.curveLabels
    : pts.map((_, i) => `T${i + 1}`);

  const width = 1040;
  const height = 380;
  const padX = 54;
  const padY = 44;

  const minP = Math.min(...pts);
  const maxP = Math.max(...pts);
  const span = maxP - minP || 1;

  const coords = pts.map((v, idx) => {
    const x = padX + (idx / (pts.length - 1)) * (width - padX * 2);
    const y = height - padY - ((v - minP) / span) * (height - padY * 2);
    return { x, y, v, label: labels[idx] };
  });

  const pathD = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaD = `${pathD} L ${coords[coords.length - 1].x} ${height - padY} L ${coords[0].x} ${height - padY} Z`;

  const drawPct = interpolate(frame, [10, 85], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const totalLen = 1800;
  const dashOffset = totalLen * (1 - drawPct);
  const isUp = pts[pts.length - 1] >= pts[0];
  const lineColor = isUp ? theme.positive : theme.negative;

  const sideBullets = scene.bullets && scene.bullets.length > 0
    ? scene.bullets.slice(0, 3)
    : ['Momentum shift reflected in trading volume', 'Institutional positioning tracked closely'];

  return (
    <div style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 42 }}>
      {/* Animated SVG Chart */}
      <div
        style={{
          flex: 1.5,
          borderRadius: 26,
          backgroundColor: theme.surface,
          border: `2px solid ${theme.border}`,
          padding: '28px 30px',
        }}
      >
        <svg width="100%" viewBox={`0 0 ${width} ${height}`}>
          <defs>
            <linearGradient id="curveAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={lineColor} stopOpacity="0.32" />
              <stop offset="100%" stopColor={lineColor} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75].map((r, i) => (
            <line
              key={i}
              x1={padX}
              y1={padY + r * (height - padY * 2)}
              x2={width - padX}
              y2={padY + r * (height - padY * 2)}
              stroke={theme.gridColor}
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
          ))}

          <path d={areaD} fill="url(#curveAreaGrad)" opacity={drawPct} />
          <path
            d={pathD}
            fill="none"
            stroke={lineColor}
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={totalLen}
            strokeDashoffset={dashOffset}
          />

          {coords.map((c, idx) => {
            const pointReveal = spring({
              frame: frame - (16 + idx * 10),
              fps,
              config: { damping: 14, stiffness: 120 },
            });
            return (
              <g key={idx} opacity={pointReveal}>
                <circle cx={c.x} cy={c.y} r="8" fill={theme.bg} stroke={lineColor} strokeWidth="4" />
                <text
                  x={c.x}
                  y={height - 10}
                  textAnchor="middle"
                  fill={theme.textMuted}
                  fontSize="16"
                  fontFamily={MONO_FONT}
                  fontWeight="700"
                >
                  {c.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Right Takeaways */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {sideBullets.map((b, i) => {
          const itemSpring = spring({ frame: frame - (20 + i * 16), fps, config: { damping: 16, stiffness: 110 } });
          return (
            <div
              key={i}
              style={{
                padding: '24px 26px',
                borderRadius: 20,
                backgroundColor: theme.surface,
                borderLeft: `5px solid ${lineColor}`,
                borderTop: `1px solid ${theme.border}`,
                borderRight: `1px solid ${theme.border}`,
                borderBottom: `1px solid ${theme.border}`,
                opacity: itemSpring,
                transform: `translateX(${interpolate(itemSpring, [0, 1], [30, 0])}px)`,
                fontSize: 23,
                fontWeight: 600,
                color: theme.textPrimary,
                lineHeight: 1.35,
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
