export const PREDEFINED_CATEGORIES = [
  'Food & Drinks',
  'Transport',
  'Accommodation',
  'Activities & Tours',
  'Shopping',
  'Groceries',
  'Utilities',
  'Entertainment',
  'Others',
] as const;

export const isPredefinedCategory = (category: string) => (PREDEFINED_CATEGORIES as readonly string[]).includes(category);
