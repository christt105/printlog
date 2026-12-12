import { Footer } from './components/Footer.tsx';
import { TabBar } from './components/TabBar.tsx';
import { ComparePage } from './pages/ComparePage.tsx';
import { ComingSoonPage } from './pages/ComingSoonPage.tsx';
import { EditPrintPage } from './pages/EditPrintPage.tsx';
import { FilamentPage } from './pages/FilamentPage.tsx';
import { ModelFileViewerPage } from './pages/ModelFileViewerPage.tsx';
import { ModelPage } from './pages/ModelPage.tsx';
import { ModelsPage } from './pages/ModelsPage.tsx';
import { NewPrintPage } from './pages/NewPrintPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { PrintFromPhotoPage } from './pages/PrintFromPhotoPage.tsx';
import { PrintPage } from './pages/PrintPage.tsx';
import { SeriesListPage } from './pages/SeriesListPage.tsx';
import { SeriesPage } from './pages/SeriesPage.tsx';
import { SlicePage } from './pages/SlicePage.tsx';
import { SliceViewerPage } from './pages/SliceViewerPage.tsx';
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
    case 'printNew':
      return <NewPrintPage key={route.query} query={route.query} />;
    case 'printFromPhoto':
      return <PrintFromPhotoPage />;
    case 'printEdit':
      return <EditPrintPage key={route.id} id={route.id} />;
    case 'sliceViewer':
      return <SliceViewerPage key={route.id} id={route.id} />;
    case 'modelFile':
      return <ModelFileViewerPage key={`${route.modelId}-${route.fileId}`} modelId={route.modelId} fileId={route.fileId} />;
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
