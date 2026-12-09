/** Only enable signup for a configured, publication-specific Substack URL. */
export function weekendPicksSubscribeUrl(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== 'https:' || url.username || url.password || url.port ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.substack\.com$/.test(url.hostname) ||
      ['www.substack.com', 'support.substack.com', 'reader.substack.com'].includes(url.hostname) ||
      !['/', '/subscribe', '/subscribe/'].includes(url.pathname)
    ) return null;
    return new URL('/subscribe', url.origin).href;
  } catch {
    return null;
  }
}
