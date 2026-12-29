/** Convert a stopwatch reading into minutes, rounded to 2 decimal places. */
export const secondsToMinutes = (totalSeconds: number): number => {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return 0;
  return Math.round((totalSeconds / 60) * 100) / 100;
};

export const formatStopwatch = (totalSeconds: number): string => {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};
