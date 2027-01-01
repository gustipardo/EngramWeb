// One random ID per document. No cookies, cross-page IDs, raw URLs or demo input.
export function measureLanding() {
  if (location.hostname !== 'engramcards.com' || navigator.webdriver ||
      navigator.doNotTrack === '1' ||
      (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;

  const params = new URLSearchParams(location.search);
  const tags = new URLSearchParams();
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) {
    const value = params.get(key)?.toLowerCase();
    if (value && /^[a-z0-9][a-z0-9_-]{0,47}$/.test(value)) tags.set(key, value);
  }
  if (!tags.has('utm_source')) tags.set('utm_source', 'engram_web');
  if (!tags.has('utm_medium')) tags.set('utm_medium', 'landing');
  tags.set('origin', 'engram_web');

  for (const link of document.querySelectorAll<HTMLAnchorElement>('a.play-badge')) {
    const target = new URL(link.href);
    target.searchParams.set('referrer', tags.toString());
    // Play Console also reads source and campaign from the store URL.
    for (const key of ['utm_source', 'utm_campaign']) {
      if (tags.has(key)) target.searchParams.set(key, tags.get(key)!);
    }
    link.href = target.href;
    const placement = link.closest('header,.hero,#try,#pricing,#download');
    const click = () => record('web_play_click', placement?.id || (placement?.matches('.hero') ? 'hero' : 'header'));
    link.addEventListener('click', click);
    link.addEventListener('auxclick', e => { if (e.button === 1) click(); });
  }

  const token = import.meta.env.PUBLIC_POSTHOG_KEY;
  if (!token?.startsWith('phc_') || !crypto.randomUUID) return;
  const visit = crypto.randomUUID();
  const sent = new Set<string>();
  function record(event: string, placement?: string) {
    if (!token?.startsWith('phc_') || !crypto.randomUUID || sent.has(event)) return;
    sent.add(event);
    void fetch('https://us.i.posthog.com/i/v0/e/', {
      method: 'POST', keepalive: true, credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify({ api_key: token, event, properties: {
        distinct_id: visit, $process_person_profile: false, $geoip_disable: true,
        locale: document.documentElement.lang, placement, ...Object.fromEntries(tags),
      }}),
    }).catch(() => {});
  }
  function visible() {
    if (document.visibilityState === 'visible') record('web_landing_view');
  }
  visible();
  document.addEventListener('visibilitychange', visible);
  document.addEventListener('engram:try-start', () => record('web_demo_started'));
  document.addEventListener('engram:try-end', () => record('web_demo_completed'));
}
