'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const HotelRoomType = sequelize.define('HotelRoomType', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  hotel_id: { type: DataTypes.INTEGER, allowNull: false },
  room_code: { type: DataTypes.STRING(80), allowNull: false },
  room_name: { type: DataTypes.STRING(180), allowNull: false },
  bed_type: { type: DataTypes.STRING(120), allowNull: false, defaultValue: '1 Queen Bed' },
  capacity_label: { type: DataTypes.STRING(60), allowNull: false, defaultValue: '2 Adults' },
  price_per_night_inr: { type: DataTypes.INTEGER, allowNull: false },
  available_units: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 4 },
  meal_plan: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'Room Only' },
}, {
  tableName: 'hotel_room_types',
  timestamps: true,
  underscored: true,
  indexes: [
    { unique: true, fields: ['hotel_id', 'room_code'] },
  ],
});

module.exports = HotelRoomType;
