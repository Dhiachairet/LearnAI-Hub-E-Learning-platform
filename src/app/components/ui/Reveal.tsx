'use client';

import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import type { ReactNode } from 'react';

const EASE = [0.2, 0.7, 0.1, 1] as const;

type RevealProps = {
  children: ReactNode;
  className?: string;
  /** Seconds before the animation starts */
  delay?: number;
  /** Vertical offset in px */
  y?: number;
  /** Animate on mount instead of when scrolled into view */
  immediate?: boolean;
  as?: 'div' | 'section' | 'li' | 'span' | 'p' | 'h1' | 'h2' | 'h3';
} & Omit<HTMLMotionProps<'div'>, 'children' | 'initial' | 'animate' | 'whileInView'>;

/** Fade + rise in when the element enters the viewport. */
export function Reveal({ children, className, delay = 0, y = 14, immediate = false, as = 'div', ...rest }: RevealProps) {
  const reduce = useReducedMotion();
  const Component = motion[as] as typeof motion.div;
  const hidden = reduce ? { opacity: 1, y: 0 } : { opacity: 0, y };
  const shown = { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE, delay } };

  return (
    <Component
      className={className}
      initial={hidden}
      {...(immediate ? { animate: shown } : { whileInView: shown, viewport: { once: true, margin: '-60px' } })}
      {...rest}
    >
      {children}
    </Component>
  );
}

/** Staggers its <RevealItem> children. */
export function RevealGroup({
  children,
  className,
  stagger = 0.08,
  delay = 0,
  immediate = false,
  as = 'div',
}: {
  children: ReactNode;
  className?: string;
  stagger?: number;
  delay?: number;
  immediate?: boolean;
  as?: 'div' | 'ul' | 'ol' | 'section';
}) {
  const Component = motion[as] as typeof motion.div;
  const variants = {
    hidden: {},
    shown: { transition: { staggerChildren: stagger, delayChildren: delay } },
  };
  return (
    <Component
      className={className}
      variants={variants}
      initial="hidden"
      {...(immediate ? { animate: 'shown' } : { whileInView: 'shown', viewport: { once: true, margin: '-60px' } })}
    >
      {children}
    </Component>
  );
}

export function RevealItem({
  children,
  className,
  y = 14,
  as = 'div',
}: {
  children: ReactNode;
  className?: string;
  y?: number;
  as?: 'div' | 'li' | 'span' | 'p' | 'article';
}) {
  const reduce = useReducedMotion();
  const Component = motion[as] as typeof motion.div;
  const variants = {
    hidden: reduce ? { opacity: 1, y: 0 } : { opacity: 0, y },
    shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
  };
  return (
    <Component className={className} variants={variants}>
      {children}
    </Component>
  );
}
