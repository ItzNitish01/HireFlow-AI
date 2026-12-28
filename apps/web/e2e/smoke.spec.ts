import { expect, test } from '@playwright/test';

test.describe('HireFlow AI Smoke Flows', () => {
  test('landing page renders hero and navigation', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Find the Right Talent');
    await expect(page.getByRole('link', { name: /Try AI Match Sandbox/i })).toBeVisible();
  });

  test('login page renders 1-click portfolio demo buttons', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('button', { name: 'Candidate' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Recruiter' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Admin' })).toBeVisible();
  });

  test('public jobs page renders semantic search toggle', async ({ page }) => {
    await page.goto('/jobs');
    await expect(page.getByText(/AI Semantic Search/i)).toBeVisible();
  });
});
