'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const DestinationActivity = sequelize.define('DestinationActivity', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  destination_id: { type: DataTypes.INTEGER, allowNull: false },
  name: { type: DataTypes.STRING(180), allowNull: false },
  category: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'Attraction' },
  description: { type: DataTypes.TEXT, allowNull: true },
  estimated_cost_inr: { type: DataTypes.INTEGER, allowNull: true },
  duration_hours: { type: DataTypes.FLOAT, allowNull: true },
}, {
  tableName: 'destination_activities',
  timestamps: true,
  underscored: true,
  indexes: [
    { unique: true, fields: ['destination_id', 'name'] },
  ],
});

module.exports = DestinationActivity;
