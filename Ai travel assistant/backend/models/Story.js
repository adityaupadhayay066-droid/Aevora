const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const STORY_CATEGORIES = [
  'Hidden Gems',
  'Adventure & Nature',
  'Cultural Experiences',
  'Weekend Getaways',
  'Food & Travel',
  'Travel Guides',
];

const Story = sequelize.define(
  'Story',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    slug: {
      type: DataTypes.STRING(200),
      allowNull: false,
      unique: true,
    },
    title: {
      type: DataTypes.STRING(220),
      allowNull: false,
    },
    short_description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    category: {
      type: DataTypes.ENUM(...STORY_CATEGORIES),
      allowNull: false,
      defaultValue: 'Travel Guides',
    },
    cover_image: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
    author: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: 'Aveora Editorial',
    },
    reading_time: {
      type: DataTypes.STRING(40),
      allowNull: false,
      defaultValue: '4 Min Read',
    },
    content: {
      type: DataTypes.TEXT('long'),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('published', 'draft'),
      allowNull: false,
      defaultValue: 'draft',
    },
    published_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: 'stories',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

Story.CATEGORIES = STORY_CATEGORIES;

module.exports = Story;
