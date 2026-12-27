const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TransportFare = sequelize.define('TransportFare', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  service_id: { type: DataTypes.INTEGER, allowNull: false },
  seat_class: { type: DataTypes.STRING(80), allowNull: false },
  base_price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  taxes: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
  total_price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'INR' },
  updated_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'transport_fares',
  timestamps: false,
});

module.exports = TransportFare;
