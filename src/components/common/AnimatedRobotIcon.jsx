import React from 'react';

const SIZE_CLASSES = {
  xs: 'w-7 h-7',
  sm: 'w-5 h-5',
  md: 'w-9 h-9',
  lg: 'w-12 h-12',
};

/**
 * Icon / Avatar Robot AI chuyển động nhẹ (nhún nổi + vòng sáng thở).
 * Tái sử dụng đồng bộ cho nút AI, header popup AI và Trợ lý Wayfare trong Chat.
 */
export const AnimatedRobotIcon = ({
  size = 'md',
  shape = 'circle',
  showAura = true,
  alt = 'Trợ lý AI Wayfare',
  className = '',
}) => {
  const sizeCls = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const radiusCls = shape === 'rounded' ? 'rounded-xl' : 'rounded-full';

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none group ${sizeCls} ${className}`}
    >
      {showAura && (
        <span
          aria-hidden="true"
          className={`absolute -inset-0.5 ${radiusCls} bg-gradient-to-tr from-clay-400/55 via-amber-300/45 to-sky-400/55 blur-[3px] wf-robot-aura pointer-events-none`}
        />
      )}
      <img
        src="/images/ai-travel-robot.png"
        alt={alt}
        className={`relative w-full h-full ${radiusCls} object-contain bg-white/95 border border-clay-200/90 shadow-xs wf-robot-bob transition-transform duration-200 group-hover:scale-105`}
      />
    </span>
  );
};

