import React, { useRef } from 'react';
import {
  AdminCardTicks,
  AdminSectionHeader,
  useAdminChoreography,
} from './AdminPrimitives';

/**
 * Phase-1 endpoint-grounded scaffold for Phase 2 & Phase 3 /admin/* routes.
 */
export default function AdminPhasePreview({
  code,
  category,
  title,
  phaseLabel,
  verifiedEndpoints = [],
  capabilityNote,
}) {
  const scopeRef = useRef(null);
  useAdminChoreography(scopeRef, [code]);

  return (
    <div ref={scopeRef} className="space-y-6">
      <AdminSectionHeader
        code={code}
        category={category}
        title={title}
        subtitle={`Protected Admin Command module (${phaseLabel}).`}
      />

      <div
        data-admin-reveal
        className="relative p-6 rounded-[2px] bg-[#0F1612] border border-[#C4A77D]/18 space-y-5"
      >
        <AdminCardTicks />
        <div className="flex items-center justify-between border-b border-[#C4A77D]/14 pb-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#C4A77D]">
            Verified Express / FastAPI Endpoints
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#4E8B63]">
            {phaseLabel} Ready
          </span>
        </div>

        <ul className="space-y-2">
          {verifiedEndpoints.map((ep) => (
            <li
              key={ep}
              className="px-3 py-2 rounded-[2px] bg-[#080B09] border border-[#C4A77D]/14 font-mono text-xs text-[#91B39A] tabular-nums"
            >
              {ep}
            </li>
          ))}
        </ul>

        {capabilityNote && (
          <div className="px-4 py-3 rounded-[2px] border-l-2 border-l-[#E59A3C] bg-[#080B09]/70 text-xs text-[#A6B1A7]">
            {capabilityNote}
          </div>
        )}
      </div>
    </div>
  );
}
