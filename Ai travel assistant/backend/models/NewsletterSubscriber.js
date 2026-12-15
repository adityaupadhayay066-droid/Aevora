const { DataTypes } = require('sequelize');
const crypto = require('crypto');
const sequelize = require('../config/db');

const NewsletterSubscriber = sequelize.define(
  'NewsletterSubscriber',
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true,
    },
    status: {
      type: DataTypes.ENUM('subscribed', 'unsubscribed'),
      allowNull: false,
      defaultValue: 'subscribed',
    },
    unsubscribe_token: {
      type: DataTypes.STRING(96),
      allowNull: false,
      unique: true,
      defaultValue: () => crypto.randomBytes(24).toString('hex'),
    },
    subscribed_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    unsubscribed_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    tableName: 'newsletter_subscribers',
    timestamps: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

module.exports = NewsletterSubscriber;
