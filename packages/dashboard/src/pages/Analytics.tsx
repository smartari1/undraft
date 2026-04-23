import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router';
import { getAnalyticsSummary, getAnalyticsSessions } from '../lib/api';

interface Summary {
  totalViews: number;
  uniqueVisitors: number;
  avgDurationMs: number;
  avgScrollDepth: number;
  totalInteractions: number;
  viewsByDay: Array<{ date: string; views: number }>;
  topViewers: Array<{ name: string; views: number; totalTimeMs: number }>;
  topElements: Array<{ selector: string; clicks: number }>;
}

export default function Analytics() {
  const { slug } = useParams<{ slug: string }>();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'overview' | 'sessions'>('overview');

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    Promise.all([
      getAnalyticsSummary(slug),
      getAnalyticsSessions(slug),
    ])
      .then(([summaryRes, sessionsRes]) => {
        setSummary(summaryRes.summary);
        setSessions(sessionsRes.sessions);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug]);

  function formatDuration(ms: number): string {
    if (ms < 1000) return '0s';
    const seconds = Math.floor(ms / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;
    return `${minutes}m ${remaining}s`;
  }

  function formatPercent(value: number): string {
    return `${Math.round(value * 100)}%`;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-gray-500">Loading analytics...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-8">
        <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg">{error}</div>
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="max-w-5xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="flex items-center gap-3 mb-8">
        <Link to={`/dashboard/${slug}`} className="text-gray-400 hover:text-gray-600">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </Link>
        <h1 className="text-2xl font-semibold text-gray-900">Analytics</h1>
        <span className="text-gray-400 text-sm">/{slug}</span>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard label="Total Views" value={summary.totalViews.toLocaleString()} />
        <StatCard label="Unique Visitors" value={summary.uniqueVisitors.toLocaleString()} />
        <StatCard label="Avg. Duration" value={formatDuration(summary.avgDurationMs)} />
        <StatCard label="Avg. Scroll Depth" value={formatPercent(summary.avgScrollDepth)} />
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <div className="flex gap-6">
          <button
            onClick={() => setTab('overview')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              tab === 'overview'
                ? 'border-indigo-500 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setTab('sessions')}
            className={`pb-3 text-sm font-medium border-b-2 transition-colors ${
              tab === 'sessions'
                ? 'border-indigo-500 text-indigo-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Sessions ({sessions.length})
          </button>
        </div>
      </div>

      {tab === 'overview' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Views by Day */}
          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <h3 className="text-sm font-medium text-gray-700 mb-4">Views by Day</h3>
            {summary.viewsByDay.length === 0 ? (
              <p className="text-gray-400 text-sm">No data yet</p>
            ) : (
              <div className="space-y-2">
                {summary.viewsByDay.map((day) => (
                  <div key={day.date} className="flex items-center gap-3">
                    <span className="text-xs text-gray-500 w-20 shrink-0">{day.date}</span>
                    <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                      <div
                        className="bg-indigo-500 h-full rounded-full transition-all"
                        style={{
                          width: `${Math.max(8, (day.views / Math.max(...summary.viewsByDay.map((d) => d.views))) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="text-xs font-medium text-gray-700 w-8 text-right">{day.views}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top Viewers */}
          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <h3 className="text-sm font-medium text-gray-700 mb-4">Top Viewers</h3>
            {summary.topViewers.length === 0 ? (
              <p className="text-gray-400 text-sm">No viewers yet</p>
            ) : (
              <div className="space-y-3">
                {summary.topViewers.slice(0, 5).map((viewer, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div>
                      <span className="text-sm text-gray-900">{viewer.name}</span>
                      <span className="text-xs text-gray-400 ml-2">{formatDuration(viewer.totalTimeMs)}</span>
                    </div>
                    <span className="text-sm font-medium text-gray-700">
                      {viewer.views} {viewer.views === 1 ? 'view' : 'views'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top Elements */}
          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <h3 className="text-sm font-medium text-gray-700 mb-4">Most Clicked Elements</h3>
            {summary.topElements.length === 0 ? (
              <p className="text-gray-400 text-sm">No interactions yet</p>
            ) : (
              <div className="space-y-3">
                {summary.topElements.slice(0, 5).map((el, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <code className="text-xs text-gray-600 bg-gray-50 px-2 py-1 rounded truncate max-w-[200px]">
                      {el.selector}
                    </code>
                    <span className="text-sm font-medium text-gray-700">
                      {el.clicks} {el.clicks === 1 ? 'click' : 'clicks'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interactions */}
          <div className="bg-white rounded-lg border border-gray-200 p-5">
            <h3 className="text-sm font-medium text-gray-700 mb-4">Interactions</h3>
            <div className="text-3xl font-semibold text-gray-900">{summary.totalInteractions}</div>
            <p className="text-sm text-gray-500 mt-1">Total click events tracked</p>
          </div>
        </div>
      ) : (
        /* Sessions Table */
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50">
                <th className="text-left px-4 py-3 text-gray-600 font-medium">Viewer</th>
                <th className="text-left px-4 py-3 text-gray-600 font-medium">Started</th>
                <th className="text-left px-4 py-3 text-gray-600 font-medium">Duration</th>
                <th className="text-left px-4 py-3 text-gray-600 font-medium">Scroll</th>
                <th className="text-left px-4 py-3 text-gray-600 font-medium">Interactions</th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                    No sessions recorded yet
                  </td>
                </tr>
              ) : (
                sessions.map((s: any) => (
                  <tr key={s.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="px-4 py-3 text-gray-900">
                      {s.viewerName || `Anonymous`}
                    </td>
                    <td className="px-4 py-3 text-gray-500">
                      {new Date(s.startedAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {s.durationMs ? formatDuration(s.durationMs) : '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-700">
                      {s.maxScrollDepth != null ? formatPercent(s.maxScrollDepth) : '—'}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{s.interactionCount || 0}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="text-sm text-gray-500 mb-1">{label}</div>
      <div className="text-2xl font-semibold text-gray-900">{value}</div>
    </div>
  );
}
