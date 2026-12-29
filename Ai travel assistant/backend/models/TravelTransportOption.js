'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TravelTransportOption = sequelize.define('TravelTransportOption', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  route_leg_id: { type: DataTypes.INTEGER, allowNull: false },
  travel_route_id: { type: DataTypes.INTEGER, allowNull: false },
  mode: { type: DataTypes.STRING(40), allowNull: false },
  class_or_type: { type: DataTypes.STRING(120), allowNull: false },
  price_min_inr: { type: DataTypes.INTEGER, allowNull: false },
  price_max_inr: { type: DataTypes.INTEGER, allowNull: false },
  price_unit: {
    type: DataTypes.ENUM('per person', 'per vehicle'),
    allowNull: false,
    defaultValue: 'per person',
  },
  duration_raw: { type: DataTypes.STRING(40), allowNull: true },
  duration_min_hours: { type: DataTypes.FLOAT, allowNull: true },
  duration_max_hours: { type: DataTypes.FLOAT, allowNull: true },
  source_id: { type: DataTypes.INTEGER, allowNull: true },
  verification_status: {
    type: DataTypes.ENUM('verified', 'unverified_reference', 'conflicting', 'outdated'),
    allowNull: false,
    defaultValue: 'unverified_reference',
  },
  is_reference_only: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  row_hash: { type: DataTypes.STRING(64), allowNull: false },
}, {
  tableName: 'travel_transport_options',
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['travel_route_id', 'mode'] },
    { fields: ['verification_status'] },
    { fields: ['row_hash'] },
  ],
});

module.exports = TravelTransportOption;
