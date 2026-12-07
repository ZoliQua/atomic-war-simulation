import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/main.css';
import { loadFilter, SCENARIOS, startupScenarioId } from './scenarios';
import { startApp } from './ui/app';

const app = startApp(document.getElementById('app')!);
// Start with the default scenario, or the first one the saved filter shows if it hides the default.
app.loadScenario(startupScenarioId(SCENARIOS, loadFilter())).catch((err: unknown) => console.error(err));
