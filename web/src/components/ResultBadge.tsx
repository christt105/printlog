import { resultLabel } from '../../../shared/vocab.ts';
import type { PrintResult } from '../../../shared/types/PrintResult.ts';

export function ResultBadge({ result }: { result: PrintResult | null }) {
  return <span class={`badge result-${result ?? 'pending'}`}>{resultLabel(result)}</span>;
}
