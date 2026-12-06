import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/main.css';
import { loadFilter, SCENARIOS, visibleList } from './scenarios';
import { startApp } from './ui/app';

const app = startApp(document.getElementById('app')!);
// Start with the first scenario the saved filter shows (or the first registered one if the filter hides all).
const first = visibleList(SCENARIOS, loadFilter(), null).list[0] ?? SCENARIOS[0]!;
app.loadScenario(first.id).catch((err: unknown) => console.error(err));
