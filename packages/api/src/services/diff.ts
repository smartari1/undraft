export interface FileDiff {
  path: string;
  status: 'added' | 'removed' | 'modified' | 'unchanged';
}

export interface VersionManifest {
  path: string;
  contentHash: string;
}

export function computeManifestDiff(
  oldManifest: VersionManifest[],
  newManifest: VersionManifest[]
): FileDiff[] {
  const oldMap = new Map(oldManifest.map((f) => [f.path, f.contentHash]));
  const newMap = new Map(newManifest.map((f) => [f.path, f.contentHash]));

  const diffs: FileDiff[] = [];

  // Check new files
  for (const [path, hash] of newMap) {
    const oldHash = oldMap.get(path);
    if (!oldHash) {
      diffs.push({ path, status: 'added' });
    } else if (oldHash !== hash) {
      diffs.push({ path, status: 'modified' });
    } else {
      diffs.push({ path, status: 'unchanged' });
    }
  }

  // Check removed files
  for (const [path] of oldMap) {
    if (!newMap.has(path)) {
      diffs.push({ path, status: 'removed' });
    }
  }

  return diffs.sort((a, b) => a.path.localeCompare(b.path));
}
