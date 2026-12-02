import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { LocalExplanation } from "../../types/explainability";
import { Callout, ChartCard, Kpi, KpiRow, Section, axisProps, gridProps, palette, pct, titleCase, tooltipProps } from "../ui/kit";

export default function ShapChart({ explanation }: { explanation: LocalExplanation }) {
  const signed = explanation.method === "linear_coefficients" || explanation.method.toLowerCase().includes("shap");
  const data = explanation.feature_contributions
    .map((factor) => ({ name: factor.feature.length > 34 ? `${factor.feature.slice(0, 32)}…` : factor.feature, full: factor.feature, value: signed ? factor.contribution : factor.importance }))
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const up = explanation.top_positive_factors[0]?.feature;
  const down = explanation.top_negative_factors[0]?.feature;

  return (
    <Section kicker="Local view" title={`Row ${explanation.row_index}${explanation.entity_id ? ` · ${explanation.entity_id}` : ""}`}>
      <KpiRow>
        <Kpi label="Prediction" value={String(explanation.prediction)} tone={String(explanation.prediction).toLowerCase() === "yes" ? "bad" : "good"} />
        {explanation.prediction_probability !== null && <Kpi label="Probability" value={pct(explanation.prediction_probability)} tone="info" />}
        <Kpi label="Method" value={<span style={{ fontSize: "16px" }}>{titleCase(explanation.method)}</span>} />
        {explanation.predicted_value !== null && <Kpi label="Predicted value" value={String(explanation.predicted_value)} />}
      </KpiRow>
      <ChartCard wide title="Feature contributions" height={Math.max(260, data.length * 30)}
        subtitle={signed ? "Crimson toward positive class · navy away" : "Relative local importance"}
        insight={signed && up ? <>Strongest push up: <b>{up}</b>{down ? <> · strongest push down: <b>{down}</b></> : null}</> : undefined}>
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
            <CartesianGrid {...gridProps} horizontal={false} />
            <XAxis type="number" {...axisProps} tickFormatter={(v) => Number(v).toFixed(2)} />
            <YAxis type="category" dataKey="name" {...axisProps} width={230} interval={0} fontSize={11} />
            <Tooltip {...tooltipProps} formatter={(v: number) => v.toFixed(4)} labelFormatter={(_, payload) => payload?.[0]?.payload?.full ?? ""} />
            <ReferenceLine x={0} stroke={palette.axis} />
            <Bar isAnimationActive={false} dataKey="value" radius={4} barSize={16}>
              {data.map((d) => <Cell key={d.full} fill={!signed ? palette.primary : d.value >= 0 ? palette.red : palette.teal} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      {explanation.warnings.map((warning) => <Callout tone="warn" key={warning}>{warning}</Callout>)}
    </Section>
  );
}
