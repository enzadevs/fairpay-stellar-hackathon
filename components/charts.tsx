"use client";
import { useEffect, useRef, useState } from "react";
import type { Column, Kind } from "@/lib/months";
import { usd } from "@/lib/format";
import { Paper } from "./parts";

const KINDS: Kind[] = ["paid", "back", "lock"];
export type Names = Record<Kind, string>;
const sum = (columns: Column[], kind: Kind) => columns.reduce((total, c) => total + c[kind], 0);

/** The smallest round step that fits the tallest bar in four lines. */
function stepFor(top: number) {
  for (let ten = 1; ; ten *= 10) for (const n of [1, 2, 5]) if (n * ten >= 5 && n * ten * 4 >= top) return n * ten;
}

export function MoneyChart({ title, columns, names }: { title: string; columns: Column[]; names: Names }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <Paper
      title={title}
      side={
        <button className="textlink" onClick={() => setAsTable(!asTable)}>
          {asTable ? "Show as chart" : "Show as table"}
        </button>
      }
    >
      {asTable ? (
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Time</th>
              {KINDS.map((k) => (
                <th key={k} scope="col">
                  {names[k]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {columns.map((c) => (
              <tr key={c.name}>
                <td>{c.name}</td>
                {KINDS.map((k) => (
                  <td key={k}>{usd(c[k])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <>
          <p className="legend">
            {KINDS.map((k) => (
              <span key={k}>
                <i className={`key ${k}`} />
                {names[k]}
              </span>
            ))}
          </p>
          <Bars columns={columns} names={names} />
        </>
      )}
    </Paper>
  );
}

function Bars({ columns, names }: { columns: Column[]; names: Names }) {
  const [on, setOn] = useState<number>();
  const top = Math.max(...columns.map((c) => c.paid + c.back + c.lock));
  const step = stepFor(top);
  const max = Math.max(1, Math.ceil(top / step)) * step;
  const shown = on === undefined ? undefined : columns[on];
  return (
    <div className="chart">
      {Array.from({ length: max / step + 1 }, (_, i) => (
        <div key={i} className="g" style={{ bottom: `${((i * step) / max) * 100}%` }}>
          <span>{usd(i * step)}</span>
        </div>
      ))}
      <div className={columns.length > 6 ? "bars many" : "bars"}>
        {columns.map((c, i) => {
          const parts = KINDS.filter((k) => c[k]);
          return (
            <div
              key={c.name}
              className="bar"
              tabIndex={0}
              role="img"
              aria-label={`${c.name}: ${KINDS.map((k) => `${names[k]} ${usd(c[k])}`).join(", ")}`}
              onPointerEnter={() => setOn(i)}
              onPointerLeave={() => setOn(undefined)}
              onFocus={() => setOn(i)}
              onBlur={() => setOn(undefined)}
            >
              {parts.map((k, n) => (
                <span
                  key={k}
                  className={`part ${k} ${n === parts.length - 1 ? "end" : ""}`}
                  style={{ height: `calc(${(c[k] / max) * 100}% - ${n ? 2 : 0}px)` }}
                />
              ))}
              <em className={(columns.length - 1 - i) % 2 ? "" : "odd"}>{c.label}</em>
            </div>
          );
        })}
      </div>
      {shown && (
        <Tip at={(on! + 0.5) / columns.length} title={shown.name}>
          {KINDS.map((k) => (
            <span key={k}>
              <i className={k} />
              <strong>{usd(shown[k])}</strong>
              {names[k]}
            </span>
          ))}
        </Tip>
      )}
    </div>
  );
}

/** `at` goes from 0 to 1. The box slides so that it never leaves the chart. */
const Tip = ({ at, title, children }: { at: number; title: string; children: React.ReactNode }) => (
  <div className="tip" style={{ left: `${at * 100}%`, top: -14, transform: `translateX(-${at * 100}%)` }}>
    <b>{title}</b>
    {children}
  </div>
);

export function Meter({ columns, names }: { columns: Column[]; names: Names }) {
  return (
    <>
      <div className="meter" role="img" aria-label={KINDS.map((k) => `${names[k]} ${usd(sum(columns, k))}`).join(", ")}>
        {KINDS.map(
          (k) => sum(columns, k) > 0 && <span key={k} className={`part ${k}`} style={{ flex: sum(columns, k) }} />,
        )}
      </div>
      <ul className="sums">
        {KINDS.map((k) => (
          <li key={k}>
            <i className={`key ${k}`} />
            {names[k]}
            <b>{usd(sum(columns, k))}</b>
          </li>
        ))}
      </ul>
    </>
  );
}
export { sum };

const [L, T, B] = [48, 12, 196];
/** `shares` has one value for each thirtieth of a month that has passed. */
export function OpenCurve({ shares, label }: { shares: number[]; label: (step: number) => string }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [on, setOn] = useState<number>();
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  const R = width - 60;
  const x = (step: number) => L + ((step - 1) / 29) * (R - L);
  const y = (share: number) => B - share * (B - T);
  const last = shares.length;
  const percent = (step: number) => `${Math.round(shares[step - 1] * 100)}%`;
  const move = (step: number) => setOn(Math.max(1, Math.min(last, step)));
  return (
    <div className="curve" ref={box}>
      {width > 0 && (
        <svg
          width={width}
          height="236"
          tabIndex={0}
          role="img"
          aria-label={`Share of subscribers who had opened the app. ${label(last)}: ${percent(last)}.`}
          onPointerMove={(e) =>
            move(Math.round(((e.clientX - e.currentTarget.getBoundingClientRect().left - L) / (R - L)) * 29) + 1)
          }
          onPointerLeave={() => setOn(undefined)}
          onFocus={() => setOn(last)}
          onBlur={() => setOn(undefined)}
          onKeyDown={(e) => {
            const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (!by) return;
            e.preventDefault();
            move((on ?? last) + by);
          }}
        >
          {[0, 0.5, 1].map((v) => (
            <g key={v}>
              <path d={`M${L} ${y(v)}H${R}`} stroke="var(--line)" />
              <text x={L - 8} y={y(v) + 5} textAnchor="end">
                {v * 100}%
              </text>
            </g>
          ))}
          {[1, 10, 20, 30].map((s) => (
            <text key={s} x={x(s)} y="222" textAnchor="middle">
              {label(s)}
            </text>
          ))}
          <path
            d={shares.map((v, i) => `${i ? "L" : "M"}${x(i + 1).toFixed(1)} ${y(v).toFixed(1)}`).join("")}
            fill="none"
            stroke="var(--c-paid)"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle
            cx={x(last)}
            cy={y(shares[last - 1])}
            r="5"
            fill="var(--c-paid)"
            stroke="var(--paper)"
            strokeWidth="2"
          />
          <text className="n" x={x(last) + 12} y={y(shares[last - 1]) + 5}>
            {percent(last)}
          </text>
          {on && <path stroke="var(--muted)" d={`M${x(on)} ${T}V${B}`} />}
        </svg>
      )}
      {on && (
        <Tip at={x(on) / width} title={label(on)}>
          <span>
            <i className="paid" />
            <strong>{percent(on)}</strong>had opened it
          </span>
        </Tip>
      )}
    </div>
  );
}
