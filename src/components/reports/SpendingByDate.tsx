'use client';

import { useState } from 'react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { format, eachDayOfInterval, parseISO } from 'date-fns';
import { formatCurrency } from '@/lib/utils/currency';
import { axisTick, compactNumber, gridProps, tooltipStyle, tooltipLabelStyle, tooltipItemStyle, tooltipCursor } from './chartTheme';
import type { Expense, GroupMember } from '@/lib/types';
import { baseAmountOf } from '@/lib/utils/expenseMath';
import { personColor } from '@/lib/utils/colors';

interface Props {
  expenses: Expense[];
  currency: string;
  startDate?: string;
  endDate?: string;
  members?: Record<string, GroupMember>;
  memberIds?: string[];
  /** Draw a line per person. Off = total bars only. */
  showPeople?: boolean;
}


type Row = { date: string; label: string; total: number } & Record<string, number | string>;

const round2 = (n: number) => Math.round(n * 100) / 100;

export default function SpendingByDate({ expenses, currency, startDate, endDate, members = {}, memberIds, showPeople = true }: Props) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());

  // Daily group total, plus each person's share (from expense splits) per day.
  const dailyTotals: Record<string, number> = {};
  const dailyByPerson: Record<string, Record<string, number>> = {};
  let undatedTotal = 0;
  const undatedByPerson: Record<string, number> = {};
  const peopleSeen = new Set<string>();

  expenses.forEach((e) => {
    const expDates = e.dates;
    const amt = baseAmountOf(e);
    const splits = e.base?.shares || {};
    Object.keys(splits).forEach((uid) => peopleSeen.add(uid));

    if (expDates.length === 0) {
      undatedTotal += amt;
      for (const [uid, share] of Object.entries(splits)) {
        undatedByPerson[uid] = (undatedByPerson[uid] || 0) + share;
      }
      return;
    }
    const days = expDates.length;
    expDates.forEach((key) => {
      dailyTotals[key] = (dailyTotals[key] || 0) + amt / days;
      if (!dailyByPerson[key]) dailyByPerson[key] = {};
      for (const [uid, share] of Object.entries(splits)) {
        dailyByPerson[key][uid] = (dailyByPerson[key][uid] || 0) + share / days;
      }
    });
  });

  // Stable person order: group member order first, then anyone else seen in splits.
  const people = showPeople
    ? [
        ...(memberIds || []).filter((id) => peopleSeen.has(id)),
        ...[...peopleSeen].filter((id) => !memberIds?.includes(id)),
      ]
    : [];
  // Same colour per person as their avatar and the other charts
  const colorOf = (uid: string) => personColor(uid, memberIds);
  const nameOf = (uid: string) => members[uid]?.displayName || 'Unknown';

  const buildRow = (key: string, spread: number, spreadByPerson: Record<string, number>): Row => {
    const row: Row = {
      date: key,
      label: format(parseISO(key), 'd MMM'),
      total: round2((dailyTotals[key] || 0) + spread),
    };
    people.forEach((uid) => {
      row[uid] = round2((dailyByPerson[key]?.[uid] || 0) + (spreadByPerson[uid] || 0));
    });
    return row;
  };

  let data: Row[];

  if (startDate && endDate) {
    const allDays = eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) });
    // Undated (e.g. pre-paid) spending is spread evenly over the trip, same as before.
    const n = allDays.length;
    const spread = undatedTotal > 0 ? undatedTotal / n : 0;
    const spreadByPerson = Object.fromEntries(
      Object.entries(undatedByPerson).map(([uid, v]) => [uid, v / n])
    );
    data = allDays.map((day) => buildRow(format(day, 'yyyy-MM-dd'), spread, spreadByPerson));
  } else {
    data = Object.keys(dailyTotals).sort().map((key) => buildRow(key, 0, {}));
  }

  if (data.length === 0) return null;

  const toggle = (key: string) =>
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="surface p-4 sm:p-5 min-w-0 overflow-hidden">
      <h3 className="text-sm font-semibold text-fg mb-3">Spending per day</h3>
      {showPeople && (
      <>
      {/* Legend: bars are the group, lines each person's share — tap one to hide it */}
      <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Show or hide on the chart">
        {[{ key: 'total', name: 'Everyone', color: 'var(--accent-line)' }, ...people.map((uid) => ({ key: uid, name: nameOf(uid), color: colorOf(uid) }))].map((s) => {
          const off = hidden.has(s.key);
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => toggle(s.key)}
              aria-pressed={!off}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] border transition-opacity ${
                off ? 'opacity-40' : ''
              } border-line text-fg-2 focus-ring`}
            >
              <span
                className={s.key === 'total' ? 'w-2.5 h-2.5 rounded-sm' : 'w-3 h-0.5 rounded-full'}
                style={{ backgroundColor: s.color }}
              />
              {s.name}
            </button>
          );
        })}
      </div>
      </>
      )}

      <div className="text-fg-muted">
      <ResponsiveContainer width="100%" height={240}>
        <ComposedChart data={data} margin={{ left: 0, right: 5, top: 5, bottom: 0 }}>
          <CartesianGrid {...gridProps} vertical={false} />
          <XAxis
            dataKey="label"
            fontSize={9}
            angle={-45}
            textAnchor="end"
            height={50}
            interval={data.length > 14 ? Math.floor(data.length / 7) : 0}
            tickLine={false}
            axisLine={false}
            tick={axisTick}
          />
          <YAxis
            tickFormatter={compactNumber}
            fontSize={10}
            width={40}
            tickLine={false}
            axisLine={false}
            tick={axisTick}
          />
          <Tooltip
            formatter={(value, name) => [
              formatCurrency(Number(value), currency),
              name === 'total' ? 'Everyone' : nameOf(String(name)),
            ]}
            labelFormatter={(label) => label}
            contentStyle={tooltipStyle}
            labelStyle={tooltipLabelStyle}
            itemStyle={tooltipItemStyle}
            cursor={tooltipCursor}
          />
          {!hidden.has('total') && (
            <Bar dataKey="total" fill="var(--accent-line)" fillOpacity={showPeople ? 0.35 : 1} radius={[4, 4, 0, 0]} maxBarSize={40} />
          )}
          {people.filter((uid) => !hidden.has(uid)).map((uid) => (
            <Line
              key={uid}
              type="monotone"
              dataKey={uid}
              stroke={colorOf(uid)}
              strokeWidth={2}
              dot={data.length <= 14 ? { r: 2.5 } : false}
              activeDot={{ r: 4 }}
            />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
      </div>
    </div>
  );
}
