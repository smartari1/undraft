import { useState, useEffect } from 'react';
import { listComments, resolveComment } from '../lib/api';

type Props = {
  slug: string;
  versions: Array<{ id: string; number: number }>;
  liveVersionId: string | null;
};

export default function CommentFeed({ slug, versions, liveVersionId }: Props) {
  const [comments, setComments] = useState<any[]>([]);
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [loading, setLoading] = useState(true);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(liveVersionId);

  useEffect(() => {
    const fallbackVersionId = versions[0]?.id || null;
    const activeVersionId = selectedVersionId || liveVersionId || fallbackVersionId;
    setLoading(true);
    if (!activeVersionId) {
      setComments([]);
      setLoading(false);
      return;
    }
    listComments(slug, activeVersionId)
      .then((data) => setComments(data.comments))
      .finally(() => setLoading(false));
  }, [slug, selectedVersionId, liveVersionId, versions]);

  async function handleResolve(commentId: string) {
    await resolveComment(slug, commentId);
    setComments((prev) =>
      prev.map((c) => (c.id === commentId ? { ...c, resolved: true } : c))
    );
  }

  const filtered = comments.filter((c) => {
    if (filter === 'open') return !c.resolved && !c.parentId;
    if (filter === 'resolved') return c.resolved && !c.parentId;
    return !c.parentId;
  });

  const replies = comments.filter((c) => c.parentId);

  if (loading) {
    return <div className="animate-pulse space-y-4">
      {[1, 2, 3].map((i) => <div key={i} className="h-16 bg-gray-100 rounded-lg" />)}
    </div>;
  }

  return (
    <div>
      <div className="flex gap-2 mb-3 overflow-x-auto pb-1">
        {[...versions]
          .sort((a, b) => b.number - a.number)
          .map((version) => {
            const isActive = version.id === (selectedVersionId || liveVersionId || versions[0]?.id);
            return (
              <button
                key={version.id}
                onClick={() => setSelectedVersionId(version.id)}
                className={`text-xs px-2.5 py-1 rounded-full border whitespace-nowrap ${
                  isActive
                    ? 'bg-indigo-100 text-indigo-700 border-indigo-300 font-medium'
                    : 'text-gray-500 border-gray-200 hover:bg-gray-100'
                }`}
              >
                v{version.number}
              </button>
            );
          })}
      </div>
      <div className="flex gap-2 mb-4">
        {(['all', 'open', 'resolved'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`text-xs px-2 py-1 rounded ${
              filter === f
                ? 'bg-indigo-100 text-indigo-700 font-medium'
                : 'text-gray-500 hover:bg-gray-100'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-center text-gray-400 py-8 text-sm">
          {filter === 'all' ? 'No comments yet' : `No ${filter} comments`}
        </p>
      ) : (
        <div className="space-y-4">
          {filtered.map((comment) => (
            <div key={comment.id} className="border-b border-gray-100 pb-4">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center text-xs font-semibold">
                  {(comment.authorName || 'U').charAt(0)}
                </div>
                <span className="text-xs font-semibold text-gray-900">
                  {comment.authorName}
                </span>
                <span className="text-xs text-gray-400">
                  {new Date(comment.createdAt).toLocaleDateString()}
                </span>
                {comment.resolved && (
                  <span className="text-[10px] text-green-600 bg-green-50 px-1.5 py-0.5 rounded">
                    Resolved
                  </span>
                )}
              </div>

              <p className="text-sm text-gray-700 ml-8">{comment.body}</p>

              {/* Replies */}
              {replies
                .filter((r) => r.parentId === comment.id)
                .map((reply) => (
                  <div key={reply.id} className="ml-8 mt-2 pl-3 border-l-2 border-gray-100">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-gray-700">
                        {reply.authorName}
                      </span>
                      <span className="text-xs text-gray-400">
                        {new Date(reply.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">{reply.body}</p>
                  </div>
                ))}

              {!comment.resolved && (
                <button
                  onClick={() => handleResolve(comment.id)}
                  className="text-xs text-indigo-500 hover:underline mt-2 ml-8"
                >
                  Resolve
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
