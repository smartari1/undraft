import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';

export default function SuccessCard({ url }: { slug?: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const fullUrl = `undraft.page${url}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`https://${fullUrl}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API not available
    }
  }

  return (
    <div className="h-full rounded-xl border-2 border-dashed border-green-300 bg-green-50/50 flex flex-col items-center justify-center p-4">
      <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center mb-2">
        <Check className="w-4 h-4 text-green-600" />
      </div>
      <p className="text-sm font-semibold text-gray-900 mb-1">Site is live!</p>

      <div className="space-y-1.5 text-left w-full">
        {['Creating project...', 'Deploying files...'].map((label) => (
          <div key={label} className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-green-100 flex items-center justify-center shrink-0">
              <Check className="w-2.5 h-2.5 text-green-600" />
            </div>
            <span className="text-xs text-gray-500">{label}</span>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-green-100 flex items-center justify-center shrink-0">
            <Check className="w-2.5 h-2.5 text-green-600" />
          </div>
          <span className="text-xs text-gray-500 truncate">Live at {fullUrl}</span>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-3 w-full">
        <button
          onClick={copyLink}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-600 hover:text-gray-900 hover:border-gray-300 transition-colors cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
          {copied ? 'Copied!' : 'Copy'}
        </button>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
        >
          Open
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
