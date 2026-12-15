import api from '../api';

export const STORY_CATEGORIES = [
  'Hidden Gems',
  'Adventure & Nature',
  'Cultural Experiences',
  'Weekend Getaways',
  'Food & Travel',
  'Travel Guides',
];

export const storiesApi = {
  getPublishedStories: async (params = {}) =>
    (await api.get('/stories', { params })).data,
  getStoryBySlug: async (idOrSlug) =>
    (await api.get(`/stories/${encodeURIComponent(idOrSlug)}`)).data,
};

export const newsletterApi = {
  subscribe: async (email) =>
    (await api.post('/newsletter/subscribe', { email })).data,
  unsubscribe: async ({ email, token } = {}) =>
    token
      ? (await api.get(`/newsletter/unsubscribe/${encodeURIComponent(token)}`)).data
      : (await api.post('/newsletter/unsubscribe', { email })).data,
};
