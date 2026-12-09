import { beforeAll, afterAll, it, expect } from 'vitest';
import { db } from '../../src/server/db';
import { saveProject, getPublishedProject, getProject } from '../../src/server/projects';
import { publicMedia, storeImage } from '../../src/server/media';
import { ConflictError, type ProjectInput } from '../../src/domain/content';
import sharp from 'sharp';
let mediaId: string;
const input: ProjectInput = {
  version: 0,
  title: 'Integration project',
  slug: 'integration-project',
  summary: '',
  date: '2026-11-11',
  status: 'DRAFT',
  categoryIds: [],
  coverId: null,
  blocks: [
    { kind: 'TEXT', column: 2, text: 'First\n\nSecond' },
    { kind: 'TEXT', column: 0, text: 'Left' },
  ],
};
beforeAll(async () => {
  if (!process.env.DATABASE_URL?.includes('portfolio_test_'))
    throw new Error('Isolated test DB required');
  const buffer = await sharp({
    create: { width: 60, height: 120, channels: 3, background: '#ccc' },
  })
    .png()
    .toBuffer();
  mediaId = (
    await storeImage(new File([new Uint8Array(buffer)], 'test.png', { type: 'image/png' }))
  ).id;
});
afterAll(async () => {
  await db().$disconnect();
});
it('persists drafts privately, publishes atomically, prevents stale edits and revokes media visibility', async () => {
  const id = await saveProject({ ...input, coverId: mediaId });
  expect(await getPublishedProject(input.slug)).toBeNull();
  expect(await publicMedia(mediaId)).toBeNull();
  const draft = await getProject(id);
  expect(draft?.blocks.map((b) => b.column)).toEqual([0, 2]);
  await saveProject({ ...input, id, version: 1, status: 'PUBLISHED', coverId: mediaId });
  expect(await getPublishedProject(input.slug)).not.toBeNull();
  expect(await publicMedia(mediaId)).not.toBeNull();
  await expect(saveProject({ ...input, id, version: 1, title: 'stale' })).rejects.toBeInstanceOf(
    ConflictError,
  );
  expect((await getProject(id))?.title).toBe(input.title);
  await saveProject({ ...input, id, version: 2 });
  expect(await getPublishedProject(input.slug)).toBeNull();
  expect(await publicMedia(mediaId)).toBeNull();
});
it('rolls back metadata and blocks together when a foreign key is invalid', async () => {
  const id = await saveProject({ ...input, slug: 'rollback-project' });
  await expect(
    saveProject({
      ...input,
      id,
      version: 1,
      slug: 'rollback-project',
      title: 'Must rollback',
      blocks: [{ kind: 'IMAGE', column: 0, mediaId: 'missing', alt: 'Missing', caption: '' }],
    }),
  ).rejects.toThrow();
  expect((await getProject(id))?.title).toBe(input.title);
  expect((await getProject(id))?.version).toBe(1);
});
it('database constraints reject invalid column payloads', async () => {
  const id = await saveProject({ ...input, slug: 'constraint-project' });
  await expect(
    db().projectBlock.create({
      data: { projectId: id, column: 4, position: 0, kind: 'TEXT', text: 'Invalid' },
    }),
  ).rejects.toThrow();
});
it('does not accept uploaded SVG or disguised HTML', async () => {
  await expect(
    storeImage(
      new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'a.jpg', { type: 'image/jpeg' }),
    ),
  ).rejects.toThrow();
  await expect(
    storeImage(new File(['<script>alert(1)</script>'], 'a.png', { type: 'image/png' })),
  ).rejects.toThrow();
});
