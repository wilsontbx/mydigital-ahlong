'use client';

import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { formatCurrency } from '@/lib/utils/currency';
import type { ChartKind, Measure, ReportRow } from '@/lib/utils/reportEngine';
import { axisTick, compactNumber, gridProps, tooltipStyle, tooltipLabelStyle, tooltipItemStyle, tooltipCursor } from './chartTheme';

interface Props {
  rows: ReportRow[];
  chart: ChartKind;
  measure: Measure;
  currency: string;
  onSelect?: (row: ReportRow) => void;
}

export function formatMeasure(value: number, measure: Measure, currency: string) {
  return measure === 'count' ? `${value} ${value === 1 ? 'expense' : 'expenses'}` : formatCurrency(value, currency);
}

export default function ReportChart({ rows, chart, measure, currency, onSelect }: Props) {
  const fmt = (v: number) => formatMeasure(Number(v), measure, currency);
  const axisFmt = (v: number) => (measure === 'count' ? String(v) : compactNumber(Number(v)));
  const click = (data: unknown) => {
    const row = (data as { payload?: ReportRow })?.payload;
    if (row && onSelect) onSelect(row);
  };
  const tooltip = (
    <Tooltip
      formatter={(v) => [fmt(Number(v)), '']}
      separator=""
      contentStyle={tooltipStyle}
      labelStyle={tooltipLabelStyle}
      itemStyle={tooltipItemStyle}
      cursor={tooltipCursor}
    />
  );

  if (chart === 'table') return null;

  if (chart === 'donut') {
    const total = rows.reduce((s, r) => s + r.value, 0);
    const visible = rows.filter((r) => r.value > 0);
    return (
      <div className="relative">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={visible}
              dataKey="value"
              nameKey="label"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={2}
              strokeWidth={0}
              onClick={click}
              className="cursor-pointer outline-none"
            >
              {visible.map((r) => <Cell key={r.key} fill={r.color} />)}
            </Pie>
            <Tooltip
              formatter={(v, n) => [fmt(Number(v)), String(n)]}
              contentStyle={tooltipStyle}
              labelStyle={tooltipLabelStyle}
              itemStyle={tooltipItemStyle}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* Total in the middle of the donut */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] font-medium text-fg-muted">{measure === 'count' ? 'Expenses' : 'Total'}</span>
          <span className="text-lg font-bold text-fg tabular-nums">
            {measure === 'average' ? '—' : measure === 'count' ? total : formatCurrency(total, currency)}
          </span>
        </div>
      </div>
    );
  }

  if (chart === 'line') {
    return (
      <div className="text-fg-muted">
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={rows} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
            <CartesianGrid {...gridProps} vertical={false} />
            <XAxis dataKey="label" fontSize={10} tickLine={false} axisLine={false} tick={axisTick} interval="preserveStartEnd" minTickGap={16} />
            <YAxis tickFormatter={axisFmt} fontSize={10} width={40} tickLine={false} axisLine={false} tick={axisTick} allowDecimals={measure !== 'count'} />
            {tooltip}
            <Line
              type="monotone"
              dataKey="value"
              stroke="var(--accent-line)"
              strokeWidth={2.5}
              dot={rows.length <= 20 ? { r: 3, fill: 'var(--accent-line)' } : false}
              activeDot={{ r: 5, onClick: (_e: unknown, d: unknown) => click(d) }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (chart === 'hbar') {
    return (
      <div className="text-fg-muted">
        <ResponsiveContainer width="100%" height={Math.max(160, rows.length * 38)}>
          <BarChart data={rows} layout="vertical" margin={{ left: 0, right: 12, top: 0, bottom: 0 }}>
            <CartesianGrid {...gridProps} horizontal={false} />
            <XAxis type="number" tickFormatter={axisFmt} fontSize={10} tickLine={false} axisLine={false} tick={axisTick} allowDecimals={measure !== 'count'} />
            <YAxis type="category" dataKey="label" width={92} fontSize={11} tickLine={false} axisLine={false} tick={axisTick} />
            {tooltip}
            <Bar dataKey="value" radius={[0, 8, 8, 0]} maxBarSize={26} onClick={click} className="cursor-pointer">
              {rows.map((r) => <Cell key={r.key} fill={r.color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  // Vertical bars
  return (
    <div className="text-fg-muted">
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={rows} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
          <CartesianGrid {...gridProps} vertical={false} />
          <XAxis dataKey="label" fontSize={10} tickLine={false} axisLine={false} tick={axisTick} interval="preserveStartEnd" minTickGap={12} />
          <YAxis tickFormatter={axisFmt} fontSize={10} width={40} tickLine={false} axisLine={false} tick={axisTick} allowDecimals={measure !== 'count'} />
          {tooltip}
          <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={44} onClick={click} className="cursor-pointer">
            {rows.map((r) => <Cell key={r.key} fill={r.color} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
