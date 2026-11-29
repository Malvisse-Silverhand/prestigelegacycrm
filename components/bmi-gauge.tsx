import { BMI_GAUGE_MAX, BMI_GAUGE_MIN, BMI_NORMAL_MAX, bmiStatus, gaugePercent } from "@/lib/bmi";

/**
 * BMI readout with a two-zone gauge: green up to 29, red above. Pure markup (no
 * hooks) so it renders on the server in the lead view and live in the editor.
 * Internal CRM screens only -- never put this on the prospect form or portal.
 */
export function BmiGauge({ bmi }: { bmi: number | null }) {
  if (bmi == null) {
    return <p className="text-[12px] font-medium text-taupe">Enter height and weight to see the BMI.</p>;
  }
  const status = bmiStatus(bmi);
  const risky = status === "risky";
  const normalWidth = gaugePercent(BMI_NORMAL_MAX);
  const pos = gaugePercent(bmi);

  return (
    <div role="group" aria-label={`BMI ${bmi}, ${risky ? "risky" : "normal"}`}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-[18px] font-bold leading-none text-navy">{bmi.toFixed(1)}</span>
        <span className="text-[11px] font-bold tracking-[0.08em] text-taupe-2 uppercase">BMI</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold tracking-[0.06em] uppercase ${
            risky ? "bg-alert-red-bg text-alert-red" : "bg-green/10 text-green"
          }`}
        >
          {risky ? `Risky (above ${BMI_NORMAL_MAX})` : `Normal (up to ${BMI_NORMAL_MAX})`}
        </span>
      </div>

      <div className="relative mt-3 h-2.5 w-full max-w-[420px] overflow-visible rounded-full">
        <div className="absolute inset-y-0 left-0 rounded-l-full bg-green/70" style={{ width: `${normalWidth}%` }} />
        <div className="absolute inset-y-0 right-0 rounded-r-full bg-alert-red/70" style={{ width: `${100 - normalWidth}%` }} />
        {/* The marker: a ring so it reads on both colours. */}
        <div
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-navy shadow"
          style={{ left: `${pos}%` }}
          aria-hidden="true"
        />
      </div>
      <div className="relative mt-1.5 h-4 w-full max-w-[420px] text-[10px] font-semibold text-taupe">
        <span className="absolute left-0">{BMI_GAUGE_MIN}</span>
        <span className="absolute -translate-x-1/2" style={{ left: `${normalWidth}%` }}>
          {BMI_NORMAL_MAX}
        </span>
        <span className="absolute right-0">{BMI_GAUGE_MAX}+</span>
      </div>
    </div>
  );
}
