import { useState, useRef, useEffect } from 'react';
import { MoreVertical, ExternalLink, Share2, Upload, Trash2 } from 'lucide-react';
import { deleteProject, uploadVersion } from '../lib/api';
import ShareModal from './ShareModal';

type Props = {
  project: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    updatedAt: string;
  };
  onDeleted?: () => void;
};

export default function ProjectCard({ project, onDeleted }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setConfirmDelete(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  const stop = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleOpen = (e: React.MouseEvent) => {
    stop(e);
    window.location.href = `/project/${project.slug}/`;
  };

  const handleShare = (e: React.MouseEvent) => {
    stop(e);
    setMenuOpen(false);
    setShareOpen(true);
  };

  const handleUploadClick = (e: React.MouseEvent) => {
    stop(e);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    setMenuOpen(false);
    try {
      await uploadVersion(project.slug, file);
      onDeleted?.();
    } catch (err: any) {
      const msg = err?.message || 'Upload failed';
      setUploadError(msg);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    stop(e);
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    try {
      await deleteProject(project.slug);
      onDeleted?.();
    } catch {
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <a
      href={`/project/${project.slug}/`}
      className="block h-full bg-white rounded-xl border border-gray-200 hover:border-indigo-300 hover:shadow-md transition-all group relative"
    >
      <div className="h-32 rounded-t-xl overflow-hidden relative bg-gradient-to-br from-indigo-50 to-purple-50">
        <div className="absolute inset-0">
          <iframe
            src={`/project/${project.slug}/?no-overlay`}
            title={`Preview of ${project.name}`}
            loading="lazy"
            sandbox="allow-same-origin allow-scripts"
            tabIndex={-1}
            className="pointer-events-none border-0 origin-top-left"
            style={{ width: '1024px', height: '768px', transform: 'scale(0.34)' }}
          />
        </div>
      </div>

      {uploading && (
        <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-20">
          <div className="flex items-center gap-2 text-sm text-indigo-600 font-medium">
            <div className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            Uploading...
          </div>
        </div>
      )}

      {uploadError && (
        <div className="absolute inset-0 bg-white/95 flex items-center justify-center z-20 p-4" onClick={stop}>
          <div className="text-center">
            <p className="text-sm text-amber-800 mb-2">{uploadError}</p>
                        <button
              onClick={(e) => { stop(e); setUploadError(null); }}
              className="block mx-auto mt-2 text-xs text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="p-4">
        <div className="flex items-start justify-between">
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-gray-900 truncate">{project.name}</h3>
            <p className="text-sm text-gray-500 mt-1 truncate">
              undraft.page/project/{project.slug}
            </p>
          </div>

          {/* 3-dot menu */}
          <div ref={menuRef} className="relative ml-2 shrink-0">
            <button
              onClick={(e) => { stop(e); setMenuOpen(!menuOpen); setConfirmDelete(false); }}
              className="p-1.5 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <MoreVertical className="w-5 h-5" />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-8 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-30">
                <button
                  onClick={handleOpen}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open project
                </button>
                <button
                  onClick={handleShare}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  Share
                </button>
                <button
                  onClick={handleUploadClick}
                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  Upload new version
                </button>
                <div className="border-t border-gray-100 my-1" />
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm cursor-pointer ${
                    confirmDelete
                      ? 'text-white bg-red-500 hover:bg-red-600'
                      : 'text-red-600 hover:bg-red-50'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                  {deleting ? 'Deleting...' : confirmDelete ? 'Confirm delete' : 'Delete'}
                </button>
              </div>
            )}
          </div>
        </div>
        {project.description && (
          <p className="text-sm text-gray-400 mt-2 line-clamp-2">
            {project.description}
          </p>
        )}
      </div>

      {/* Hidden file input for upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="*/*"
        className="hidden"
        onChange={handleFileSelected}
        onClick={(e) => e.stopPropagation()}
      />

      {shareOpen && (
        <ShareModal slug={project.slug} onClose={() => setShareOpen(false)} />
      )}
    </a>
  );
}
