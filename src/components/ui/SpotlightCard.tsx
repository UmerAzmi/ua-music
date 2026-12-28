import { type ReactNode, type MouseEvent } from 'react';
import { motion, useMotionTemplate, useMotionValue } from 'motion/react';
import { cn } from '../../lib/utils';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  featuredBeam?: boolean;
  onClick?: () => void;
  delay?: number;
  hoverLift?: boolean;
  animateEntrance?: boolean;
}

export function SpotlightCard({
  children,
  className,
  featuredBeam = false,
  onClick,
  delay = 0,
  hoverLift = true,
  animateEntrance = true,
}: SpotlightCardProps) {
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);

  const spotlightBg = useMotionTemplate`radial-gradient(360px circle at ${mouseX}px ${mouseY}px, var(--spotlight), transparent 65%)`;

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  }

  function handleMouseLeave() {
    mouseX.set(-300);
    mouseY.set(-300);
  }

  return (
    <motion.div
      initial={animateEntrance ? { opacity: 0, y: 14 } : false}
      animate={animateEntrance ? { opacity: 1, y: 0 } : undefined}
      transition={animateEntrance ? { duration: 0.36, delay, ease: [0.22, 1, 0.36, 1] } : undefined}
      whileHover={hoverLift ? { y: -3 } : undefined}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      className={cn(
        'group relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]/88 shadow-[var(--shadow-sm)] transition-[border-color,box-shadow,background-color] duration-300 hover:border-[var(--accent-border)] hover:shadow-[var(--shadow-md)]',
        onClick && 'cursor-pointer',
        className
      )}
    >
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: spotlightBg }}
      />
      {featuredBeam && (
        <div
          aria-hidden="true"
          className="border-beam-ring pointer-events-none absolute inset-0 z-20 rounded-[inherit] p-[1.5px] opacity-85"
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </motion.div>
  );
}
