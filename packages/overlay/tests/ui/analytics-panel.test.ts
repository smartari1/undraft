/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderAnalytics } from '../../src/ui/analytics-panel.js';

// Mock the API module
vi.mock('../../src/lib/api.js', () => ({
  getAnalyticsSummary: vi.fn(),
}));

import { getAnalyticsSummary } from '../../src/lib/api.js';

const mockGetAnalyticsSummary = vi.mocked(getAnalyticsSummary);

describe('Analytics Panel', () => {
  let container: HTMLElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.innerHTML = '';
    document.body.appendChild(container);
    vi.clearAllMocks();
  });

  it('renders numeric values (not null/undefined) when API returns wrapped summary with data', async () => {
    // API returns { summary: { ... } } -- the actual response shape
    mockGetAnalyticsSummary.mockResolvedValue({
      summary: {
        totalViews: 42,
        uniqueVisitors: 15,
        avgDurationMs: 93000,
        avgScrollDepth: 0.65,
        totalInteractions: 8,
        viewsByDay: [{ date: '2026-02-09', views: 42 }],
        topViewers: [{ name: 'Alice', views: 10, totalTimeMs: 120000 }],
        topElements: [{ selector: '[data-f-id="btn-1"]', clicks: 5 }],
      },
    });

    await renderAnalytics(container, 'test-project');

    const text = container.textContent || '';
    // Must show actual numbers, not "null" or "undefined" or "NaN"
    expect(text).not.toContain('null');
    expect(text).not.toContain('undefined');
    expect(text).not.toContain('NaN');

    // Must show the actual values
    expect(text).toContain('42');    // totalViews
    expect(text).toContain('15');    // uniqueVisitors
    expect(text).toContain('8');     // totalInteractions
  });

  it('renders zeros when API returns wrapped summary with empty dataset', async () => {
    // Empty dataset variant -- computeSummary([], []) returns all zeros
    mockGetAnalyticsSummary.mockResolvedValue({
      summary: {
        totalViews: 0,
        uniqueVisitors: 0,
        avgDurationMs: 0,
        avgScrollDepth: 0,
        totalInteractions: 0,
        viewsByDay: [],
        topViewers: [],
        topElements: [],
      },
    });

    await renderAnalytics(container, 'empty-project');

    const text = container.textContent || '';
    // Must NOT contain null/undefined/NaN
    expect(text).not.toContain('null');
    expect(text).not.toContain('undefined');
    expect(text).not.toContain('NaN');

    // Must contain "0" for the stat cards (at least 4 zeros for the 4 stat cards)
    expect(text).toContain('0');
  });

  it('renders topElements clicks correctly (handles clicks vs count field name)', async () => {
    mockGetAnalyticsSummary.mockResolvedValue({
      summary: {
        totalViews: 5,
        uniqueVisitors: 3,
        avgDurationMs: 30000,
        avgScrollDepth: 0.5,
        totalInteractions: 12,
        viewsByDay: [],
        topViewers: [],
        topElements: [
          { selector: '.button', clicks: 7 },
          { selector: '.link', clicks: 3 },
        ],
      },
    });

    await renderAnalytics(container, 'test-project');

    const text = container.textContent || '';
    // The clicks count should render as actual numbers
    expect(text).toContain('7 clicks');
    expect(text).toContain('3 clicks');
    expect(text).not.toContain('undefined clicks');
    expect(text).not.toContain('null clicks');
  });
});
