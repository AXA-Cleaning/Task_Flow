import type { Page, Request, Route } from '@playwright/test';

const ids = {
  organisation: '00000000-0000-4000-8000-000000000001',
  admin: '00000000-0000-4000-8000-000000000002',
  worker: '00000000-0000-4000-8000-000000000003',
  area: '00000000-0000-4000-8000-000000000004',
  subtask: '00000000-0000-4000-8000-000000000005',
  equipment: '00000000-0000-4000-8000-000000000006',
};

type MockProfile = {
  id: string;
  organisation_id: string;
  full_name: string;
  username: string;
  role: 'super_admin' | 'assigner' | 'end_user';
  is_active: boolean;
  must_reset_password: boolean;
  can_manage_users: boolean;
  recovery_email: string | null;
  job_position: 'employee' | 'manager';
  manager_id: string | null;
  phone: string | null;
  employee_id: string | null;
  department: string | null;
  timezone: string;
  deleted_at: string | null;
  password: string;
};

type MockTask = {
  id: string;
  organisation_id: string;
  reference: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  start_date: string;
  due_date: string;
  budget_limit: number | null;
  currency: string;
  assignee_id: string;
  assigner_id: string;
  assigned_hours: number | null;
  version: number;
  is_draft: boolean;
  customer_code: string;
  customer_name: string;
  apartment_number: string;
  apartment_block: string;
  customer_address: string;
  customer_phone: string;
};

type MockState = {
  profiles: MockProfile[];
  tasks: MockTask[];
  assignments: Array<Record<string, unknown>>;
  services: Array<Record<string, unknown>>;
  serviceLogs: Array<Record<string, unknown>>;
  equipment: Array<Record<string, unknown>>;
  photos: Array<Record<string, unknown>>;
  history: Array<Record<string, unknown>>;
  expenses: Array<Record<string, unknown>>;
  proofs: Array<Record<string, unknown>>;
  rpcCalls: string[];
  createdAccountPayloads: Array<Record<string, unknown>>;
  uploadedObjects: string[];
};

export function createMockState(): MockState {
  return {
    profiles: [
      {
        id: ids.admin, organisation_id: ids.organisation, full_name: 'QA Administrator',
        username: 'qa.admin', role: 'super_admin', is_active: true, must_reset_password: false,
        can_manage_users: true, recovery_email: 'qa.admin@example.test', job_position: 'manager',
        manager_id: null, phone: null, employee_id: 'QA-ADMIN', department: 'Testing',
        timezone: 'UTC', deleted_at: null, password: 'QAAdmin9!',
      },
      {
        id: ids.worker, organisation_id: ids.organisation, full_name: 'QA Worker',
        username: 'qa.worker', role: 'end_user', is_active: true, must_reset_password: false,
        can_manage_users: false, recovery_email: 'qa.worker@example.test', job_position: 'employee',
        manager_id: null, phone: null, employee_id: 'QA-WORKER', department: 'Testing',
        timezone: 'UTC', deleted_at: null, password: 'TempPass9!',
      },
    ],
    tasks: [], assignments: [], services: [], serviceLogs: [], equipment: [],
    photos: [], history: [], expenses: [], proofs: [], rpcCalls: [],
    createdAccountPayloads: [], uploadedObjects: [],
  };
}

