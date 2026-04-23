import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router';
import { getProject, listVersions, rollbackVersion, uploadVersion } from '../lib/api';
import VersionTimeline from '../components/VersionTimeline';
import PreviewFrame from '../components/PreviewFrame';
import CommentFeed from '../components/CommentFeed';

export default function ProjectDetail() {
  const { slug } = useParams<{ slug: string }>();
  const [project, setProject] = useState<any>(null);
  const [versions, setVersions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'versions' | 'comments'>('versions');
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    Promise.all([getProject(slug), listVersions(slug)])
      .then(([projData, verData]) => {
        setProject(projData.project);
        setVersions(verData.versions);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  async function handleRollback(number: number) {
    if (!slug) return;
    await rollbackVersion(slug, number);
    const [projData, verData] = await Promise.all([getProject(slug), listVersions(slug)]);
    setProject(projData.project);
    setVersions(verData.versions);
  }

  async function handleUpload(file: File) {
    if (!slug) return;
    setUploadError(null);
    try {
      await uploadVersion(slug, file);
      const [projData, verData] = await Promise.all([getProject(slug), listVersions(slug)]);
      setProject(projData.project);
      setVersions(verData.versions);
    } catch (err: any) {
      const msg = err?.message || 'Upload failed';
      setUploadError(msg);
    }
  }

  if (loading) {
    return <div className="animate-pulse h-96 bg-gray-100 rounded-xl" />;
  }

  if (!project) {
    return (
      <div className="text-center py-20">
        <h2 className="text-xl font-semibold text-gray-900">Project not found</h2>
        <Link to="/dashboard" className="text-indigo-500 mt-4 inline-block">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{project.name}</h1>
          <a
            href={`/project/${project.slug}`}
            target="_blank"
            rel="noopener"
            className="text-sm text-indigo-500 hover:underline"
          >
            undraft.page/project/{project.slug} &#8599;
          </a>
        </div>
        <Link
          to={`/dashboard/${slug}/analytics`}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
          </svg>
          Analytics
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Preview */}
        <div className="lg:col-span-2">
          <PreviewFrame slug={project.slug} />
        </div>

        {/* Sidebar */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="flex border-b border-gray-200">
            <button
              onClick={() => setTab('versions')}
              className={`flex-1 px-4 py-3 text-sm font-medium ${
                tab === 'versions'
                  ? 'text-indigo-600 border-b-2 border-indigo-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Versions
            </button>
            <button
              onClick={() => setTab('comments')}
              className={`flex-1 px-4 py-3 text-sm font-medium ${
                tab === 'comments'
                  ? 'text-indigo-600 border-b-2 border-indigo-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              Comments
            </button>
          </div>

          <div className="p-4 max-h-[600px] overflow-y-auto">
            {uploadError && (
              <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200">
                <p className="text-sm text-amber-800 mb-2">{uploadError}</p>
                                <button
                  onClick={() => setUploadError(null)}
                  className="block mt-2 text-xs text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}
            {tab === 'versions' ? (
              <VersionTimeline
                versions={versions}
                liveVersionId={project.liveVersionId}
                onRollback={handleRollback}
                onUpload={handleUpload}
              />
            ) : (
              <CommentFeed
                slug={project.slug}
                versions={versions}
                liveVersionId={project.liveVersionId}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
