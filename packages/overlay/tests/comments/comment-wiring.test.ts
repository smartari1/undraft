/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// --- anchor.ts tests ---
describe('anchor.ts bug fix and onCancel', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.body.style.cursor = '';
  });

  it('handleClick calls onElementSelect AFTER capturing anchor (bug fix: callback saved before stopCommentMode)', async () => {
    const { startCommentMode, stopCommentMode } = await import('../../src/comments/anchor.js');
    // Clean up any previous state
    try { stopCommentMode(); } catch { /* noop */ }

    let receivedAnchor: any = null;

    // Create a target element in the light DOM
    const target = document.createElement('div');
    target.setAttribute('data-f-id', 'f-test');
    target.textContent = 'Test element';
    document.body.appendChild(target);
    // Mock getBoundingClientRect for the target
    target.getBoundingClientRect = () => ({
      x: 10, y: 20, width: 100, height: 50,
      top: 20, left: 10, right: 110, bottom: 70,
      toJSON: () => ({}),
    });

    startCommentMode((anchor) => {
      receivedAnchor = anchor;
    });

    // Simulate click on target
    const clickEvent = new MouseEvent('click', { bubbles: true });
    target.dispatchEvent(clickEvent);

    // The callback MUST have been called with the anchor (the old code nulls callback before calling)
    expect(receivedAnchor).not.toBeNull();
    expect(receivedAnchor.fId).toBe('f-test');
  });

  it('startCommentMode accepts an onCancel callback that fires on Escape', async () => {
    const { startCommentMode, stopCommentMode } = await import('../../src/comments/anchor.js');
    try { stopCommentMode(); } catch { /* noop */ }

    const onSelect = vi.fn();
    const onCancel = vi.fn();

    // This tests that the second parameter exists and is called
    startCommentMode(onSelect, onCancel);

    // Press Escape key
    const escEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
    document.dispatchEvent(escEvent);

    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSelect).not.toHaveBeenCalled();
  });
});

// --- api.ts tests ---
describe('api.ts createComment with parentId', () => {
  beforeEach(() => {
    (globalThis as any).__UNDRAFT__ = {
      projectId: 'p1',
      projectSlug: 'test-slug',
      projectName: 'Test',
      versionNumber: 1,
      overlayUrl: '',
      apiUrl: 'http://localhost:3001/api',
      isOwner: true,
      userId: 'u1',
      userName: 'Tester',
      userAvatar: null,
      visibility: 'public',
    };
  });

  afterEach(() => {
    delete (globalThis as any).__UNDRAFT__;
    vi.restoreAllMocks();
  });

  it('includes parentId in the JSON body when provided', async () => {
    const { createComment } = await import('../../src/lib/api.js');

    let capturedBody: any = null;
    globalThis.fetch = vi.fn().mockImplementation((_url: string, opts: any) => {
      capturedBody = JSON.parse(opts.body);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ comment: { id: 'c1' } }),
      });
    });

    await createComment('test-slug', 'reply text', undefined, 'parent-123');

    expect(capturedBody).toBeDefined();
    expect(capturedBody.parentId).toBe('parent-123');
  });

  it('omits parentId when not provided', async () => {
    const { createComment } = await import('../../src/lib/api.js');

    let capturedBody: any = null;
    globalThis.fetch = vi.fn().mockImplementation((_url: string, opts: any) => {
      capturedBody = JSON.parse(opts.body);
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ comment: { id: 'c1' } }),
      });
    });

    await createComment('test-slug', 'body text');

    expect(capturedBody).toBeDefined();
    expect(capturedBody.parentId).toBeUndefined();
  });
});

