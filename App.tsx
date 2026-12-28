/* eslint-disable @typescript-eslint/no-var-requires */
import type { ComponentType } from 'react';

// Debug builds show the screens over fake data; release builds run the mesh.
const Root: ComponentType = __DEV__
  ? require('./src/ui/Preview').default
  : require('./src/dev/Rig').default;

export default Root;
