import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, User } from 'lucide-react';
import Container from '../components/ui/Container';
import { storiesApi } from '../services/api/editorialApi';
import { resolveMediaUrl } from '../services/api';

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
    month: 'long',
    year: 'numeric',
  });
}

export default function StoryDetailPage() {
  const { slug } = useParams();
  const [story, setStory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    storiesApi
      .getStoryBySlug(slug)
      .then((res) => {
        if (!cancelled) setStory(res?.story || null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.response?.data?.message || 'Story not found or unavailable.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0B0D10] pt-28 pb-20">
        <Container>
          <div className="max-w-3xl mx-auto space-y-6 animate-pulse">
            <div className="h-4 w-32 bg-[#191E24] rounded" />
            <div className="h-12 w-5/6 bg-[#191E24] rounded" />
            <div className="h-80 w-full bg-[#12161B] rounded" />
            <div className="space-y-3">
              <div className="h-4 w-full bg-[#191E24] rounded" />
              <div className="h-4 w-11/12 bg-[#191E24] rounded" />
              <div className="h-4 w-4/5 bg-[#191E24] rounded" />
            </div>
          </div>
        </Container>
      </div>
    );
  }

  if (error || !story) {
    return (
      <div className="min-h-screen bg-[#0B0D10] pt-32 pb-20 flex items-center">
        <Container>
          <div className="max-w-lg mx-auto p-8 bg-[#12161B] border border-white/[0.12] rounded-[2px] text-center space-y-4">
            <p className="text-[10px] font-sans uppercase tracking-[0.26em] text-[#C6A76A]">
              Aveora Journal
            </p>
            <h1 className="font-atelier text-3xl text-[#F5F2EA]">Story Unavailable</h1>
            <p className="text-sm text-[#A5A8AD]">{error || 'This story could not be found.'}</p>
            <Link
              to="/#stories-section"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#191E24] border border-[#C6A76A]/50 text-[11px] font-sans uppercase tracking-[0.2em] text-[#F5F2EA] hover:border-[#C6A76A]"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#C6A76A]" />
              <span>Back to Stories</span>
            </Link>
          </div>
        </Container>
      </div>
    );
  }

  const coverUrl = resolveStoryCover(story.cover_image);
  const paragraphs = String(story.content || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article className="min-h-screen bg-[#0B0D10] text-[#F5F2EA] pt-28 pb-24">
      <Container>
        <div className="max-w-3xl mx-auto space-y-8">
          <Link
            to="/#stories-section"
            className="inline-flex items-center gap-2 text-[10.5px] font-sans uppercase tracking-[0.22em] text-[#A5A8AD] hover:text-[#C6A76A] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Travel Stories</span>
          </Link>

          <header className="space-y-5">
            <div className="inline-flex items-center gap-3">
              <span className="h-px w-6 bg-[#C6A76A]" />
              <span className="font-sans text-[10px] uppercase tracking-[0.28em] text-[#C6A76A]">
                {story.category}
              </span>
            </div>

            <h1 className="font-atelier font-normal text-4xl sm:text-5xl text-[#F5F2EA] leading-[1.1] tracking-[-0.015em]">
              {story.title}
            </h1>

            <p className="text-base sm:text-lg text-[#A5A8AD] font-light leading-relaxed">
              {story.short_description}
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-2 pb-4 border-b border-white/[0.1] text-xs font-sans text-[#A5A8AD]">
              <span className="inline-flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#C6A76A]" />
                <span>{story.author}</span>
              </span>
              {story.published_at && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#C6A76A]" />
                  <span>{formatDate(story.published_at)}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#C6A76A]" />
                <span>{story.reading_time}</span>
              </span>
            </div>
          </header>

          {coverUrl && (
            <div className="relative h-72 sm:h-[420px] rounded-[2px] overflow-hidden bg-[#12161B] border border-white/[0.1]">
              <img
                src={coverUrl}
                alt={story.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="space-y-5 text-base text-[#F5F2EA]/90 font-light leading-[1.85]">
            {paragraphs.map((para, idx) => (
              <p key={idx} className="whitespace-pre-line">
                {para}
              </p>
            ))}
          </div>

          <footer className="pt-8 border-t border-white/[0.1] flex flex-wrap items-center justify-between gap-4">
            <Link
              to="/#stories-section"
              className="inline-flex items-center gap-2 text-[11px] font-sans uppercase tracking-[0.2em] text-[#C6A76A] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Explore More Stories</span>
            </Link>
            <Link
              to="/plan"
              className="px-5 py-2.5 bg-[#191E24] border border-[#C6A76A]/50 text-[10.5px] font-sans uppercase tracking-[0.2em] text-[#F5F2EA] hover:border-[#C6A76A] transition-colors"
            >
              Plan This Journey
            </Link>
          </footer>
        </div>
      </Container>
    </article>
  );
}
