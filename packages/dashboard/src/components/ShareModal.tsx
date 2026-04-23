import { useState, useEffect } from 'react';
import { X, Globe, Lock, Copy, Check, ChevronDown } from 'lucide-react';
import { getProject, updateProject } from '../lib/api';

interface Props {
  slug: string;
  onClose: () => void;
}

function normalizeEmails(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === 'string') return item.toLowerCase();
      if (item && typeof item === 'object' && typeof item.email === 'string') {
        return item.email.toLowerCase();
      }
      return null;
    })
    .filter((e): e is string => e !== null);
}

export default function ShareModal({ slug, onClose }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [visibility, setVisibility] = useState<'public' | 'restricted'>('public');
  const [allowedEmails, setAllowedEmails] = useState<string[]>([]);
  const [publicRole, setPublicRole] = useState<'viewer' | 'commenter' | 'editor'>('commenter');
  const [restrictedRole, setRestrictedRole] = useState<'viewer' | 'commenter' | 'editor'>('commenter');
  const [emailInput, setEmailInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const projectUrl = `${window.location.origin}/project/${slug}/`;

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  useEffect(() => {
    getProject(slug)
      .then(({ project }) => {
        setVisibility(project.visibility || 'public');
        setAllowedEmails(normalizeEmails(project.allowedEmails));
        const s = project.settings || {};
        setPublicRole(s.publicRole === 'viewer' ? 'viewer' : s.publicRole === 'editor' ? 'editor' : 'commenter');
        setRestrictedRole(s.restrictedRole === 'viewer' ? 'viewer' : s.restrictedRole === 'editor' ? 'editor' : 'commenter');
      })
      .catch(() => setError('Failed to load sharing settings'))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(projectUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleVisibilityChange = async (v: 'public' | 'restricted') => {
    if (v === visibility) return;
    setSaving(true);
    try {
      await updateProject(slug, { visibility: v });
      setVisibility(v);
    } catch {
      setError('Failed to update visibility');
    } finally {
      setSaving(false);
    }
  };

  const handlePublicRoleChange = async (role: 'viewer' | 'commenter' | 'editor') => {
    if (role === publicRole) return;
    try {
      await updateProject(slug, { settings: { publicRole: role, restrictedRole } });
      setPublicRole(role);
    } catch {
      setError('Failed to update role');
    }
  };

  const handleRestrictedRoleChange = async (role: 'viewer' | 'commenter' | 'editor') => {
    if (role === restrictedRole) return;
    try {
      await updateProject(slug, { settings: { publicRole, restrictedRole: role } });
      setRestrictedRole(role);
    } catch {
      setError('Failed to update role');
    }
  };

  const handleAddEmail = async () => {
    const email = emailInput.trim().toLowerCase();
    if (!email || !email.includes('@')) return;
    if (allowedEmails.includes(email)) { setEmailInput(''); return; }
    setAdding(true);
    try {
      const newEmails = [...allowedEmails, email];
      await updateProject(slug, { allowedEmails: newEmails });
      setAllowedEmails(newEmails);
      setEmailInput('');
    } catch {
      setError('Failed to add email');
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveEmail = async (email: string) => {
    const newEmails = allowedEmails.filter((e) => e !== email);
    try {
      await updateProject(slug, { allowedEmails: newEmails });
      setAllowedEmails(newEmails);
    } catch {
      setError('Failed to remove email');
    }
  };

  const roleLabel = (role: 'viewer' | 'commenter' | 'editor') =>
    role === 'editor' ? 'Can edit' : role === 'commenter' ? 'Can comment' : 'Can view';

  const descriptionText = (type: 'public' | 'restricted') => {
    const role = type === 'public' ? publicRole : restrictedRole;
    const who = type === 'public' ? 'Anyone with the link' : 'Invited people';
    if (role === 'editor') return `${who} can view, comment, and upload versions`;
    if (role === 'commenter') return `${who} can view and comment`;
    return `${who} can view${type === 'restricted' ? ' only' : ''}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />

      <div className="relative z-10 w-full max-w-md mx-4 bg-white rounded-2xl shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-5 pb-0">
          <h2 className="text-lg font-semibold text-gray-900">Share project</h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {loading ? (
            <div className="text-center py-8 text-gray-500">Loading...</div>
          ) : error && !visibility ? (
            <div className="text-center py-8 text-red-500">{error}</div>
          ) : (
            <>
              {/* Copy link */}
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={projectUrl}
                  className="flex-1 px-3 py-2 text-sm bg-gray-50 border border-gray-200 rounded-lg text-gray-600 truncate"
                />
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors cursor-pointer shrink-0"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>

              {/* Visibility */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">Access</label>
                <div className="space-y-2">
                  {/* Public option */}
                  <button
                    onClick={() => handleVisibilityChange('public')}
                    disabled={saving}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-colors cursor-pointer ${
                      visibility === 'public'
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <Globe className={`w-5 h-5 shrink-0 ${visibility === 'public' ? 'text-indigo-600' : 'text-gray-400'}`} />
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm font-medium ${visibility === 'public' ? 'text-indigo-900' : 'text-gray-700'}`}>
                        Anyone with the link
                      </div>
                      <div className="text-xs text-gray-500">{descriptionText('public')}</div>
                    </div>
                    {visibility === 'public' && (
                      <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={publicRole}
                          onChange={(e) => handlePublicRoleChange(e.target.value as 'viewer' | 'commenter' | 'editor')}
                          className="appearance-none text-xs font-medium text-indigo-700 bg-white border border-indigo-200 rounded-md pl-2 pr-6 py-1 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        >
                          <option value="editor">Can edit</option>
                          <option value="commenter">Can comment</option>
                          <option value="viewer">Can view</option>
                        </select>
                        <ChevronDown className="w-3 h-3 text-indigo-500 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    )}
                  </button>

                  {/* Restricted option */}
                  <button
                    onClick={() => handleVisibilityChange('restricted')}
                    disabled={saving}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 text-left transition-colors cursor-pointer ${
                      visibility === 'restricted'
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <Lock className={`w-5 h-5 shrink-0 ${visibility === 'restricted' ? 'text-indigo-600' : 'text-gray-400'}`} />
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm font-medium ${visibility === 'restricted' ? 'text-indigo-900' : 'text-gray-700'}`}>
                        Restricted
                      </div>
                      <div className="text-xs text-gray-500">{descriptionText('restricted')}</div>
                    </div>
                    {visibility === 'restricted' && (
                      <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={restrictedRole}
                          onChange={(e) => handleRestrictedRoleChange(e.target.value as 'viewer' | 'commenter' | 'editor')}
                          className="appearance-none text-xs font-medium text-indigo-700 bg-white border border-indigo-200 rounded-md pl-2 pr-6 py-1 cursor-pointer focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        >
                          <option value="editor">Can edit</option>
                          <option value="commenter">Can comment</option>
                          <option value="viewer">Can view</option>
                        </select>
                        <ChevronDown className="w-3 h-3 text-indigo-500 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    )}
                  </button>
                </div>
              </div>

              {/* Email list (restricted only) */}
              {visibility === 'restricted' && (
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">People with access</label>
                  <div className="flex gap-2 mb-3">
                    <input
                      type="email"
                      placeholder="Add email address..."
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddEmail(); } }}
                      className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                    <button
                      onClick={handleAddEmail}
                      disabled={adding}
                      className="px-3 py-2 text-sm font-medium bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {adding ? '...' : 'Add'}
                    </button>
                  </div>

                  {allowedEmails.length > 0 && (
                    <div className="space-y-1 max-h-40 overflow-y-auto">
                      {allowedEmails.map((email) => (
                        <div key={email} className="flex items-center gap-2 py-1.5 px-2 rounded-lg hover:bg-gray-50 group">
                          <span className="flex-1 text-sm text-gray-700 truncate">{email}</span>
                          <span className="text-xs text-gray-400">{roleLabel(restrictedRole)}</span>
                          <button
                            onClick={() => handleRemoveEmail(email)}
                            className="p-0.5 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {error && visibility && (
                <div className="p-2 bg-red-50 text-red-600 text-sm rounded-lg">{error}</div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
