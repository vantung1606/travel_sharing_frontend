import React from 'react';

const SIZE_CLASSES = {
  xs: 'w-8 h-8',
  sm: 'w-6 h-6',
  md: 'w-10 h-10',
  lg: 'w-14 h-14',
};

/**
 * Icon / Avatar Robot AI nền trong suốt chuyển động nổi nhẹ (không viền, không nền).
 */
export const AnimatedRobotIcon = ({
  size = 'md',
  alt = 'Trợ lý AI Wayfare',
  className = '',
}) => {
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none group ${sizeCls} ${className}`}
    >
      <img
        src="/images/ai-travel-robot.png"
        alt={alt}
        className="w-full h-full object-contain wf-robot-bob drop-shadow-[0_2px_4px_rgba(15,23,42,0.22)] transition-transform duration-200 group-hover:scale-110"
      />
    </span>
  );
};

