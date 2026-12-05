import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';

const PREMIUM_EASE = [0.22, 1, 0.36, 1] as const;

interface FadeInViewProps extends HTMLMotionProps<'div'> {
  delay?: number;
  yOffset?: number;
}

export const FadeInView: React.FC<FadeInViewProps> = ({
  children,
  delay = 0,
  yOffset = 18,
  className,
  ...rest
}) => (
  <motion.div
    initial={{ opacity: 0, y: yOffset }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.14 }}
    transition={{ duration: 0.48, delay, ease: PREMIUM_EASE }}
    className={className}
    {...rest}
  >
    {children}
  </motion.div>
);

export const StaggerGrid: React.FC<HTMLMotionProps<'div'>> = ({
  children,
  className,
  ...rest
}) => (
  <motion.div
    initial="hidden"
    whileInView="visible"
    viewport={{ once: true, amount: 0.12 }}
    variants={{
      hidden: {},
      visible: {
        transition: {
          staggerChildren: 0.06,
        },
      },
    }}
    className={className}
    {...rest}
  >
    {children}
  </motion.div>
);

export const StaggerItem: React.FC<HTMLMotionProps<'div'>> = ({
  children,
  className,
  ...rest
}) => (
  <motion.div
    variants={{
      hidden: { opacity: 0, y: 16 },
      visible: {
        opacity: 1,
        y: 0,
        transition: { duration: 0.42, ease: PREMIUM_EASE },
      },
    }}
    className={className}
    {...rest}
  >
    {children}
  </motion.div>
);

export const PageTransition: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.24, ease: PREMIUM_EASE }}
    className={className}
  >
    {children}
  </motion.div>
);
