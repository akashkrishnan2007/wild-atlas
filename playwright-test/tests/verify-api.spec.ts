import { test, expect } from '@playwright/test';

test('places API returns seeded places', async ({ request }) => {
  const response = await request.get('http://localhost:3000/api/places');
  console.log('Status:', response.status());
  const body = await response.json();
  console.log('Count:', body.count);
  console.log('First place:', body.places?.[0]?.slug ?? 'none');
  expect(response.status()).toBe(200);
});

test('towns API returns towns', async ({ request }) => {
  const response = await request.get('http://localhost:3000/api/towns');
  console.log('Status:', response.status());
  const body = await response.json();
  console.log('Town count:', body.towns?.length ?? 0);
  expect(response.status()).toBe(200);
});
