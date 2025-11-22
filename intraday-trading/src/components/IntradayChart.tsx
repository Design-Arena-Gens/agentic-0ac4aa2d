'use client';

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Filler,
  TimeScale,
  Legend,
  type ScriptableContext,
  type TooltipItem,
  type ChartData,
  type ChartOptions,
  type TimeUnit,
} from 'chart.js';
import 'chartjs-adapter-date-fns';
import { Line } from 'react-chartjs-2';
import { useMemo } from 'react';

ChartJS.register(CategoryScale, TimeScale, LinearScale, PointElement, LineElement, Tooltip, Filler, Legend);

type Point = {
  time: number;
  close: number | null;
  volume: number | null;
};

type IntradayChartProps = {
  points: Point[];
  theme: 'light' | 'dark';
};

const fallbackPoints: Point[] = [];

export function IntradayChart({ points = fallbackPoints, theme }: IntradayChartProps) {
  const chartData = useMemo<ChartData<'line'>>(() => {
    const sortedPoints = [...points].sort((a, b) => a.time - b.time);
    return {
      labels: sortedPoints.map((point) => point.time),
      datasets: [
        {
          label: 'Close',
          data: sortedPoints.map((point) => point.close),
          borderColor: theme === 'dark' ? '#38bdf8' : '#0ea5e9',
          backgroundColor: (ctx: ScriptableContext<'line'>) => {
            const context = ctx.chart.ctx;
            const height = ctx.chart.height ?? 0;
            const gradient = context.createLinearGradient(0, 0, 0, height);
            const color = theme === 'dark' ? '56,189,248' : '14,165,233';
            gradient.addColorStop(0, `rgba(${color},0.3)`);
            gradient.addColorStop(1, `rgba(${color},0.02)`);
            return gradient;
          },
          tension: 0.25,
          fill: 'start',
          pointRadius: 0,
          spanGaps: true,
          yAxisID: 'y',
        },
        {
          label: 'Volume',
          data: sortedPoints.map((point) => point.volume),
          borderColor:
            theme === 'dark' ? 'rgba(148,163,184,0.6)' : 'rgba(148,163,184,0.7)',
          backgroundColor:
            theme === 'dark' ? 'rgba(148,163,184,0.18)' : 'rgba(148,163,184,0.22)',
          pointRadius: 0,
          fill: true,
          tension: 0.15,
          borderWidth: 2,
          yAxisID: 'y1',
        },
      ],
    };
  }, [points, theme]);

  const chartOptions = useMemo<ChartOptions<'line'>>(() => {
    const axisColor = theme === 'dark' ? '#94a3b8' : '#475569';
    const gridColor = theme === 'dark' ? '#1e293b' : '#e2e8f0';
    const timeUnit: TimeUnit = 'hour';

    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 300 },
      interaction: {
        mode: 'index' as const,
        intersect: false,
      },
      scales: {
        x: {
          type: 'time' as const,
          adapters: {},
          time: { unit: timeUnit },
          ticks: {
            color: axisColor,
            maxRotation: 0,
            autoSkipPadding: 16,
          },
          grid: {
            color: gridColor,
            drawBorder: false,
          },
        },
        y: {
          position: 'left' as const,
          ticks: {
            color: axisColor,
            padding: 8,
          },
          grid: {
            color: gridColor,
            drawBorder: false,
          },
        },
        y1: {
          position: 'right' as const,
          ticks: {
            color: axisColor,
            padding: 8,
            callback: (value: string | number) => {
              if (typeof value === 'string') return value;
              if (Number(value) >= 1_000_000) {
                return `${(Number(value) / 1_000_000).toFixed(1)}M`;
              }
              if (Number(value) >= 1_000) {
                return `${(Number(value) / 1_000).toFixed(1)}K`;
              }
              return value;
            },
          },
          grid: {
            drawOnChartArea: false,
          },
        },
      },
      plugins: {
        legend: {
          display: false,
        },
        tooltip: {
          mode: 'index' as const,
          intersect: false,
          callbacks: {
            title: (items: TooltipItem<'line'>[]) => {
              const timestamp = items[0]?.parsed?.x;
              if (typeof timestamp !== 'number') {
                return '';
              }
              return new Date(timestamp).toLocaleString();
            },
            label: (context: TooltipItem<'line'>) => {
              if (context.dataset.label === 'Close') {
                const value =
                  typeof context.parsed.y === 'number'
                    ? context.parsed.y.toFixed(2)
                    : context.formattedValue;
                return ` Close: ${value}`;
              }
              if (context.dataset.label === 'Volume') {
                const volume =
                  typeof context.parsed.y === 'number'
                    ? context.parsed.y
                    : Number(context.formattedValue.replace(/,/g, '')) || 0;
                return ` Volume: ${volume.toLocaleString()}`;
              }
              return '';
            },
          },
        },
      },
    };
  }, [theme]);

  return <Line options={chartOptions} data={chartData} />;
}

export default IntradayChart;
