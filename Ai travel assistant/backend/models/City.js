const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const City = sequelize.define('City', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  city_name: { type: DataTypes.STRING(120), allowNull: false },
  state: { type: DataTypes.STRING(120), allowNull: false, defaultValue: '' },
  country: { type: DataTypes.STRING(120), allowNull: false, defaultValue: 'India' },
  airport_code: { type: DataTypes.STRING(16), allowNull: true },
  railway_station_code: { type: DataTypes.STRING(16), allowNull: true },
  latitude: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
  longitude: { type: DataTypes.DECIMAL(10, 6), allowNull: false },
}, {
  tableName: 'cities',
  timestamps: false,
});

module.exports = City;
