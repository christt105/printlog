import type { SliceDetail } from '../../../shared/types/SliceDetail.ts';
import { useApi } from '../api.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { sliceName } from '../text.ts';
import { LazyGcodeViewer } from '../viewers/LazyGcodeViewer.tsx';
import '../forms.css';

/** `/laminado/:id/3d`: the toolpaths of a slice, layer by layer. */
export function SliceViewerPage({ id }: { id: number }) {
  const { data: slice } = useApi<SliceDetail>(`/api/slices/${id}`);
  return (
    <div class="viewer-page">
      <PageHeader title={slice ? sliceName(slice.fileName) : 'Trayectorias'} back={`/laminado/${id}`} />
      <LazyGcodeViewer url={`/api/slices/${id}/file`} />
    </div>
  );
}
