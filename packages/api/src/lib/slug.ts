import { randomBytes } from 'crypto';

export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 60);
}

export function appendRandomSuffix(slug: string): string {
  const suffix = randomBytes(3).toString('hex');
  return `${slug}-${suffix}`;
}
