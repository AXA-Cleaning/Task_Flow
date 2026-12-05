import { describe, expect, it } from 'vitest';
import { canManageSuperAdminAccount } from './authorization';

describe('Super Admin account authorization', () => {
  it('blocks non-owners from modifying, resetting, or promoting Super Admin accounts', () => {
    expect(canManageSuperAdminAccount(false, 'super_admin')).toBe(false);
    expect(canManageSuperAdminAccount(false, 'end_user', 'super_admin')).toBe(false);
    expect(canManageSuperAdminAccount(false, null, 'super_admin')).toBe(false);
  });

  it('allows ordinary account management for non-owners', () => {
    expect(canManageSuperAdminAccount(false, 'end_user', 'end_user')).toBe(true);
    expect(canManageSuperAdminAccount(false, 'assigner', 'end_user')).toBe(true);
  });

  it('allows designated owners to manage Super Admin accounts', () => {
    expect(canManageSuperAdminAccount(true, 'super_admin')).toBe(true);
    expect(canManageSuperAdminAccount(true, 'end_user', 'super_admin')).toBe(true);
    expect(canManageSuperAdminAccount(true, null, 'super_admin')).toBe(true);
  });
});
