import React from 'react';

export function SkeletonBlock({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-md bg-white/[0.06] border border-white/[0.04] ${className}`}
    />
  );
}

export function PageSkeleton() {
  return (
    <div className="min-h-screen bg-[#05080D] pt-28 pb-20 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="space-y-3 max-w-xl">
          <SkeletonBlock className="h-3 w-32" />
          <SkeletonBlock className="h-10 w-3/4" />
          <SkeletonBlock className="h-4 w-full" />
        </div>
        <SkeletonBlock className="h-24 w-full rounded-xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="rounded-xl bg-[#0B111A] border border-white/[0.08] overflow-hidden p-4 space-y-4"
            >
              <SkeletonBlock className="h-44 w-full rounded-lg" />
              <SkeletonBlock className="h-5 w-2/3" />
              <SkeletonBlock className="h-3 w-full" />
              <SkeletonBlock className="h-3 w-4/5" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DestinationGridSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 my-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-xl bg-[#0B111A] border border-white/[0.08] overflow-hidden"
        >
          <SkeletonBlock className="h-52 w-full rounded-none" />
          <div className="p-5 space-y-3">
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="h-6 w-2/3" />
            <SkeletonBlock className="h-3 w-full" />
            <SkeletonBlock className="h-3 w-5/6" />
            <div className="pt-2 flex items-center justify-between">
              <SkeletonBlock className="h-4 w-20" />
              <SkeletonBlock className="h-8 w-24 rounded-md" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function DestinationDetailSkeleton() {
  return (
    <div className="min-h-screen bg-[#080E0B] pt-28 pb-20 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <SkeletonBlock className="h-[360px] w-full rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            <SkeletonBlock className="h-8 w-1/2" />
            <SkeletonBlock className="h-4 w-full" />
            <SkeletonBlock className="h-4 w-11/12" />
            <SkeletonBlock className="h-4 w-4/5" />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4">
              <SkeletonBlock className="h-24 rounded-lg" />
              <SkeletonBlock className="h-24 rounded-lg" />
              <SkeletonBlock className="h-24 rounded-lg" />
            </div>
          </div>
          <div className="lg:col-span-4 space-y-4">
            <SkeletonBlock className="h-64 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Discreet section-level suspense fallback used inside persistent layout shells
 * (DashboardLayout, AdminLayout, AIStudioLayout) so route transitions never flash
 * a full-page skeleton over the navbar or sidebar.
 */
export function SectionLoader({ label = 'Loading section' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full min-h-[260px] flex items-center justify-center py-12"
    >
      <div className="flex items-center gap-3 text-[#B8BEC7]">
        <span className="w-4 h-4 rounded-full border-2 border-[#C7AD85]/30 border-t-[#C7AD85] animate-spin" />
        <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C7AD85]/85">
          {label}
        </span>
      </div>
    </div>
  );
}

/**
 * Lightweight top-level route suspense fallback that preserves the persistent Navbar
 * and dark canvas without rendering a jarring full-page skeleton grid.
 */
export function RouteTransitionLoader() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex-1 min-h-[60vh] bg-[#05080D] flex items-center justify-center pt-20"
    >
      <span className="w-5 h-5 rounded-full border-2 border-[#C7AD85]/25 border-t-[#C7AD85] animate-spin" />
    </div>
  );
}
