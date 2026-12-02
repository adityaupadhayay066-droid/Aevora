import React from 'react';
import { Link } from 'react-router-dom';
import { AtelierEmblem } from '../../features/ai-studio/components/StudioPrimitives';

/**
 * Temporary Checkpoint-1 auth suite route scaffold inside <AuthLayout />.
 * Replaced by dedicated pages in Checkpoint 2.
 */
export default function AuthCheckpointPreview({
  eyebrow,
  title,
  description,
  verifiedEndpoints = [],
  unconfiguredNote,
}) {
  return (
    <div className="space-y-6 text-center">
      <header className="space-y-2">
        <div className="inline-flex items-center justify-center gap-2">
          <AtelierEmblem className="w-3.5 h-3.5 text-[#C4A77D]" />
          <span className="text-[10px] font-atelier-sans uppercase tracking-[0.24em] text-[#C4A77D]">
            {eyebrow}
          </span>
        </div>
        <h1 className="font-atelier font-normal text-3xl text-[#F1F3ED] tracking-[-0.02em]">
          {title}
        </h1>
        {description && (
          <p className="text-xs text-[#8E9B90] max-w-xs mx-auto leading-relaxed">
            {description}
          </p>
        )}
      </header>

      <div className="h-px w-full bg-gradient-to-r from-transparent via-[#C4A77D]/25 to-transparent" />

      <div className="text-left space-y-3">
        {verifiedEndpoints.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] uppercase tracking-[0.2em] text-[#8E9B90]">
              Verified Backend Endpoints
            </p>
            {verifiedEndpoints.map((ep) => (
              <p
                key={ep}
                className="text-[11px] font-mono tabular-nums text-[#91B39A] bg-[#0B100D]/70 border border-[#C4A77D]/14 px-3 py-2 rounded-[2px]"
              >
                {ep}
              </p>
            ))}
          </div>
        )}

        {unconfiguredNote && (
          <div className="px-3.5 py-2.5 rounded-[2px] border-l-2 border-l-[#C4A77D] bg-[#0B100D]/70 text-xs text-[#A6B1A7]">
            {unconfiguredNote}
          </div>
        )}
      </div>

      <Link
        to="/login"
        className="atelier-btn-brass w-full h-11 flex items-center justify-center"
      >
        Return to Sign In
      </Link>
    </div>
  );
}
