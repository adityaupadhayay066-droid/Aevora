import React from 'react';
import { motion } from 'framer-motion';
import DestinationCard from './DestinationCard';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';

export default function DestinationGrid({ destinations, onSelectDestination }) {
  const reducedMotion = usePrefersReducedMotion();

  if (!destinations || destinations.length === 0) {
    return (
      <div className="py-16 text-center text-[#A4ADA4] text-sm">
        No destinations found matching this selection.
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 sm:gap-6">
        {destinations.map((dest, idx) => {
          // Asymmetric editorial layout: 1 wide + 2 medium opening cadence, balanced grid thereafter
          const isSingle = destinations.length === 1;
          const isLastOdd = destinations.length > 1 && destinations.length % 2 === 1 && idx === destinations.length - 1;

          let colSpan = 'lg:col-span-6';
          let heightClass = 'min-h-[360px]';

          if (isSingle || (idx === 0 && destinations.length >= 3)) {
            colSpan = 'md:col-span-2 lg:col-span-7';
            heightClass = 'min-h-[400px] lg:min-h-[440px]';
          } else if (idx === 1 && destinations.length >= 3) {
            colSpan = 'lg:col-span-5';
            heightClass = 'min-h-[400px] lg:min-h-[440px]';
          } else if (idx === 2 && destinations.length >= 4) {
            colSpan = 'lg:col-span-5';
            heightClass = 'min-h-[380px]';
          } else if (idx === 3 && destinations.length >= 4) {
            colSpan = 'lg:col-span-7';
            heightClass = 'min-h-[380px]';
          } else if (isLastOdd && idx > 3) {
            colSpan = 'md:col-span-2 lg:col-span-12';
            heightClass = 'min-h-[380px]';
          } else {
            colSpan = 'lg:col-span-4';
            heightClass = 'min-h-[360px]';
            // Keep clean 12-col rows below index 3 in pairs of 3 or 2
            const rem = destinations.length - 4;
            const subIdx = idx - 4;
            if (rem % 3 === 1 && subIdx === rem - 1) {
              colSpan = 'md:col-span-2 lg:col-span-12';
            } else if (rem % 3 === 2 && subIdx >= rem - 2) {
              colSpan = 'lg:col-span-6';
            }
          }

          return (
            <motion.div
              key={dest.id}
              initial={reducedMotion ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.55, delay: Math.min(idx * 0.04, 0.24), ease: [0.22, 1, 0.36, 1] }}
              className={colSpan}
            >
              <DestinationCard
                destination={dest}
                onSelect={onSelectDestination}
                heightClass={heightClass}
              />
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
