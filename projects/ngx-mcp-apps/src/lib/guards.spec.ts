import {
  isCallToolResult,
  isDisplayModeResult,
  isHostContext,
  isInitializeResult,
  isListResourcesResult,
  isReadResourceResult,
  isRefusableResult,
  isToolCancelledParams,
  isToolInputParams,
  sanitizeHostContext,
} from './guards';
import { McpHostContext } from './protocol';

describe('type guards for host data', () => {
  it('isCallToolResult', () => {
    expect(
      isCallToolResult({ content: [{ type: 'text', text: 'hi' }], structuredContent: { a: 1 } }),
    ).toBe(true);
    expect(isCallToolResult({ content: [], isError: true })).toBe(true);
    expect(isCallToolResult({ structuredContent: {} })).toBe(false);
    expect(isCallToolResult({ content: [{ text: 'no type' }] })).toBe(false);
    expect(isCallToolResult({ content: [], structuredContent: 'x' })).toBe(false);
    expect(isCallToolResult({ content: [], isError: 'yes' })).toBe(false);
    expect(isCallToolResult(null)).toBe(false);
  });

  it('isHostContext, also for partial updates', () => {
    expect(isHostContext({})).toBe(true);
    expect(
      isHostContext({
        theme: 'dark',
        displayMode: 'inline',
        availableDisplayModes: ['inline', 'fullscreen'],
        platform: 'mobile',
        containerDimensions: { width: 400, maxHeight: 600 },
        safeAreaInsets: { top: 0, right: 0, bottom: 20, left: 0 },
        styles: { variables: { '--font-sans': 'Inter' } },
        somethingNew: { future: true },
      }),
    ).toBe(true);
    expect(isHostContext({ theme: 'blue' })).toBe(false);
    expect(isHostContext({ displayMode: 'maximized' })).toBe(false);
    expect(isHostContext({ availableDisplayModes: 'inline' })).toBe(false);
    expect(isHostContext({ containerDimensions: { width: '400px' } })).toBe(false);
    expect(isHostContext({ safeAreaInsets: { top: 0 } })).toBe(false);
    expect(isHostContext([])).toBe(false);
  });

  it('isInitializeResult', () => {
    const ok = {
      protocolVersion: '2026-01-26',
      hostInfo: { name: 'claude', version: '1' },
      hostCapabilities: { serverTools: {} },
      hostContext: { theme: 'light' },
    };
    expect(isInitializeResult(ok)).toBe(true);
    expect(isInitializeResult({ ...ok, hostInfo: { name: 'claude' } })).toBe(false);
    // Forward compatible: capabilities and context fields are not a reason to refuse the connection
    expect(isInitializeResult({ ...ok, hostCapabilities: { serverTools: true } })).toBe(true);
    expect(isInitializeResult({ ...ok, hostContext: { theme: 3 } })).toBe(true);
    expect(isInitializeResult({ ...ok, hostContext: 'dark' })).toBe(false);
    expect(isInitializeResult({ ...ok, hostCapabilities: null })).toBe(false);
    expect(isInitializeResult({ ...ok, protocolVersion: undefined })).toBe(false);
  });

  it('sanitizeHostContext drops only the invalid known fields', () => {
    const r = sanitizeHostContext({
      theme: 'dark',
      platform: 'tv',
      displayMode: 'inline',
      future: 1,
    });
    expect(r?.context).toEqual({ theme: 'dark', displayMode: 'inline', future: 1 });
    expect(r?.dropped).toEqual(['platform']);
    expect(sanitizeHostContext('x')).toBeUndefined();
    const proto = sanitizeHostContext(
      JSON.parse('{"__proto__": {"polluted": true}, "theme": "light"}'),
    );
    expect(({} as Record<string, unknown>)['polluted']).toBeUndefined();
    expect(proto?.context.theme).toBe('light');
  });

  it('every known field of the host context is checked, one at a time', () => {
    // One valid and at least one invalid value for each field of McpHostContext.
    // A field added to the type without a line here does not compile: see `known` below.
    const fields: Record<string, { ok: unknown; bad: unknown[] }> = {
      toolInfo: { ok: { id: 1, tool: { name: 't' } }, bad: ['t', { id: 1 }, { tool: {} }] },
      theme: { ok: 'dark', bad: ['blue', 1] },
      displayMode: { ok: 'inline', bad: ['maximized', 1] },
      availableDisplayModes: { ok: ['inline', 'pip'], bad: ['inline', ['big']] },
      containerDimensions: { ok: { width: 1, maxHeight: 2 }, bad: [1, { width: '1px' }] },
      locale: { ok: 'en-US', bad: [1] },
      timeZone: { ok: 'Europe/Rome', bad: [1] },
      userAgent: { ok: 'claude', bad: [{}] },
      platform: { ok: 'mobile', bad: ['tv', 1] },
      deviceCapabilities: {
        ok: { touch: true, hover: false },
        bad: ['touch', { touch: 'yes' }, { hover: 1 }],
      },
      safeAreaInsets: {
        ok: { top: 0, right: 0, bottom: 0, left: 0 },
        bad: [0, { top: 0 }, { top: '0', right: 0, bottom: 0, left: 0 }],
      },
      styles: {
        ok: { variables: { '--a': 'b' }, css: { fonts: '@font-face {}' } },
        bad: [
          'x',
          { variables: { '--a': 1 } },
          { variables: [] },
          { css: 'x' },
          { css: { fonts: 1 } },
        ],
      },
    };
    const all = Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, f.ok]));
    expect(isHostContext(all)).toBe(true);
    for (const [key, { ok, bad }] of Object.entries(fields)) {
      expect(isHostContext({ [key]: ok }), `${key} valid`).toBe(true);
      for (const value of bad) {
        const what = `${key} = ${JSON.stringify(value)}`;
        expect(isHostContext({ [key]: value }), what).toBe(false);
        const r = sanitizeHostContext({ ...all, [key]: value });
        expect(r?.dropped, what).toEqual([key]);
        expect(r?.context, what).toEqual({ ...all, [key]: undefined });
      }
    }
    // The declared fields only: the type also has an index signature for what hosts add
    type Declared = keyof {
      [K in keyof McpHostContext as string extends K ? never : K]: true;
    };
    const known: Record<Declared, true> = {
      toolInfo: true,
      theme: true,
      displayMode: true,
      availableDisplayModes: true,
      containerDimensions: true,
      locale: true,
      timeZone: true,
      userAgent: true,
      platform: true,
      deviceCapabilities: true,
      safeAreaInsets: true,
      styles: true,
    };
    expect(Object.keys(fields).sort()).toEqual(Object.keys(known).sort());
  });

  it('small results', () => {
    expect(isToolInputParams({ arguments: { a: 1 } })).toBe(true);
    expect(isToolInputParams({})).toBe(true);
    expect(isToolInputParams({ arguments: [1] })).toBe(false);
    expect(isDisplayModeResult({ mode: 'fullscreen' })).toBe(true);
    expect(isDisplayModeResult({ mode: 'big' })).toBe(false);
    expect(isRefusableResult({})).toBe(true);
    expect(isRefusableResult({ isError: true })).toBe(true);
    expect(isRefusableResult({ isError: 'no' })).toBe(false);
    expect(isToolCancelledParams({ reason: 'timeout' })).toBe(true);
    expect(isToolCancelledParams({})).toBe(true);
    expect(isToolCancelledParams(undefined)).toBe(true);
    expect(isToolCancelledParams({ reason: 3 })).toBe(false);
  });

  it('toolInfo in the host context', () => {
    expect(
      isHostContext({ toolInfo: { id: 7, tool: { name: 'show_chart', inputSchema: {} } } }),
    ).toBe(true);
    expect(isHostContext({ toolInfo: { tool: { name: 'show_chart' } } })).toBe(true);
    expect(isHostContext({ toolInfo: { id: 7 } })).toBe(false);
    expect(isHostContext({ toolInfo: { id: {}, tool: { name: 'x' } } })).toBe(false);
  });

  it('resource results', () => {
    expect(isReadResourceResult({ contents: [{ uri: 'a', text: 'hi' }] })).toBe(true);
    expect(isReadResourceResult({ contents: [{ uri: 'a', blob: 'aGk=', mimeType: 'x/y' }] })).toBe(
      true,
    );
    expect(isReadResourceResult({ contents: [{ text: 'no uri' }] })).toBe(false);
    expect(isReadResourceResult({})).toBe(false);
    expect(isListResourcesResult({ resources: [{ uri: 'a', name: 'A' }], nextCursor: 'n' })).toBe(
      true,
    );
    expect(isListResourcesResult({ resources: [{ uri: 'a' }] })).toBe(false);
    expect(isListResourcesResult({ resources: [], nextCursor: 2 })).toBe(false);
  });
});
