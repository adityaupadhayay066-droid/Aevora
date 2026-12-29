'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TravelRouteLeg = sequelize.define('TravelRouteLeg', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  travel_route_id: { type: DataTypes.INTEGER, allowNull: false },
  leg_no: { type: DataTypes.INTEGER, allowNull: false },
  from_city: { type: DataTypes.STRING(120), allowNull: false },
  from_city_normalized: { type: DataTypes.STRING(120), allowNull: false },
  to_city: { type: DataTypes.STRING(120), allowNull: false },
  to_city_normalized: { type: DataTypes.STRING(120), allowNull: false },
  duration_raw: { type: DataTypes.STRING(40), allowNull: true },
  duration_min_hours: { type: DataTypes.FLOAT, allowNull: true },
  duration_max_hours: { type: DataTypes.FLOAT, allowNull: true },
  continuity_status: {
    type: DataTypes.ENUM('valid', 'broken'),
    allowNull: false,
    defaultValue: 'valid',
  },
}, {
  tableName: 'route_legs',
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['travel_route_id', 'leg_no'] },
    { fields: ['from_city_normalized', 'to_city_normalized'] },
  ],
});

module.exports = TravelRouteLeg;
