import { expect, test } from '@playwright/test';

test('customer logs in, places an order and pays in test mode', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('customer@shramii.test');
  await page.getByLabel('Password').fill('Customer@123');
  await page.getByRole('button', { name: 'Log in' }).click();

  await expect(page).toHaveURL(/\/customer$/);

  const item = `E2E parcel ${Date.now()}`;
  await page.getByLabel('Item').fill(item);
  await page.getByLabel('Delivery address').fill('221 Marine Drive, Mumbai');
  await page.getByLabel('Amount (₹)').fill('149');
  await page.getByRole('button', { name: 'Place order' }).click();

  const row = page.getByRole('listitem').filter({ hasText: item });
  await expect(row).toContainText('CREATED');

  await row.getByRole('button', { name: /Pay/ }).click();
  await row.getByRole('button', { name: 'Pay now' }).click();
  await expect(row).toContainText('PAID');
});

test('a customer who opens the admin URL is sent back to their own dashboard', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill('customer@shramii.test');
  await page.getByLabel('Password').fill('Customer@123');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/customer$/);

  await page.goto('/admin');
  await expect(page).toHaveURL(/\/customer$/);
});
