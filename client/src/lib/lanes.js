// Places overlapping calendar items side by side. Adds lane and lanes to each item.
export function withLanes(items) {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const placed = [];
  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(0, ...cluster.map((item) => item.lane + 1));
    placed.push(...cluster.map((item) => ({ ...item, lanes })));
    cluster = [];
  };
  for (const item of sorted) {
    if (item.start >= clusterEnd) flush();
    const taken = new Set(cluster.filter((other) => other.end > item.start).map((other) => other.lane));
    let lane = 0;
    while (taken.has(lane)) lane += 1;
    cluster.push({ ...item, lane });
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  flush();
  return placed;
}
