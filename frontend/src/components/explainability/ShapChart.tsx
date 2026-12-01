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
    <Section kicker="Local view" title={`Why row ${explanation.row_index}${explanation.entity_id ? ` (${explanation.entity_id})` : ""} got this prediction`}>
      <KpiRow>
        <Kpi label="Prediction" value={String(explanation.prediction)} tone={String(explanation.prediction).toLowerCase() === "yes" ? "bad" : "good"} />
        {explanation.prediction_probability !== null && <Kpi label="Probability" value={pct(explanation.prediction_probability)} hint="of the predicted class" tone="info" />}
        <Kpi label="Method" value={<span style={{ fontSize: "1rem" }}>{titleCase(explanation.method)}</span>} />
        {explanation.predicted_value !== null && <Kpi label="Predicted value" value={String(explanation.predicted_value)} />}
      </KpiRow>
      <ChartCard wide title="Feature contributions for this row" height={Math.max(260, data.length * 30)}
        subtitle={signed ? "Red pushes the prediction towards the positive class, teal pushes it away" : "Relative local importance (direction not available for this method)"}
        insight={signed && up ? <>The biggest push towards the positive class comes from <b>{up}</b>{down ? <>; the biggest push away comes from <b>{down}</b></> : null}.</> : "Bars show which inputs mattered most for this specific row."}>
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
      {!signed && <Callout tone="info">These values show relative local importance only. They do not reliably show whether a feature increased or decreased the prediction.</Callout>}
      {explanation.warnings.map((warning) => <Callout tone="warn" key={warning}>{warning}</Callout>)}
    </Section>
  );
}
