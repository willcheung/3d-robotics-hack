import {isWheelLevel} from './wheel-model.ts';
import {isWalkingLevel} from './walking-levels.ts';
const lab = new URLSearchParams(location.search).get('lab');
const screens = {
  robot: () => import('./main.ts'),
  circuit: () => import('./circuit-ui.ts'),
  home: () => import('./lab-home.ts'),
};
void screens[lab==='robot'||(lab&&(isWheelLevel(lab)||isWalkingLevel(lab)))?'robot':lab==='circuit'?'circuit':'home']();
