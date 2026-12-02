import { describe, expect, it } from 'vitest';
import { routes } from './routes';

describe('routes', () => {
  it('builds group page URLs', () => {
    expect(routes.group('g1')).toBe('/groups/g1');
    expect(routes.reports('g1')).toBe('/groups/g1/reports');
    expect(routes.newExpense('g1')).toBe('/groups/g1/expenses/new');
  });

  it('adds the optional query parts, encoded', () => {
    expect(routes.cash('g1')).toBe('/groups/g1/cash');
    expect(routes.cash('g1', 'THB')).toBe('/groups/g1/cash?add=THB');
    expect(routes.newExpense('g1', '2026-11-08')).toBe('/groups/g1/expenses/new?date=2026-11-08');
    expect(routes.editExpense('g1', 'e1')).toBe('/groups/g1/expenses/e1/edit');
    expect(routes.editExpense('g1', 'e1', routes.cash('g1'))).toBe('/groups/g1/expenses/e1/edit?from=%2Fgroups%2Fg1%2Fcash');
  });
});
