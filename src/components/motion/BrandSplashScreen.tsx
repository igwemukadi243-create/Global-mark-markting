import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { OFFICIAL_LOGO_SRC } from '../BrandMark';
import { GM_EASE } from './MotionPrimitives';

const MIN_DURATION_MS = 1200;
const REDUCED_DURATION_MS = 400;
const MAX_WAIT_MS = 2500;

interface BrandSplashScreenProps {
  appReady: boolean;
  onFinished?: () => void;
}

export const BrandSplashScreen: React.FC<BrandSplashScreenProps> = ({
  appReady,
  onFinished,
}) => {
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState(true);
  const [minElapsed, setMinElapsed] = useState(false);
  const [hardTimeoutHit, setHardTimeoutHit] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [visible]);

  useEffect(() => {
    const duration = prefersReduced ? REDUCED_DURATION_MS : MIN_DURATION_MS;
    const minTimer = window.setTimeout(() => setMinElapsed(true), duration);
    const maxTimer = window.setTimeout(() => setHardTimeoutHit(true), MAX_WAIT_MS);
    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [prefersReduced]);

  useEffect(() => {
    if ((minElapsed && appReady) || hardTimeoutHit) {
      setVisible(false);
    }
  }, [minElapsed, appReady, hardTimeoutHit]);

  return (
    <AnimatePresence onExitComplete={onFinished}>
      {visible && (
        <motion.div
          key="global-mark-splash"
          role="status"
          aria-live="polite"
          aria-label="Chargement de Global Mark"
          initial={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: prefersReduced ? 0.2 : 0.35, ease: GM_EASE },
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#FFFFFF] select-none overflow-hidden"
        >
          <motion.div
            initial={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.92 }
            }
            animate={{ opacity: 1, scale: 1 }}
            transition={{
              duration: prefersReduced ? 0.2 : 0.6,
              ease: GM_EASE,
            }}
            className="relative w-[min(78vw,320px)] aspect-[975/430] overflow-hidden"
          >
            <img
              src={OFFICIAL_LOGO_SRC}
              alt="Global Mark — Service rapide et fiable"
              width={975}
              height={1024}
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover object-[50%_26.7%]"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
