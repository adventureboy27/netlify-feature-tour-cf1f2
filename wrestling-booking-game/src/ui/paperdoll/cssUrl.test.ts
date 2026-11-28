// The built game inlines every asset, and an SVG inlines as URL-encoded text
// with spaces and quotes in it. An unquoted CSS url() rejects that and the
// portrait mask is dropped, which painted every tinted layer as a flat
// square in the single-file build only.
import { describe, expect, it } from 'vitest';
import { cssUrl } from './ComposedPortrait';

describe('cssUrl', () => {
  it('quotes an inlined SVG so its spaces and quotes stay inside the url()', () => {
    const svg = "data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3e%3c/svg%3e";
    expect(cssUrl(svg)).toBe(`url("${svg}")`);
  });
  it('escapes a double quote or backslash, and drops a newline', () => {
    expect(cssUrl('a"b\\c\nd')).toBe('url("a\\"b\\\\cd")');
  });
  it('leaves an ordinary path alone apart from the quotes', () => {
    expect(cssUrl('/src/ui/paperdoll/assets/hair/m-buzzcut.png')).toBe('url("/src/ui/paperdoll/assets/hair/m-buzzcut.png")');
  });
});
