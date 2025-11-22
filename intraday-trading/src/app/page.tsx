'use client';

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import useSWR from "swr";

const IntradayChart = dynamic(() => import("@/components/IntradayChart"), {
  ssr: false,
});

const DEFAULT_SYMBOL = "AAPL";
const RANGES = [
  { label: "1 Day", value: "1d" },
  { label: "5 Days", value: "5d" },
  { label: "1 Month", value: "1mo" },
  { label: "3 Months", value: "3mo" },
];

const INTERVALS = [
  { label: "1 Min", value: "1m" },
  { label: "2 Min", value: "2m" },
  { label: "5 Min", value: "5m" },
  { label: "15 Min", value: "15m" },
  { label: "30 Min", value: "30m" },
  { label: "1 Hour", value: "60m" },
  { label: "90 Min", value: "90m" },
];

const WATCHLIST = ["AAPL", "MSFT", "NVDA", "TSLA", "SPY", "QQQ"];

type IntradayResponse = {
  symbol: string;
  range: string;
  interval: string;
  meta: {
    currency: string;
    exchange: string;
    previousClose: number | null;
    regularMarketPrice: number | null;
    regularMarketTime: number | null;
    timezone: string;
  };
  points: Array<{
    time: number;
    open: number | null;
    high: number | null;
    low: number | null;
    close: number | null;
    volume: number | null;
  }>;
};

const fetcher = async (input: string) => {
  const response = await fetch(input);
  if (!response.ok) {
    const errorInfo = await response.json().catch(() => ({}));
    const message =
      typeof errorInfo?.error === "string"
        ? errorInfo.error
        : "Unable to load intraday data.";
    throw new Error(message);
  }
  return (await response.json()) as IntradayResponse;
};

const numberFormat = new Intl.NumberFormat(undefined, {
  maximumFractionDigits: 2,
});

const volumeFormat = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

