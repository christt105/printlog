import type { ModelKind } from './ModelKind.ts';

export interface ModelRef {
  id: number;
  name: string;
  kind: ModelKind;
}
