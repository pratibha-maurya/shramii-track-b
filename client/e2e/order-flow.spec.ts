import { expect, test, type Page } from '@playwright/test';

async function logInAsCustomer(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('customer@shramii.test');
  await page.getByLabel('Password').fill('Customer@123');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/$/); // customers land on the restaurant list
}

test('customer logs in, orders from a restaurant and pays in test mode', async ({ page }) => {
  await logInAsCustomer(page);
  // The dev server's database is reused between runs: start from an empty cart so "Add" never meets
  // the "start a new cart?" question left over from an earlier run.
  await page.request.delete('/api/cart');

  // Open restaurants are listed first; the demo data has one open at every hour except 3–7 am IST.
  const openRestaurant = page.locator('a[href^="/restaurants/"]').filter({ hasNotText: 'Closed now' }).first();
  await openRestaurant.click();
  await page.getByRole('button', { name: /^Add / }).first().click();
  await page.getByRole('link', { name: /View cart/ }).click();

  // The demo customer has a saved "Home" address, chosen by default; the server works out the bill.
  await expect(page.getByRole('radio', { name: /Home/ })).toBeChecked();
  await page.getByRole('button', { name: /^Place order · ₹/ }).click();

  await expect(page).toHaveURL(/\/customer\/orders\//);
  await page.getByRole('button', { name: /^Pay / }).click();
  await page.getByRole('button', { name: 'Pay now' }).click();
  await expect(page.getByText('Paid. Live tracking starts once a delivery agent is assigned.')).toBeVisible();
});

test('a customer who opens the admin URL is sent back to the restaurant list', async ({ page }) => {
  await logInAsCustomer(page);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/$/);
});
