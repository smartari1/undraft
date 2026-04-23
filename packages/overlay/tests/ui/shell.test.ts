import { describe, it, expect } from 'vitest';
import { OVERLAY_STYLES } from '../../src/ui/styles.js';

describe('Overlay Styles', () => {
  it('contains FAB styles', () => {
    expect(OVERLAY_STYLES).toContain('.undraft-fab');
    expect(OVERLAY_STYLES).toContain('#6366f1');
  });

  it('contains panel styles', () => {
    expect(OVERLAY_STYLES).toContain('.undraft-panel');
    expect(OVERLAY_STYLES).toContain('380px');
  });

  it('contains tab styles', () => {
    expect(OVERLAY_STYLES).toContain('.undraft-tab');
    expect(OVERLAY_STYLES).toContain('.undraft-tab.active');
  });
});
