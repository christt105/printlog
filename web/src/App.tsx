import { Footer } from './components/Footer.tsx';
import { TabBar } from './components/TabBar.tsx';
import { ComparePage } from './pages/ComparePage.tsx';
import { ComingSoonPage } from './pages/ComingSoonPage.tsx';
import { EventFormPage } from './pages/EventFormPage.tsx';
import { FilamentPage } from './pages/FilamentPage.tsx';
import { ModelFormPage } from './pages/ModelFormPage.tsx';
import { ModelPage } from './pages/ModelPage.tsx';
import { ModelsPage } from './pages/ModelsPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { PrintPage } from './pages/PrintPage.tsx';
import { PrinterSettingsPage } from './pages/PrinterSettingsPage.tsx';
import { SeriesListPage } from './pages/SeriesListPage.tsx';
import { SeriesPage } from './pages/SeriesPage.tsx';
import { SlicePage } from './pages/SlicePage.tsx';
import { SpoolFormPage } from './pages/SpoolFormPage.tsx';
import { SpoolPage } from './pages/SpoolPage.tsx';
import { TimelinePage } from './pages/TimelinePage.tsx';
import type { Route } from './Route.ts';
import { tabOf, useRoute } from './router.ts';

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'timeline':
      return <TimelinePage />;
    case 'slice':
      return <SlicePage key={route.id} id={route.id} />;
    case 'compare':
      return <ComparePage key={`${route.a}-${route.b}`} a={route.a} b={route.b} />;
    case 'print':
      return <PrintPage key={route.id} id={route.id} />;
    case 'models':
      return <ModelsPage />;
    case 'model':
      return <ModelPage key={route.id} id={route.id} />;
    case 'seriesList':
      return <SeriesListPage />;
    case 'series':
      return <SeriesPage key={route.id} id={route.id} />;
    case 'filament':
      return <FilamentPage />;
    case 'spoolNew':
      return <SpoolFormPage />;
    case 'spool':
      return <SpoolPage key={route.id} id={route.id} />;
    case 'spoolEdit':
      return <SpoolFormPage key={route.id} id={route.id} />;
    case 'eventNew':
      return <EventFormPage />;
    case 'eventEdit':
      return <EventFormPage key={route.id} id={route.id} />;
    case 'modelNew':
      return <ModelFormPage />;
    case 'modelEdit':
      return <ModelFormPage key={route.id} id={route.id} />;
    case 'printerSettings':
      return <PrinterSettingsPage />;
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
