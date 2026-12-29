'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TravelRouteReference = sequelize.define('TravelRouteReference', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  dataset_version: { type: DataTypes.STRING(64), allowNull: false },
  origin_state: { type: DataTypes.STRING(120), allowNull: false },
  origin_city: { type: DataTypes.STRING(120), allowNull: false },
  origin_city_normalized: { type: DataTypes.STRING(120), allowNull: false },
  destination: { type: DataTypes.STRING(120), allowNull: false },
  destination_normalized: { type: DataTypes.STRING(120), allowNull: false },
  route_id: { type: DataTypes.STRING(40), allowNull: false },
  route_name: { type: DataTypes.STRING(255), allowNull: false },
  verification_status: {
    type: DataTypes.ENUM('verified', 'unverified_reference', 'conflicting', 'outdated'),
    allowNull: false,
    defaultValue: 'unverified_reference',
  },
  is_duplicate_of: { type: DataTypes.STRING(40), allowNull: true },
  continuity_valid: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  confidence_score: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0.5 },
  last_verified_at: { type: DataTypes.DATE, allowNull: true },
  imported_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'travel_routes',
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['origin_city_normalized', 'destination_normalized'] },
    { fields: ['route_id', 'dataset_version'] },
    { fields: ['verification_status'] },
  ],
});

module.exports = TravelRouteReference;
