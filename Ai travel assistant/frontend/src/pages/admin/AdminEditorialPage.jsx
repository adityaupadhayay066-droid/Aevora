import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  ImagePlus,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { adminApi } from '../../services/api/adminApi';
import { STORY_CATEGORIES } from '../../services/api/editorialApi';
import { resolveMediaUrl } from '../../services/api';
import { AdminSectionHeader } from '../../components/admin/AdminPrimitives';
import { CapabilityNotice, DashboardLoadingState } from '../../components/dashboard/DashboardPrimitives';

const PRESET_COVERS = [
  {
    label: 'Himalayan Stars',
    url: 'https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1400&q=85',
  },
  {
    label: 'Jaipur Heritage',
    url: 'https://images.unsplash.com/photo-1599661046289-e31897846e41?auto=format&fit=crop&w=1400&q=85',
  },
  {
    label: 'Varanasi Ghats',
    url: '/images/varanasi-ganga-aarti.webp',
  },
  {
    label: 'Kerala Backwaters',
    url: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1400&q=85',
  },
];

const EMPTY_FORM = {
  title: '',
  short_description: '',
  category: STORY_CATEGORIES[0],
  cover_image: '',
  author: 'Aveora Editorial',
  reading_time: '4 Min Read',
  content: '',
  status: 'draft',
};

function resolveCover(src) {
  if (!src) return null;
  if (src.startsWith('/images/')) return src;
  return resolveMediaUrl(src);
}

