import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, Loader2, MapPin, Search, Utensils } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { aiStudioApi } from '../../services/api/aiStudioApi';
import { resolveMediaUrl } from '../../services/api';
import {
  StudioErrorBanner,
  StudioLoadingSkeleton,
  StudioSectionHeader,
} from '../../features/ai-studio/components/StudioPrimitives';

function resolveDestImage(url) {
  if (!url) return '/images/hero-starry-lake.jpg';
  if (url.startsWith('/images/')) return url;
  return resolveMediaUrl(url) || '/images/hero-starry-lake.jpg';
}

export default function DiscoverPage() {
  const { isAuthenticated } = useAuth();
  const [destinations, setDestinations] = useState([]);
  const [loadingDest, setLoadingDest] = useState(true);
  const [search, setSearch] = useState('');

  // Food Discovery (POST /api/ai/recommend-food)
  const [foodCity, setFoodCity] = useState('Jaipur');
  const [foodBudget, setFoodBudget] = useState('Moderate');
  const [foodData, setFoodData] = useState(null);
  const [loadingFood, setLoadingFood] = useState(false);
  const [foodError, setFoodError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoadingDest(true);
    aiStudioApi
      .getDestinations()
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.destinations)
          ? res.destinations
          : Array.isArray(res)
          ? res
          : [];
        setDestinations(list);
      })
      .catch(() => {
        if (!cancelled) setDestinations([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDest(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredDestinations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return destinations;
    return destinations.filter(
      (d) =>
        String(d.name || '').toLowerCase().includes(q) ||
        String(d.state || '').toLowerCase().includes(q) ||
        String(d.description || '').toLowerCase().includes(q)
    );
  }, [destinations, search]);

  const handleDiscoverFood = async (e) => {
    if (e) e.preventDefault();
    if (!foodCity.trim()) return;
    setLoadingFood(true);
    setFoodError('');
    try {
      const res = await aiStudioApi.recommendFood({
        destination: foodCity.trim(),
        budget: foodBudget,
        travelers: 2,
        travel_mode: 'Train',
        duration: 24,
        is_student: foodBudget === 'Low',
      });
      setFoodData(res);
    } catch (err) {
      setFoodError(
        err?.response?.data?.message ||
          'Sign in to fetch AI food recommendations from /api/ai/recommend-food.'
      );
    } finally {
      setLoadingFood(false);
    }
  };

  return (
    <div className="space-y-10">
      <StudioSectionHeader
        indexLabel="03 / Discover & Culinary"
        title={
          <>
            Discover <span className="italic text-[#C7AD85]">Destinations &amp; Cuisine</span>
          </>
        }
        subtitle="Explore verified destinations from MySQL and query /api/ai/recommend-food for authentic regional dishes."
      />

      {/* Destination Search & Grid */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-atelier text-2xl text-white flex items-center gap-2">
            <Compass className="w-5 h-5 text-[#C7AD85]" />
            <span>Curated Destinations ({filteredDestinations.length})</span>
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-[#C7AD85] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter destinations..."
              className="w-full h-9 pl-9 pr-3 rounded-full bg-white/[0.08] border border-white/20 text-xs text-white placeholder:text-[#A5A8AD] focus:outline-none focus:border-[#C7AD85]"
            />
          </div>
        </div>

        {loadingDest ? (
          <StudioLoadingSkeleton rows={3} />
        ) : filteredDestinations.length === 0 ? (
          <p className="text-xs text-[#A5A8AD]">No destinations matched your filter.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDestinations.map((dest) => (
              <article
                key={dest.id}
                className="rounded-2xl overflow-hidden bg-white/[0.07] border border-white/15 hover:border-[#C7AD85]/50 flex flex-col justify-between transition-colors"
              >
                <div className="relative h-44 bg-[#071113]">
                  <img
                    src={resolveDestImage(dest.image_url)}
                    alt={dest.name}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#071113]/80 border border-white/15 text-[10px] text-[#F5F2EA] inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#C7AD85]" />
                    {dest.state || dest.country}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="font-atelier text-2xl text-white">{dest.name}</h3>
                    <p className="text-xs text-[#D0D7D8] mt-1 line-clamp-2">{dest.description}</p>
                  </div>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setFoodCity(dest.name);
                        handleDiscoverFood();
                      }}
                      className="text-[#C7AD85] hover:underline font-mono text-[11px] cursor-pointer"
                    >
                      Food Guide
                    </button>
                    <Link
                      to={`/destinations/${dest.slug || dest.id}`}
                      className="inline-flex items-center gap-1 text-white hover:text-[#C7AD85] font-mono text-[11px]"
                    >
                      <span>Explore</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Food Discovery Section (POST /api/ai/recommend-food) */}
      <section className="p-6 rounded-2xl bg-white/[0.08] border border-white/15 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C7AD85] flex items-center gap-1.5">
              <Utensils className="w-3.5 h-3.5" />
              Culinary Intelligence (/api/ai/recommend-food)
            </span>
            <h2 className="font-atelier text-2xl text-white mt-1">Destination Food Discovery</h2>
          </div>

          <form onSubmit={handleDiscoverFood} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={foodCity}
              onChange={(e) => setFoodCity(e.target.value)}
              placeholder="City (e.g. Jaipur, Varanasi)"
              className="h-9 px-3 rounded-lg bg-[#091416] border border-white/20 text-xs text-white focus:outline-none focus:border-[#C7AD85]"
            />
            <select
              value={foodBudget}
              onChange={(e) => setFoodBudget(e.target.value)}
              className="h-9 px-3 rounded-lg bg-[#091416] border border-white/20 text-xs text-white"
            >
              <option value="Low">Budget</option>
              <option value="Moderate">Moderate</option>
              <option value="High">Fine Dining</option>
            </select>
            <button
              type="submit"
              disabled={loadingFood || !isAuthenticated}
              className="h-9 px-4 rounded-lg bg-[#C7AD85] text-[#091416] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loadingFood && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Find Cuisine</span>
            </button>
          </form>
        </div>

        {!isAuthenticated && (
          <p className="text-xs text-[#D0D7D8]">
            <Link to="/login" className="text-[#C7AD85] underline">
              Sign in
            </Link>{' '}
            to query personalized food recommendations from `/api/ai/recommend-food`.
          </p>
        )}

        <StudioErrorBanner message={foodError} />

        {foodData && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(foodData.recommendations || foodData.dishes || []).map((item, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-[#091416]/75 border border-white/12 space-y-1.5 text-xs"
              >
                <p className="font-atelier text-lg text-[#C7AD85]">
                  {item.dish_name || item.name || item.title || 'Local Dish'}
                </p>
                {item.description && <p className="text-[#D0D7D8]">{item.description}</p>}
                <p className="font-mono text-[10.5px] text-[#A5A8AD]">
                  {[item.station_name || item.location, item.price ? `₹${item.price}` : null]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
