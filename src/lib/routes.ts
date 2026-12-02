/** URLs of the group pages, in one place — so a typo can't send someone to a missing page. */
export const routes = {
  newGroup: '/groups/new',
  joinGroup: '/groups/join',
  group: (groupId: string) => `/groups/${groupId}`,
  settings: (groupId: string) => `/groups/${groupId}/settings`,
  reports: (groupId: string) => `/groups/${groupId}/reports`,
  /** `add`: open "Add cash" for this currency (e.g. from a rate-pending expense). */
  cash: (groupId: string, add?: string) => `/groups/${groupId}/cash${add ? `?add=${encodeURIComponent(add)}` : ''}`,
  /** `date` (yyyy-MM-dd): start the form on that day, e.g. from a day's + in the list. */
  newExpense: (groupId: string, date?: string) => `/groups/${groupId}/expenses/new${date ? `?date=${encodeURIComponent(date)}` : ''}`,
  /** `from`: the page to return to after saving or going back (must be inside the group). */
  editExpense: (groupId: string, expenseId: string, from?: string) =>
    `/groups/${groupId}/expenses/${expenseId}/edit${from ? `?from=${encodeURIComponent(from)}` : ''}`,
};
