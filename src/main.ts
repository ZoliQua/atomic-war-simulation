import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './styles/main.css';
import { startApp } from './ui/app';

const app = startApp(document.getElementById('app')!);
// The scenario list arrives in Task 15; until then the development scenario loads at startup.
app.loadScenario('dev-demo').catch((err: unknown) => console.error(err));
