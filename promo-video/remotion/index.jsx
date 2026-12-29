import React from 'react';
import {registerRoot,Composition} from 'remotion';
import {HypeTrailer} from './trailer.jsx';

const Root = () => <Composition id="HypeTrailer" component={HypeTrailer}
  width={1080} height={1920} fps={60} durationInFrames={2880}/>;
registerRoot(Root);
