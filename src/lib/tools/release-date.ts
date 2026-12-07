/** A release window is not a day. Keep precision separate from legacy sort timestamps. */
export type ReleaseDate = { precision: 'day'; date: string }
  | { precision: 'month'; year: number; month: number }
  | { precision: 'season'; year: number; season: 'Winter' | 'Spring' | 'Summer' | 'Fall'; source?: string }
  | { precision: 'year'; year: number };

interface DateParts { year?: number | null; month?: number | null; day?: number | null }

function parts(year?: number | null, month?: number | null, day?: number | null): ReleaseDate | undefined {
  if (!year || !Number.isInteger(year) || year < 1900 || year > 2200) return;
  if (!month || !Number.isInteger(month) || month < 1 || month > 12) return { precision: 'year', year };
  if (day && Number.isInteger(day) && day >= 1 && day <= 31) {
    const date = [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
    const parsed = new Date(date + 'T00:00:00Z');
    if (Number.isFinite(+parsed) && parsed.toISOString().slice(0, 10) === date) return { precision: 'day', date };
  }
  return { precision: 'month', year, month };
}

function dateString(value?: string | null) {
  const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?=T|$))?)?$/.exec(value || '')
    || /^(\d{4})-(\d{2})-(\d{2})T/.exec(value || '');
  return match ? parts(+match[1], match[2] ? +match[2] : null, match[3] ? +match[3] : null) : undefined;
}

/** The provider's unnormalized components win over any synthesized ISO timestamp. */
export function providerReleaseDate(aired?: { from?: string | null; prop?: { from?: DateParts } }, fallbackYear?: number | null) {
  const from = aired?.prop?.from;
  return (from?.year ? parts(from.year, from.month, from.day) : dateString(aired?.from)) ?? parts(fallbackYear);
}

interface ReleaseRecord { slug: string; airedFrom?: string | null; releaseDate?: ReleaseDate | null; year?: number | null; status?: string }

export function resolveReleaseDate(item: ReleaseRecord): ReleaseDate | undefined {
  let result = item.releaseDate ?? dateString(item.airedFrom) ?? parts(item.year);
  // Old syncs kept timestamps but discarded the parts. A first day on an
  // upcoming legacy record is ambiguous, never a known day. New records with
  // explicitly supplied components preserve real first-of-month premieres.
  if (!item.releaseDate && item.status === 'upcoming' && result?.precision === 'day' && result.date.endsWith('-01')) {
    const [year, month] = result.date.split('-').map(Number);
    result = parts(year, month === 1 ? null : month);
  }
  // The official announcement gives a more useful window than the listing's
  // year-only value. A subsequently announced full date takes precedence.
  if (item.slug === 'one-piece-film-god-valley' && item.status === 'upcoming'
      && (!result || result.precision === 'year' && result.year === 2027)) {
    return { precision: 'season', year: 2027, season: 'Summer', source: 'https://one-piece.com/news/83720/' };
  }
  return result;
}

export function releaseDay(date?: ReleaseDate) {
  return date?.precision === 'day' ? date.date : undefined;
}

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function releaseLabel(date?: ReleaseDate): string {
  if (!date) return 'TBA';
  if (date.precision === 'day') return dayFormat.format(new Date(date.date + 'T00:00:00Z'));
  if (date.precision === 'month') return monthFormat.format(new Date(Date.UTC(date.year, date.month - 1)));
  if (date.precision === 'season') return `${date.season} ${date.year}`;
  return String(date.year);
}

export function splitUpcomingPremieres<T extends ReleaseRecord & { format: string; popularity?: number | null }>(items: T[], now: number) {
  const cutoff = now + 120 * 86_400_000;
  const currentYear = new Date(now).getUTCFullYear();
  const dated: Array<{ item: T; date: string }> = [];
  const announced: Array<{ item: T; release: Exclude<ReleaseDate, { precision: 'day' }> }> = [];
  for (const item of items) {
    if (item.status !== 'upcoming' || !['tv', 'ona', 'movie'].includes(item.format)) continue;
    const release = resolveReleaseDate(item);
    if (release?.precision === 'day') {
      const time = Date.parse(release.date);
      if (time >= now - 86_400_000 && time <= cutoff) dated.push({ item, date: release.date });
    } else if (release && release.year >= currentYear && release.year <= currentYear + 1) {
      if (release.precision === 'month' && Date.UTC(release.year, release.month) <= now) continue;
      announced.push({ item, release });
    }
  }
  const rank = (item: T) => item.popularity || Infinity;
  dated.sort((a, b) => a.date.localeCompare(b.date) || rank(a.item) - rank(b.item) || a.item.slug.localeCompare(b.item.slug));
  announced.sort((a, b) => a.release.year - b.release.year || rank(a.item) - rank(b.item) || a.item.slug.localeCompare(b.item.slug));
  return { dated: dated.slice(0, 60), announced: announced.slice(0, 40) };
}
