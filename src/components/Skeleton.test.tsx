import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LoadError, SkDashboard, SkFeed, SkPage, SkPost, SkProfile, SkTable, SkeletonRegion, SHOW_AFTER_MS, SLOW_AFTER_MS } from './Skeleton';

// Server-rendered markup only: no DOM, so timers/effects are not exercised here (see the browser check).
describe('skeleton kit', () => {
  it('announces itself as a busy status region with a label', () => {
    const html = renderToStaticMarkup(<SkeletonRegion label="Loading posts"><SkFeed /></SkeletonRegion>);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('aria-label="Loading posts"');
  });

  it('draws nothing at first, so quick loads never flash a skeleton', () => {
    const html = renderToStaticMarkup(<SkeletonRegion label="x"><SkFeed /></SkeletonRegion>);
    expect(html).not.toContain('sk-feed');
    expect(html).not.toContain('class="sk "');
    expect(SHOW_AFTER_MS).toBeGreaterThan(0);
  });

  it('shows the placeholder when the delay is zero, hidden from assistive tech', () => {
    const html = renderToStaticMarkup(<SkeletonRegion label="x" showAfter={0}><SkPage cards={2} /></SkeletonRegion>);
    expect(html).toContain('sk-page');
    expect(html).not.toMatch(/<span class="sk[^"]*"(?![^>]*aria-hidden)/);
  });

  it('gives up waiting after a bounded time', () => {
    expect(SLOW_AFTER_MS).toBeGreaterThan(SHOW_AFTER_MS);
    expect(SLOW_AFTER_MS).toBeLessThanOrEqual(15000);
  });

  it('renders every preset without throwing', () => {
    for (const el of [<SkDashboard />, <SkPost />, <SkProfile />, <SkTable rows={2} />, <SkFeed rows={1} />]) {
      expect(renderToStaticMarkup(el).length).toBeGreaterThan(0);
    }
  });

  it('error state offers a retry only when one is given, and is an alert not a status', () => {
    expect(renderToStaticMarkup(<LoadError message="Nope" onRetry={() => undefined} />)).toContain('Try again');
    const without = renderToStaticMarkup(<LoadError message="Nope" />);
    expect(without).not.toContain('Try again');
    expect(without).toContain('role="alert"');
  });
});
