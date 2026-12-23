import React from 'react';
import {
  ArrowRightLeft,
  Bus,
  Loader2,
  Plane,
  RotateCcw,
  Search,
  Ship,
  Train,
  Users,
} from 'lucide-react';
import Container from '../ui/Container';
import StationAutocompleteInput from '../search/StationAutocompleteInput';

const MODE_OPTIONS = [
  { id: 'rail', label: 'Rail', icon: Train },
  { id: 'air', label: 'Air', icon: Plane },
  { id: 'road', label: 'Road / Coach', icon: Bus },
  { id: 'transit', label: 'Local / Ferry', icon: Ship },
];

/**
 * 02 / Integrated Intelligent Journey Search (Warm Ivory #F1EBDD Editorial Surface)
 */
export default function JourneySearchSection({
  originQuery,
  setOriginQuery,
  destinationQuery,
  setDestinationQuery,
  departureDate,
  setDepartureDate,
  passengers,
  setPassengers,
  activeModes,
  toggleMode,
  isLoading,
  searchError,
  searchMessage,
  corridors = [],
  recentSearches = [],
  onSearch,
  onClear,
  onSelectCorridor,
}) {
  const todayISO = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  })();

  return (
    <section
      id="journey-search"
      className="bg-[#F1EBDD] text-[#14231C] py-14 sm:py-20 border-b border-[#14231C]/15"
    >
      <Container>
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-[10px] uppercase tracking-[0.28em] text-[#26352A] font-semibold block mb-2">
                Intelligent Route Search
              </span>
              <h2 className="font-atelier text-3xl sm:text-4xl text-[#14231C] font-normal">
                Plan your <span className="italic">corridor.</span>
              </h2>
            </div>

            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-[#26352A] hover:text-[#14231C] border-b border-[#14231C]/30 pb-0.5 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear Search</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSearch?.();
            }}
            className="p-6 sm:p-8 rounded-[2px] bg-[#D8C9AB]/40 border border-[#14231C]/15 space-y-6"
          >
            {/* Origin / Swap / Destination */}
            <div className="relative grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.22em] text-[#26352A] font-semibold mb-2">
                  Origin — City, Airport or Railway Station
                </label>
                <div className="bg-[#14231C] rounded-[2px]">
                  <StationAutocompleteInput
                    value={originQuery}
                    onChange={setOriginQuery}
                    placeholder="e.g. New Delhi (NDLS)"
                    iconColor="#BDA77E"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase tracking-[0.22em] text-[#26352A] font-semibold mb-2">
                  Destination — City, Airport or Railway Station
                </label>
                <div className="bg-[#14231C] rounded-[2px]">
                  <StationAutocompleteInput
                    value={destinationQuery}
                    onChange={setDestinationQuery}
                    placeholder="e.g. Srinagar, Mumbai, Jaipur..."
                    iconColor="#BDA77E"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setOriginQuery(destinationQuery);
                  setDestinationQuery(originQuery);
                }}
                title="Swap origin and destination"
                aria-label="Swap origin and destination"
                className="hidden md:flex absolute left-1/2 top-[38px] -translate-x-1/2 z-20 w-9 h-9 rounded-full bg-[#14231C] border border-[#BDA77E] items-center justify-center text-[#BDA77E] hover:bg-[#26352A] transition-colors cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Date, Passengers & Transport Preferences */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
              <div className="lg:col-span-3">
                <label className="block text-[10px] uppercase tracking-[0.22em] text-[#26352A] font-semibold mb-2">
                  Travel Date
                </label>
                <input
                  type="date"
                  min={todayISO}
                  value={departureDate || ''}
                  onChange={(e) => setDepartureDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-[2px] bg-[#14231C] border border-[#14231C]/20 text-xs font-mono text-[#F1EBDD] focus:outline-none focus:border-[#BDA77E] [color-scheme:dark]"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="block text-[10px] uppercase tracking-[0.22em] text-[#26352A] font-semibold mb-2">
                  Passengers
                </label>
                <div className="relative">
                  <Users className="w-3.5 h-3.5 text-[#BDA77E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    value={passengers}
                    onChange={(e) => setPassengers(Number(e.target.value) || 1)}
                    className="w-full h-11 pl-9 pr-3 rounded-[2px] bg-[#14231C] text-xs font-mono text-[#F1EBDD] focus:outline-none cursor-pointer"
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Traveler' : 'Travelers'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="lg:col-span-6">
                <span className="block text-[10px] uppercase tracking-[0.22em] text-[#26352A] font-semibold mb-2">
                  Transport Preferences
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MODE_OPTIONS.map((m) => {
                    const Icon = m.icon;
                    const active = activeModes.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMode(m.id)}
                        aria-pressed={active}
                        className={`h-11 px-2.5 rounded-[2px] border text-[10.5px] uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#14231C] border-[#14231C] text-[#F1EBDD] font-medium'
                            : 'bg-[#F1EBDD] border-[#14231C]/20 text-[#26352A] hover:border-[#14231C]/50'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#BDA77E]' : 'text-[#26352A]'}`} />
                        <span className="truncate">{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Submit CTA */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#14231C]/12">
              <div className="text-xs font-mono">
                {searchError ? (
                  <span className="text-red-800 font-medium">{searchError}</span>
                ) : searchMessage ? (
                  <span className="text-[#26352A]">{searchMessage}</span>
                ) : (
                  <span className="text-[#26352A]/80">
                    Queries live MySQL schedules &amp; multimodal connectors.
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="h-12 px-8 rounded-[2px] bg-[#14231C] hover:bg-[#26352A] disabled:opacity-50 text-[#F1EBDD] text-[11px] font-semibold uppercase tracking-[0.22em] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#BDA77E]" />
                ) : (
                  <Search className="w-4 h-4 text-[#BDA77E]" />
                )}
                <span>{isLoading ? 'Discovering...' : 'Discover Available Journeys'}</span>
              </button>
            </div>

            {/* Popular Corridors & Recent Searches */}
            {(corridors.length > 0 || recentSearches.length > 0) && (
              <div className="pt-4 border-t border-[#14231C]/12 flex flex-wrap items-center gap-2">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#26352A] font-semibold mr-1">
                  {recentSearches.length > 0 ? 'Recent & Verified:' : 'Verified Corridors:'}
                </span>
                {recentSearches.map((item, idx) => (
                  <button
                    key={`rec-${idx}`}
                    type="button"
                    onClick={() => onSelectCorridor?.(item.origin, item.destination)}
                    className="px-3 py-1 rounded-[2px] bg-[#14231C] text-[#BDA77E] text-[11px] font-mono cursor-pointer hover:bg-[#26352A]"
                  >
                    {item.origin} &rarr; {item.destination}
                  </button>
                ))}
                {corridors.map((c, idx) => {
                  const fromLabel = c.source_city || c.source_station_name || c.source || c.from;
                  const toLabel = c.destination_city || c.destination_station_name || c.destination || c.to;
                  if (!fromLabel || !toLabel) return null;
                  return (
                    <button
                      key={`cor-${idx}`}
                      type="button"
                      onClick={() => onSelectCorridor?.(fromLabel, toLabel)}
                      className="px-3 py-1 rounded-[2px] bg-[#F1EBDD] border border-[#14231C]/20 hover:border-[#14231C] text-[11px] font-mono text-[#14231C] cursor-pointer transition-colors"
                    >
                      {fromLabel} &rarr; {toLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </form>
        </div>
      </Container>
    </section>
  );
}
