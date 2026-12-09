import { useState } from "react";
import { ArrowRight, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { useMembra } from "../lib/data";
import {
  formatDateLong,
  formatDateNumeric,
  fromDateKey,
  lastNDays,
  todayKey,
  weekdayNarrow,
  dayNumber,
} from "../lib/date";
import {
  dayNutrients,
  entriesForDate,
  formatCalories,
  formatNutrientValue,
  microDefinitions,
  percent,
  weightTrendPerWeek,
} from "../lib/nutrition";
import {
  formatWeight,
  toDisplayWeight,
  toDisplayRate,
  trimNumber,
  weightUnit,
} from "../lib/units";

const ranges = [7, 30] as const;
type RangeDays = (typeof ranges)[number];

function signed(value: number, decimals = 1): string {
  const rounded = Number(value.toFixed(decimals));
  if (rounded > 0) return `+${trimNumber(rounded, decimals)}`;
  return trimNumber(rounded, decimals);
}

export function Trends({ onOpenWeight }: { onOpenWeight: () => void }) {
  const { data } = useMembra();
  const [range, setRange] = useState<RangeDays>(7);
  if (!data) return null;

  const date = todayKey();
  const days = lastNDays(date, range);
  const stats = days.map((day) => {
    const entries = entriesForDate(data.entries, day);
    return {
      day,
      count: entries.length,
      totals: dayNutrients(entries),
    };
  });
  const logged = stats.filter((item) => item.count > 0);
  const targets = data.settings.targets;
  const units = data.settings.units;
  const unit = weightUnit(units);
  const averageCalories = logged.length
    ? Math.round(logged.reduce((total, item) => total + item.totals.calories, 0) / logged.length)
    : 0;
  const averageDifference = averageCalories - targets.calories;
  const proteinHits = logged.filter((item) => item.totals.protein >= targets.protein).length;
  const maxCalories = Math.max(targets.calories, ...stats.map((item) => item.totals.calories), 1) * 1.08;
  const targetLine = (targets.calories / maxCalories) * 100;

  const weights = data.weights
    .filter((weight) => weight.date >= days[0] && weight.date <= days[days.length - 1])
    .sort((a, b) => a.date.localeCompare(b.date));
  const latestWeight = weights[weights.length - 1];
  const trend = weightTrendPerWeek(weights);
  const trendDisplay = trend === null ? null : toDisplayRate(trend, units);
  const firstWeight = weights[0];
  const weightChange =
    latestWeight && firstWeight ? toDisplayWeight(latestWeight.weightKg - firstWeight.weightKg, units) : null;

  const firstTime = weights.length > 1 ? fromDateKey(weights[0].date).getTime() : 0;
  const lastTime = weights.length > 1 ? fromDateKey(weights[weights.length - 1].date).getTime() : 0;
  const minWeight = weights.length ? Math.min(...weights.map((weight) => weight.weightKg)) : 0;
  const maxWeight = weights.length ? Math.max(...weights.map((weight) => weight.weightKg)) : 0;
  const points = weights.map((weight, index) => {
    const time = fromDateKey(weight.date).getTime();
    const x =
      weights.length === 1 ? 50 : 8 + ((time - firstTime) / Math.max(1, lastTime - firstTime)) * 84;
    const y =
      maxWeight === minWeight ? 50 : 86 - ((weight.weightKg - minWeight) / (maxWeight - minWeight)) * 72;
    return { x, y, weight, index };
  });
  const polyline = points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
  const area =
    points.length > 1
      ? `M ${points[0].x} 88 L ${points.map((point) => `${point.x} ${point.y}`).join(" L ")} L ${points[points.length - 1].x} 88 Z`
      : "";

  const microGoals = microDefinitions.filter((definition) => definition.direction === "goal");
  const microAverages = microGoals.map((definition) => {
    const total = logged.reduce((sum, item) => sum + item.totals[definition.key], 0);
    const average = logged.length ? total / logged.length : 0;
    return {
      definition,
      average,
      ratio: percent(average, targets[definition.key]),
    };
  });

  const weekNote = (() => {
    if (logged.length === 0) {
      return "No meals logged in this range yet. The next entry is enough to begin.";
    }
    const comparison =
      Math.abs(averageDifference) < 10
        ? "about level with your target"
        : `${formatCalories(Math.abs(averageDifference))} kcal ${averageDifference > 0 ? "above" : "below"} your target`;
    const firstSentence = `You logged ${logged.length} of ${range} days. Average intake was ${formatCalories(averageCalories)} kcal, ${comparison}.`;
    const proteinSentence = `Protein reached its target on ${proteinHits} of ${logged.length} logged ${logged.length === 1 ? "day" : "days"}.`;
    const weightSentence =
      trendDisplay === null
        ? "Two weigh-ins will add a weight trend."
        : Math.abs(trendDisplay) < 0.05
          ? "Weight is holding about level."
          : `Weight is trending ${trendDisplay < 0 ? "down" : "up"} ${Math.abs(trendDisplay).toFixed(1)} ${unit} per week.`;
    return `${firstSentence} ${proteinSentence} ${weightSentence}`;
  })();

  const directionIcon =
    trendDisplay === null || Math.abs(trendDisplay) < 0.05
      ? Minus
      : trendDisplay < 0
        ? TrendingDown
        : TrendingUp;
  const DirectionIcon = directionIcon;

  return (
    <div className="page page--trends">
      <header className="page-head">
        <div>
          <span className="eyebrow">The longer view</span>
          <h1>Trends</h1>
        </div>
        <button type="button" className="button button--outline button--small" onClick={onOpenWeight}>
          Log weight
        </button>
      </header>

      <div className="trends-toolbar">
        <div className="range-switch" role="group" aria-label="Chart range">
          {ranges.map((option) => (
            <button
              key={option}
              type="button"
              className={range === option ? "range-switch__item is-active" : "range-switch__item"}
              aria-pressed={range === option}
              onClick={() => setRange(option)}
            >
              {option} days
            </button>
          ))}
        </div>
        <span className="trends-toolbar__range">
          {formatDateNumeric(days[0])} — {formatDateNumeric(days[days.length - 1])}
        </span>
      </div>

      <section className="trend-stats" aria-label="Range summary">
        <div>
          <span>Logged</span>
          <strong>
            {logged.length}
            <small>/{range}</small>
          </strong>
        </div>
        <div>
          <span>Daily average</span>
          <strong>{logged.length ? formatCalories(averageCalories) : "—"}</strong>
          <small>kcal</small>
        </div>
        <div>
          <span>Protein hit</span>
          <strong>
            {logged.length ? proteinHits : "—"}
            {logged.length ? <small>/{logged.length}</small> : null}
          </strong>
        </div>
      </section>

      <section className="intake-panel" aria-labelledby="intake-heading">
        <div className="panel-head">
          <div>
            <span className="eyebrow">Intake</span>
            <h2 id="intake-heading">Calories against target</h2>
          </div>
          <span className="panel-head__note">Dashed line = {formatCalories(targets.calories)} kcal</span>
        </div>

        <div className="intake-chart" aria-hidden="true">
          <div className="intake-chart__plot">
            <div
              className="intake-chart__target"
              style={{ bottom: `calc(${targetLine}% - 1px)` }}
            />
            {logged.length === 0 ? (
              <p className="intake-chart__empty">No meals in this range.</p>
            ) : (
              stats.map((item) => {
                const height = item.count
                  ? Math.max(2, (item.totals.calories / maxCalories) * 100)
                  : 0;
                return (
                  <div className="intake-chart__column" key={item.day}>
                    <span
                      className={`intake-chart__bar${item.totals.calories > targets.calories ? " is-over" : ""}${
                        item.day === date ? " is-today" : ""
                      }`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                );
              })
            )}
          </div>
          <div className="intake-chart__labels">
            {stats.map((item, index) => (
              <span key={item.day} className={item.day === date ? "is-today" : ""}>
                {range === 7
                  ? weekdayNarrow(item.day)
                  : index % 5 === 0 || index === stats.length - 1
                    ? dayNumber(item.day)
                    : ""}
              </span>
            ))}
          </div>
        </div>
        <ul className="sr-only">
          {stats.map((item) => (
            <li key={item.day}>
              {formatDateLong(item.day)}:{" "}
              {item.count ? `${formatCalories(item.totals.calories)} kcal across ${item.count} meals` : "no meals"}
            </li>
          ))}
        </ul>
      </section>

      <section className="weight-panel" aria-labelledby="weight-heading">
        <div className="weight-panel__head">
          <div>
            <span className="eyebrow">Weight</span>
            <h2 id="weight-heading">
              {latestWeight ? (
                <>
                  {formatWeight(latestWeight.weightKg, units)} <small>{unit}</small>
                </>
              ) : (
                "No weigh-ins"
              )}
            </h2>
          </div>
          <button type="button" className="text-button" onClick={onOpenWeight}>
            Log
            <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>

        {latestWeight ? (
          <>
            <div className="weight-chart">
              <div className="weight-chart__field">
                {points.length > 1 ? (
                  <svg
                    className="weight-chart__line"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    aria-label={`Weight from ${formatWeight(firstWeight.weightKg, units)} to ${formatWeight(
                      latestWeight.weightKg,
                      units,
                    )} ${unit}`}
                    role="img"
                  >
                    <path d={area} fill="var(--accent-wash)" opacity="0.7" />
                    <polyline
                      points={polyline}
                      fill="none"
                      stroke="var(--ink)"
                      strokeWidth="1.4"
                      vectorEffect="non-scaling-stroke"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : null}
                {points.map((point) => (
                  <span
                    key={point.weight.id}
                    aria-hidden="true"
                    className={
                      point.index === points.length - 1 ? "weight-chart__dot is-latest" : "weight-chart__dot"
                    }
                    style={{ left: `${point.x}%`, top: `${point.y}%` }}
                  />
                ))}
              </div>
              <div className="weight-chart__axis-row">
                <span>{formatDateNumeric(weights[0].date)}</span>
                <span>{formatDateNumeric(weights[weights.length - 1].date)}</span>
              </div>
            </div>

            <div className="weight-panel__foot">
              <span className="weight-trend">
                <DirectionIcon size={16} aria-hidden="true" />
                {trendDisplay === null
                  ? "Log one more weigh-in for a trend"
                  : `${signed(trendDisplay)} ${unit} / week`}
              </span>
              {weightChange !== null && weights.length > 1 ? (
                <span>
                  {signed(weightChange)} {unit} across this range
                </span>
              ) : null}
            </div>
          </>
        ) : (
          <div className="weight-empty">
            <p>A weigh-in makes the energy picture more honest.</p>
            <button type="button" className="button button--ink button--small" onClick={onOpenWeight}>
              Log the first weight
            </button>
          </div>
        )}
      </section>

      <section className="coverage-section" aria-labelledby="coverage-heading">
        <div className="section__head">
          <h2 id="coverage-heading">Nutrient coverage</h2>
          <span className="section__note">Average logged day</span>
        </div>
        <div className="coverage-grid">
          {microAverages.map(({ definition, average, ratio }) => (
            <div className="coverage-item" key={definition.key}>
              <div>
                <span>{definition.short}</span>
                <span>
                  {formatNutrientValue(average, definition.decimals)} /{" "}
                  {formatNutrientValue(targets[definition.key], definition.decimals)} {definition.unit}
                </span>
              </div>
              <span className="coverage-item__track" aria-hidden="true">
                <span
                  className={ratio >= 100 ? "is-met" : ""}
                  style={{ width: `${Math.min(100, Math.max(0, ratio))}%` }}
                />
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="week-note" aria-labelledby="week-note-heading">
        <span className="eyebrow">What this says</span>
        <h2 id="week-note-heading">{logged.length ? "The range at a glance." : "No range to read yet."}</h2>
        <p>{weekNote}</p>
      </section>
    </div>
  );
}
