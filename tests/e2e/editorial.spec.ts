import { test, expect } from '@playwright/test';
import sharp from 'sharp';

test('admin publishes formatted content and images, filters it, then withdraws it securely', async ({
  page,
  browser,
}) => {
  const anonymous = await browser.newContext();
  const visitor = await anonymous.newPage();
  await visitor.goto('/admin/projects/new');
  await expect(visitor).toHaveURL(/\/admin\/login$/);
  await page.goto('/admin/login');
  await page.getByLabel('Логин', { exact: true }).fill('test-admin');
  await page.getByLabel('Пароль', { exact: true }).fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole('link', { name: '+ Добавить проект' }).click();
  await page.getByLabel('Название', { exact: true }).fill('Test editorial project');
  await page.getByLabel('Адрес проекта (slug)').fill('test-editorial');
  await page.getByLabel('Новая категория').fill('Posters');
  await page.getByRole('button', { name: 'Добавить категорию', exact: true }).click();
  await expect(page.getByLabel('Posters', { exact: true })).toBeVisible();
  await page.getByLabel('Posters', { exact: true }).check();
  await page.getByRole('button', { name: '+ Текст в колонку 1', exact: true }).click();
  await page
    .getByLabel('Текст блока 1', { exact: true })
    .fill('**Bold** and *italic*.\n\nSecond paragraph.');
  const image = await sharp({
    create: { width: 180, height: 300, channels: 3, background: '#bd321c' },
  })
    .png()
    .toBuffer();
  await page
    .getByLabel('+ Фото в колонку 2', { exact: true })
    .setInputFiles({ name: 'portrait.png', mimeType: 'image/png', buffer: image });
  await expect(page.getByLabel('Описание фото (alt)')).toBeVisible();
  await page.getByLabel('Описание фото (alt)').fill('Portrait test image');
  await page.getByLabel('Подпись', { exact: true }).fill('Image caption');
  await page.getByRole('button', { name: '+ Текст в колонку 3', exact: true }).click();
  await page.getByLabel('Текст блока 3', { exact: true }).fill('Third column.');
  await page.getByRole('button', { name: 'Сохранить проект', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Сохранено.');
  const imageUrl = await page.getByRole('img', { name: 'Portrait test image' }).getAttribute('src');
  expect(imageUrl).toBeTruthy();
  expect((await anonymous.request.get(imageUrl!)).status()).toBe(404);
  await visitor.goto('/archive/test-editorial');
  await expect(visitor.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  await page.getByRole('combobox', { name: 'Публикация', exact: true }).selectOption('PUBLISHED');
  await page.getByRole('button', { name: 'Сохранить проект', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Сохранено.');
  await visitor.goto('/archive/test-editorial');
  await expect(
    visitor.getByRole('heading', { name: 'Test editorial project', exact: true }),
  ).toBeVisible();
  await expect(visitor.locator('strong')).toHaveText('Bold');
  await expect(visitor.locator('em')).toHaveText('italic');
  await expect(visitor.getByText('Second paragraph.', { exact: true })).toBeVisible();
  const first = await visitor.getByText('Second paragraph.', { exact: true }).boundingBox(),
    third = await visitor.getByText('Third column.', { exact: true }).boundingBox();
  expect(third!.x).toBeGreaterThan(first!.x + 100);
  expect((await anonymous.request.get(imageUrl!)).status()).toBe(200);
  expect(
    (
      await anonymous.request.get(`/_next/image?url=${encodeURIComponent(imageUrl!)}&w=640&q=75`)
    ).status(),
  ).toBe(404);
  await visitor.getByRole('button', { name: 'Enlarge: Portrait test image' }).click();
  await expect(visitor.getByRole('dialog')).toBeVisible();
  await visitor.keyboard.press('Escape');
  await expect(visitor.getByRole('dialog')).not.toBeVisible();
  await visitor.setViewportSize({ width: 390, height: 844 });
  await visitor.reload();
  const mobileFirst = await visitor.getByText('Second paragraph.', { exact: true }).boundingBox(),
    mobileThird = await visitor.getByText('Third column.', { exact: true }).boundingBox();
  expect(mobileThird!.y).toBeGreaterThan(mobileFirst!.y);
  expect(await visitor.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    390,
  );
  await visitor.goto('/');
  await visitor.getByRole('combobox', { name: 'Category' }).selectOption({ label: 'Posters' });

  await expect(
    visitor.getByRole('link', { name: 'Test editorial project', exact: true }),
  ).toBeVisible();
  await visitor.getByRole('textbox', { name: 'Search projects' }).fill('does-not-exist');
  await visitor.getByRole('textbox', { name: 'Search projects' }).press('Enter');

  await expect(visitor.getByText('No projects found.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Публикация', exact: true }).selectOption('DRAFT');
  await page.getByRole('button', { name: 'Сохранить проект', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Сохранено.');
  expect((await anonymous.request.get(imageUrl!)).status()).toBe(404);
  await visitor.goto('/archive/test-editorial');
  await expect(visitor.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  const savedCookies = await page.context().cookies();
  await page.getByRole('button', { name: 'Выйти', exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await anonymous.addCookies(savedCookies);
  await visitor.goto('/admin');
  await expect(visitor).toHaveURL(/\/admin\/login$/);
  await anonymous.close();
});

test('profile and news can be edited without source changes', async ({ page }) => {
  await page.goto('/admin/login');
  await page.getByLabel('Логин', { exact: true }).fill('test-admin');
  await page.getByLabel('Пароль', { exact: true }).fill(process.env.E2E_PASSWORD!);
  await page.getByRole('button', { name: 'Войти', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole('link', { name: 'About и контакты' }).click();
  await page.getByLabel('Название сайта').fill('My portfolio');
  await page.getByLabel('About', { exact: true }).fill('About **my work**.');
  await page.getByLabel('Контакты', { exact: true }).fill('[Email](mailto:hello@example.com)');
  await page.getByRole('button', { name: 'Сохранить профиль' }).click();
  await expect(page.getByRole('status')).toHaveText('Сохранено.');
  await page.goto('/about');
  await expect(page.getByText('my work', { exact: true })).toBeVisible();
  await page.goto('/contact');
  await expect(page.getByRole('link', { name: 'Email', exact: true })).toHaveAttribute(
    'href',
    'mailto:hello@example.com',
  );
  await page.goto('/admin/news');
  await page.getByLabel('Заголовок').fill('First news');
  await page.getByLabel('Текст новости', { exact: true }).fill('News **body**.');
  await page.getByLabel('Опубликовать', { exact: true }).check();
  await page.getByRole('button', { name: 'Сохранить новость' }).click();
  await expect(page.getByRole('status')).toHaveText('Сохранено.');
  await page.goto('/news');
  await expect(page.getByRole('heading', { name: 'First news' })).toBeVisible();
});
