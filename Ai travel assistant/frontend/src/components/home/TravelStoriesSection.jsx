import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Calendar, Loader2, RefreshCw, Search } from 'lucide-react';
import Container from '../ui/Container';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import { STORY_CATEGORIES, storiesApi } from '../../services/api/editorialApi';
import { resolveMediaUrl } from '../../services/api';

function resolveStoryCover(src) {
  if (!src) return null;
  if (src.startsWith('/images/')) return src;
  return resolveMediaUrl(src);
}

function formatDate(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const ALL_CATEGORIES = ['All', ...STORY_CATEGORIES];

export default function TravelStoriesSection() {
  const reducedMotion = usePrefersReducedMotion();

  const [stories, setStories] = useState([]);
  const [category, setCategory] = useState('All');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchStories = useCallback(
    async ({ targetPage = 1, append = false } = {}) => {
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError('');

      try {
        const res = await storiesApi.getPublishedStories({
          page: targetPage,
          limit: 6,
          ...(category !== 'All' ? { category } : {}),
          ...(debouncedSearch ? { search: debouncedSearch } : {}),
        });
        const incoming = Array.isArray(res?.stories) ? res.stories : [];
        setStories((prev) => (append ? [...prev, ...incoming] : incoming));
        setHasMore(Boolean(res?.hasMore));
        setTotal(Number(res?.total ?? incoming.length));
        setPage(targetPage);
      } catch (err) {
        setError(err?.response?.data?.message || 'Unable to load travel stories right now.');
        if (!append) setStories([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [category, debouncedSearch]
  );

  useEffect(() => {
    fetchStories({ targetPage: 1, append: false });
  }, [fetchStories]);

  const handleCategoryChange = (nextCat) => {
    setCategory(nextCat);
    setPage(1);
  };

  return (
    <section
      id="stories-section"
      className="py-24 sm:py-32 bg-[#12161B] border-t border-white/[0.08]"
    >
      <Container>
        {/* Editorial Magazine Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-3 mb-4">
              <span className="h-px w-6 bg-[#C6A76A]" />
              <span className="font-sans text-[10px] uppercase tracking-[0.32em] text-[#C6A76A]">
                Travel Inspiration &amp; Journal
              </span>
            </div>
            <h2 className="font-atelier font-normal text-4xl sm:text-5xl text-[#F5F2EA] tracking-[-0.015em] leading-[1.08]">
              Stories From{' '}
              <span className="italic text-[#C6A76A]">Around the World.</span>
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#A5A8AD] font-light max-w-xl">
              Field dispatches, hidden routes, culinary notes, and practical guides curated by Aveora editors.
            </p>
          </div>

          {/* Search Bar */}
          <div className="w-full lg:w-80 relative">
            <Search className="w-4 h-4 text-[#C6A76A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search stories, authors, regions..."
              aria-label="Search travel stories"
              className="w-full h-11 pl-10 pr-4 bg-[#0B0D10] border border-white/[0.14] focus:border-[#C6A76A] focus:outline-none rounded-[2px] text-xs sm:text-sm text-[#F5F2EA] placeholder:text-[#A5A8AD]/70 transition-colors"
            />
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex flex-wrap items-center gap-2 mb-10 pb-6 border-b border-white/[0.08]">
          {ALL_CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`px-3.5 py-1.5 rounded-[2px] text-[10.5px] font-sans uppercase tracking-[0.18em] transition-colors cursor-pointer border ${
                  active
                    ? 'bg-[#C6A76A] text-[#0B0D10] border-[#C6A76A] font-semibold'
                    : 'bg-[#191E24] text-[#A5A8AD] border-white/[0.1] hover:text-[#F5F2EA] hover:border-[#C6A76A]/45'
                }`}
              >
                {cat}
              </button>
            );
          })}
          {!loading && !error && (
            <span className="ml-auto font-mono text-[10.5px] text-[#A5A8AD]">
              {total} {total === 1 ? 'story' : 'stories'}
            </span>
          )}
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="bg-[#0B0D10] border border-white/[0.08] rounded-[2px] overflow-hidden animate-pulse"
              >
                <div className="h-60 bg-[#191E24]" />
                <div className="p-6 space-y-3">
                  <div className="h-3 w-28 bg-[#191E24] rounded" />
                  <div className="h-6 w-3/4 bg-[#191E24] rounded" />
                  <div className="h-4 w-full bg-[#191E24] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          /* Error State */
          <div className="p-10 bg-[#0B0D10] border border-white/[0.12] rounded-[2px] text-center space-y-4">
            <p className="text-sm text-[#F5F2EA]">{error}</p>
            <button
              type="button"
              onClick={() => fetchStories({ targetPage: 1, append: false })}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#191E24] border border-[#C6A76A]/50 text-[11px] font-sans uppercase tracking-[0.2em] text-[#F5F2EA] hover:border-[#C6A76A] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#C6A76A]" />
              <span>Retry</span>
            </button>
          </div>
        ) : stories.length === 0 ? (
          /* Empty State */
          <div className="p-12 bg-[#0B0D10] border border-white/[0.1] rounded-[2px] text-center space-y-3">
            <BookOpen className="w-6 h-6 text-[#C6A76A] mx-auto" />
            <h3 className="font-atelier text-2xl text-[#F5F2EA]">No Published Stories Found</h3>
            <p className="text-xs sm:text-sm text-[#A5A8AD] max-w-md mx-auto">
              {debouncedSearch || category !== 'All'
                ? 'Try clearing your search query or switching to another editorial category.'
                : 'Published travel stories from our editorial team will appear here soon.'}
            </p>
            {(debouncedSearch || category !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setSearchInput('');
                }}
                className="mt-2 px-4 py-2 bg-[#191E24] border border-[#C6A76A]/45 text-[10.5px] uppercase tracking-[0.2em] text-[#C6A76A] hover:bg-[#C6A76A]/10 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Editorial Layout: Lead Story + Magazine Grid */}
            <div className="space-y-8">
              {stories[0] && (
                <motion.article
                  initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  className="group bg-[#0B0D10] border border-white/[0.12] hover:border-[#C6A76A]/55 rounded-[2px] overflow-hidden transition-colors"
                >
                  <Link
                    to={`/stories/${encodeURIComponent(stories[0].slug || stories[0].id)}`}
                    className="grid grid-cols-1 lg:grid-cols-12"
                  >
                    <div className="lg:col-span-7 relative h-72 sm:h-96 overflow-hidden bg-[#191E24]">
                      {resolveStoryCover(stories[0].cover_image) ? (
                        <img
                          src={resolveStoryCover(stories[0].cover_image)}
                          alt={stories[0].title}
                          loading="lazy"
                          className={`w-full h-full object-cover ${
                            reducedMotion
                              ? ''
                              : 'transition-transform duration-1000 ease-out group-hover:scale-[1.03]'
                          }`}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#A5A8AD]/40">
                          <BookOpen className="w-10 h-10" />
                        </div>
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-[#0B0D10]/70 via-transparent to-transparent"
                      />
                      <span className="absolute top-4 left-4 px-3 py-1 bg-[#0B0D10]/85 border border-[#C6A76A]/45 text-[10px] font-sans uppercase tracking-[0.2em] text-[#C6A76A]">
                        Featured Story
                      </span>
                    </div>

                    <div className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-between space-y-6">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-3 text-[10px] font-sans uppercase tracking-[0.2em] text-[#A5A8AD]">
                          <span className="text-[#C6A76A]">{stories[0].category}</span>
                          <span>&bull;</span>
                          <span>{stories[0].reading_time || '4 Min Read'}</span>
                        </div>
                        <h3 className="font-atelier text-3xl sm:text-4xl text-[#F5F2EA] font-normal leading-tight group-hover:text-[#C6A76A] transition-colors">
                          {stories[0].title}
                        </h3>
                        <p className="text-sm text-[#A5A8AD] font-light leading-relaxed line-clamp-3">
                          {stories[0].short_description}
                        </p>
                      </div>

                      <div className="pt-5 border-t border-white/[0.1] flex items-center justify-between gap-4 text-[10.5px] font-sans uppercase tracking-[0.2em]">
                        <span className="text-[#A5A8AD] inline-flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-[#C6A76A]" />
                          <span>
                            {stories[0].author}
                            {stories[0].published_at
                              ? ` · ${formatDate(stories[0].published_at)}`
                              : ''}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#F5F2EA] group-hover:text-[#C6A76A] transition-colors shrink-0">
                          <span>Read Story</span>
                          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                        </span>
                      </div>
                    </div>
                  </Link>
                </motion.article>
              )}

              {stories.length > 1 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {stories.slice(1).map((story, idx) => {
                    const coverUrl = resolveStoryCover(story.cover_image);
                    return (
                      <motion.article
                        key={story.id}
                        initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.12 }}
                        transition={{
                          duration: 0.55,
                          delay: Math.min(idx, 3) * 0.06,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="group flex flex-col bg-[#0B0D10] border border-white/[0.12] hover:border-[#C6A76A]/55 rounded-[2px] overflow-hidden transition-colors"
                      >
                        <Link
                          to={`/stories/${encodeURIComponent(story.slug || story.id)}`}
                          className="flex-1 flex flex-col"
                        >
                          <div className="relative h-56 overflow-hidden bg-[#191E24]">
                            {coverUrl ? (
                              <img
                                src={coverUrl}
                                alt={story.title}
                                loading="lazy"
                                className={`w-full h-full object-cover ${
                                  reducedMotion
                                    ? ''
                                    : 'transition-transform duration-1000 ease-out group-hover:scale-105'
                                }`}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-[#A5A8AD]/40">
                                <BookOpen className="w-8 h-8" />
                              </div>
                            )}
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-gradient-to-t from-[#0B0D10]/75 via-transparent to-transparent"
                            />
                          </div>

                          <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between text-[10px] font-sans uppercase tracking-[0.2em] text-[#A5A8AD]">
                                <span className="text-[#C6A76A]">{story.category}</span>
                                <span>{story.reading_time || '4 Min Read'}</span>
                              </div>
                              <h3 className="font-atelier text-2xl text-[#F5F2EA] font-normal leading-snug group-hover:text-[#C6A76A] transition-colors">
                                {story.title}
                              </h3>
                              <p className="text-xs sm:text-sm text-[#A5A8AD] font-light leading-relaxed line-clamp-3">
                                {story.short_description}
                              </p>
                            </div>

                            <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-2 text-[10px] font-sans uppercase tracking-[0.2em]">
                              <span className="text-[#A5A8AD] truncate">
                                {story.author}
                                {story.published_at ? ` · ${formatDate(story.published_at)}` : ''}
                              </span>
                              <span className="inline-flex items-center gap-1.5 text-[#F5F2EA] group-hover:text-[#C6A76A] transition-colors shrink-0">
                                <span>Read</span>
                                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                              </span>
                            </div>
                          </div>
                        </Link>
                      </motion.article>
                    );
                  })}
                </div>
              )}
            </div>

            {hasMore && (
              <div className="mt-10 text-center">
                <button
                  type="button"
                  onClick={() => fetchStories({ targetPage: page + 1, append: true })}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-2 px-7 py-3 bg-[#191E24] hover:bg-[#1f262e] border border-[#C6A76A]/45 text-[11px] font-sans uppercase tracking-[0.22em] text-[#F5F2EA] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C6A76A]" />}
                  <span>{loadingMore ? 'Loading Stories...' : 'Load More Stories'}</span>
                </button>
              </div>
            )}
          </>
        )}
      </Container>
    </section>
  );
}
