import type { ReactNode } from 'react';
import { MotionConfig, motion } from 'motion/react';
import TouchFx from './TouchFx';
import './lively.css';

/** Gives a journey screen the Data Diplomat journey's movement: pointer trail, lit cards. */
export default function Lively({ children, blaze = false }: { children: ReactNode; blaze?: boolean }) {
  return (
    <MotionConfig reducedMotion="user">
      <TouchFx blaze={blaze} />
      <div className="lively">{children}</div>
    </MotionConfig>
  );
}

/** A block that rises into place as it is reached. */
export function Rise({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.4, delay }}>
      {children}
    </motion.div>
  );
}
