import React from 'react';
import { Composition } from 'remotion';
import { DynamicExplainer } from './DynamicExplainer';
import { VideoProps } from './types';
import defaultProps from './defaultProps.json';

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="DynamicExplainer"
      component={DynamicExplainer}
      durationInFrames={defaultProps.totalFrames || 900}
      fps={defaultProps.fps || 30}
      width={defaultProps.width || 1920}
      height={defaultProps.height || 1080}
      defaultProps={defaultProps as VideoProps}
      calculateMetadata={({ props }) => {
        return {
          durationInFrames: Math.max(props.totalFrames || 900, 30),
          fps: props.fps || 30,
          width: props.width || 1920,
          height: props.height || 1080,
        };
      }}
    />
  );
};
