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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {destinations.map((dest, idx) => (
          <motion.div
            key={dest.id}
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{
              duration: 0.45,
              delay: Math.min(idx * 0.03, 0.2),
              ease: [0.22, 1, 0.36, 1],
            }}
            className="h-full"
          >
            <DestinationCard destination={dest} onSelect={onSelectDestination} />
          </motion.div>
        ))}
      </div>
    </div>
  );
}
