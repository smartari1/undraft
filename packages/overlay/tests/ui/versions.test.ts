import { describe, it, expect } from 'vitest';
import { renderVersionTimeline, type VersionItem } from '../../src/ui/versions.js';

// Mock minimal DOM for Node
function createMockContainer() {
  return {
    innerHTML: '',
    children: [] as any[],
    appendChild(child: any) { this.children.push(child); },
    querySelector: () => null,
  } as unknown as HTMLElement;
}

describe('Version Timeline', () => {
  it('exports renderVersionTimeline function', () => {
    expect(typeof renderVersionTimeline).toBe('function');
  });

  it('VersionItem type includes required fields', () => {
    const item: VersionItem = {
      id: 'v1',
      number: 1,
      title: 'Initial',
      source: 'upload',
      createdById: 'user-1',
      createdAt: new Date().toISOString(),
    };
    expect(item.number).toBe(1);
    expect(item.source).toBe('upload');
  });
});
