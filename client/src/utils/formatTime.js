export function formatTime(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hrs = String(Math.floor(safeSeconds / 3600)).padStart(2, "0");
  const mins = String(Math.floor((safeSeconds % 3600) / 60)).padStart(2, "0");
  const secs = String(safeSeconds % 60).padStart(2, "0");
  return `${hrs}:${mins}:${secs}`;
}

export function formatHoursMinutes(totalSeconds) {
  const safeSeconds = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const h = Math.floor(safeSeconds / 3600);
  const m = Math.floor((safeSeconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export function formatHoursDecimal(totalSeconds) {
  const safeSeconds = Math.max(0, Number(totalSeconds) || 0);
  return (safeSeconds / 3600).toFixed(1);
}
