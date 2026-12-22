// Date and copy helpers for the student pages. Only used after data has
// loaded on the client, so local time can't cause hydration mismatches.

function parse(iso?: string | null) {
  if (!iso) return null;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function greeting(now = new Date()) {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function firstName(name?: string | null) {
  return name?.trim().split(/\s+/)[0] || '';
}

export function todayLabel(now = new Date()) {
  return now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
}

/** "just now", "5 minutes ago", "yesterday", "3 days ago", then "Nov 12". */
export function relativeTime(iso?: string | null) {
  const date = parse(iso);
  if (!date) return '';
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const abs = Math.abs(seconds);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 60) return 'just now';
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), 'hour');
  if (abs < 86400 * 7) return rtf.format(Math.round(seconds / 86400), 'day');
  return shortDate(iso);
}

export function shortDate(iso?: string | null) {
  const date = parse(iso);
  if (!date) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/** Two-line mono stamp for activity rows: "Dec 03" / "14:20". */
export function stamp(iso?: string | null) {
  const date = parse(iso);
  if (!date) return { day: '', time: '' };
  return {
    day: date.toLocaleDateString('en-US', { month: 'short', day: '2-digit' }),
    time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false }),
  };
}

export function plural(count: number, word: string, pluralWord = `${word}s`) {
  return `${count} ${count === 1 ? word : pluralWord}`;
}
