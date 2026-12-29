'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Hotel = sequelize.define('Hotel', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  slug_id: { type: DataTypes.STRING(180), allowNull: false, unique: true },
  name: { type: DataTypes.STRING(255), allowNull: false },
  city_id: { type: DataTypes.INTEGER, allowNull: true },
  city_normalized: { type: DataTypes.STRING(120), allowNull: false },
  destination_id: { type: DataTypes.INTEGER, allowNull: true },
  rating: { type: DataTypes.DECIMAL(3, 2), allowNull: true },
  rating_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  price_inr: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  hotel_type: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'Hotel' },
  category: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'Budget & Value' },
  is_hostel: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  has_restaurant: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  check_in: { type: DataTypes.STRING(30), allowNull: false, defaultValue: '12:00 PM' },
  check_out: { type: DataTypes.STRING(30), allowNull: false, defaultValue: '11:00 AM' },
  source_dataset: { type: DataTypes.STRING(120), allowNull: true },
}, {
  tableName: 'hotels',
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['city_normalized'] },
    { fields: ['category'] },
    { fields: ['price_inr'] },
    { fields: ['rating'] },
  ],
});

module.exports = Hotel;
