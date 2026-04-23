import { useEffect, useState } from 'react';
import { Copy, Check, Trash2, Plus, Key as KeyIcon, AlertTriangle } from 'lucide-react';
import { useHead } from '../lib/useHead';
import {
  listApiKeys,
  createApiKey,
  revokeApiKey,
  type ApiKeySummary,
} from '../lib/api';

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString();
}

export default function DeveloperSettings() {
  useHead({ title: 'API Keys - Undraft', noindex: true });

  const [keys, setKeys] = useState<ApiKeySummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [creating, setCreating] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyToken, setNewKeyToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function refresh() {
    setLoading(true);
    try {
      const res = await listApiKeys();
      setKeys(res.keys);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await createApiKey(newKeyName.trim());
      setNewKeyToken(res.token);
      setNewKeyName('');
      await refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(id: string, name: string) {
    if (!confirm(`Revoke key "${name}"? This cannot be undone — any scripts using it will stop working.`)) return;
    try {
      await revokeApiKey(id);
      await refresh();
    } catch (err: any) {
      setError(err.message);
    }
  }

  function copyToken() {
    if (!newKeyToken) return;
    navigator.clipboard.writeText(newKeyToken);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="max-w-3xl mx-auto py-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">API Keys</h1>
        <p className="mt-1 text-sm text-gray-500">
          Use an API key to push projects to Undraft from scripts, CLIs, or AI agents.
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      )}

      {/* Freshly-created key panel */}
      {newKeyToken && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-amber-900">Save this key now</p>
              <p className="mt-1 text-xs text-amber-800">
                You won't be able to see it again after you leave this page.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <code className="flex-1 px-3 py-2 bg-white border border-amber-200 rounded text-xs font-mono break-all">
                  {newKeyToken}
                </code>
                <button
                  onClick={copyToken}
                  className="px-3 py-2 bg-white border border-amber-300 rounded text-sm hover:bg-amber-100 flex items-center gap-1.5"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <button
                onClick={() => setNewKeyToken(null)}
                className="mt-3 text-xs text-amber-700 hover:text-amber-900 underline"
              >
                I've saved it — dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create form */}
      <form onSubmit={handleCreate} className="mb-8 p-4 bg-white border border-gray-200 rounded-xl">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Create a new key
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder="e.g. laptop CLI, ci pipeline"
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            disabled={creating}
            maxLength={64}
          />
          <button
            type="submit"
            disabled={creating || !newKeyName.trim()}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            {creating ? 'Creating...' : 'Create key'}
          </button>
        </div>
      </form>

      {/* Existing keys */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-sm font-medium text-gray-900">Your keys</h2>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading…</div>
        ) : keys.length === 0 ? (
          <div className="p-8 text-center">
            <KeyIcon className="w-8 h-8 mx-auto text-gray-300" />
            <p className="mt-2 text-sm text-gray-500">No keys yet. Create your first one above.</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {keys.map((k) => (
              <li key={k.id} className="px-4 py-3 flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">{k.name}</div>
                  <div className="text-xs text-gray-500 font-mono">{k.keyPrefix}…</div>
                </div>
                <div className="hidden sm:block text-right text-xs text-gray-500 shrink-0">
                  <div>Last used: {formatDate(k.lastUsedAt)}</div>
                  <div>Created: {formatDate(k.createdAt)}</div>
                </div>
                <button
                  onClick={() => handleRevoke(k.id, k.name)}
                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                  title="Revoke"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Quick-start */}
      <div className="mt-8 p-4 bg-gray-50 border border-gray-200 rounded-xl">
        <h2 className="text-sm font-medium text-gray-900 mb-2">Quick start</h2>
        <p className="text-xs text-gray-500 mb-3">
          Push a page to Undraft and get back a shareable URL.
        </p>
        <pre className="p-3 bg-gray-900 text-gray-100 rounded-lg text-xs overflow-x-auto"><code>{`curl -X POST https://undraft.page/api/v1/projects \\
  -H "Authorization: Bearer undraft_..." \\
  -F "name=Hello" \\
  -F "html=<h1>hi</h1>"`}</code></pre>
        <p className="mt-3 text-xs text-gray-500">
          Pass <code className="px-1 py-0.5 bg-white border border-gray-200 rounded font-mono">file=@site.zip</code> for a full site, or
          a raw HTML file. Re-push with the same <code className="px-1 py-0.5 bg-white border border-gray-200 rounded font-mono">slug=</code> to create a new version.
        </p>
      </div>
    </div>
  );
}
