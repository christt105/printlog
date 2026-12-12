import { render } from 'preact';
import { App } from './App.tsx';
import './styles.css';

history.scrollRestoration = 'manual';
render(<App />, document.getElementById('app')!);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => void navigator.serviceWorker.register('/sw.js'));
}
