// Latin and Latin Extended only (EN/DE/HU, incl. ő and ű); the other subsets are never used.
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-ext-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-ext-500.css';
import './styles/main.css';
import { loadFilter, SCENARIOS, startupScenarioId } from './scenarios';
import { startApp } from './ui/app';

const app = startApp(document.getElementById('app')!);

/** Opens a shared link in the fragment, then clears the fragment (it described the moment the link was made). */
function openFragment(): boolean {
  if (!location.hash) return false;
  const opened = app.openLink(location.hash);
  history.replaceState(null, '', location.pathname + location.search);
  return opened;
}

// A shared link, else the default scenario (or the first one the saved filter shows if it hides the default).
if (!openFragment()) app.loadScenario(startupScenarioId(SCENARIOS, loadFilter())).catch((err: unknown) => console.error(err));
// A link pasted into this tab's address bar changes only the fragment.
window.addEventListener('hashchange', () => {
  openFragment();
});
