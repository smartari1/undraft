import { getAnalyticsSummary } from '../lib/api.js';

interface AnalyticsSummary {
  totalViews: number;
  uniqueVisitors: number;
  avgDurationMs: number;
  totalInteractions: number;
  viewsByDay: Array<{ date: string; count: number }>;
  topViewers: Array<{ name: string; views: number }>;
  topElements: Array<{ selector: string; count?: number; clicks?: number }>;
}

export async function renderAnalytics(container: HTMLElement, slug: string): Promise<void> {
  container.innerHTML = '<p style="color: #6b7280; text-align: center; padding: 32px 0;">Loading analytics...</p>';

  try {
    const response = await getAnalyticsSummary(slug);
    const data: AnalyticsSummary = response.summary ?? response;
    container.innerHTML = '';

    // Stats grid
    const grid = document.createElement('div');
    grid.className = 'undraft-analytics-grid';

    grid.appendChild(createStatCard('Total Views', String(data.totalViews ?? 0)));
    grid.appendChild(createStatCard('Unique Visitors', String(data.uniqueVisitors ?? 0)));
    grid.appendChild(createStatCard('Avg Duration', formatDuration(data.avgDurationMs ?? 0)));
    grid.appendChild(createStatCard('Interactions', String(data.totalInteractions ?? 0)));

    container.appendChild(grid);

    // Top viewers
    if (data.topViewers && data.topViewers.length > 0) {
      const section = document.createElement('div');
      section.style.cssText = 'margin-bottom: 20px;';

      const title = document.createElement('div');
      title.className = 'undraft-section-title';
      title.textContent = 'Top Viewers';
      section.appendChild(title);

      for (const viewer of data.topViewers.slice(0, 5)) {
        const row = document.createElement('div');
        row.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 6px 0; font-size: 13px;';

        const name = document.createElement('span');
        name.style.color = '#374151';
        name.textContent = viewer.name || 'Anonymous';

        const count = document.createElement('span');
        count.style.cssText = 'color: #6b7280; font-size: 12px;';
        count.textContent = `${viewer.views} views`;

        row.appendChild(name);
        row.appendChild(count);
        section.appendChild(row);
      }

      container.appendChild(section);
    }

    // Top elements
    if (data.topElements && data.topElements.length > 0) {
      const section = document.createElement('div');

      const title = document.createElement('div');
      title.className = 'undraft-section-title';
      title.textContent = 'Most Clicked Elements';
      section.appendChild(title);

      for (const el of data.topElements.slice(0, 5)) {
        const row = document.createElement('div');
        row.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 6px 0; font-size: 13px;';

        const selector = document.createElement('code');
        selector.style.cssText = 'color: #6366f1; font-size: 11px; font-family: monospace; overflow: hidden; text-overflow: ellipsis;';
        selector.textContent = el.selector;

        const count = document.createElement('span');
        count.style.cssText = 'color: #6b7280; font-size: 12px; flex-shrink: 0; margin-left: 8px;';
        count.textContent = `${el.clicks ?? el.count ?? 0} clicks`;

        row.appendChild(selector);
        row.appendChild(count);
        section.appendChild(row);
      }

      container.appendChild(section);
    }
  } catch (err: any) {
    container.innerHTML = `<p style="color: #ef4444; text-align: center; padding: 32px 0;">Failed to load analytics: ${err.message}</p>`;
  }
}

function createStatCard(label: string, value: string): HTMLElement {
  const card = document.createElement('div');
  card.className = 'undraft-stat-card';

  const labelEl = document.createElement('div');
  labelEl.className = 'undraft-stat-label';
  labelEl.textContent = label;

  const valueEl = document.createElement('div');
  valueEl.className = 'undraft-stat-value';
  valueEl.textContent = value;

  card.appendChild(labelEl);
  card.appendChild(valueEl);
  return card;
}

function formatDuration(ms: number): string {
  if (!ms || isNaN(ms)) return '0s';
  if (ms < 60000) return `${Math.round(ms / 1000)}s`;
  return `${Math.round(ms / 60000)}m`;
}
