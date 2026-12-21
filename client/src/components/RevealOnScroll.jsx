import React, { useEffect, useRef, useState } from 'react';

export function RevealOnScroll({
  children,
  animation = 'animate__fadeInUp',
  delayClass = '',
  className = '',
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(
    () => typeof window === 'undefined' || !('IntersectionObserver' in window)
  );

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      className={`${
        visible ? `animate__animated ${animation} ${delayClass}` : 'opacity-0'
      } ${className}`.trim()}
    >
      {children}
    </div>
  );
}
