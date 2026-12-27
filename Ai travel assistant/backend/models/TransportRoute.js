const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TransportRoute = sequelize.define('TransportRoute', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  origin_city_id: { type: DataTypes.INTEGER, allowNull: false },
  destination_city_id: { type: DataTypes.INTEGER, allowNull: false },
  distance_km: { type: DataTypes.DECIMAL(8, 2), allowNull: false },
  estimated_duration_minutes: { type: DataTypes.INTEGER, allowNull: false },
  route_type: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'direct' },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  tableName: 'transport_routes',
  timestamps: false,
});

module.exports = TransportRoute;
