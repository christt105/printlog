import { formatBytes } from '../../../shared/format.ts';
import type { ModelFile } from '../../../shared/types/ModelFile.ts';
import { ICONS } from '../icons.ts';
import { Badge } from './Badge.tsx';
import { Icon } from './Icon.tsx';

/** A file of a model, with a link to its 3D view when the format can be shown. */
export function FileRow({ file, modelId }: { file: ModelFile; modelId: number }) {
  return (
    <div class="file-row">
      <span class="ext">{file.ext}</span>
      <div class="item-body">
        <div class="file-name">{file.fileName}</div>
        <div class="item-sub">
          {file.size !== null && formatBytes(file.size)}
          {file.missingSince && (
            <>
              {' '}
              <Badge tone="danger">No encontrado</Badge>
            </>
          )}
        </div>
      </div>
      {file.viewable && !file.missingSince && (
        <a class="button small" href={`#/modelo/${modelId}/archivo/${file.id}`}>
          <Icon d={ICONS.cube} size={16} /> Ver en 3D
        </a>
      )}
    </div>
  );
}
