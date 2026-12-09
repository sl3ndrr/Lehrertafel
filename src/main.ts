import '@fontsource-variable/outfit/wght.css';
import '@fontsource-variable/inter/wght.css';
import './shared/styles/base.css';
import './shared/styles/shell.css';
import { mountShell } from './app/shell';

mountShell(document.querySelector<HTMLDivElement>('#app')!);
