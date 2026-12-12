import { Monitor, Globe, Compass, Laptop } from "lucide-react";
import type { ResponseRow } from "../../model";
import { countryName, dayStart, distribution, submitted } from "./metrics";

export function Bars({ data }: { data: ReturnType<typeof distribution> }) {
  return (
    <div className="resultBars">
      {data.map((item) => (
        <div key={item.label}>
          <div className="barLabel">
            <span>{item.label}</span>
            <b>
              {item.count} · {item.percent}%
            </b>
          </div>
          <div className="barTrack">
            <div style={{ width: item.percent + "%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function Timeline({ rows, days }: { rows: ResponseRow[]; days: number }) {
  const counts = new Map<number, number>();
  for (const row of rows) {
    const day = submitted(row).setHours(0, 0, 0, 0);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const buckets = Array.from({ length: days }, (_, index) => {
    const date = dayStart(days - index - 1);
    return {
      label: date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
      }),
      count: counts.get(+date) ?? 0,
    };
  });
  const max = Math.max(1, ...buckets.map((item) => item.count));
  return (
    <div className="metricPanel">
      <h3>Submissions over the last {days} days</h3>
      <div className="dailyChart">
        {buckets.map(({ count, label }, index) => (
          <div
            className="dayBucket"
            key={label}
            title={label + " · " + count + " responses"}
            aria-label={label + " · " + count + " responses"}
          >
            <div
              style={{ height: Math.max(2, (100 * count) / max) + "%" }}
              className={count ? "filled" : ""}
            >
              {count > 0 && <b>{count}</b>}
            </div>
            {(index === 0 ||
              index === days - 1 ||
              index === Math.floor(days / 2)) && <small>{label}</small>}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Analytics({
  rows,
  days,
}: {
  rows: ResponseRow[];
  days: number;
}) {
  const groups = [
    { title: "Devices", icon: Monitor, values: rows.map((row) => row.device) },
    {
      title: "Countries",
      icon: Globe,
      values: rows.map((row) => countryName(row.country)),
    },
    {
      title: "Operating systems",
      icon: Laptop,
      values: rows.map((row) => row.platform),
    },
    {
      title: "Browsers",
      icon: Compass,
      values: rows.map((row) => row.browser),
    },
  ];
  return (
    <>
      <Timeline rows={rows} days={days || 14} />
      <div className="metricsGrid">
        {groups.map(({ title, icon: Icon, values }) => (
          <div className="metricPanel" key={title}>
            <h3>
              <Icon />
              {title}
            </h3>
            {values.every((value) => value === "Unknown") ? (
              <small>No data recorded for these submissions.</small>
            ) : (
              <Bars
                data={distribution(values).sort((a, b) => b.count - a.count)}
              />
            )}
          </div>
        ))}
      </div>
      <p className="resultNote">
        Device information is estimated from browser headers. Country is
        available only through a trusted location header. Older submissions may
        have no data.
      </p>
    </>
  );
}
