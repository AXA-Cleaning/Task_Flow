import { expect, test, type Page } from '@playwright/test';
import { createMockState, installMockSupabase, mockIds } from './mock-supabase';

async function signIn(page: Page, username: string, password: string) {
  await page.goto('/');
  await page.getByLabel('Username or email').fill(username);
  await page.getByRole('textbox', { name: 'Password' }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
}

async function fillTaskAssignment(page: Page, reference: string, title: string, withWorker: boolean) {
  const today = new Date().toISOString().slice(0, 10);
  await page.locator('input[name="reference"]').fill(reference);
  await page.locator('input[name="title"]').fill(title);
  await page.locator('input[name="dueDate"]').fill(today);
  if (withWorker) await page.getByLabel('QA Worker').check();
}

test('super admin creates an account and the new worker completes the required password reset', async ({ page, browser }) => {
  const state = createMockState();
  await installMockSupabase(page, state);
  await signIn(page, 'qa.admin', 'QAAdmin9!');
  await page.goto('/app/people');
  await page.getByRole('button', { name: 'Add user' }).click();
  await page.locator('input[name="full_name"]').fill('New QA Worker');
  await page.locator('input[name="username"]').fill('new.qa.worker');
  await page.locator('input[name="email"]').fill('new.qa.worker@example.test');
  await page.locator('input[name="employee_id"]').fill('QA-NEW-01');
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('heading', { name: 'Temporary password ready' })).toBeVisible();
  await expect(page.getByText('Account created. Share the temporary password with the user through a secure channel.')).toBeVisible();
  await expect(page.locator('.temporary-credentials code')).toHaveText('TempPass9!');
  expect(state.createdAccountPayloads).toHaveLength(1);
  expect(state.createdAccountPayloads[0]).toMatchObject({
    full_name: 'New QA Worker',
    username: 'new.qa.worker',
    role: 'end_user',
    employee_id: 'QA-NEW-01',
  });

  const workerPage = await browser.newPage();
  await installMockSupabase(workerPage, state);
  await workerPage.goto('/');
  await workerPage.getByLabel('Username or email').fill('new.qa.worker');
  await workerPage.getByRole('textbox', { name: 'Password' }).fill('TempPass9!');
  await workerPage.getByRole('button', { name: 'Sign in' }).click();
  await expect(workerPage.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  await workerPage.getByLabel('New password').fill('CleanWorker9!');
  await workerPage.getByLabel('Confirm password').fill('CleanWorker9!');
  await workerPage.getByRole('button', { name: 'Save changes' }).click();
  await expect(workerPage.getByRole('button', { name: 'Sign out' })).toBeVisible();
  expect(state.rpcCalls).toContain('complete_password_reset');
  expect(state.profiles.find(profile => profile.username === 'new.qa.worker')?.must_reset_password).toBe(false);
});

test('worker records expenses, service progress, equipment return and completion photo for admin review', async ({ page, browser }) => {
  const state = createMockState();
  await installMockSupabase(page, state);
  await signIn(page, 'qa.admin', 'QAAdmin9!');
  await page.goto('/app/tasks/new');
  await fillTaskAssignment(page, 'QA-TASK-01', 'Kitchen cleaning', true);
  await page.getByRole('tab', { name: /Customer details/ }).click();
  await page.getByLabel('Customer code').fill('AXA-QA-001');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Surface wipe').check();
  await page.getByLabel('Mop').check();
  await page.getByRole('button', { name: 'Assign task' }).click();

  const task = state.tasks[0];
  expect(task).toMatchObject({ reference: 'QA-TASK-01', customer_code: 'AXA-QA-001', is_draft: false });
  expect(state.rpcCalls).toContain('create_cleaning_task');

  const workerPage = await browser.newPage();
  await installMockSupabase(workerPage, state);
  await signIn(workerPage, 'qa.worker', 'TempPass9!');
  await expect(workerPage.locator('.profile-copy')).toContainText('QA Worker');
  await expect(workerPage.locator('.profile-copy')).toContainText('User');
  await workerPage.goto(`/app/tasks/${task.id}`);
  await expect(workerPage.getByRole('heading', { name: 'Kitchen cleaning' })).toBeVisible();
  await workerPage.getByRole('button', { name: 'In progress', exact: true }).click();
  await expect.poll(() => state.tasks[0].status).toBe('in_progress');

  await workerPage.getByRole('button', { name: 'Add expense' }).click();
  const expenseForm = workerPage.locator('.expense-form');
  await expenseForm.getByLabel('Category').fill('Supplies');
  await expenseForm.getByLabel('Description').fill('Cleaning supplies');
  await expenseForm.getByLabel('Unit amount').fill('12.50');
  await expenseForm.locator('input[type="file"]').setInputFiles({
    name: 'receipt.png',
    mimeType: 'image/png',
    buffer: Buffer.from('mock receipt'),
  });
  await expenseForm.getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(() => state.expenses).toHaveLength(1);
  await expect.poll(() => state.proofs).toHaveLength(1);

  await workerPage.getByLabel('Actual hours').fill('1.5');
  await workerPage.getByLabel('Completed').check();
  await workerPage.locator('.service-progress-row').getByRole('button', { name: 'Save changes' }).click();
  await expect.poll(() => state.serviceLogs).toHaveLength(1);
  await workerPage.getByLabel('Returned', { exact: true }).fill('1');
  await workerPage.getByRole('button', { name: 'Confirm return' }).click();
  await expect.poll(() => state.equipment[0]?.returned_quantity).toBe(1);

  await workerPage.getByRole('button', { name: 'Add completion photos' }).click();
  await workerPage.locator('.photo-file-picker input[type="file"]').last().setInputFiles({
    name: 'completed.png',
    mimeType: 'image/png',
    buffer: Buffer.from('mock completion photo'),
  });
  await workerPage.getByRole('button', { name: 'Upload photos' }).click();
  await expect.poll(() => state.photos).toHaveLength(1);
  workerPage.on('dialog', dialog => dialog.accept());
  await workerPage.getByRole('button', { name: 'Submit for review' }).click();
  await expect.poll(() => state.tasks[0].status).toBe('submitted');

  const reviewPage = await browser.newPage();
  await installMockSupabase(reviewPage, state);
  await signIn(reviewPage, 'qa.admin', 'QAAdmin9!');
  await reviewPage.goto('/app/reviews');
  await expect(reviewPage.getByRole('heading', { name: 'Review queue' })).toBeVisible();
  await reviewPage.goto(`/app/tasks/${task.id}`);
  await expect(reviewPage.getByRole('button', { name: 'Verify task' })).toBeVisible();
  await reviewPage.getByRole('button', { name: 'Verify task' }).click();
  await expect.poll(() => state.tasks[0].status).toBe('verified');
  await expect(reviewPage.getByText('Verified', { exact: true }).first()).toBeVisible();

  expect(state.rpcCalls).toEqual(expect.arrayContaining([
    'create_cleaning_task',
    'save_expense_line',
    'register_expense_proof',
    'save_task_service_progress',
    'save_task_equipment_return',
    'register_task_photo',
    'submit_task_work',
    'transition_task',
  ]));
  expect(state.uploadedObjects).toHaveLength(2);
});

test('admin can save a full-customer draft and finalize it to an assigned worker', async ({ page }) => {
  const state = createMockState();
  await installMockSupabase(page, state);
  await signIn(page, 'qa.admin', 'QAAdmin9!');
  await page.goto('/app/tasks/new');
  await fillTaskAssignment(page, 'QA-DRAFT-01', 'Draft apartment clean', false);
  await page.getByRole('tab', { name: /Customer details/ }).click();
  await page.getByRole('button', { name: 'Enter full details' }).click();
  await page.getByLabel('Customer name').fill('Test Customer');
  await page.getByLabel('Apartment number').fill('12');
  await page.getByLabel('Block').fill('B');
  await page.getByLabel('Customer phone').fill('+40123456789');
  await page.getByLabel('Address').fill('12 Test Street, Bucharest');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Surface wipe').check();
  await page.getByRole('button', { name: 'Save draft' }).click();

  const draft = state.tasks[0];
  expect(draft).toMatchObject({
    reference: 'QA-DRAFT-01',
    customer_name: 'Test Customer',
    apartment_number: '12',
    apartment_block: 'B',
    is_draft: true,
  });
  await expect(page.getByRole('heading', { name: 'Draft apartment clean' })).toBeVisible();
  await expect(page.getByText('Finalize assignment')).toBeVisible();
  await page.getByLabel('QA Worker').check();
  await page.getByRole('button', { name: 'Finalize and assign' }).click();
  await expect.poll(() => state.tasks[0].is_draft).toBe(false);
  expect(state.assignments).toHaveLength(1);
  expect(state.assignments[0].profile_id).toBe(mockIds.worker);
  await expect(page.getByText('Pending', { exact: true }).first()).toBeVisible();
  expect(state.rpcCalls).toEqual(expect.arrayContaining(['create_cleaning_task', 'finalize_cleaning_task']));
});
