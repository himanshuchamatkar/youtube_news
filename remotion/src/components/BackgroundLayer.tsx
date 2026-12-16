import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { BgMotif } from '../types';
import { ThemePalette } from '../themes';

interface BackgroundLayerProps {
  theme: ThemePalette;
  motif: BgMotif;
}

export const BackgroundLayer: React.FC<BackgroundLayerProps> = ({ theme, motif }) => {
  const frame = useCurrentFrame();
  const driftX = (frame * 0.45) % 80;
  const driftY = (frame * 0.3) % 80;
  const pulse = Math.sin(frame * 0.05) * 0.5 + 0.5;

  return (
    <AbsoluteFill style={{ backgroundColor: theme.bg, overflow: 'hidden' }}>
      {/* Soft radial ambiance */}
      <div
        style={{
          position: 'absolute',
          inset: -120,
          background: `radial-gradient(circle at 18% 20%, ${theme.accentSoft} 0%, transparent 45%), radial-gradient(circle at 82% 80%, ${theme.accentSoft} 0%, transparent 48%)`,
          opacity: 0.85 + pulse * 0.15,
        }}
      />

      {motif === 'grid_pulse' && (
        <div
          style={{
            position: 'absolute',
            inset: -80,
            backgroundImage: `linear-gradient(${theme.gridColor} 1px, transparent 1px), linear-gradient(90deg, ${theme.gridColor} 1px, transparent 1px)`,
            backgroundSize: '80px 80px',
            transform: `translate(${-driftX}px, ${-driftY}px)`,
          }}
        />
      )}

      {motif === 'dot_matrix' && (
        <div
          style={{
            position: 'absolute',
            inset: -60,
            backgroundImage: `radial-gradient(${theme.border} 2px, transparent 2px)`,
            backgroundSize: '56px 56px',
            transform: `translate(${driftX * 0.6}px, ${Math.sin(frame * 0.03) * 14}px)`,
            opacity: 0.7,
          }}
        />
      )}

      {motif === 'orbit_rings' && (
        <svg
          width="1920"
          height="1080"
          viewBox="0 0 1920 1080"
          style={{ position: 'absolute', inset: 0, opacity: 0.4 }}
        >
          <g transform={`translate(1520, 260) rotate(${frame * 0.25})`}>
            <circle r="240" fill="none" stroke={theme.border} strokeWidth="2" strokeDasharray="16 14" />
            <circle r="390" fill="none" stroke={theme.gridColor} strokeWidth="2" />
            <circle r="540" fill="none" stroke={theme.border} strokeWidth="1.5" strokeDasharray="8 18" />
          </g>
          <g transform={`translate(240, 880) rotate(${-frame * 0.18})`}>
            <circle r="200" fill="none" stroke={theme.border} strokeWidth="2" strokeDasharray="12 12" />
            <circle r="330" fill="none" stroke={theme.gridColor} strokeWidth="2" />
          </g>
        </svg>
      )}

      {motif === 'data_stream' && (
        <div style={{ position: 'absolute', inset: 0, opacity: 0.25 }}>
          {Array.from({ length: 14 }).map((_, idx) => {
            const x = idx * 145 + 40;
            const speed = 1.4 + (idx % 4) * 0.5;
            const yOffset = ((frame * speed + idx * 170) % 1300) - 220;
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: x,
                  top: 1080 - yOffset,
                  width: 3,
                  height: 160 + (idx % 3) * 70,
                  borderRadius: 4,
                  background: `linear-gradient(to top, transparent, ${theme.accent}, transparent)`,
                }}
              />
            );
          })}
        </div>
      )}

      {motif === 'diagonal_beams' && (
        <div style={{ position: 'absolute', inset: -200, opacity: 0.3 }}>
          {[0, 1, 2].map((b) => {
            const offset = ((frame * 0.8 + b * 480) % 1800) - 400;
            return (
              <div
                key={b}
                style={{
                  position: 'absolute',
                  left: offset,
                  top: -200,
                  width: 240,
                  height: 1600,
                  transform: 'rotate(24deg)',
                  background: `linear-gradient(90deg, transparent, ${theme.accentSoft}, transparent)`,
                }}
              />
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};
