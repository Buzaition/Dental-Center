import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const signIn = 'تسجيل الدخول';
const account = 'حساب الموظف';

async function submit(page: Page, username: string, password: string) {
  await page.getByLabel('اسم المستخدم').fill(username);
  await page.getByLabel('كلمة المرور').fill(password);
  await page.getByRole('button', { name: signIn, exact: true }).click();
}

test('Arabic RTL sign-in supports keyboard, invalid input feedback, persistence and logout', async ({ page }, testInfo) => {
  await page.goto('/login');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: signIn })).toBeVisible();
  await expect(page.getByLabel('اسم المستخدم')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('اسم المستخدم')).toBeFocused();
  await expect(page.getByLabel('اسم المستخدم')).toHaveCSS('outline-style', 'solid');
  await page.screenshot({ path: testInfo.outputPath('login-desktop-focus.png') });
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('كلمة المرور')).toBeFocused();

  await submit(page, 'reception', 'wrong-password');
  await expect(page.getByRole('alert')).toHaveText('اسم المستخدم أو كلمة المرور غير صحيحة.');
  await page.getByLabel('كلمة المرور').fill(process.env.DENTAL_TEST_RECEPTION_PASSWORD!);
  await page.getByLabel('كلمة المرور').press('Enter');
  await expect(page.getByRole('heading', { name: account })).toBeFocused();
  await expect(page.getByText('موظف الاستقبال')).toBeVisible();

  await page.reload();
  await expect(page.getByText('موظف الاستقبال')).toBeVisible();
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page.getByRole('heading', { name: signIn })).toBeFocused();
  expect((await page.request.get('/api/auth/me')).status()).toBe(401);
});

test('320 CSS pixel touch layout supports the admin session', async ({ browser, baseURL }, testInfo) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: signIn })).toBeVisible();
    await expect(page.getByLabel('اسم المستخدم')).toBeVisible();
    await expect(page.getByText('نسخة تجريبية لمركز الأسنان. استخدم بيانات وهمية فقط.')).toBeVisible();
    expect(await page.locator('body').evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
    await page.screenshot({ path: testInfo.outputPath('login-mobile.png') });
    await page.getByLabel('اسم المستخدم').fill('admin');
    await page.getByLabel('كلمة المرور').fill(process.env.DENTAL_TEST_ADMIN_PASSWORD!);
    await page.getByRole('button', { name: signIn, exact: true }).tap();
    await expect(page.getByText('مسؤول النظام')).toBeVisible();
    await page.getByRole('button', { name: 'تسجيل الخروج' }).tap();
    await expect(page.getByRole('heading', { name: signIn })).toBeVisible();
  } finally {
    await context.close();
  }
});
