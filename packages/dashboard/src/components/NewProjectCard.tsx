import { useState, useRef } from 'react';
import { CloudUpload, Check, Loader2, AlertCircle, RefreshCw, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useUploadFlow } from '../hooks/useUploadFlow';
import type { UploadState } from '../hooks/useUploadFlow';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ProgressSteps({ state }: { state: UploadState }) {
  const steps: Array<{ label: string; status: 'done' | 'active' | 'pending' }> = [];

  if (state.status === 'idle') return null;

  if ('file' in state) {
    steps.push({
      label: `${state.file.name} (${formatFileSize(state.file.size)})`,
      status: state.status === 'file-selected' ? 'active' : 'done',
    });
  }

  if (state.status === 'creating-project' || state.status === 'uploading') {
    steps.push({
      label: 'Creating project...',
      status: state.status === 'creating-project' ? 'active' : 'done',
    });
  }

  if (state.status === 'uploading') {
    steps.push({
      label: 'Deploying files...',
      status: 'active',
    });
  }

  return (
    <div className="space-y-2.5 text-left w-full">
      {steps.map((step) => (
        <div key={step.label} className="flex items-center gap-2.5">
          {step.status === 'done' ? (
            <div className="w-5 h-5 rounded-full bg-green-100 flex items-center justify-center shrink-0">
              <Check className="w-3 h-3 text-green-600" />
            </div>
          ) : (
            <Loader2 className="w-5 h-5 text-indigo-500 animate-spin shrink-0" />
          )}
          <span className={`text-sm ${step.status === 'done' ? 'text-gray-500' : 'text-gray-800'}`}>
            {step.label}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function NewProjectCard({ onSuccess }: { onSuccess: (data: { slug: string; url: string }) => void }) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();
  const { state, handleFile, retry, reset } = useUploadFlow(user, onSuccess);

  function processFile(file: File) {
    handleFile(file);
  }

  const isIdle = state.status === 'idle';
  const isProcessing = ['file-selected', 'authenticating', 'creating-project', 'uploading'].includes(state.status);
  const isError = state.status === 'error';

  return (
    <div
      className={`h-full rounded-xl border-2 border-dashed transition-all flex flex-col items-center justify-center p-6 min-h-[232px] ${
        isError
          ? 'border-red-300 bg-red-50/50'
          : isProcessing
            ? 'border-indigo-300 bg-indigo-50/30'
            : dragOver
              ? 'border-indigo-400 bg-indigo-50'
              : 'border-gray-300 hover:border-indigo-300 hover:bg-gray-50 cursor-pointer'
      }`}
      onClick={() => isIdle && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        if (isIdle) setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (!isIdle) return;
        const f = e.dataTransfer.files[0];
        if (f) processFile(f);
      }}
      role={isIdle ? 'button' : undefined}
      tabIndex={isIdle ? 0 : undefined}
      onKeyDown={(e) => {
        if (isIdle && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      aria-label="Upload file to create new project"
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processFile(f);
          e.target.value = '';
        }}
      />

      {/* Idle */}
      {isIdle && (
        <>
          <CloudUpload
            className={`w-8 h-8 mb-3 transition-colors ${
              dragOver ? 'text-indigo-500' : 'text-gray-400'
            }`}
          />
          <p className="text-sm font-medium text-gray-600">
            {dragOver ? 'Drop to deploy' : 'New Project'}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Drop file or click to upload
          </p>
        </>
      )}

      {/* Processing */}
      {isProcessing && <ProgressSteps state={state} />}

      {/* Error */}
      {isError && state.status === 'error' && (
        <>
          {state.message.includes('Upgrade') || state.message.includes('plan') ? (
            <>
              <AlertCircle className="w-8 h-8 text-amber-400 mb-3" />
              <p className="text-sm text-amber-700 mb-3 text-center">{state.message}</p>
                            <button
                onClick={reset}
                className="mt-2 text-xs text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                Go back
              </button>
            </>
          ) : (
            <>
              <AlertCircle className="w-8 h-8 text-red-400 mb-3" />
              <p className="text-sm text-red-600 mb-3 text-center">{state.message}</p>
              {state.canRetry && (
                <button
                  onClick={retry}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-600 hover:text-gray-900 hover:border-gray-300 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Try again
                </button>
              )}
              <button
                onClick={reset}
                className="mt-1 text-xs text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
              >
                Start over
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
