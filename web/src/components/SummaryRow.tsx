/** Row of the side by side key data table; highlighted when the values differ. */
export function SummaryRow({ label, a, b }: { label: string; a: string | null; b: string | null }) {
  if (a === null && b === null) return null;
  return (
    <tr class={a !== b ? 'differs' : ''}>
      <th scope="row">{label}</th>
      <td>{a ?? '?'}</td>
      <td>{b ?? '?'}</td>
    </tr>
  );
}
