'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const DestinationSeason = sequelize.define('DestinationSeason', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  destination_id: { type: DataTypes.INTEGER, allowNull: false },
  season_name: { type: DataTypes.STRING(80), allowNull: false },
  months_range: { type: DataTypes.STRING(80), allowNull: false },
  weather_summary: { type: DataTypes.TEXT, allowNull: true },
  is_peak_season: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, {
  tableName: 'destination_seasons',
  timestamps: true,
  underscored: true,
  indexes: [
    { unique: true, fields: ['destination_id', 'season_name'] },
  ],
});

module.exports = DestinationSeason;
