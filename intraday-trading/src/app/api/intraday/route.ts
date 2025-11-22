import { NextResponse } from "next/server";

type YahooChartResponse = {
  chart?: {
    result?: Array<{
      meta?: {
        currency?: string;
        symbol?: string;
        exchangeName?: string;
        regularMarketPrice?: number;
        previousClose?: number;
        regularMarketTime?: number;
        timezone?: string;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: number[];
          high?: number[];
          low?: number[];
          close?: number[];
          volume?: number[];
        }>;
      };
    }>;
    error?: { code?: string; description?: string };
  };
};

const ALLOWED_INTERVALS = new Set([
  "1m",
  "2m",
  "5m",
  "15m",
  "30m",
  "60m",
  "90m",
]);

const ALLOWED_RANGES = new Set(["1d", "5d", "1mo", "3mo"]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = (searchParams.get("symbol") || "AAPL").trim().toUpperCase();
  const interval = (searchParams.get("interval") || "5m").trim();
  const range = (searchParams.get("range") || "1d").trim();

  if (!symbol) {
    return NextResponse.json(
      { error: "Missing required symbol parameter." },
      { status: 400 },
    );
  }

  if (!ALLOWED_INTERVALS.has(interval)) {
    return NextResponse.json(
      { error: `Unsupported interval "${interval}".` },
      { status: 400 },
    );
  }

  if (!ALLOWED_RANGES.has(range)) {
    return NextResponse.json(
      { error: `Unsupported range "${range}".` },
      { status: 400 },
    );
  }

  const yahooUrl = new URL(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`,
  );
  yahooUrl.searchParams.set("range", range);
  yahooUrl.searchParams.set("interval", interval);
  yahooUrl.searchParams.set("includePrePost", "true");
  yahooUrl.searchParams.set("useYfid", "true");

  try {
    const response = await fetch(yahooUrl.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119 Safari/537.36",
        Accept: "application/json",
      },
      next: { revalidate: 10 },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Upstream error ${response.status}` },
        { status: 502 },
      );
    }

    const data = (await response.json()) as YahooChartResponse;
    const result = data.chart?.result?.[0];

    if (!result || !result.timestamp?.length) {
      const message =
        data.chart?.error?.description ||
        "No intraday data available for the provided symbol.";
      return NextResponse.json({ error: message }, { status: 404 });
    }

    const meta = result.meta ?? {};
    const quote = result.indicators?.quote?.[0];

    if (!quote) {
      return NextResponse.json(
        { error: "Incomplete data received from upstream provider." },
        { status: 502 },
      );
    }

    const points = result.timestamp.map((ts, index) => ({
      time: ts * 1000,
      open: quote.open?.[index] ?? null,
      high: quote.high?.[index] ?? null,
      low: quote.low?.[index] ?? null,
      close: quote.close?.[index] ?? null,
      volume: quote.volume?.[index] ?? null,
    }));

    const latestClose = points
      .map((p) => p.close)
      .filter((value): value is number => typeof value === "number")
      .at(-1);

    const payload = {
      symbol,
      range,
      interval,
      meta: {
        currency: meta.currency ?? "USD",
        exchange: meta.exchangeName ?? "",
        previousClose: meta.previousClose ?? null,
        regularMarketPrice: meta.regularMarketPrice ?? latestClose ?? null,
        regularMarketTime: meta.regularMarketTime
          ? meta.regularMarketTime * 1000
          : null,
        timezone: meta.timezone ?? "UTC",
      },
      points,
    };

    return NextResponse.json(payload, { status: 200 });
  } catch (error) {
    console.error("intraday fetch failed", error);
    return NextResponse.json(
      { error: "Failed to fetch intraday data." },
      { status: 500 },
    );
  }
}