export default function Home() {
  const [search, setSearch] = useState(DEFAULT_SYMBOL);
  const [symbol, setSymbol] = useState(DEFAULT_SYMBOL);
  const [range, setRange] = useState<string>("1d");
  const [interval, setInterval] = useState<string>("5m");
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    return "light";
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent | MediaQueryList) => {
      setTheme(event.matches ? "dark" : "light");
    };
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", handleChange);
      return () => media.removeEventListener("change", handleChange);
    }
    media.addListener(handleChange);
    return () => media.removeListener(handleChange);
  }, []);

  const { data, error, isLoading, isValidating } = useSWR(
    `/api/intraday?symbol=${encodeURIComponent(symbol)}&range=${range}&interval=${interval}`,
    fetcher,
    {
      refreshInterval: 60_000,
      revalidateOnFocus: true,
    },
  );

  const submitSymbol = useCallback(
    (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const next = search.trim().toUpperCase();
      if (!next) return;
      setSymbol(next);
      setSearch(next);
  },
    [search],
  );

  const latestPoint = useMemo(() => {
    return data?.points
      ?.filter((point) => typeof point.close === "number")
      .at(-1);
  }, [data]);

  const previousPoint = useMemo(() => {
    if (!data?.points?.length) return undefined;
    const closingPoints = data.points.filter(
      (point) => typeof point.close === "number",
    );
    return closingPoints.length >= 2
      ? closingPoints[closingPoints.length - 2]
      : undefined;
  }, [data]);

  const price = latestPoint?.close ?? data?.meta?.regularMarketPrice ?? null;
  const previousClose =
    data?.meta?.previousClose ?? previousPoint?.close ?? null;
  const changeValue =
    price && previousClose ? price - previousClose : undefined;
  const changePercent =
    changeValue && previousClose
      ? (changeValue / previousClose) * 100
      : undefined;

  const dayHigh = useMemo(() => {
    if (!data?.points) return undefined;
    return data.points.reduce<number | undefined>((acc, point) => {
      if (typeof point.high !== "number") return acc;
      if (acc === undefined || point.high > acc) return point.high;
      return acc;
    }, undefined);
  }, [data]);

  const dayLow = useMemo(() => {
    if (!data?.points) return undefined;
    return data.points.reduce<number | undefined>((acc, point) => {
      if (typeof point.low !== "number") return acc;
      if (acc === undefined || point.low < acc) return point.low;
      return acc;
    }, undefined);
  }, [data]);

  const lastUpdated = latestPoint?.time ?? data?.meta?.regularMarketTime ?? null;

  return (
    <div className="min-h-screen bg-slate-950 from-slate-950 via-slate-900 to-slate-950 bg-gradient-to-b text-slate-100 antialiased">
      <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-4 pb-20 pt-14 sm:px-6 lg:px-8">
        <header className="flex flex-col gap-6">
          <div>
            <p className="text-sm uppercase tracking-[0.4em] text-sky-400">
              Intraday Trading Suite
            </p>
            <h1 className="mt-2 text-4xl font-semibold text-white sm:text-5xl">
              Stay ahead with live market microstructure
            </h1>
            <p className="mt-3 max-w-2xl text-base text-slate-300 sm:text-lg">
              Track intraday price action, volume, and momentum across your
              playbook tickers. Data auto-refreshes every minute to keep you in
              the flow.
            </p>
          </div>
          <form
            className="flex flex-col gap-3 rounded-2xl bg-slate-900/60 p-6 shadow-lg shadow-sky-500/5 backdrop-blur"
            onSubmit={submitSymbol}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex w-full flex-col gap-2 text-sm font-medium text-slate-200 sm:max-w-sm">
                Ticker
                <input
                  className="w-full rounded-xl border border-slate-700/60 bg-slate-950 px-4 py-3 text-lg font-semibold uppercase tracking-widest text-white outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/50"
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9.]/g, "")
                        .slice(0, 12),
                    )
                  }
                  placeholder="e.g. AAPL"
                  minLength={1}
                  maxLength={12}
                  required
                />
              </label>
              <div className="flex w-full flex-col gap-2 text-sm font-medium text-slate-200 sm:max-w-xs">
                Range
                <select
                  className="w-full rounded-xl border border-slate-700/60 bg-slate-950 px-4 py-3 text-sm uppercase tracking-wider outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/50"
                  value={range}
                  onChange={(event) => setRange(event.target.value)}
                >
                  {RANGES.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex w-full flex-col gap-2 text-sm font-medium text-slate-200 sm:max-w-xs">
                Interval
                <select
                  className="w-full rounded-xl border border-slate-700/60 bg-slate-950 px-4 py-3 text-sm uppercase tracking-wider outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/50"
                  value={interval}
                  onChange={(event) => setInterval(event.target.value)}
                >
                  {INTERVALS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="mt-2 inline-flex h-12 items-center justify-center rounded-xl bg-sky-500 px-6 text-sm font-semibold uppercase tracking-widest text-slate-950 transition hover:bg-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 focus:ring-offset-slate-950 sm:mt-0"
                aria-label="Load ticker"
              >
                Load
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {WATCHLIST.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`rounded-full border px-4 py-1 text-xs font-semibold uppercase tracking-[0.35em] transition ${
                    item === symbol
                      ? "border-sky-500 bg-sky-500/20 text-sky-300"
                      : "border-slate-700 text-slate-400 hover:border-sky-400 hover:text-sky-200"
                  }`}
                  onClick={() => {
                    const next = item.toUpperCase();
                    setSymbol(next);
                    setSearch(next);
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </form>
        </header>
        <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg shadow-sky-500/5">
            <p className="text-xs uppercase tracking-[0.35em] text-slate-400">
              Last Price
            </p>
            <p className="mt-3 text-3xl font-semibold text-white">
              {price ? numberFormat.format(price) : "—"}
              {data?.meta?.currency ? (
                <span className="ml-1 text-base text-slate-400">
                  {data.meta.currency}
                </span>
              ) : null}
            </p>
            {changeValue !== undefined && changePercent !== undefined ? (
              <p
                className={`mt-2 text-sm font-medium ${
                  changeValue >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {changeValue >= 0 ? "+" : ""}
                {numberFormat.format(changeValue)} ({changePercent.toFixed(2)}
                %)
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-400">No change data</p>
            )}
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg shadow-sky-500/5">
            <p className="text-xs uppercase tracking-[0.35em] text-slate-400">
              Session Range
            </p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-200">
              <div className="flex items-center justify-between">
                <span>High</span>
                <span>{dayHigh ? numberFormat.format(dayHigh) : "—"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Low</span>
                <span>{dayLow ? numberFormat.format(dayLow) : "—"}</span>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Previous close{" "}
              {previousClose ? numberFormat.format(previousClose) : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-lg shadow-sky-500/5">
            <p className="text-xs uppercase tracking-[0.35em] text-slate-400">
              Momentum
            </p>
            <div className="mt-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-sm text-slate-200">
                <span>Volume</span>
                <span>
                  {latestPoint?.volume
                    ? volumeFormat.format(latestPoint.volume)
                    : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-200">
                <span>Data points</span>
                <span>{data?.points?.length ?? "—"}</span>
              </div>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              {lastUpdated
                ? `Last tick ${timeFormat.format(new Date(lastUpdated))}`
                : "Waiting for ticks"}
            </p>
          </div>
        </section>
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-[2fr,1fr]">
          <article className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 shadow-2xl shadow-sky-500/10">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold uppercase tracking-[0.35em] text-slate-200">
                  {symbol}
                </h2>
                <p className="text-xs text-slate-400">
                  {data?.meta?.exchange || "Global Ticker"} · {interval} ·{" "}
                  {range}
                </p>
              </div>
              {isValidating ? (
                <span className="text-xs uppercase tracking-[0.35em] text-sky-400">
                  Refreshing…
                </span>
              ) : null}
            </div>
            <div className="h-[420px] w-full">
              {error ? (
                <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-rose-400/40 bg-rose-900/10 text-center text-sm text-rose-200">
                  {error.message}
                </div>
              ) : isLoading || !data ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  Loading intraday data…
                </div>
              ) : data.points.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-slate-400">
                  No intraday ticks for this configuration.
                </div>
              ) : (
                <IntradayChart points={data.points} theme={theme} />
              )}
            </div>
          </article>
          <aside className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/60 p-6 shadow-2xl shadow-sky-500/10">
            <h3 className="text-base font-semibold uppercase tracking-[0.35em] text-slate-200">
              Trading Playbook
            </h3>
            <ul className="flex flex-col gap-4 text-sm text-slate-300">
              <li>
                <span className="font-semibold text-sky-300">Opening Drive</span>
                <p className="mt-1 text-xs text-slate-400">
                  Focus on gap direction, first 30m volume, and VWAP reaction.
                  Use 1m / 5m combo for confirmation.
                </p>
              </li>
              <li>
                <span className="font-semibold text-sky-300">
                  Trend Continuation
                </span>
                <p className="mt-1 text-xs text-slate-400">
                  Look for higher highs + increasing volume with price above
                  15m VWAP. Fade if momentum diverges.
                </p>
              </li>
              <li>
                <span className="font-semibold text-sky-300">Reversal Scout</span>
                <p className="mt-1 text-xs text-slate-400">
                  Watch for failed breakouts and diminishing volume near session
                  extremes. Confirm with lower timeframe rejection wicks.
                </p>
              </li>
            </ul>
            <div className="mt-auto rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-xs text-slate-400">
              <p className="font-semibold uppercase tracking-[0.35em] text-slate-500">
                Risk Check
              </p>
              <p className="mt-2">
                Intraday liquidity varies around key events. Size positions with
                a pre-defined stop and respect circuit breakers.
              </p>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}
