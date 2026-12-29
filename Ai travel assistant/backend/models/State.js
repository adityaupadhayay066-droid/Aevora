'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const State = sequelize.define('State', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  name: { type: DataTypes.STRING(120), allowNull: false },
  name_normalized: { type: DataTypes.STRING(120), allowNull: false, unique: true },
  country: { type: DataTypes.STRING(120), allowNull: false, defaultValue: 'India' },
}, {
  tableName: 'states',
  timestamps: true,
  underscored: true,
});

module.exports = State;
