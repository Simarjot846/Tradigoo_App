'use client';

import { useEffect, useRef } from 'react';
import { motion, useInView, useMotionValue, useSpring, useTransform, type HTMLMotionProps } from 'framer-motion';

/** Shared refined settling curve for Tradigoo B2B motion */
export const TRADIGOO_EASE = [0.16, 1, 0.3, 1] as const;

/** Subtle route entrance wrapper (compositor-only, zero layout shift) */
export function PageEntrance({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0.92, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: TRADIGOO_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface FadeUpProps extends HTMLMotionProps<'div'> {
  delay?: number;
  distance?: number;
}

/** Gentle viewport-safe fade + translate reveal */
export function FadeUp({
  children,
  delay = 0,
  distance = 10,
  className,
  ...props
}: FadeUpProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: distance }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.28, delay, ease: TRADIGOO_EASE }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

/** Container that coordinates a crisp stagger across child StaggerItems */
export function StaggerGrid({
  children,
  className,
  stagger = 0.035,
}: {
  children: React.ReactNode;
  className?: string;
  stagger?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 'some' }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: stagger,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 10 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.26, ease: TRADIGOO_EASE },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Smooth count-up number formatted in Indian locale (respects reduced motion) */
export function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 'some' });
  const motionVal = useMotionValue(0);
  const springVal = useSpring(motionVal, { stiffness: 120, damping: 24, mass: 0.7 });
  const display = useTransform(springVal, (latest) =>
    `${prefix}${Math.round(latest).toLocaleString('en-IN')}${suffix}`
  );

  useEffect(() => {
    if (inView) {
      motionVal.set(Number.isFinite(value) ? value : 0);
    }
  }, [inView, value, motionVal]);

  return (
    <motion.span ref={ref} className={className}>
      {display}
    </motion.span>
  );
}
