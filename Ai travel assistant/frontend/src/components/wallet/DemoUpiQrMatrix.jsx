import React, { useMemo } from 'react';

/**
 * Deterministic SVG matrix for DEMO-ONLY simulated UPI QR display (never a real payment URI).
 */
export function DemoUpiQrMatrix({ seedText, sizePx = 112 }) {
  const cells = useMemo(() => {
    let hash = 2166136261;
    const str = String(seedText || 'AVEORA-DEMO-WALLET');
    for (let i = 0; i < str.length; i += 1) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const grid = [];
    const size = 15;
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const inFinder =
          (r < 4 && c < 4) ||
          (r < 4 && c >= size - 4) ||
          (r >= size - 4 && c < 4);
        const onFinderBorder =
          inFinder &&
          (r === 0 || c === 0 || r === 3 || c === 3 || r === size - 1 || c === size - 1 || r === size - 4 || c === size - 4);
        const onFinderCore =
          (r >= 1 && r <= 2 && c >= 1 && c <= 2) ||
          (r >= 1 && r <= 2 && c >= size - 3 && c <= size - 2) ||
          (r >= size - 3 && r <= size - 2 && c >= 1 && c <= 2);

        let dark = false;
        if (inFinder) {
          dark = onFinderBorder || onFinderCore;
        } else {
          hash ^= ((r + 1) * 31 + (c + 1) * 17);
          hash = Math.imul(hash, 16777619);
          dark = (hash & 1) === 1;
        }
        if (dark) grid.push({ r, c });
      }
    }
    return grid;
  }, [seedText]);

  return (
    <div className="inline-flex flex-col items-center p-2.5 rounded-xl bg-white text-[#05080D] border-2 border-[#C7AD85]/70 shadow-sm">
      <svg
        width={sizePx}
        height={sizePx}
        viewBox="0 0 15 15"
        role="img"
        aria-label="Simulated Demo UPI QR code"
      >
        <rect width="15" height="15" fill="#FFFFFF" />
        {cells.map(({ r, c }) => (
          <rect key={`${r}-${c}`} x={c} y={r} width="0.92" height="0.92" fill="#05080D" />
        ))}
      </svg>
      <span className="mt-1 px-1.5 py-0.5 rounded bg-[#05080D] text-[#C7AD85] text-[8.5px] font-mono uppercase tracking-[0.14em]">
        DEMO QR ONLY
      </span>
    </div>
  );
}

export const TEST_CARD_TOKENS = [
  { id: 'TEST-VISA-4242', label: 'Visa Test •••• 4242' },
  { id: 'TEST-MC-5555', label: 'Mastercard Test •••• 5555' },
  { id: 'TEST-RUPAY-6060', label: 'RuPay Test •••• 6060' },
];

export const DEMO_NETBANKING_BANKS = [
  { code: 'HDFC_DEMO', name: 'HDFC Demo Bank' },
  { code: 'ICICI_DEMO', name: 'ICICI Demo Bank' },
  { code: 'SBI_DEMO', name: 'SBI Demo Bank' },
  { code: 'AXIS_DEMO', name: 'Axis Demo Bank' },
];

export function formatMmSs(totalSec) {
  const s = Math.max(0, Number(totalSec) || 0);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
