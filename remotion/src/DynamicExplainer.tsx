import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';
import { THEMES } from './themes';
import { SceneData, VideoProps } from './types';
import { SceneShell } from './components/SceneShell';
import { HeroStatScene } from './scenes/HeroStatScene';
import { BreakingTickerScene } from './scenes/BreakingTickerScene';
import { SplitVersusScene } from './scenes/SplitVersusScene';
import { CascadeFlowScene } from './scenes/CascadeFlowScene';
import { TimelineStepsScene } from './scenes/TimelineStepsScene';
import { KpiGridScene } from './scenes/KpiGridScene';
import { BarComparisonScene } from './scenes/BarComparisonScene';
import { TrendCurveScene } from './scenes/TrendCurveScene';
import { DeepDiveCardsScene } from './scenes/DeepDiveCardsScene';
import { TakeawayChecklistScene } from './scenes/TakeawayChecklistScene';
import { GeoMapScene } from './scenes/GeoMapScene';
import { EntitySpotlightScene } from './scenes/EntitySpotlightScene';
import { TechShowcaseScene } from './scenes/TechShowcaseScene';
import { DocumentaryFrameScene } from './scenes/DocumentaryFrameScene';
import { ScoreboardStatsScene } from './scenes/ScoreboardStatsScene';
import { VideoBrollScene } from './scenes/VideoBrollScene';
import { SketchExplainerScene } from './scenes/SketchExplainerScene';
import { KineticHookScene } from './scenes/KineticHookScene';

const renderSceneBody = (scene: SceneData, themeId: VideoProps['theme'], disclaimer: string) => {
  const theme = THEMES[themeId] || THEMES.cyber_terminal;

  switch (scene.layout) {
    case 'hero_stat':
      return <HeroStatScene scene={scene} theme={theme} />;
    case 'breaking_ticker':
      return <BreakingTickerScene scene={scene} theme={theme} />;
    case 'split_versus':
      return <SplitVersusScene scene={scene} theme={theme} />;
    case 'cascade_flow':
      return <CascadeFlowScene scene={scene} theme={theme} />;
    case 'timeline_steps':
      return <TimelineStepsScene scene={scene} theme={theme} />;
    case 'kpi_grid':
      return <KpiGridScene scene={scene} theme={theme} />;
    case 'bar_comparison':
      return <BarComparisonScene scene={scene} theme={theme} />;
    case 'trend_curve':
      return <TrendCurveScene scene={scene} theme={theme} />;
    case 'deep_dive_cards':
      return <DeepDiveCardsScene scene={scene} theme={theme} />;
    case 'takeaway_checklist':
      return <TakeawayChecklistScene scene={scene} theme={theme} disclaimer={disclaimer} />;
    case 'geo_map_route':
      return <GeoMapScene scene={scene} theme={theme} />;
    case 'entity_spotlight':
      return <EntitySpotlightScene scene={scene} theme={theme} />;
    case 'tech_showcase':
      return <TechShowcaseScene scene={scene} theme={theme} />;
    case 'documentary_frame':
      return <DocumentaryFrameScene scene={scene} theme={theme} />;
    case 'scoreboard_stats':
      return <ScoreboardStatsScene scene={scene} theme={theme} />;
    case 'video_broll':
      return <VideoBrollScene scene={scene} theme={theme} />;
    case 'sketch_explainer':
      return <SketchExplainerScene scene={scene} theme={theme} />;
    case 'kinetic_hook':
      return <KineticHookScene scene={scene} theme={theme} />;
    default:
      return <SketchExplainerScene scene={scene} theme={theme} />;
  }
};

export const DynamicExplainer: React.FC<VideoProps> = (props) => {
  const theme = THEMES[props.theme] || THEMES.cyber_terminal;

  return (
    <>
      {props.manifestScenes.map((mScene, idx) => {
        const sceneData =
          props.scenes.find((s) => s.id === mScene.id) ||
          props.scenes[idx] ||
          props.scenes[0];

        if (!sceneData) return null;

        return (
          <Sequence
            key={`${mScene.id}-${idx}`}
            from={mScene.fromFrame}
            durationInFrames={mScene.durationInFrames}
          >
            <Audio src={staticFile(mScene.file)} />
            <SceneShell
              theme={theme}
              bgMotif={props.bgMotif}
              headerStyle={props.headerStyle}
              typographyStyle={props.typographyStyle}
              transitionStyle={props.transitionStyle}
              badge={sceneData.badge}
              headline={sceneData.headline}
              subtitle={sceneData.subtitle}
              icon={sceneData.icon}
              company={props.company}
              sector={props.sector}
              channelName={props.channelName}
              headerAssetPath={
                !['geo_map_route', 'entity_spotlight', 'documentary_frame', 'video_broll'].includes(sceneData.layout)
                  ? sceneData.assetPath
                  : undefined
              }
              headerAssetLabel={sceneData.assetLabel}
              narration={sceneData.narration}
              sceneIndex={idx}
              totalScenes={props.manifestScenes.length}
            >
              {renderSceneBody(sceneData, props.theme, props.disclaimer)}
            </SceneShell>
          </Sequence>
        );
      })}
    </>
  );
};
