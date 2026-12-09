import { describe, it, expect } from 'vitest';
import {
  paragraphs,
  orderedBlocks,
  projectSchema,
  safeHref,
  dateSchema,
} from '../../src/domain/content';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { RichText } from '../../src/components/RichText';
describe('editorial rules', () => {
  it('normalizes pasted paragraphs without losing intentional line breaks', () => {
    expect(paragraphs('  First\r\nline\r\n \r\n\r\nSecond  ')).toEqual(['First\nline', 'Second']);
  });
  it('numbers blocks independently within each column', () => {
    expect(
      orderedBlocks([
        { kind: 'TEXT', column: 2, text: 'A' },
        { kind: 'TEXT', column: 0, text: 'B' },
        { kind: 'TEXT', column: 2, text: 'C' },
      ]).map((b) => b.position),
    ).toEqual([0, 0, 1]);
  });
  it('rejects impossible dates and traversal slugs', () => {
    expect(dateSchema.safeParse('2026-02-31').success).toBe(false);
    expect(projectSchema.safeParse({ slug: '../admin' }).success).toBe(false);
  });
  it('rejects script URLs', () => {
    for (const url of ['javascript:alert(1)', 'data:text/html,test', '//evil.example'])
      expect(safeHref(url)).toBe('');
    expect(safeHref('https://example.com')).toBe('https://example.com');
  });
  it('renders semantic paragraphs, emphasis and safe links without HTML execution', () => {
    const html = renderToStaticMarkup(
      createElement(RichText, {
        text: '**Bold** and *italic*.\n\n[Link](https://example.com)\n\n<script>alert(1)</script>\n\n[bad](javascript:alert%281%29)',
      }),
    );
    expect(html).toContain('<strong>Bold</strong>');
    expect(html).toContain('<em>italic</em>');
    expect(html).toContain('href="https://example.com"');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('javascript:');
  });
});
