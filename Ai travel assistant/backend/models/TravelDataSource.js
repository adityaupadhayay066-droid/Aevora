'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TravelDataSource = sequelize.define('TravelDataSource', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  source_url: { type: DataTypes.STRING(512), allowNull: false, unique: true },
  domain: { type: DataTypes.STRING(150), allowNull: false },
  source_type: {
    type: DataTypes.ENUM('rail_aggregator', 'flight_aggregator', 'bus_operator', 'travel_blog', 'official_provider', 'unknown'),
    allowNull: false,
    defaultValue: 'unknown',
  },
  reliability_tier: {
    type: DataTypes.ENUM('high', 'medium', 'low'),
    allowNull: false,
    defaultValue: 'medium',
  },
  last_checked_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'travel_data_sources',
  timestamps: true,
  underscored: true,
});

module.exports = TravelDataSource;
