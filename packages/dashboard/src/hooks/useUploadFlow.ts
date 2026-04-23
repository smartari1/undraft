import { useState, useCallback } from 'react';
import { createProject, uploadVersion } from '../lib/api';
import { savePendingUpload } from '../lib/pending-upload';

type User = {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  plan: string;
};

export type UploadState =
  | { status: 'idle' }
  | { status: 'file-selected'; file: File; projectName: string }
  | { status: 'authenticating'; file: File; projectName: string }
  | { status: 'creating-project'; file: File; projectName: string }
  | { status: 'uploading'; file: File; projectName: string; slug: string }
  | { status: 'success'; slug: string; url: string }
  | { status: 'error'; message: string; canRetry: boolean };

function deriveProjectName(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, '')  // Remove any file extension
    .replace(/[-_]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim() || 'My Project';
}

export function useUploadFlow(
  user: User | null,
  onSuccess?: (data: { slug: string; url: string }) => void,
) {
  const [state, setState] = useState<UploadState>({ status: 'idle' });

  const processUpload = useCallback(async (file: File, projectName: string) => {
    try {
      // Create project
      setState({ status: 'creating-project', file, projectName });
      const { project } = await createProject({ name: projectName });
      const slug = project.slug as string;

      // Upload version
      setState({ status: 'uploading', file, projectName, slug });
      await uploadVersion(slug, file, 'Initial upload');

      // Success
      const url = `/project/${slug}/`;
      if (onSuccess) {
        onSuccess({ slug, url });
        setState({ status: 'idle' });
      } else {
        setState({ status: 'success', slug, url });
      }
    } catch (err) {
      setState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Upload failed. Please try again.',
        canRetry: true,
      });
    }
  }, [onSuccess]);

  const handleFile = useCallback(async (file: File) => {
    if (file.size > 50 * 1024 * 1024) {
      setState({ status: 'error', message: 'File must be under 50MB.', canRetry: false });
      return;
    }

    const projectName = deriveProjectName(file.name);
    setState({ status: 'file-selected', file, projectName });

    if (user) {
      // Authenticated: proceed directly
      await processUpload(file, projectName);
    } else {
      // Not authenticated: save to IndexedDB and redirect to OAuth
      try {
        setState({ status: 'authenticating', file, projectName });
        await savePendingUpload(file, projectName);
        window.location.href = '/api/auth/google';
      } catch (err) {
        setState({
          status: 'error',
          message: 'Failed to save upload. Please try again.',
          canRetry: false,
        });
      }
    }
  }, [user, processUpload]);

  const handlePendingUpload = useCallback(async (file: File, projectName: string) => {
    await processUpload(file, projectName);
  }, [processUpload]);

  const retry = useCallback(() => {
    setState({ status: 'idle' });
  }, []);

  const reset = useCallback(() => {
    setState({ status: 'idle' });
  }, []);

  return { state, handleFile, handlePendingUpload, retry, reset };
}
