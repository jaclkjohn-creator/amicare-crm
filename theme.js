// Appearance: colour theme, light/dark, text size, density. Saved in this browser and applied before the page draws.
const THEMES = {
  rose:     { name: 'Rose',     light: { accent: '#b02a75', dark: '#8f2060', soft: '#fcebf4', chart: '#e9bdd6', bg: '#f9f6f8', line: '#ece4ea' },
                                 dim: { accent: '#c93c8a', dark: '#e0559c', soft: '#3a1b2c', chart: '#5a2b44', text: '#f08cc0', bg: '#130c10', surface: '#1d1219', line: '#33202c' } },
  blush:    { name: 'Blush',    light: { accent: '#d8557f', dark: '#b8395f', soft: '#fdecf1', chart: '#f3c4d3', bg: '#fcf6f8', line: '#f1e2e8' },
                                 dim: { accent: '#d4507a', dark: '#f07aa0', soft: '#3b1d28', chart: '#5c2e3f', text: '#f59ab8', bg: '#150b0f', surface: '#201318', line: '#38212a' } },
  orchid:   { name: 'Orchid',   light: { accent: '#a83fc4', dark: '#862fa0', soft: '#f8ebfb', chart: '#e3bdee', bg: '#fbf5fc', line: '#eddcf0' },
                                 dim: { accent: '#a94ac2', dark: '#cf6fe8', soft: '#33173d', chart: '#512a5f', text: '#dc92ee', bg: '#120a15', surface: '#1c1220', line: '#31203a' } },
  lavender: { name: 'Lavender', light: { accent: '#7f61d0', dark: '#6547b4', soft: '#f0ecfb', chart: '#d3c9f0', bg: '#f8f6fc', line: '#e6e0f3' },
                                 dim: { accent: '#8068e0', dark: '#a48ff0', soft: '#271f3d', chart: '#41366b', text: '#b9a8f5', bg: '#100d15', surface: '#18141f', line: '#2b2538' } },
  violet:   { name: 'Violet',   light: { accent: '#6a3fd0', dark: '#522ab0', soft: '#eeeafc', chart: '#cfc3f2', bg: '#f6f4fd', line: '#e1dbf5' },
                                 dim: { accent: '#7a56e6', dark: '#9370f5', soft: '#251d44', chart: '#3d3270', text: '#ad94f8', bg: '#0e0b16', surface: '#16121f', line: '#2a2340' } },
  plum:     { name: 'Plum',     light: { accent: '#6b2670', dark: '#521a57', soft: '#f6ebf6', chart: '#dcbddd', bg: '#faf5fa', line: '#eadbe9' },
                                 dim: { accent: '#a455ab', dark: '#b765bd', soft: '#34173a', chart: '#512a57', text: '#cf8ed4', bg: '#120a12', surface: '#1b111b', line: '#30203a' } }
};
const SIZES = { small: .92, normal: 1, large: 1.1 };
const PREF_KEY = 'amicare-appearance';
const prefs = () => ({ theme: 'rose', mode: 'light', size: 'normal', density: 'comfortable', ...JSON.parse(localStorage.getItem(PREF_KEY) || '{}') });
function applyAppearance(p = prefs()) {
  const t = THEMES[p.theme] || THEMES.rose, dark = p.mode === 'dark' || (p.mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const v = dark
    ? { '--accent': t.dim.accent, '--accent-dark': t.dim.dark, '--accent-soft': t.dim.soft, '--accent-text': t.dim.text, '--chart-soft': t.dim.chart, '--bg': t.dim.bg, '--surface': t.dim.surface, '--line': t.dim.line,
        '--line-strong': t.dim.line, '--line-hover': t.dim.text, '--hover': t.dim.soft, '--head': t.dim.bg, '--ink': '#f4eef3', '--ink-2': '#d8ccd6', '--mute': '#a798a5', '--link': t.dim.text, '--on-accent': '#fff' }
    : { '--accent': t.light.accent, '--accent-dark': t.light.dark, '--accent-soft': t.light.soft, '--accent-text': t.light.dark, '--chart-soft': t.light.chart, '--bg': t.light.bg, '--surface': '#ffffff', '--line': t.light.line,
        '--line-strong': '#dcd9e3', '--line-hover': '#b9afc6', '--hover': t.light.soft, '--head': t.light.bg, '--ink': '#1c1a22', '--ink-2': '#45414f', '--mute': '#6b6775', '--link': t.light.dark, '--on-accent': '#fff' };
  v['--sheet-accent'] = t.light.accent; v['--sheet-soft'] = t.light.soft; v['--sheet-text'] = t.light.dark;
  const root = document.documentElement;
  Object.entries(v).forEach(([k, x]) => root.style.setProperty(k, x));
  root.dataset.mode = dark ? 'dark' : 'light';
  root.dataset.density = p.density;
  root.style.colorScheme = dark ? 'dark' : 'light';
  root.style.zoom = SIZES[p.size] || 1;
}
function savePrefs(change) { const p = { ...prefs(), ...change }; localStorage.setItem(PREF_KEY, JSON.stringify(p)); applyAppearance(p) }
applyAppearance();
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyAppearance());