// --- ui/comments.ts tests ---
describe('renderCommentList with onAddComment and thread data attributes', () => {
  it('renders an Add Comment button when onAddComment is provided', async () => {
    const { renderCommentList } = await import('../../src/ui/comments.js');
    const container = document.createElement('div');
    const onAddComment = vi.fn();

    renderCommentList(
      container,
      [],
      vi.fn(),
      vi.fn(),
      vi.fn(),
      onAddComment,
    );

    const addBtn = container.querySelector('.undraft-add-comment-btn');
    expect(addBtn).not.toBeNull();
  });

  it('does not render Add Comment button when onAddComment is undefined', async () => {
    const { renderCommentList } = await import('../../src/ui/comments.js');
    const container = document.createElement('div');

    renderCommentList(
      container,
      [],
      vi.fn(),
      vi.fn(),
      vi.fn(),
    );

    const addBtn = container.querySelector('.undraft-add-comment-btn');
    expect(addBtn).toBeNull();
  });

  it('sets data-comment-id on each comment thread', async () => {
    const { renderCommentList } = await import('../../src/ui/comments.js');
    const container = document.createElement('div');

    const comments = [
      {
        id: 'c-abc',
        body: 'Hello world',
        authorName: 'Alice',
        authorAvatar: null,
        anchor: null,
        parentId: null,
        resolved: false,
        createdAt: new Date().toISOString(),
      },
    ];

    renderCommentList(
      container,
      comments,
      vi.fn(),
      vi.fn(),
      vi.fn(),
    );

    const thread = container.querySelector('[data-comment-id="c-abc"]');
    expect(thread).not.toBeNull();
  });

  it('displays pin number badge on top-level comments when pinNumbers map is provided', async () => {
    const { renderCommentList } = await import('../../src/ui/comments.js');
    const container = document.createElement('div');

    const comments = [
      {
        id: 'c-1',
        body: 'First comment',
        authorName: 'Alice',
        authorAvatar: null,
        anchor: { fId: 'f-1', selector: 'div', textSnippet: 'hello' },
        parentId: null,
        resolved: false,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'c-2',
        body: 'Second comment',
        authorName: 'Bob',
        authorAvatar: null,
        anchor: { fId: 'f-2', selector: 'p', textSnippet: 'world' },
        parentId: null,
        resolved: false,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'c-reply',
        body: 'A reply',
        authorName: 'Charlie',
        authorAvatar: null,
        anchor: null,
        parentId: 'c-1',
        resolved: false,
        createdAt: new Date().toISOString(),
      },
    ];

    const pinNumbers = new Map<string, number>([
      ['c-1', 1],
      ['c-2', 2],
    ]);

    renderCommentList(
      container,
      comments,
      vi.fn(),
      vi.fn(),
      vi.fn(),
      undefined,
      false,
      pinNumbers,
    );

    // Each top-level comment should have a pin badge with its number
    const thread1 = container.querySelector('[data-comment-id="c-1"]');
    const badge1 = thread1?.querySelector('.undraft-comment-pin-badge');
    expect(badge1).not.toBeNull();
    expect(badge1?.textContent).toBe('1');

    const thread2 = container.querySelector('[data-comment-id="c-2"]');
    const badge2 = thread2?.querySelector('.undraft-comment-pin-badge');
    expect(badge2).not.toBeNull();
    expect(badge2?.textContent).toBe('2');

    // Reply thread should NOT have a pin badge
    const replyEl = container.querySelector('[data-comment-id="c-reply"]');
    expect(replyEl).toBeNull(); // replies don't get their own thread div
  });

  it('does not display pin badges when pinNumbers map is not provided', async () => {
    const { renderCommentList } = await import('../../src/ui/comments.js');
    const container = document.createElement('div');

    const comments = [
      {
        id: 'c-1',
        body: 'First comment',
        authorName: 'Alice',
        authorAvatar: null,
        anchor: { fId: 'f-1', selector: 'div', textSnippet: 'hello' },
        parentId: null,
        resolved: false,
        createdAt: new Date().toISOString(),
      },
    ];

    renderCommentList(
      container,
      comments,
      vi.fn(),
      vi.fn(),
      vi.fn(),
    );

    const badges = container.querySelectorAll('.undraft-comment-pin-badge');
    expect(badges.length).toBe(0);
  });

  it('pin badge has indigo background and white text matching pin style', async () => {
    vi.resetModules();
    const { renderCommentList } = await import('../../src/ui/comments.js');
    const container = document.createElement('div');

    const comments = [
      {
        id: 'c-1',
        body: 'First comment',
        authorName: 'Alice',
        authorAvatar: null,
        anchor: { fId: 'f-1', selector: 'div', textSnippet: 'hello' },
        parentId: null,
        resolved: false,
        createdAt: new Date().toISOString(),
      },
    ];

    const pinNumbers = new Map<string, number>([
      ['c-1', 1],
    ]);

    renderCommentList(
      container,
      comments,
      vi.fn(),
      vi.fn(),
      vi.fn(),
      undefined,
      false,
      pinNumbers,
    );

    const badge = container.querySelector('.undraft-comment-pin-badge') as HTMLElement;
    expect(badge).not.toBeNull();
    // Verify individual style properties (jsdom normalizes hex to rgb)
    expect(badge.style.background).toBe('rgb(99, 102, 241)');
    expect(badge.style.color).toBe('white');
    expect(badge.style.borderRadius).toBe('50%');
    expect(badge.style.width).toBe('20px');
    expect(badge.style.height).toBe('20px');
  });
});
