/** Group the already-filtered, sorted schedule by civil month (YYYY-MM). */
export function groupAgendaMonths<T>(days: [string, T[]][]) {
  const months = new Map<string, [string, T[]][]>();
  for (const day of days) {
    const key = day[0].slice(0, 7);
    const group = months.get(key);
    if (group) group.push(day);
    else months.set(key, [day]);
  }
  return [...months].map(([key, days]) => ({ key, days }));
}

/** Keep this month visible; reveal a targeted filtered month when appropriate. */
export function defaultAgendaMonth(
  months: { key: string }[],
  today: string,
  targeted: boolean,
) {
  const current = today.slice(0, 7);
  if (months.some((month) => month.key === current)) return current;
  return targeted ? months[0]?.key ?? null : null;
}
