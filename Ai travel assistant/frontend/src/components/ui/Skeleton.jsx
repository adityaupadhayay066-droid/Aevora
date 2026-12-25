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
