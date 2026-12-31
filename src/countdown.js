export const getYear = date => date.getFullYear() + 1;

export function remaining(date) {
  const target = new Date(getYear(date), 0, 1);
  const seconds = Math.max(0, Math.ceil((target.getTime() - date.getTime()) / 1000));
  return [
    Math.floor(seconds / 86400),
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60
  ];
}

export const pad = n => String(n).padStart(2, '0');

// Keep the completed countdown visible for the first minute of the new year.
export function countdownState(date) {
  const start = new Date(date.getFullYear(), 0, 1);
  const elapsed = date.getTime() - start.getTime();
  const celebrating = elapsed >= 0 && elapsed < 60_000;
  return {
    celebrating,
    year: celebrating ? date.getFullYear() : getYear(date),
    values: celebrating ? [0, 0, 0, 0] : remaining(date)
  };
}
