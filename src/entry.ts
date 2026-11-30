const lab = new URLSearchParams(location.search).get('lab');
const accountEntry = /^#(?:verify-email|recover-family|student-login)=/.test(location.hash);
if (lab === 'robot' || accountEntry) void import('./main.ts');
else if (lab === 'circuit') void import('./circuit-ui.ts');
else void import('./lab-home.ts');

