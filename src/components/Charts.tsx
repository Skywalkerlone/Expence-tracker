
import { useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  Chart,
  DoughnutController,
  ArcElement,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
} from 'chart.js';
import type { CurrencyCode, Transaction } from '../types';
import { formatMoney } from '../api';

Chart.register(
  DoughnutController,
  ArcElement,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
);

// Strictly green-to-blue spectrum shades — no extra rainbow colors
const GB_PALETTE = [
  '#00A651',
  '#059669',
  '#0d9488',
  '#0891b2',
  '#0284c7',
  '#2563eb',
  '#3b82f6',
  '#1d4ed8',
];

const legendContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.055,
    },
  },
};

const legendItem = {
  hidden: { opacity: 0, x: 12 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.3, ease: 'easeOut' as const },
  },
};

interface CategoryDonutProps {
  monthExpenses: Transaction[];
  currency: CurrencyCode;
  rates: Record<CurrencyCode, number>;
}

export function CategoryDonut({
  monthExpenses,
  currency,
  rates,
}: CategoryDonutProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'doughnut'> | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const entries = useMemo(() => {
    const catTotals: Record<string, number> = {};

    for (const transaction of monthExpenses) {
      catTotals[transaction.category] =
        (catTotals[transaction.category] || 0) + transaction.amount;
    }

    return Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
  }, [monthExpenses]);

  const chartLabels = useMemo(
    () => entries.map(([category]) => category),
    [entries],
  );

  const chartValues = useMemo(
    () => entries.map(([, amount]) => amount),
    [entries],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!entries.length) {
      chartRef.current?.destroy();
      chartRef.current = null;
      return;
    }

    const data = {
      labels: chartLabels,
      datasets: [
        {
          data: chartValues,
          backgroundColor: entries.map(
            (_, index) => GB_PALETTE[index % GB_PALETTE.length],
          ),
          borderWidth: 0,
          hoverOffset: 6,
        },
      ],
    };

    if (chartRef.current) {
      chartRef.current.data = data;
      chartRef.current.update(shouldReduceMotion ? 'none' : 'active');
    } else {
      chartRef.current = new Chart(canvas, {
        type: 'doughnut',
        data,
        options: {
          cutout: '66%',
          plugins: {
            legend: { display: false },
          },
          animation: {
            duration: shouldReduceMotion ? 0 : 650,
            easing: 'easeOutQuart',
          },
          responsive: true,
          maintainAspectRatio: false,
        },
      });
    }
  }, [entries, chartLabels, chartValues, shouldReduceMotion]);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, []);

  if (!entries.length) {
    return (
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="py-10 text-center text-sm text-slate-500 dark:text-slate-400"
      >
        No spending recorded this month yet.
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="flex flex-wrap items-center gap-6"
    >
      <motion.div
        initial={
          shouldReduceMotion
            ? false
            : { opacity: 0, scale: 0.88, rotate: -12 }
        }
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{
          duration: 0.65,
          ease: [0.22, 1, 0.36, 1],
          delay: 0.08,
        }}
        whileHover={shouldReduceMotion ? undefined : { scale: 1.035 }}
        className="w-44 h-44 shrink-0 relative mx-auto sm:mx-0"
      >
        <canvas ref={canvasRef} />
      </motion.div>

      <motion.ul
        variants={legendContainer}
        initial="hidden"
        animate="visible"
        className="flex-1 min-w-[160px] space-y-2"
      >
        <AnimatePresence mode="popLayout">
          {entries.map(([category, amount], index) => (
            <motion.li
              key={category}
              layout
              variants={legendItem}
              initial="hidden"
              animate="visible"
              exit={{ opacity: 0, x: -8 }}
              whileHover={
                shouldReduceMotion
                  ? undefined
                  : { x: 4, transition: { duration: 0.18 } }
              }
              className="flex items-center gap-2.5 text-sm"
            >
              <motion.span
                initial={shouldReduceMotion ? false : { scale: 0 }}
                animate={{ scale: 1 }}
                transition={{
                  delay: 0.12 + index * 0.055,
                  type: 'spring',
                  stiffness: 300,
                  damping: 18,
                }}
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor:
                    GB_PALETTE[index % GB_PALETTE.length],
                }}
              />

              <span className="flex-1 text-slate-700 dark:text-slate-300">
                {category}
              </span>

              <motion.strong
                key={amount}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="font-mono-num text-slate-900 dark:text-white"
              >
                {formatMoney(amount, currency, rates)}
              </motion.strong>
            </motion.li>
          ))}
        </AnimatePresence>
      </motion.ul>
    </motion.div>
  );
}

