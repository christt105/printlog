import type { ModelDetail } from '../../../shared/types/ModelDetail.ts';
import type { ModelViewerProps } from '../viewers/ModelViewer.tsx';
import { useApi } from '../api.ts';
import { Icon } from '../components/Icon.tsx';
import { LoadState } from '../components/LoadState.tsx';
import { PageHeader } from '../components/PageHeader.tsx';
import { ICONS } from '../icons.ts';
import { LazyModelViewer } from '../viewers/LazyModelViewer.tsx';
import '../forms.css';

const SHOWN: ReadonlySet<string> = new Set<ModelViewerProps['ext']>(['stl', '3mf', 'obj']);

/** `/modelo/:id/archivo/:fileId`: one model file in 3D. */
export function ModelFileViewerPage({ modelId, fileId }: { modelId: number; fileId: number }) {
  const { data: model, error, reload } = useApi<ModelDetail>(`/api/models/${modelId}`);
  const file = model?.files.find((f) => f.id === fileId) ?? null;
  const back = `/modelo/${modelId}`;

  if (!model) {
    return (
      <div class="viewer-page">
        <PageHeader title="Vista 3D" back={back} />
        <LoadState error={error} onRetry={reload} rows={1} />
      </div>
    );
  }
  if (!file || !SHOWN.has(file.ext)) {
    return (
      <div class="viewer-page">
        <PageHeader title={file?.fileName ?? 'Vista 3D'} back={back} />
        <div class="empty soon">
          <Icon d={ICONS.cube} size={40} />
          <p>{file ? `Los archivos .${file.ext} no se pueden ver aquí todavía.` : 'Este archivo no es de este modelo.'}</p>
        </div>
      </div>
    );
  }
  return (
    <div class="viewer-page">
      <PageHeader title={file.fileName} back={back} />
      <LazyModelViewer url={`/api/model-files/${file.id}/file`} ext={file.ext as ModelViewerProps['ext']} />
    </div>
  );
}
