import { useState, useRef, useEffect } from 'react';
import { X, Upload } from 'lucide-react';
import { createProject, uploadVersion } from '../lib/api';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}

function generateName(): string {
  const adjectives = ['swift', 'bright', 'calm', 'bold', 'cool', 'keen', 'neat', 'warm', 'fair', 'pure'];
  const nouns = ['spark', 'wave', 'bloom', 'drift', 'glow', 'pulse', 'frost', 'shade', 'flare', 'mist'];
  const adj = adjectives[Math.floor(Math.random() * adjectives.length)];
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  const num = Math.floor(Math.random() * 900) + 100;
  return `${adj}-${noun}-${num}`;
}

export default function NewProjectModal({ isOpen, onClose, onCreated }: Props) {
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploading) onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, uploading, onClose]);

  // Lock body scroll
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  async function handleFile(file: File) {
    if (file.size > 50 * 1024 * 1024) {
      setError('File must be under 50MB');
      return;
    }

    setError(null);
    setUploading(true);

    try {
      const name = generateName();
      const { project } = await createProject({ name });
      await uploadVersion(project.slug, file, 'Initial upload');
      onCreated();
      onClose();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setUploading(false);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={() => !uploading && onClose()}
      />

      {/* Modal */}
      <div className="relative z-10 w-full max-w-md mx-4 bg-white rounded-2xl shadow-2xl">
        <div className="flex items-center justify-between p-5 pb-0">
          <h2 className="text-lg font-semibold text-gray-900">New Project</h2>
          <button
            onClick={onClose}
            disabled={uploading}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          {/* Drop zone */}
          <div
            className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors ${
              uploading
                ? 'border-indigo-300 bg-indigo-50'
                : dragOver
                  ? 'border-indigo-400 bg-indigo-50'
                  : 'border-gray-300 hover:border-gray-400 cursor-pointer'
            }`}
            onClick={() => !uploading && inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              if (!uploading) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (uploading) return;
              const f = e.dataTransfer.files[0];
              if (f) handleFile(f);
            }}
          >
            <input
              ref={inputRef}
              type="file"
              accept="*/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                if (inputRef.current) inputRef.current.value = '';
              }}
            />

            {uploading ? (
              <div>
                <div className="w-8 h-8 mx-auto mb-3 border-3 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-medium text-indigo-600">Creating project...</p>
              </div>
            ) : (
              <div>
                <Upload className="w-8 h-8 mx-auto mb-3 text-gray-400" />
                <p className="text-gray-600 font-medium">
                  Drop your file here or click to browse
                </p>
                <p className="text-sm text-gray-400 mt-2">
                  ZIP, HTML, images, PDFs, code files &middot; Max 50MB
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="mt-3 p-3 bg-red-50 text-red-700 text-sm rounded-lg">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
