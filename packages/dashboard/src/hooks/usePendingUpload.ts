import { useEffect, useRef } from 'react';
import { getPendingUpload, clearPendingUpload } from '../lib/pending-upload';

type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  plan: string;
};

export function usePendingUpload(
  user: User | null,
  loading: boolean,
  onFile: (file: File, name: string) => void,
) {
  const checked = useRef(false);

  useEffect(() => {
    if (loading || checked.current) return;
    checked.current = true;

    if (!user) return;

    getPendingUpload()
      .then((pending) => {
        if (pending && Date.now() - pending.timestamp < 5 * 60 * 1000) {
          clearPendingUpload();
          onFile(pending.file, pending.projectName);
        } else if (pending) {
          // Stale data, clean up
          clearPendingUpload();
        }
      })
      .catch(() => {
        // IndexedDB access failed, ignore
      });
  }, [user, loading, onFile]);
}
