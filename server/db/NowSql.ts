/** SQL expression for the current UTC time in the format of `created_at`. */
export const NOW_SQL = `strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;
