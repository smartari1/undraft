import { useState, useCallback } from 'react';
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion';
import { useProjects } from '../hooks/useProjects';
import { useHead } from '../lib/useHead';
import ProjectCard from '../components/ProjectCard';
import NewProjectCard from '../components/NewProjectCard';
import SuccessCard from '../components/SuccessCard';

export default function Dashboard() {
  useHead({ title: 'Dashboard - Undraft', noindex: true });
  const { projects, loading, refresh } = useProjects();
  const [recentUploads, setRecentUploads] = useState<Array<{ slug: string; url: string }>>([]);

  const handleUploadSuccess = useCallback((data: { slug: string; url: string }) => {
    setRecentUploads(prev => [data, ...prev]);
    refresh();
  }, [refresh]);

  const recentSlugs = new Set(recentUploads.map(u => u.slug));
  const filteredProjects = projects.filter(p => !recentSlugs.has(p.slug));

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Projects</h1>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : (
        <LayoutGroup>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <motion.div layout layoutId="upload-dropzone" className="h-full">
              <NewProjectCard onSuccess={handleUploadSuccess} />
            </motion.div>
            <AnimatePresence>
              {recentUploads.map((upload) => (
                <motion.div
                  key={upload.slug}
                  layout
                  className="h-full"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                >
                  <SuccessCard url={upload.url} />
                </motion.div>
              ))}
            </AnimatePresence>
            {filteredProjects.map((project) => (
              <motion.div key={project.id} layout className="h-full">
                <ProjectCard project={project} onDeleted={refresh} />
              </motion.div>
            ))}
          </div>
        </LayoutGroup>
      )}
    </div>
  );
}
