import { useRef } from 'react';

type Props = {
  versions: any[];
  liveVersionId: string | null;
  onRollback: (number: number) => void;
  onUpload: (file: File) => void;
};

export default function VersionTimeline({ versions, liveVersionId, onRollback, onUpload }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const sorted = [...versions].sort((a, b) => b.number - a.number);

  return (
    <div>
      <button
        onClick={() => inputRef.current?.click()}
        className="w-full px-3 py-2 mb-4 bg-indigo-500 text-white rounded-lg text-sm font-medium hover:bg-indigo-600 transition-colors"
      >
        Upload New Version
      </button>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUpload(f);
        }}
      />

      <div className="space-y-1">
        {sorted.map((v) => {
          const isLive = v.id === liveVersionId;
          return (
            <div
              key={v.id}
              className={`p-3 rounded-lg ${isLive ? 'bg-indigo-50 border-l-3 border-indigo-500' : 'hover:bg-gray-50'}`}
            >
              <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded ${isLive ? 'bg-indigo-100 text-indigo-700' : 'bg-gray-100 text-gray-600'}`}>
                  v{v.number}
                </span>
                <span className="text-sm font-medium text-gray-900 truncate flex-1">
                  {v.title || `Version ${v.number}`}
                </span>
                {isLive && (
                  <span className="text-[10px] font-bold text-green-600 bg-green-100 px-1.5 py-0.5 rounded uppercase">
                    Live
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between mt-1">
                <span className="text-xs text-gray-400">
                  {v.source} &middot; {new Date(v.createdAt).toLocaleDateString()}
                </span>
                {!isLive && (
                  <button
                    onClick={() => onRollback(v.number)}
                    className="text-xs text-indigo-500 hover:underline"
                  >
                    Rollback
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
