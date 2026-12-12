import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { AppConfig } from '../../shared/types/AppConfig.ts';
import './styles.css';

function App() {
  const [version, setVersion] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/config')
      .then((res) => (res.ok ? (res.json() as Promise<AppConfig>) : null))
      .then((config) => setVersion(config?.version ?? null))
      .catch(() => setVersion(null));
  }, []);

  return (
    <main>
      <img src="/icon.svg" alt="" width={72} height={72} />
      <h1>printlog</h1>
      <p>Diario de impresiones 3D</p>
      {version && <small>{version}</small>}
    </main>
  );
}

render(<App />, document.getElementById('app')!);
