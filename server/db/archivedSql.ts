/** SQL condition that is true when the slice path of `alias` is inside one of the archive folders. */
export function archivedSql(alias: string, archiveDirs: string[]): string {
  if (archiveDirs.length === 0) return '0';
  const tests = archiveDirs.map((dir) => {
    const prefix = `${dir.replaceAll("'", "''")}/`;
    return `substr(${alias}.path, 1, ${prefix.length}) = '${prefix}'`;
  });
  return `(${tests.join(' OR ')})`;
}
