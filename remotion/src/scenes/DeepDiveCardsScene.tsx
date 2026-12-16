import React from 'react';
import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { SceneData } from '../types';
import { MONO_FONT, ThemePalette } from '../themes';
import { VectorIcon } from '../components/IconRegistry';

export const DeepDiveCardsScene: React.FC<{ scene: SceneData; theme: ThemePalette }> = ({ scene, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const quoteEnter = spring({ frame: frame - 6, fps, config: { damping: 16, stiffness: 105 } });
  const bullets = scene.bullets && scene.bullets.length > 0
    ? scene.bullets.slice(0, 3)
    : ['Fundamental shift in sector earnings visibility', 'Key levels and institutional commentary under focus'];

  const isRight = scene.variant === 'right';

  const spotlight = (
    <div
      style={{
        flex: 1,
        padding: '42px 38px',
        borderRadius: 28,
        backgroundColor: theme.surface,
        border: `2px solid ${theme.accent}`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 24,
        opacity: quoteEnter,
        transform: `translateY(${interpolate(quoteEnter, [0, 1], [28, 0])}px)`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div
          style={{
            width: 58,
            height: 58,
            borderRadius: 16,
            backgroundColor: theme.accentSoft,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <VectorIcon name={scene.icon || 'briefcase'} size={30} color={theme.accent} />
        </div>
        <span style={{ fontFamily: MONO_FONT, fontSize: 17, fontWeight: 800, color: theme.accent, letterSpacing: 1 }}>
          KEY INSIGHT
        </span>
      </div>

      <p style={{ margin: 0, fontSize: 32, fontWeight: 800, color: theme.textPrimary, lineHeight: 1.32 }}>
        “{scene.quoteText || scene.subtitle || scene.headline}”
      </p>

      {scene.footerNote && (
        <div style={{ fontFamily: MONO_FONT, fontSize: 16, fontWeight: 700, color: theme.secondaryAccent }}>
          {scene.footerNote}
        </div>
      )}
    </div>
  );

  const cards = (
    <div style={{ flex: 1.15, display: 'flex', flexDirection: 'column', gap: 22 }}>
      {bullets.map((pt, idx) => {
        const s = spring({ frame: frame - (16 + idx * 18), fps, config: { damping: 16, stiffness: 110 } });
        return (
          <div
            key={idx}
            style={{
              padding: '26px 30px',
              borderRadius: 22,
              backgroundColor: theme.surfaceAlt,
              border: `1.5px solid ${theme.border}`,
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              opacity: s,
              transform: `translateX(${interpolate(s, [0, 1], [isRight ? -32 : 32, 0])}px)`,
            }}
          >
            <span
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                backgroundColor: theme.accent,
                color: theme.isLight ? '#FFFFFF' : '#060A13',
                fontFamily: MONO_FONT,
                fontWeight: 900,
                fontSize: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {idx + 1}
            </span>
            <span style={{ fontSize: 24, fontWeight: 600, color: theme.textPrimary, lineHeight: 1.35 }}>
              {pt}
            </span>
          </div>
        );
      })}
    </div>
  );

  return (
    <div style={{ display: 'flex', width: '100%', alignItems: 'stretch', gap: 42 }}>
      {isRight ? (
        <>
          {cards}
          {spotlight}
        </>
      ) : (
        <>
          {spotlight}
          {cards}
        </>
      )}
    </div>
  );
};
