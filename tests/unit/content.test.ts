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
});
