'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const HotelAmenity = sequelize.define('HotelAmenity', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  hotel_id: { type: DataTypes.INTEGER, allowNull: false },
  amenity_name: { type: DataTypes.STRING(120), allowNull: false },
  amenity_normalized: { type: DataTypes.STRING(120), allowNull: false },
}, {
  tableName: 'hotel_amenities',
  timestamps: true,
  underscored: true,
  indexes: [
    { unique: true, fields: ['hotel_id', 'amenity_normalized'] },
    { fields: ['amenity_normalized'] },
  ],
});

module.exports = HotelAmenity;
