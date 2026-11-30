const lab = new URLSearchParams(location.search).get('lab');
let pendingAccount=false;
try{pendingAccount=!!sessionStorage.getItem('robolab-pending-family-setup')&&!lab;}catch{}
const accountEntry = pendingAccount || /^#(?:verify-email|recover-family|student-login)=/.test(location.hash);
const screens = {
  robot: () => import('./main.ts'),
  circuit: () => import('./circuit-ui.ts'),
  home: () => import('./lab-home.ts'),
};
const selectedScreen = accountEntry || lab==='robot' ? 'robot' : lab==='circuit' ? 'circuit' : 'home';
void screens[selectedScreen]();

