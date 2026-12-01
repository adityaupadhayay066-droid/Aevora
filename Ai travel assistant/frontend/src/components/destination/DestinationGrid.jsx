import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import DestinationCard from './DestinationCard';

export default function DestinationGrid({ destinations, onSelectDestination }) {
  if (!destinations || destinations.length === 0) {
    return (
      <div className="py-16 text-center text-[#8F9E93] text-sm">
        No destinations found in this category.
      </div>
    );
  }

  return (
    <div className="w-full">
      <AnimatePresence mode="popLayout">
        <motion.div
          key={destinations.map((d) => d.id).join('-')}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6"
        >
          {destinations.map((dest, idx) => {
            // Balanced 12-column asymmetric editorial layout with zero orphan gaps
            const isSingleOrLastOdd =
              destinations.length % 2 === 1 && idx === destinations.length - 1;
            let colSpan = 'lg:col-span-6';
            let heightClass = 'min-h-[380px]';

            if (isSingleOrLastOdd) {
              colSpan = 'md:col-span-2 lg:col-span-12';
              heightClass = 'min-h-[400px]';
            } else if (idx === 0) {
              colSpan = 'lg:col-span-7';
              heightClass = 'min-h-[420px] lg:min-h-[460px]';
            } else if (idx === 1) {
              colSpan = 'lg:col-span-5';
              heightClass = 'min-h-[420px] lg:min-h-[460px]';
            } else if (idx === 2) {
              colSpan = 'lg:col-span-5';
              heightClass = 'min-h-[400px]';
            } else if (idx === 3) {
              colSpan = 'lg:col-span-7';
              heightClass = 'min-h-[400px]';
            } else {
              colSpan = 'lg:col-span-6';
              heightClass = 'min-h-[380px]';
            }

            return (
              <motion.div
                key={dest.id}
                layout
                initial={{ opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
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
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