function tokenFor(profile: MockProfile) {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const payload = {
    sub: profile.id,
    email: profile.recovery_email,
    role: 'authenticated',
    exp: Math.floor(Date.now() / 1000) + 3600,
  };
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.mock-signature`;
}

function profileForRequest(request: Request, state: MockState) {
  const token = request.headers()['authorization']?.replace(/^Bearer\s+/i, '');
  const payload = token?.split('.')[1];
  if (!payload) return undefined;
  try {
    const user = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { sub?: string };
    return state.profiles.find(profile => profile.id === user.sub);
  } catch {
    return undefined;
  }
}

async function reply(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    headers: {
      'access-control-allow-origin': 'http://127.0.0.1:5173',
      'access-control-allow-headers': 'apikey, authorization, x-client-info, content-type',
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'access-control-allow-credentials': 'true',
    },
    body: JSON.stringify(body),
  });
}

function userFor(profile: MockProfile) {
  return {
    id: profile.id,
    email: profile.recovery_email,
    aud: 'authenticated',
    role: 'authenticated',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: { username: profile.username, full_name: profile.full_name },
    created_at: '2026-01-01T00:00:00.000Z',
  };
}

function createTask(args: Record<string, unknown>, state: MockState): MockTask {
  const id = `00000000-0000-4000-8000-${String(state.tasks.length + 10).padStart(12, '0')}`;
  const assigneeIds = Array.isArray(args.assignee_ids) ? args.assignee_ids as string[] : [];
  const customer = (args.customer ?? {}) as Record<string, string>;
  const task: MockTask = {
    id, organisation_id: ids.organisation, reference: String(args.task_reference),
    title: String(args.task_title), description: String(args.task_description ?? ''),
    status: 'pending', priority: String(args.task_priority), start_date: String(args.task_start),
    due_date: String(args.task_due), budget_limit: args.task_budget == null ? null : Number(args.task_budget),
    currency: String(args.task_currency ?? 'EUR'), assignee_id: assigneeIds[0] ?? ids.admin,
    assigner_id: ids.admin, assigned_hours: args.task_assigned_hours == null ? null : Number(args.task_assigned_hours),
    version: 1, is_draft: args.task_is_draft === true, customer_code: customer.customer_code ?? '',
    customer_name: customer.customer_name ?? '', apartment_number: customer.apartment_number ?? '',
    apartment_block: customer.apartment_block ?? '', customer_address: customer.customer_address ?? '',
    customer_phone: customer.customer_phone ?? '',
  };
  state.tasks.push(task);
  state.assignments = assigneeIds.map(profileId => ({
    task_id: id, profile_id: profileId, assigned_hours: task.assigned_hours,
    worker_submitted_at: null,
    profiles: state.profiles.filter(profile => profile.id === profileId).map(profile => ({
      full_name: profile.full_name, username: profile.username, employee_id: profile.employee_id,
    })),
  }));
  const selections = Array.isArray(args.service_selections) ? args.service_selections as Array<Record<string, unknown>> : [];
  state.services = selections.map((selection, index) => ({
    id: `selection-${index + 1}`, task_id: id, assigned_hours: selection.assigned_hours ?? null,
    cleaning_areas: { name: 'Kitchen' }, cleaning_subtasks: { name: 'Surface wipe' },
  }));
  const items = Array.isArray(args.equipment_items) ? args.equipment_items as Array<Record<string, unknown>> : [];
  state.equipment = items.map(item => ({
    equipment_id: String(item.equipment_id), quantity: Number(item.quantity), returned_quantity: null,
    cleaning_equipment: { name: 'Mop' },
  }));
  state.serviceLogs = [];
  state.photos = [];
  state.history = [];
  state.expenses = [];
  state.proofs = [];
  return task;
}

async function handleRpc(route: Route, name: string, args: Record<string, unknown>, state: MockState, actor?: MockProfile) {
  state.rpcCalls.push(name);
  if (name === 'get_dashboard_metrics') {
    await reply(route, {
      total_tasks: state.tasks.length, pending_tasks: 0, in_progress_tasks: 0, on_hold_tasks: 0,
      overdue_tasks: 0, submitted_tasks: 0, verified_tasks: 0, over_budget_tasks: 0,
    });
  } else if (name === 'complete_password_reset') {
    if (actor) actor.must_reset_password = false;
    await reply(route, null);
  } else if (name === 'create_cleaning_task') {
    await reply(route, createTask(args, state));
  } else if (name === 'finalize_cleaning_task') {
    const task = state.tasks.find(item => item.id === args.target_task);
    if (!task) return reply(route, { message: 'Task not found' }, 404);
    task.is_draft = false;
    task.status = 'pending';
    task.assignee_id = (args.assignee_ids as string[])[0];
    task.version += 1;
    state.assignments = (args.assignee_ids as string[]).map(profileId => ({
      task_id: task.id, profile_id: profileId, assigned_hours: task.assigned_hours,
      worker_submitted_at: null,
      profiles: state.profiles.filter(profile => profile.id === profileId).map(profile => ({
        full_name: profile.full_name, username: profile.username, employee_id: profile.employee_id,
      })),
    }));
    await reply(route, task);
  } else if (name === 'save_task_service_progress') {
    const previous = state.serviceLogs.findIndex(item =>
      item.selection_id === args.target_selection && item.profile_id === actor?.id,
    );
    const log = {
      task_id: args.target_task, selection_id: args.target_selection, profile_id: actor?.id,
      actual_hours: args.actual, worker_comment: args.worker_comment_text,
      is_completed: args.completed,
      profiles: actor ? { full_name: actor.full_name, employee_id: actor.employee_id } : null,
    };
    if (previous < 0) state.serviceLogs.push(log);
    else state.serviceLogs[previous] = log;
    await reply(route, null);
  } else if (name === 'save_task_equipment_return') {
    const item = state.equipment.find(value => value.equipment_id === args.target_equipment);
    if (item) item.returned_quantity = args.returned;
    await reply(route, null);
  } else if (name === 'register_task_photo') {
    state.photos.push({
      id: `photo-${state.photos.length + 1}`, task_id: args.photo_task_id,
      photo_type: args.photo_type, object_path: args.photo_path,
      original_name: args.photo_name, uploaded_by: actor?.id,
    });
    await reply(route, null);
  } else if (name === 'save_expense_line') {
    const line = {
      id: `expense-${state.expenses.length + 1}`, task_id: args.line_task_id,
      category: args.line_category, description: args.line_description,
      quantity: args.line_quantity, unit_amount: args.line_unit_amount,
      line_total: Number(args.line_quantity) * Number(args.line_unit_amount), expense_date: args.line_date,
    };
    state.expenses.push(line);
    await reply(route, line);
  } else if (name === 'register_expense_proof') {
    state.proofs.push({
      id: `proof-${state.proofs.length + 1}`, task_id: args.proof_task_id,
      expense_line_id: args.proof_expense_id, object_path: args.proof_path,
      original_name: args.proof_name, mime_type: args.proof_mime, size_bytes: args.proof_size,
    });
    await reply(route, null);
  } else if (name === 'submit_task_work') {
    const task = state.tasks.find(item => item.id === args.target_task);
    const assignment = state.assignments.find(item => item.profile_id === actor?.id);
    if (assignment) assignment.worker_submitted_at = new Date().toISOString();
    if (task && state.assignments.every(item => Boolean(item.worker_submitted_at))) {
      task.status = 'submitted';
      task.version += 1;
    }
    await reply(route, task ?? null);
  } else if (name === 'transition_task') {
    const task = state.tasks.find(item => item.id === args.target_task);
    if (!task) return reply(route, { message: 'Task not found' }, 404);
    const previous = task.status;
    task.status = String(args.next_status);
    task.version += 1;
    state.history.push({
      id: `history-${state.history.length + 1}`, from_status: previous,
      to_status: task.status, comment: args.reason, created_at: new Date().toISOString(), actor_id: actor?.id,
    });
    await reply(route, task);
  } else {
    await reply(route, { message: `Unhandled mock RPC: ${name}` }, 501);
  }
}

export async function installMockSupabase(page: Page, state: MockState) {
  await page.route(/https:\/\/[^/]+\.supabase\.co\/.*/, async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'test.supabase.co') {
      await route.abort();
      return;
    }
    const request = route.request();
    const method = request.method();
    const pathname = url.pathname;
    const actor = profileForRequest(request, state);

    if (method === 'OPTIONS') {
      await route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': 'http://127.0.0.1:5173',
          'access-control-allow-headers': 'apikey, authorization, x-client-info, content-type',
          'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
          'access-control-allow-credentials': 'true',
        },
      });
      return;
    }
    if (pathname === '/functions/v1/username-login') {
      const body = request.postDataJSON() as { identifier?: string; password?: string };
      const profile = state.profiles.find(item =>
        [item.username, item.recovery_email].some(value => value?.toLowerCase() === body.identifier?.toLowerCase()),
      );
      if (!profile || profile.password !== body.password) return reply(route, { error: 'Invalid credentials' }, 401);
      return reply(route, { access_token: tokenFor(profile), refresh_token: `refresh-${profile.id}` });
    }
    if (pathname === '/auth/v1/user') {
      if (!actor) return reply(route, { message: 'Unauthorized' }, 401);
      if (method === 'PUT') {
        const body = request.postDataJSON() as { password?: string };
        if (body.password) actor.password = body.password;
      }
      return reply(route, userFor(actor));
    }
    if (pathname.startsWith('/auth/v1/logout')) return route.fulfill({ status: 204 });

    if (pathname === '/functions/v1/admin-user-upsert') {
      const body = request.postDataJSON() as Record<string, unknown>;
      if (body.role === 'super_admin') return reply(route, { error: 'Super Admin accounts cannot be created here' }, 400);
      const id = `00000000-0000-4000-8000-${String(state.profiles.length + 100).padStart(12, '0')}`;
      const created: MockProfile = {
        id, organisation_id: ids.organisation, full_name: String(body.full_name),
        username: String(body.username).toLowerCase(),
        role: body.role === 'assigner' ? 'assigner' : 'end_user',
        is_active: true, must_reset_password: true, can_manage_users: false,
        recovery_email: typeof body.email === 'string' && body.email
          ? body.email : `${String(body.username)}@example.test`,
        job_position: body.job_position === 'manager' ? 'manager' : 'employee',
        manager_id: null, phone: null, employee_id: String(body.employee_id),
        department: typeof body.department === 'string' ? body.department : null,
        timezone: 'UTC', deleted_at: null, password: 'TempPass9!',
      };
      state.profiles.push(created);
      state.createdAccountPayloads.push(body);
      return reply(route, { id, username: created.username, temporary_password: created.password }, 201);
    }
    if (pathname.startsWith('/rest/v1/rpc/')) {
      const name = pathname.split('/').pop() ?? '';
      return handleRpc(route, name, (request.postDataJSON() ?? {}) as Record<string, unknown>, state, actor);
    }
    if (pathname.startsWith('/storage/v1/object/')) {
      if (pathname.includes('/sign/')) {
        return reply(route, { signedURL: 'http://127.0.0.1:5173/mock-proof.png', path: 'mock-proof', token: 'mock' });
      }
      const objectPath = decodeURIComponent(pathname.split('/task-proofs/')[1] ?? '');
      state.uploadedObjects.push(objectPath);
      return reply(route, { Key: `task-proofs/${objectPath}` });
    }
    if (pathname.startsWith('/rest/v1/')) {
      const table = pathname.slice('/rest/v1/'.length);
      const accept = request.headers()['accept'] ?? '';
      if (method === 'HEAD') {
        return route.fulfill({
          status: 200,
          headers: { 'access-control-allow-origin': 'http://127.0.0.1:5173', 'content-range': '*/0' },
        });
      }
      if (table === 'profiles') {
        const idFilter = url.searchParams.get('id');
        const roleFilter = url.searchParams.get('role');
        const rows = state.profiles.filter(profile =>
          (!idFilter || idFilter === `eq.${profile.id}`)
          && (!roleFilter || roleFilter === `eq.${profile.role}`),
        );
        return reply(route, accept.includes('vnd.pgrst.object') ? rows[0] ?? null : rows);
      }
      if (table === 'tasks') {
        const idFilter = url.searchParams.get('id');
        const rows = state.tasks.filter(task => !idFilter || idFilter === `eq.${task.id}`);
        return reply(route, accept.includes('vnd.pgrst.object') ? rows[0] ?? null : rows);
      }
      const tableData: Record<string, unknown[]> = {
        task_assignments: state.assignments,
        task_service_selections: state.services,
        task_service_logs: state.serviceLogs,
        task_equipment: state.equipment,
        task_photos: state.photos,
        task_status_history: state.history,
        expense_lines: state.expenses,
        expense_proofs: state.proofs,
        cleaning_areas: [{ id: ids.area, name: 'Kitchen', sort_order: 1, is_active: true }],
        cleaning_subtasks: [{ id: ids.subtask, area_id: ids.area, name: 'Surface wipe', sort_order: 1, is_active: true }],
        cleaning_equipment: [{ id: ids.equipment, name: 'Mop', is_active: true }],
      };
      return reply(route, tableData[table] ?? []);
    }
    return reply(route, { message: `Unhandled mock endpoint: ${pathname}` }, 501);
  });
}

export const mockIds = ids;
