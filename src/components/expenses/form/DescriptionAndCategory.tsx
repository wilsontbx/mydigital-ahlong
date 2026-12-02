'use client';

import { useState } from 'react';
import CategoryIcon from '@/components/ui/CategoryIcon';
import ScrollRow from '@/components/ui/ScrollRow';
import { isPredefinedCategory, PREDEFINED_CATEGORIES } from '@/lib/utils/categories';
import { labelCls } from './styles';

interface Props {
  description: string;
  onDescriptionChange: (value: string) => void;
  placeholder: string;
  category: string;
  /** True once someone picked a category themselves (no more guessing from the description). */
  categoryTouched: boolean;
  customCategory: boolean;
  onPickCategory: (category: string) => void;
  onCustom: () => void;
  onCustomChange: (category: string) => void;
}

/**
 * "What was it for?" The category is guessed from the description and shown as the icon in the
 * field; tap the icon (or the category name) to pick another.
 */
export default function DescriptionAndCategory(p: Props) {
  const [picking, setPicking] = useState(p.customCategory);
  const categoryName = p.category || 'Custom';

  return (
    <div>
      <label htmlFor="expense-description" className={labelCls}>What was it for?</label>
      <div className="relative">
        <button
          type="button"
          onClick={() => setPicking(!picking)}
          aria-expanded={picking}
          aria-controls="expense-category-picker"
          aria-label={`Category: ${categoryName}. Change category`}
          className="absolute left-1.5 top-1/2 -translate-y-1/2 rounded-lg focus-ring"
        >
          <CategoryIcon category={p.category} size="sm" />
        </button>
        <input
          id="expense-description"
          value={p.description}
          onChange={(e) => p.onDescriptionChange(e.target.value)}
          placeholder={p.placeholder}
          maxLength={80}
          required
          className="field !pl-12"
        />
      </div>

      {/* Before anything's typed the category is only a default — the icon in the field still opens the picker */}
      {(p.description.trim() || p.categoryTouched || picking) && (
        <button
          type="button"
          onClick={() => setPicking(!picking)}
          aria-expanded={picking}
          aria-controls="expense-category-picker"
          className="mt-1.5 text-xs text-fg-muted hover:text-fg"
        >
          {categoryName}
          {!p.categoryTouched && p.description.trim() ? ' · picked for you' : ''}
          <span className="ml-1 font-semibold text-accent">{picking ? 'Done' : 'Change'}</span>
        </button>
      )}

      {picking && (
        <div id="expense-category-picker" className="mt-2">
          <ScrollRow className="gap-2">
            {PREDEFINED_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={!p.customCategory && p.category === cat}
                onClick={() => { p.onPickCategory(cat); setPicking(false); }}
                className="chip !py-1.5 !pl-1.5 !text-sm focus-ring"
              >
                <CategoryIcon category={cat} size="sm" />
                {cat}
              </button>
            ))}
            <button type="button" aria-pressed={p.customCategory} onClick={p.onCustom} className="chip !text-sm focus-ring">
              + Custom
            </button>
          </ScrollRow>
          {p.customCategory && (
            <input
              type="text"
              value={isPredefinedCategory(p.category) ? '' : p.category}
              onChange={(e) => p.onCustomChange(e.target.value)}
              placeholder="e.g. Gifts, Laundry"
              aria-label="Custom category"
              maxLength={30}
              className="field mt-2 text-sm"
              autoFocus
            />
          )}
        </div>
      )}
    </div>
  );
}
