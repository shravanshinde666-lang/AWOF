import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { FeatureImportanceItem } from "../../types/explainability";
import { ChartCard, ChartGrid, Section, axisProps, gridProps, palette, tooltipProps } from "../ui/kit";

/* Groups one-hot columns (e.g. "Contract_Month-to-month") back to their original feature. */
export default function FeatureImportance({ items }: { items: FeatureImportanceItem[] }) {
  const top = items.slice(0, 15).map((item) => ({ name: item.feature.length > 34 ? `${item.feature.slice(0, 32)}…` : item.feature, full: item.feature, value: item.importance, direction: item.direction }));
  const grouped = Object.entries(items.reduce<Record<string, number>>((acc, item) => {
    const key = item.original_feature || item.feature;
    acc[key] = (acc[key] ?? 0) + Math.abs(item.importance);
    return acc;
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const total = grouped.reduce((sum, [, value]) => sum + value, 0) || 1;
  const groupedData = grouped.map(([name, value]) => ({ name, share: value / total }));
  const colorFor = (direction?: string | null) => direction === "positive" ? palette.red : direction === "negative" ? palette.teal : palette.primary;
  const hasDirection = items.some((item) => item.direction);

  return (
    <Section kicker="Global view" title="What drives the model's predictions" description={`${items.length} model inputs ranked by influence.`}>
      <ChartGrid>
        <ChartCard title="Top 15 model inputs" height={460}
          subtitle={hasDirection ? "Red increases the predicted risk, teal decreases it" : "Longer bar = stronger influence"}
          insight={`"${top[0]?.full}" is the single strongest input. Encoded categories appear as separate inputs (e.g. Contract_Month-to-month).`}>
          <ResponsiveContainer>
            <BarChart data={top} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
              <CartesianGrid {...gridProps} horizontal={false} />
              <XAxis type="number" {...axisProps} tickFormatter={(v) => Number(v).toFixed(2)} />
              <YAxis type="category" dataKey="name" {...axisProps} width={210} interval={0} fontSize={11} />
              <Tooltip {...tooltipProps} formatter={(v: number) => v.toFixed(4)} labelFormatter={(_, payload) => payload?.[0]?.payload?.full ?? ""} />
              <Bar isAnimationActive={false} dataKey="value" radius={[0, 6, 6, 0]} barSize={16}>
                {top.map((d) => <Cell key={d.full} fill={colorFor(d.direction)} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Importance by original column" subtitle="One-hot columns summed back into their source feature" height={460}
          insight={`${groupedData[0]?.name} alone accounts for ${((groupedData[0]?.share ?? 0) * 100).toFixed(0)}% of the total importance among the top features.`}>
          <ResponsiveContainer>
            <BarChart data={groupedData} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
              <CartesianGrid {...gridProps} horizontal={false} />
              <XAxis type="number" {...axisProps} tickFormatter={(v) => `${Math.round(v * 100)}%`} />
              <YAxis type="category" dataKey="name" {...axisProps} width={150} interval={0} />
              <Tooltip {...tooltipProps} formatter={(v: number) => `${(v * 100).toFixed(1)}%`} />
              <Bar isAnimationActive={false} dataKey="share" fill={palette.violet} radius={[0, 6, 6, 0]} barSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </ChartGrid>
    </Section>
  );
}
