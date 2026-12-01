const lab = new URLSearchParams(location.search).get('lab');
const screens = {
  robot: () => import('./main.ts'),
  circuit: () => import('./circuit-ui.ts'),
  home: () => import('./lab-home.ts'),
};
void screens[lab==='robot'?'robot':lab==='circuit'?'circuit':'home']();
