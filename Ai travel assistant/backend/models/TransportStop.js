const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TransportStop = sequelize.define('TransportStop', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  service_id: { type: DataTypes.INTEGER, allowNull: false },
  stop_name: { type: DataTypes.STRING(200), allowNull: false },
  stop_city: { type: DataTypes.STRING(120), allowNull: false },
  arrival_time: { type: DataTypes.STRING(20), allowNull: true },
  departure_time: { type: DataTypes.STRING(20), allowNull: true },
  stop_order: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'transport_stops',
  timestamps: false,
});

module.exports = TransportStop;
