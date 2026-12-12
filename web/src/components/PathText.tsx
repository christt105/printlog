/** A library path that wraps after its slashes instead of in the middle of a folder name. */
export function PathText({ path }: { path: string }) {
  const parts = path.split('/');
  return (
    <span class="path-text">
      {parts.map((part, i) => (
        <>
          {part}
          {i < parts.length - 1 && (
            <>
              /<wbr />
            </>
          )}
        </>
      ))}
    </span>
  );
}