function formatDate(ts) {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function AdminEditorialPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'newsletter' ? 'newsletter' : 'stories';
  const [activeTab, setActiveTabState] = useState(initialTab);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'newsletter' || t === 'stories') {
      setActiveTabState(t);
    }
  }, [searchParams]);

  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    setSearchParams(tab === 'newsletter' ? { tab: 'newsletter' } : {}, { replace: true });
  };

  // Stories State
  const [stories, setStories] = useState([]);
  const [storiesLoading, setStoriesLoading] = useState(true);
  const [storySearch, setStorySearch] = useState('');
  const [storyCategory, setStoryCategory] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingStory, setSavingStory] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  // Newsletter State
  const [subscribers, setSubscribers] = useState([]);
  const [subStats, setSubStats] = useState({ total: 0, subscribedCount: 0, unsubscribedCount: 0, smtpConfigured: false });
  const [subsLoading, setSubsLoading] = useState(true);
  const [subSearch, setSubSearch] = useState('');
  const [subStatusFilter, setSubStatusFilter] = useState('all');
  const [dispatchSubject, setDispatchSubject] = useState('');
  const [dispatchContent, setDispatchContent] = useState('');
  const [sendingDispatch, setSendingDispatch] = useState(false);

  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadStories = useCallback(async () => {
    setStoriesLoading(true);
    try {
      const res = await adminApi.getAdminStories({
        ...(storyCategory !== 'All' ? { category: storyCategory } : {}),
        ...(storySearch.trim() ? { search: storySearch.trim() } : {}),
      });
      setStories(Array.isArray(res?.stories) ? res.stories : []);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load stories.');
    } finally {
      setStoriesLoading(false);
    }
  }, [storyCategory, storySearch]);

  const loadSubscribers = useCallback(async () => {
    setSubsLoading(true);
    try {
      const res = await adminApi.getNewsletterSubscribers({
        status: subStatusFilter,
        ...(subSearch.trim() ? { search: subSearch.trim() } : {}),
      });
      setSubscribers(Array.isArray(res?.subscribers) ? res.subscribers : []);
      setSubStats({
        total: Number(res?.total ?? 0),
        subscribedCount: Number(res?.subscribedCount ?? 0),
        unsubscribedCount: Number(res?.unsubscribedCount ?? 0),
        smtpConfigured: Boolean(res?.smtpConfigured),
      });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load newsletter subscribers.');
    } finally {
      setSubsLoading(false);
    }
  }, [subStatusFilter, subSearch]);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

  useEffect(() => {
    loadSubscribers();
  }, [loadSubscribers]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (story) => {
    setEditingId(story.id);
    setForm({
      title: story.title || '',
      short_description: story.short_description || '',
      category: story.category || STORY_CATEGORIES[0],
      cover_image: story.cover_image || '',
      author: story.author || 'Aveora Editorial',
      reading_time: story.reading_time || '4 Min Read',
      content: story.content || '',
      status: story.status || 'draft',
    });
    setModalOpen(true);
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('cover', file);
      const res = await adminApi.uploadStoryCover(fd);
      if (res?.cover_image) {
        setForm((prev) => ({ ...prev, cover_image: res.cover_image }));
        setNotice('Cover image uploaded.');
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Cover upload failed.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSaveStory = async (e) => {
    e.preventDefault();
    setSavingStory(true);
    setError('');
    setNotice('');
    try {
      if (editingId) {
        await adminApi.updateStory(editingId, form);
        setNotice('Story updated.');
      } else {
        await adminApi.createStory(form);
        setNotice('Story created.');
      }
      setModalOpen(false);
      await loadStories();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save story.');
    } finally {
      setSavingStory(false);
    }
  };

  const handleToggleStoryStatus = async (story) => {
    setError('');
    setNotice('');
    try {
      const next = story.status === 'published' ? 'draft' : 'published';
      await adminApi.toggleStoryStatus(story.id, next);
      setNotice(next === 'published' ? 'Story published.' : 'Story moved to drafts.');
      await loadStories();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update story status.');
    }
  };

  const handleDeleteStory = async (story) => {
    setError('');
    setNotice('');
    try {
      await adminApi.deleteStory(story.id);
      setNotice('Story deleted.');
      await loadStories();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete story.');
    }
  };

  const handleExportCsv = async () => {
    setError('');
    try {
      const blob = await adminApi.exportNewsletterSubscribers(subStatusFilter);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aveora-newsletter-subscribers.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to export CSV.');
    }
  };

  const handleSendNewsletter = async (e) => {
    e.preventDefault();
    setSendingDispatch(true);
    setError('');
    setNotice('');
    try {
      const res = await adminApi.sendNewsletter({
        subject: dispatchSubject,
        content: dispatchContent,
      });
      setNotice(res?.message || 'Newsletter dispatched.');
      setDispatchSubject('');
      setDispatchContent('');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to send newsletter.');
    } finally {
      setSendingDispatch(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        code="10"
        category="Editorial & Growth"
        title="Stories & Newsletter"
        subtitle="Manage Travel Inspiration articles, cover photography, and newsletter subscriber dispatches."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (activeTab === 'stories' ? loadStories() : loadSubscribers())}
              className="atelier-btn-ghost px-3.5 py-2 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
            {activeTab === 'stories' && (
              <button
                type="button"
                onClick={openCreateModal}
                className="atelier-btn-brass px-4 py-2 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Story</span>
              </button>
            )}
          </div>
        }
      />

      {error && <CapabilityNotice mode="error" title="Action Notice" description={error} />}
      {notice && (
        <div className="p-3.5 rounded bg-[#0F1D18] border border-[#4E8B63]/45 text-xs text-[#91B39A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Sub-navigation tabs */}
      <div className="flex items-center gap-2 border-b border-[#30343A] pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('stories')}
          className={`px-4 py-2 rounded font-mono text-[11px] uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer transition ${
            activeTab === 'stories'
              ? 'bg-[#C9AD7C]/15 text-[#C9AD7C] border border-[#C9AD7C]/50'
              : 'bg-[#141A22] text-[#A4A6AA] border border-[#30343A] hover:text-[#F5F2EC]'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Travel Stories ({stories.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('newsletter')}
          className={`px-4 py-2 rounded font-mono text-[11px] uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer transition ${
            activeTab === 'newsletter'
              ? 'bg-[#C9AD7C]/15 text-[#C9AD7C] border border-[#C9AD7C]/50'
              : 'bg-[#141A22] text-[#A4A6AA] border border-[#30343A] hover:text-[#F5F2EC]'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Newsletter Subscribers ({subStats.subscribedCount})</span>
        </button>
      </div>

      {activeTab === 'stories' ? (
        <div className="space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="search"
              value={storySearch}
              onChange={(e) => setStorySearch(e.target.value)}
              placeholder="Search stories by title, description, or author..."
              className="atelier-input flex-1 h-9 px-3"
            />
            <select
              value={storyCategory}
              onChange={(e) => setStoryCategory(e.target.value)}
              className="atelier-input h-9 px-3 font-mono text-[11px]"
            >
              <option value="All">All Categories</option>
              {STORY_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {storiesLoading ? (
            <DashboardLoadingState rows={3} />
          ) : stories.length === 0 ? (
            <div className="p-8 rounded border border-dashed border-[#30343A] bg-[#0A0E14] text-center text-[#A4A6AA]">
              No stories found. Click &ldquo;New Story&rdquo; to publish your first editorial feature.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {stories.map((st) => {
                const cover = resolveCover(st.cover_image);
                const isPublished = st.status === 'published';
                return (
                  <article
                    key={st.id}
                    className="p-4 rounded bg-[#141A22] border border-[#30343A] flex flex-col justify-between gap-4"
                  >
                    <div className="flex gap-4">
                      <div className="w-24 h-24 rounded bg-[#0A0E14] border border-[#30343A] overflow-hidden shrink-0">
                        {cover ? (
                          <img src={cover} alt={st.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[#A4A6AA]/40">
                            <BookOpen className="w-5 h-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] uppercase text-[#C9AD7C] truncate">
                            {st.category}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                              isPublished
                                ? 'bg-[#0F1D18] text-[#91B39A] border border-[#4E8B63]/40'
                                : 'bg-[#191E24] text-[#A4A6AA] border border-[#30343A]'
                            }`}
                          >
                            {st.status}
                          </span>
                        </div>
                        <h3 className="font-atelier text-lg text-[#F5F2EC] leading-snug line-clamp-1">
                          {st.title}
                        </h3>
                        <p className="text-[#A4A6AA] line-clamp-2">{st.short_description}</p>
                        <p className="font-mono text-[10px] text-[#8A968C]">
                          {st.author} &bull; {st.reading_time} &bull; {formatDate(st.published_at || st.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => handleToggleStoryStatus(st)}
                        className="px-2.5 py-1 rounded border border-[#C9AD7C]/40 text-[#C9AD7C] font-mono text-[10px] uppercase hover:bg-[#C9AD7C]/10 cursor-pointer"
                      >
                        {isPublished ? 'Unpublish' : 'Publish'}
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(st)}
                          className="atelier-btn-ghost px-2.5 py-1 text-[10.5px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStory(st)}
                          className="px-2.5 py-1 rounded border border-[#C81E32]/40 text-[#FCA5A5] font-mono text-[10px] uppercase hover:bg-[#C81E32]/15 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6 text-xs">
          {/* KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded bg-[#141A22] border border-[#30343A]">
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#91B39A]">
                Active Subscribers
              </span>
              <p className="font-atelier text-3xl text-[#F5F2EC] mt-1">{subStats.subscribedCount}</p>
            </div>
            <div className="p-4 rounded bg-[#141A22] border border-[#30343A]">
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#A4A6AA]">
                Unsubscribed
              </span>
              <p className="font-atelier text-3xl text-[#F5F2EC] mt-1">{subStats.unsubscribedCount}</p>
            </div>
            <div className="p-4 rounded bg-[#141A22] border border-[#30343A]">
              <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#C9AD7C]">
                Outbound Email (SMTP)
              </span>
              <p className="font-mono text-sm text-[#F5F2EC] mt-2">
                {subStats.smtpConfigured ? 'Configured & Ready' : 'Not Configured'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Subscribers List */}
            <section className="lg:col-span-7 p-5 rounded bg-[#141A22] border border-[#30343A] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#30343A] pb-3">
                <h3 className="font-mono uppercase text-[10.5px] tracking-[0.16em] text-[#C9AD7C]">
                  Subscriber Registry ({subscribers.length})
                </h3>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="atelier-btn-ghost px-3 py-1.5 text-[10.5px] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#C9AD7C]" />
                  <span>Export CSV</span>
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="search"
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  placeholder="Search subscriber email..."
                  className="atelier-input flex-1 h-9 px-3"
                />
                <select
                  value={subStatusFilter}
                  onChange={(e) => setSubStatusFilter(e.target.value)}
                  className="atelier-input h-9 px-3 font-mono text-[11px]"
                >
                  <option value="all">All Statuses</option>
                  <option value="subscribed">Subscribed</option>
                  <option value="unsubscribed">Unsubscribed</option>
                </select>
              </div>

              {subsLoading ? (
                <DashboardLoadingState rows={3} />
              ) : subscribers.length === 0 ? (
                <div className="p-6 rounded border border-dashed border-[#30343A] bg-[#0A0E14] text-center text-[#A4A6AA]">
                  No newsletter subscribers match your filter.
                </div>
              ) : (
                <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1 aveora-scroll">
                  {subscribers.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-3 rounded bg-[#0E1319] border border-[#30343A] flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-[#F5F2EC] font-mono truncate">{sub.email}</p>
                        <p className="text-[10.5px] font-mono text-[#A4A6AA]">
                          Subscribed: {formatDate(sub.subscribed_at)}
                          {sub.unsubscribed_at ? ` • Unsubscribed: ${formatDate(sub.unsubscribed_at)}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                            sub.status === 'subscribed'
                              ? 'bg-[#0F1D18] text-[#91B39A] border border-[#4E8B63]/40'
                              : 'bg-[#191E24] text-[#A4A6AA] border border-[#30343A]'
                          }`}
                        >
                          {sub.status}
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminApi.updateSubscriberStatus(
                              sub.id,
                              sub.status === 'subscribed' ? 'unsubscribed' : 'subscribed'
                            );
                            loadSubscribers();
                          }}
                          className="atelier-btn-ghost px-2 py-1 text-[10px] cursor-pointer"
                        >
                          {sub.status === 'subscribed' ? 'Unsubscribe' : 'Reactivate'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminApi.deleteSubscriber(sub.id);
                            loadSubscribers();
                          }}
                          className="text-[#FCA5A5] hover:underline font-mono text-[10px] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Newsletter Broadcast Composer */}
            <section className="lg:col-span-5 p-5 rounded bg-[#141A22] border border-[#30343A] space-y-4">
              <div className="border-b border-[#30343A] pb-3">
                <h3 className="font-mono uppercase text-[10.5px] tracking-[0.16em] text-[#C9AD7C]">
                  Newsletter Dispatch
                </h3>
              </div>

              {!subStats.smtpConfigured && (
                <CapabilityNotice
                  mode="warning"
                  title="SMTP Provider Required for Delivery"
                  description="SMTP_USER / SMTP_PASS are not configured in backend/.env. Configure Resend, SendGrid, Amazon SES, or Postmark SMTP credentials before sending live broadcasts."
                />
              )}

              <form onSubmit={handleSendNewsletter} className="space-y-3">
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A4A6AA] mb-1">
                    Subject Line
                  </label>
                  <input
                    type="text"
                    value={dispatchSubject}
                    onChange={(e) => setDispatchSubject(e.target.value)}
                    placeholder="Winter Himalayan Rail Dispatches..."
                    className="atelier-input w-full h-9 px-3"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase text-[#A4A6AA] mb-1">
                    Dispatch Body
                  </label>
                  <textarea
                    rows={6}
                    value={dispatchContent}
                    onChange={(e) => setDispatchContent(e.target.value)}
                    placeholder="Write your travel update for active subscribers..."
                    className="atelier-input w-full p-3 resize-y"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sendingDispatch}
                  className="atelier-btn-brass w-full h-10 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {sendingDispatch ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {sendingDispatch
                      ? 'Sending...'
                      : `Send to ${subStats.subscribedCount} Subscriber(s)`}
                  </span>
                </button>
              </form>
            </section>
          </div>
        </div>
      )}

      {/* Create / Edit Story Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm overflow-y-auto"
        >
          <form
            onSubmit={handleSaveStory}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded border border-[#C9AD7C]/40 bg-[#141A22] p-6 space-y-4 text-xs shadow-2xl my-8"
          >
            <div className="flex items-center justify-between border-b border-[#30343A] pb-3">
              <h3 className="font-atelier text-2xl text-[#F5F2EA]">
                {editingId ? 'Edit Travel Story' : 'Create Travel Story'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-[#A4A6AA] hover:text-[#F5F2EA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-mono text-[10px] uppercase text-[#A4A6AA] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Dawn Trains Across the Western Ghats"
                  className="atelier-input w-full h-9 px-3"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-[#A4A6AA] mb-1">
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="atelier-input w-full h-9 px-3"
                >
                  {STORY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-[#A4A6AA] mb-1">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  className="atelier-input w-full h-9 px-3"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-[#A4A6AA] mb-1">
                  Author
                </label>
                <input
                  type="text"
                  value={form.author}
                  onChange={(e) => setForm((p) => ({ ...p, author: e.target.value }))}
                  className="atelier-input w-full h-9 px-3"
                />
              </div>

              <div>
                <label className="block font-mono text-[10px] uppercase text-[#A4A6AA] mb-1">
                  Reading Time
                </label>
                <input
                  type="text"
                  value={form.reading_time}
                  onChange={(e) => setForm((p) => ({ ...p, reading_time: e.target.value }))}
                  placeholder="4 Min Read"
                  className="atelier-input w-full h-9 px-3"
                />
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label className="block font-mono text-[10px] uppercase text-[#A4A6AA]">
                  Cover Image (URL, Preset, or Upload)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={form.cover_image}
                    onChange={(e) => setForm((p) => ({ ...p, cover_image: e.target.value }))}
                    placeholder="https://... or /uploads/stories/..."
                    className="atelier-input flex-1 h-9 px-3"
                  />
                  <label className="atelier-btn-ghost h-9 px-3 inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    {uploadingCover ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="w-3.5 h-3.5 text-[#C9AD7C]" />
                    )}
                    <span>{uploadingCover ? 'Uploading...' : 'Upload Image'}</span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={handleCoverUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_COVERS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, cover_image: preset.url }))}
                      className="px-2 py-1 rounded bg-[#0A0E14] border border-[#30343A] hover:border-[#C9AD7C]/50 text-[10px] font-mono text-[#A4A6AA] hover:text-[#F5F2EC] cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-mono text-[10px] uppercase text-[#A4A6AA] mb-1">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.short_description}
                  onChange={(e) => setForm((p) => ({ ...p, short_description: e.target.value }))}
                  placeholder="A concise editorial summary shown on the magazine card..."
                  className="atelier-input w-full p-2.5 resize-y"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-mono text-[10px] uppercase text-[#A4A6AA] mb-1">
                  Full Article Content
                </label>
                <textarea
                  rows={7}
                  required
                  value={form.content}
                  onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                  placeholder="Write the full travel story here (separate paragraphs with blank lines)..."
                  className="atelier-input w-full p-2.5 resize-y"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#30343A]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="atelier-btn-ghost px-4 py-2 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingStory}
                className="atelier-btn-brass px-5 py-2 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {savingStory && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{editingId ? 'Save Changes' : 'Create Story'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
