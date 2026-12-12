import { Footer } from './components/Footer.tsx';
import { TabBar } from './components/TabBar.tsx';
import { ComingSoonPage } from './pages/ComingSoonPage.tsx';
import { FilamentPage } from './pages/FilamentPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { TimelinePage } from './pages/TimelinePage.tsx';
import type { Route } from './Route.ts';
import { tabOf, useRoute } from './router.ts';

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'timeline':
      return <TimelinePage />;
    case 'slice':
      return <ComingSoonPage title="Laminado" back="/" />;
    case 'compare':
      return <ComingSoonPage title="Comparar" back="/" />;
    case 'print':
      return <ComingSoonPage title="Impresión" back="/" />;
    case 'models':
      return <ComingSoonPage title="Modelos" back="/" />;
    case 'model':
      return <ComingSoonPage title="Modelo" back="/modelos" />;
    case 'seriesList':
      return <ComingSoonPage title="Series" back="/" />;
    case 'series':
      return <ComingSoonPage title="Serie" back="/series" />;
    case 'filament':
      return <FilamentPage />;
    case 'soon':
      return <ComingSoonPage title={route.title} back={route.back} />;
    case 'notFound':
      return <NotFoundPage />;
  }
}

const TAB_ROOTS: Route['name'][] = ['timeline', 'models', 'seriesList', 'filament'];

export function App() {
  const route = useRoute();
  return (
    <>
      <main>
        <Page route={route} />
        {TAB_ROOTS.includes(route.name) && <Footer />}
      </main>
      <TabBar active={tabOf(route)} />
    </>
  );
}
