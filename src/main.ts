// Latin and Latin Extended only (EN/DE/HU, incl. ő and ű); the other subsets are never used.
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-ext-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-ext-500.css';
import './styles/main.css';
import { loadFilter, SCENARIOS, startupScenarioId } from './scenarios';
import { startApp } from './ui/app';

const app = startApp(document.getElementById('app')!);
// Start with the default scenario, or the first one the saved filter shows if it hides the default.
app.loadScenario(startupScenarioId(SCENARIOS, loadFilter())).catch((err: unknown) => console.error(err));
