export interface UndraftConfig {
  projectId: string;
  projectSlug: string;
  projectName: string;
  versionNumber: number;
  versionId: string | null;
  overlayUrl: string;
  apiUrl: string;
  isOwner: boolean;
  canComment: boolean;
  canUpload: boolean;
  canDownload: boolean;
  canEdit: boolean;
  userId: string | null;
  userName: string | null;
  userAvatar: string | null;
  visibility: string;
}

export function getConfig(): UndraftConfig {
  const w = typeof window !== 'undefined' ? window : globalThis;
  return (w as any).__UNDRAFT__ || {
    projectId: '',
    projectSlug: '',
    projectName: '',
    versionNumber: 0,
    versionId: null,
    overlayUrl: '',
    apiUrl: '',
    isOwner: false,
    canComment: false,
    canUpload: false,
    canDownload: false,
    canEdit: false,
    userId: null,
    userName: null,
    userAvatar: null,
    visibility: 'public',
  };
}
