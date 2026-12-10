import React, { useCallback, useEffect, useState } from 'react';
import { History, Leaf, MapPin, Search, Trash2, Utensils } from 'lucide-react';
import { dashboardApi } from '../../services/api/dashboardApi';
import {
  AtelierStatCard,
  CapabilityNotice,
  DashboardLoadingState,
  DashboardSectionHeader,
} from '../../components/dashboard/DashboardPrimitives';

/**
 * 08 / Culinary & En-Route Food Explorer (/dashboard/food)
 */
export function DashboardFoodPage() {
  const [city, setCity] = useState('New Delhi');
  const [vegetarianOnly, setVegetarianOnly] = useState(false);
  const [items, setItems] = useState([]);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const searchFood = useCallback(async (targetCity = city, veg = vegetarianOnly) => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardApi.discoverFood({
        city: targetCity.trim() || undefined,
        veg: veg ? 'true' : undefined,
      });
      setItems(res?.recommendations || res?.foods || []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load culinary recommendations.');
    } finally {
      setLoading(false);
    }
  }, [city, vegetarianOnly]);

  useEffect(() => {
    searchFood('New Delhi', false);
  }, []);

  const inspectRestaurant = async (id) => {
    if (!id) return;
    try {
      const detail = await dashboardApi.getRestaurantDetails(id);
      setSelectedDetail(detail);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not load restaurant details.');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="08"
        category="Intelligence & Impact"
        title="Regional Food & Station Cuisine"
        subtitle="Discover verified regional delicacies, station dining spots, and local cuisines along Indian rail hubs."
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          searchFood(city, vegetarianOnly);
        }}
        className="flex flex-wrap items-center gap-3"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[#C4A77D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Filter by city or station (e.g. Jaipur, Varanasi, New Delhi)..."
            className="atelier-input w-full h-10 pl-9 pr-3 text-xs"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-[#A6B1A7] cursor-pointer px-3 py-2 border border-[#C4A77D]/18 bg-[#111A14] rounded-[2px]">
          <input
            type="checkbox"
            checked={vegetarianOnly}
            onChange={(e) => setVegetarianOnly(e.target.checked)}
            className="accent-[#C4A77D]"
          />
          <span>Vegetarian Only</span>
        </label>
        <button type="submit" className="atelier-btn-brass h-10 px-5 text-xs cursor-pointer">
          Discover
        </button>
      </form>

      {error && <CapabilityNotice mode="error" title="Food API Error" description={error} />}

      {selectedDetail?.restaurant && (
        <div className="p-5 rounded-[2px] bg-[#142219] border border-[#C4A77D]/35 space-y-2 text-xs">
          <div className="flex justify-between">
            <h3 className="font-atelier text-xl text-[#F1F3ED]">{selectedDetail.restaurant.restaurant_name || selectedDetail.restaurant.name}</h3>
            <button type="button" onClick={() => setSelectedDetail(null)} className="text-[#C4A77D] font-mono cursor-pointer">Close</button>
          </div>
          <p className="text-[#A6B1A7]">{selectedDetail.restaurant.city} &bull; {selectedDetail.restaurant.cuisine_type}</p>
        </div>
      )}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : items.length === 0 ? (
        <CapabilityNotice
          mode="empty"
          title="No Culinary Matches Found"
          description="Try broadening the city name or unchecking the vegetarian filter."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((f) => (
            <div
              key={f.id}
              className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase text-[#C4A77D]">
                  <span className="inline-flex items-center gap-1">
                    <Utensils className="w-3 h-3" />
                    {f.city || city || 'Regional'}
                  </span>
                  <span>{f.is_veg || f.vegetarian ? 'Pure Veg' : f.cuisine_type || 'Local'}</span>
                </div>
                <h3 className="font-atelier text-xl text-[#F1F3ED]">{f.dish_name || f.food_name || f.name}</h3>
                <p className="text-xs text-[#8E9B90]">
                  {f.restaurant || f.restaurant_name || 'Verified Hub Eatery'} &bull;{' '}
                  {f.min_price ?? f.avg_cost ?? f.price
                    ? `From ₹${Number(f.min_price ?? f.avg_cost ?? f.price).toLocaleString('en-IN')}`
                    : 'Market Price'}
                </p>
              </div>
              {f.restaurant_id && (
                <button
                  type="button"
                  onClick={() => inspectRestaurant(f.restaurant_id)}
                  className="text-left text-[11px] font-mono text-[#C4A77D] hover:underline cursor-pointer"
                >
                  Inspect Hub Details &rarr;
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 09 / Carbon Footprint (/dashboard/carbon)
 */
export function DashboardCarbonPage() {
  const [summary, setSummary] = useState(null);
  const [trips, setTrips] = useState([]);
  const [tripDetail, setTripDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.allSettled([dashboardApi.getCarbonSummary(), dashboardApi.getTrips({ page: 1, limit: 10 })])
      .then(([sRes, tRes]) => {
        if (cancelled) return;
        if (sRes.status === 'fulfilled') setSummary(sRes.value);
        else setError(sRes.reason?.response?.data?.message || 'Unable to fetch carbon ledger.');
        if (tRes.status === 'fulfilled') setTrips(tRes.value?.trips || []);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const inspectTripCarbon = async (tripId) => {
    try {
      const detail = await dashboardApi.getTripCarbonEmission(tripId);
      setTripDetail(detail);
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not calculate trip emissions.');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="09"
        category="Intelligence & Impact"
        title="Carbon Footprint & Rail Sustainability"
        subtitle="Quantified CO₂ comparison across your electrified rail, bus, and aviation corridors."
      />

      {error && <CapabilityNotice mode="error" title="Carbon Analytics Error" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <AtelierStatCard
              label="Total CO₂ Saved"
              value={`${summary?.total_saved_co2_kg ?? 0} kg`}
              detail="Compared with short-haul flight equivalent"
              tone="emerald"
            />
            <AtelierStatCard
              label="Logged Distance"
              value={`${summary?.total_distance_km ?? 0} km`}
              detail={`${summary?.trips_logged ?? 0} analyzed trip(s)`}
              tone="gold"
            />
            <AtelierStatCard
              label="Recorded Emissions"
              value={`${summary?.total_emissions_co2_kg ?? 0} kg`}
              detail="Measured across active itineraries"
            />
            <AtelierStatCard
              label="Sustainability Tier"
              value={summary?.badge || 'Eco Explorer'}
              detail={`${summary?.eco_score_points ?? 0} eco points`}
              tone="gold"
            />
          </div>

          {tripDetail && (
            <div className="p-5 rounded-[2px] bg-[#142219] border border-[#4E8B63]/45 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[#91B39A] uppercase tracking-[0.18em]">
                  <Leaf className="w-3.5 h-3.5 inline mr-1.5" />
                  Trip #{tripDetail.trip_id} Breakdown ({tripDetail.source} &rarr; {tripDetail.destination})
                </span>
                <span className="font-mono text-[#C4A77D]">{tripDetail.distance_km} km</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono">
                <div className="p-2.5 rounded-[2px] bg-[#0B100D] border border-[#C4A77D]/12">
                  <span className="block text-[10px] text-[#8E9B90]">Chosen Mode</span>
                  <span className="text-[#F1F3ED]">{tripDetail.chosen_mode || 'Train'}</span>
                </div>
                <div className="p-2.5 rounded-[2px] bg-[#0B100D] border border-[#C4A77D]/12">
                  <span className="block text-[10px] text-[#8E9B90]">Trip Emissions</span>
                  <span className="text-[#F1F3ED]">
                    {tripDetail.emissions?.chosen_co2_kg ?? tripDetail.emissions?.rail_co2_kg ?? '—'} kg CO₂
                  </span>
                </div>
                <div className="p-2.5 rounded-[2px] bg-[#0B100D] border border-[#C4A77D]/12">
                  <span className="block text-[10px] text-[#8E9B90]">Saved vs Flight</span>
                  <span className="text-[#91B39A]">
                    {tripDetail.emissions?.saved_vs_flight_kg ?? 0} kg CO₂
                  </span>
                </div>
              </div>
            </div>
          )}

          {trips.length > 0 && (
            <div className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/16 space-y-3">
              <h3 className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
                Audit Emissions Per Trip
              </h3>
              <div className="space-y-2">
                {trips.map((tr) => (
                  <div
                    key={tr.id}
                    className="p-3 rounded-[2px] bg-[#0B100D] border border-[#C4A77D]/12 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#F1F3ED] min-w-0">
                      {tr.source || 'Origin'} &rarr; {tr.destination} ({tr.travel_mode || 'Train'})
                    </span>
                    <button
                      type="button"
                      onClick={() => inspectTripCarbon(tr.id)}
                      className="text-[11px] font-mono text-[#C4A77D] hover:underline cursor-pointer shrink-0"
                    >
                      Calculate CO₂
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * 10 / AI Travel & Chat History (/dashboard/ai-history)
 */
export function DashboardAiHistoryPage() {
  const [trips, setTrips] = useState([]);
  const [chats, setChats] = useState([]);
  const [memory, setMemory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [tRes, cRes, mRes] = await Promise.allSettled([
        dashboardApi.getTravelHistory(),
        dashboardApi.getChatHistory(),
        dashboardApi.getMemoryProfile(),
      ]);
      if (tRes.status === 'fulfilled') setTrips(Array.isArray(tRes.value) ? tRes.value : tRes.value?.trips || []);
      if (cRes.status === 'fulfilled') setChats(cRes.value?.history || []);
      if (mRes.status === 'fulfilled') setMemory(mRes.value);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to sync AI history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDeleteChat = async (id) => {
    try {
      await dashboardApi.deleteChatHistory(id);
      setChats((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to delete chat record.');
    }
  };

  return (
    <div className="space-y-6">
      <DashboardSectionHeader
        indexLabel="10"
        category="Intelligence & Impact"
        title="AI Travel & Chat Archive"
        subtitle="Account-persisted AI itinerary dossiers, chatbot conversations, and travel memory profile."
      />

      {error && <CapabilityNotice mode="error" title="Archive Sync Error" description={error} />}

      {loading ? (
        <DashboardLoadingState rows={3} />
      ) : (
        <div className="space-y-6">
          {memory && (
            <div className="p-5 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/18 flex flex-wrap gap-6 text-xs">
              <div>
                <span className="text-[10px] font-mono uppercase text-[#8E9B90] block">Preferred Class</span>
                <span className="text-white font-mono">{memory.preferred_class || '3A'}</span>
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase text-[#8E9B90] block">Target Budget</span>
                <span className="text-[#C4A77D] font-mono">₹{Number(memory.preferred_budget || 5000).toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase text-[#8E9B90] block">Interests</span>
                <span className="text-[#F1F3ED]">
                  {Array.isArray(memory.interests) ? memory.interests.join(', ') : memory.interests || 'Scenic Rail'}
                </span>
              </div>
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
              Saved AI Trips ({trips.length})
            </h3>
            {trips.length === 0 ? (
              <p className="text-xs text-[#8E9B90]">No saved AI trips found in your history.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {trips.map((tr) => (
                  <div key={tr.id} className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/14 text-xs">
                    <p className="font-atelier text-lg text-[#F1F3ED]">
                      <MapPin className="w-3.5 h-3.5 inline text-[#C4A77D] mr-1" />
                      {tr.source} &rarr; {tr.destination}
                    </p>
                    <p className="font-mono text-[#8E9B90] mt-1">
                      {tr.travel_mode || 'Multi-Modal'} &bull; ₹{tr.budget || '—'}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-[10.5px] font-mono uppercase tracking-[0.2em] text-[#C4A77D]">
              Concierge Chat History ({chats.length})
            </h3>
            {chats.length === 0 ? (
              <p className="text-xs text-[#8E9B90]">No server chat logs found for your account.</p>
            ) : (
              <div className="space-y-2">
                {chats.map((ch) => (
                  <div
                    key={ch.id}
                    className="p-4 rounded-[2px] bg-[#111A14] border border-[#C4A77D]/14 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="text-[#F1F3ED] font-medium">
                        <History className="w-3.5 h-3.5 inline text-[#C4A77D] mr-1.5" />
                        {ch.message || ch.query}
                      </p>
                      <p className="text-[#8E9B90] line-clamp-2">{ch.reply || ch.response}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteChat(ch.id)}
                      className="p-1.5 text-[#8E9B90] hover:text-[#E4B8B8] cursor-pointer"
                      aria-label="Delete chat log"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
