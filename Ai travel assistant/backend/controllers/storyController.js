const { Op } = require('sequelize');
const { Story } = require('../models');

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 160);
}

async function generateUniqueSlug(title, excludeId = null) {
  const base = slugify(title) || `story-${Date.now()}`;
  let candidate = base;
  let counter = 1;
  while (true) {
    const where = excludeId
      ? { slug: candidate, id: { [Op.ne]: excludeId } }
      : { slug: candidate };
    const existing = await Story.findOne({ where, attributes: ['id'] });
    if (!existing) return candidate;
    candidate = `${base}-${counter++}`;
  }
}

function normalizeImageUrl(val) {
  if (!val || typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/images/')
  ) {
    return trimmed;
  }
  return null;
}

exports.getPublishedStories = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 6));
    const offset = (page - 1) * limit;
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where = { status: 'published' };
    if (category && category !== 'All' && Story.CATEGORIES.includes(category)) {
      where.category = category;
    }
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { short_description: { [Op.iLike]: `%${search}%` } },
        { author: { [Op.iLike]: `%${search}%` } },
        { category: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { count, rows } = await Story.findAndCountAll({
      where,
      order: [
        ['published_at', 'DESC'],
        ['created_at', 'DESC'],
      ],
      limit,
      offset,
    });

    const totalPages = Math.max(1, Math.ceil(count / limit));
    res.json({
      stories: rows,
      total: count,
      page,
      limit,
      totalPages,
      hasMore: page < totalPages,
      categories: Story.CATEGORIES,
    });
  } catch (error) {
    console.error('[Stories] Error fetching published stories:', error);
    res.status(500).json({ message: 'Failed to load travel stories.' });
  }
};

exports.getPublishedStoryByIdOrSlug = async (req, res) => {
  try {
    const param = String(req.params.idOrSlug || '').trim();
    if (!param) {
      return res.status(400).json({ message: 'Story identifier is required.' });
    }
    const isNumeric = /^\d+$/.test(param);
    const where = isNumeric
      ? { [Op.or]: [{ id: Number(param) }, { slug: param }], status: 'published' }
      : { slug: param, status: 'published' };

    const story = await Story.findOne({ where });
    if (!story) {
      return res.status(404).json({ message: 'Story not found.' });
    }
    res.json({ story });
  } catch (error) {
    console.error('[Stories] Error fetching story detail:', error);
    res.status(500).json({ message: 'Failed to load story.' });
  }
};

exports.getAdminStories = async (req, res) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where = {};
    if (category && category !== 'All' && Story.CATEGORIES.includes(category)) {
      where.category = category;
    }
    if (status === 'published' || status === 'draft') {
      where.status = status;
    }
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { short_description: { [Op.iLike]: `%${search}%` } },
        { author: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const stories = await Story.findAll({
      where,
      order: [['created_at', 'DESC']],
    });

    res.json({ stories, categories: Story.CATEGORIES });
  } catch (error) {
    console.error('[Admin Stories] Error fetching stories:', error);
    res.status(500).json({ message: 'Failed to fetch stories.' });
  }
};

exports.createStory = async (req, res) => {
  try {
    const {
      title,
      short_description,
      category,
      cover_image,
      author,
      reading_time,
      content,
      status = 'draft',
    } = req.body;

    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Story title is required.' });
    }
    if (!short_description || !String(short_description).trim()) {
      return res.status(400).json({ message: 'Short description is required.' });
    }
    if (!content || !String(content).trim()) {
      return res.status(400).json({ message: 'Full article content is required.' });
    }
    const validCategory = Story.CATEGORIES.includes(category) ? category : 'Travel Guides';
    const validStatus = status === 'published' ? 'published' : 'draft';
    const slug = await generateUniqueSlug(title);

    const story = await Story.create({
      slug,
      title: String(title).trim(),
      short_description: String(short_description).trim(),
      category: validCategory,
      cover_image: normalizeImageUrl(cover_image),
      author: String(author || 'Aveora Editorial').trim(),
      reading_time: String(reading_time || '4 Min Read').trim(),
      content: String(content).trim(),
      status: validStatus,
      published_at: validStatus === 'published' ? new Date() : null,
    });

    res.status(201).json({ message: 'Story created successfully.', story });
  } catch (error) {
    console.error('[Admin Stories] Error creating story:', error);
    res.status(500).json({ message: 'Failed to create story.' });
  }
};

exports.updateStory = async (req, res) => {
  try {
    const story = await Story.findByPk(req.params.id);
    if (!story) {
      return res.status(404).json({ message: 'Story not found.' });
    }

    const {
      title,
      short_description,
      category,
      cover_image,
      author,
      reading_time,
      content,
      status,
    } = req.body;

    if (title !== undefined && String(title).trim()) {
      story.title = String(title).trim();
      story.slug = await generateUniqueSlug(story.title, story.id);
    }
    if (short_description !== undefined) {
      story.short_description = String(short_description).trim();
    }
    if (category !== undefined && Story.CATEGORIES.includes(category)) {
      story.category = category;
    }
    if (cover_image !== undefined) {
      story.cover_image = normalizeImageUrl(cover_image);
    }
    if (author !== undefined && String(author).trim()) {
      story.author = String(author).trim();
    }
    if (reading_time !== undefined && String(reading_time).trim()) {
      story.reading_time = String(reading_time).trim();
    }
    if (content !== undefined) {
      story.content = String(content).trim();
    }
    if (status === 'published' || status === 'draft') {
      story.status = status;
      if (status === 'published' && !story.published_at) {
        story.published_at = new Date();
      }
    }

    await story.save();
    res.json({ message: 'Story updated successfully.', story });
  } catch (error) {
    console.error('[Admin Stories] Error updating story:', error);
    res.status(500).json({ message: 'Failed to update story.' });
  }
};

exports.toggleStoryStatus = async (req, res) => {
  try {
    const story = await Story.findByPk(req.params.id);
    if (!story) {
      return res.status(404).json({ message: 'Story not found.' });
    }
    const nextStatus =
      req.body?.status === 'published' || req.body?.status === 'draft'
        ? req.body.status
        : story.status === 'published'
        ? 'draft'
        : 'published';

    story.status = nextStatus;
    if (nextStatus === 'published' && !story.published_at) {
      story.published_at = new Date();
    }
    await story.save();

    res.json({
      message: nextStatus === 'published' ? 'Story published.' : 'Story moved to drafts.',
      story,
    });
  } catch (error) {
    console.error('[Admin Stories] Error toggling status:', error);
    res.status(500).json({ message: 'Failed to update story status.' });
  }
};

exports.deleteStory = async (req, res) => {
  try {
    const story = await Story.findByPk(req.params.id);
    if (!story) {
      return res.status(404).json({ message: 'Story not found.' });
    }
    await story.destroy();
    res.json({ message: 'Story deleted successfully.' });
  } catch (error) {
    console.error('[Admin Stories] Error deleting story:', error);
    res.status(500).json({ message: 'Failed to delete story.' });
  }
};

exports.uploadStoryCover = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Cover image file is required (JPG, PNG, or WEBP).' });
  }
  const coverUrl = `/uploads/stories/${req.file.filename}`;
  res.status(201).json({
    message: 'Cover image uploaded.',
    cover_image: coverUrl,
  });
};
