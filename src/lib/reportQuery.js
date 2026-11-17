/** Report filters → the API's query (and the CSV's). Blank values are left out. */
export function reportQuery({ from, to, status }) {
  const q = {};
  if (from) q.from = from;
  if (to) q.to = to;
  if (status) q.status = status;
  return q;
}