interface CumulativeLineProps {
  monthExpenses: Transaction[];
  dark: boolean;
}

export function CumulativeLine({
  monthExpenses,
  dark,
}: CumulativeLineProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<'line'> | null>(null);
  const shouldReduceMotion = useReducedMotion();

  const { days, cumulative } = useMemo(() => {
    const byDay: Record<string, number> = {};

    for (const transaction of monthExpenses) {
      byDay[transaction.date] =
        (byDay[transaction.date] || 0) + transaction.amount;
    }

    const sortedDays = Object.keys(byDay).sort();
    let running = 0;

    const totals = sortedDays.map((day) => {
      running += byDay[day];
      return running;
    });

    return {
      days: sortedDays,
      cumulative: totals,
    };
  }, [monthExpenses]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const lineGrad = ctx.createLinearGradient(
      0,
      0,
      canvas.width || 400,
      0,
    );
    lineGrad.addColorStop(0, '#00A651');
    lineGrad.addColorStop(1, '#3b82f6');

    const fillGrad = ctx.createLinearGradient(0, 0, 0, 220);
    fillGrad.addColorStop(0, 'rgba(59, 130, 246, 0.24)');
    fillGrad.addColorStop(1, 'rgba(0, 166, 81, 0.02)');

    const data = {
      labels: days.length ? days : ['No data'],
      datasets: [
        {
          label: 'Cumulative Spend',
          data: cumulative.length ? cumulative : [0],
          borderColor: lineGrad,
          backgroundColor: fillGrad,
          fill: true,
          tension: 0.35,
          pointRadius: 3,
          pointHoverRadius: 6,
          pointBackgroundColor: '#3b82f6',
          borderWidth: 2.5,
        },
      ],
    };

    const tickColor = dark ? '#94a3b8' : '#64748b';
    const gridColor = dark
      ? 'rgba(148, 163, 184, 0.14)'
      : 'rgba(15, 23, 42, 0.07)';

    if (chartRef.current) {
      chartRef.current.data = data;

      if (chartRef.current.options.scales?.x?.ticks) {
        chartRef.current.options.scales.x.ticks.color = tickColor;
      }

      if (chartRef.current.options.scales?.y?.ticks) {
        chartRef.current.options.scales.y.ticks.color = tickColor;
      }

      if (chartRef.current.options.scales?.y?.grid) {
        chartRef.current.options.scales.y.grid.color = gridColor;
      }

      chartRef.current.update(shouldReduceMotion ? 'none' : 'active');
    } else {
      chartRef.current = new Chart(canvas, {
        type: 'line',
        data,
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: {
            intersect: false,
            mode: 'index',
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: dark ? '#0f172a' : '#ffffff',
              titleColor: dark ? '#f8fafc' : '#0f172a',
              bodyColor: dark ? '#cbd5e1' : '#334155',
              borderColor: dark
                ? 'rgba(148, 163, 184, 0.2)'
                : 'rgba(15, 23, 42, 0.1)',
              borderWidth: 1,
              padding: 12,
              displayColors: false,
            },
          },
          scales: {
            x: {
              ticks: {
                color: tickColor,
                maxRotation: 0,
                autoSkip: true,
              },
              grid: { display: false },
            },
            y: {
              ticks: { color: tickColor },
              grid: { color: gridColor },
            },
          },
          animation: {
            duration: shouldReduceMotion ? 0 : 750,
            easing: 'easeOutQuart',
          },
        },
      });
    }
  }, [days, cumulative, dark, shouldReduceMotion]);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, []);

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: 'easeOut' }}
      className="relative h-56 w-full"
    >
      <canvas ref={canvasRef} />
    </motion.div>
  );
}
