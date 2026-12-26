import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  type HTMLMotionProps,
} from 'framer-motion';

/**
 * Shared architectural easing curve across Global Mark (matches index.css).
 */
export const GM_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

/**
 * Snappy, non-bouncy spring tuned for SaaS tabs, active pills, and modals.
 */
export const GM_SPRING = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 34,
  mass: 0.75,
};

interface AnimatedCounterProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  formatLocale?: boolean;
  className?: string;
}

/**
 * Smoothly counts up or transitions numeric KPIs (respects prefers-reduced-motion).
 */
export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  duration = 0.75,
  prefix = '',
  suffix = '',
  decimals = 0,
  formatLocale = false,
  className = '',
}) => {
  const ref = useRef<HTMLSpanElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 'some' });
  const prefersReduced = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(prefersReduced ? value : 0);
  const prevValueRef = useRef<number>(prefersReduced ? value : 0);

  useEffect(() => {
    if (prefersReduced) {
      setDisplayValue(value);
      prevValueRef.current = value;
      return;
    }
    if (!isInView) return;

    const from = prevValueRef.current;
    const to = Number.isFinite(value) ? value : 0;
    if (from === to) {
      setDisplayValue(to);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const durationMs = Math.max(150, duration * 1000);

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // easeOutExpo curve — brisk start, silky deceleration
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      const current = from + (to - from) * eased;
      setDisplayValue(current);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(to);
        prevValueRef.current = to;
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      prevValueRef.current = to;
    };
  }, [value, duration, isInView, prefersReduced]);

  const formatted = (() => {
    const rounded =
      decimals > 0 ? displayValue.toFixed(decimals) : Math.round(displayValue).toString();
    if (formatLocale && decimals === 0) {
      return Math.round(displayValue).toLocaleString('fr-FR');
    }
    return rounded;
  })();

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

interface ScrollRevealProps extends HTMLMotionProps<'div'> {
  delay?: number;
  distance?: number;
  children: React.ReactNode;
}

/**
 * Scroll-triggered entrance using amount: 'some' so tall sections on mobile never stay hidden.
 */
export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  delay = 0,
  distance = 14,
  children,
  className = '',
  ...rest
}) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: distance }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.45, delay, ease: GM_EASE }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

interface AnimatedBarProps {
  percent: number;
  className?: string;
  delay?: number;
}

/**
 * GPU-composited progress bar using transform: scaleX from left origin.
 */
export const AnimatedBar: React.FC<AnimatedBarProps> = ({
  percent,
  className = 'h-full bg-violet-500 rounded-full',
  delay = 0.08,
}) => {
  const clamped = Math.max(0, Math.min(100, percent)) / 100;
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={{ scaleX: prefersReduced ? clamped : 0 }}
      whileInView={{ scaleX: clamped }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.65, delay, ease: GM_EASE }}
      style={{ transformOrigin: 'left center' }}
      className={className}
    />
  );
};

/**
 * Graceful one-shot startup logo reveal while authentication resolves.
 */
export const BrandSplash: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#0B0B0F] flex flex-col items-center justify-center gap-5 px-4">
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-[-10px] rounded-2xl border border-violet-500/25 gm-logo-ring"
        />
        <motion.div
          initial={{ opacity: 0, scale: 0.88 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: GM_EASE }}
          className="relative rounded-xl overflow-hidden ring-1 ring-violet-400/35 bg-white px-4 py-2.5 flex items-center justify-center shadow-[0_12px_40px_-10px_rgba(124,58,237,0.55)] gm-logo-sheen"
        >
          <span className="relative block w-[180px] aspect-[975/430] overflow-hidden">
            <img
              src="/assets/aistudio/1797946888113_8ed036bf.jpg"
              alt="Global Mark — Service rapide et fiable"
              width={975}
              height={1024}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-[50%_26.7%]"
            />
          </span>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.14, ease: GM_EASE }}
        className="flex flex-col items-center gap-2.5"
      >
        <div className="w-24 h-0.5 rounded-full bg-[#24242F] overflow-hidden">
          <div className="h-full w-1/2 rounded-full bg-violet-500 gm-indeterminate" />
        </div>
      </motion.div>
    </div>
  );
};

/**
 * Subtle animated 3-dot wave typing indicator for chat replies.
 */
export const TypingDots: React.FC<{ label?: string }> = ({ label }) => (
  <span className="inline-flex items-center gap-2">
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      <span className="w-1.5 h-1.5 rounded-full bg-[#C4B5FD] gm-dot gm-dot-1" />
      <span className="w-1.5 h-1.5 rounded-full bg-[#C4B5FD] gm-dot gm-dot-2" />
      <span className="w-1.5 h-1.5 rounded-full bg-[#C4B5FD] gm-dot gm-dot-3" />
    </span>
    {label && <span>{label}</span>}
  </span>
);

/**
 * Lightweight page-switch wrapper keeping transitions fast and crisp.
 */
export const PageTransition: React.FC<{
  transitionKey: string;
  className?: string;
  children: React.ReactNode;
}> = ({ transitionKey, className = '', children }) => {
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      key={transitionKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: GM_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
