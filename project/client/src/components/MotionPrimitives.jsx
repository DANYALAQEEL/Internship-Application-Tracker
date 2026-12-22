import { memo } from 'react';
import { motion, useMotionTemplate, useMotionValue } from 'framer-motion';

/**
 * Cursor-tracking Spotlight Glass Card using Framer Motion values
 * (zero React state updates on pointer move).
 */
export function SpotlightCard({ children, className = '', focal = false }) {
  const mouseX = useMotionValue(-200);
  const mouseY = useMotionValue(-200);

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  const handleMouseLeave = () => {
    mouseX.set(-200);
    mouseY.set(-200);
  };

  const spotlightBg = useMotionTemplate`radial-gradient(280px circle at ${mouseX}px ${mouseY}px, rgba(45, 212, 191, 0.14), transparent 72%)`;

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      whileHover={{ y: -2 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      className={`relative overflow-hidden rounded-2xl ${focal ? 'glass-focal' : 'glass-panel'} ${className}`}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: spotlightBg }}
      />
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}

/**
 * Isolated memoized perpetual pulse dot so parent trees never re-render.
 */
export const LivePulseDot = memo(function LivePulseDot({ color = 'bg-emerald-400' }) {
  return (
    <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
      <motion.span
        animate={{ scale: [1, 2.1, 1], opacity: [0.75, 0, 0.75] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className={`absolute inline-flex h-full w-full rounded-full ${color}`}
      />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${color}`} />
    </span>
  );
});

const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06 },
  },
};

const staggerChild = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 140, damping: 20 },
  },
};

export function StaggerReveal({ children, className = '' }) {
  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className = '' }) {
  return (
    <motion.div variants={staggerChild} className={className}>
      {children}
    </motion.div>
  );
}
