const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TransportService = sequelize.define('TransportService', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  operator_id: { type: DataTypes.INTEGER, allowNull: false },
  route_id: { type: DataTypes.INTEGER, allowNull: false },
  service_name: { type: DataTypes.STRING(200), allowNull: false },
  transport_type: { type: DataTypes.STRING(30), allowNull: false },
  departure_location: { type: DataTypes.STRING(200), allowNull: false },
  arrival_location: { type: DataTypes.STRING(200), allowNull: false },
  departure_time: { type: DataTypes.STRING(20), allowNull: false },
  arrival_time: { type: DataTypes.STRING(20), allowNull: false },
  duration_minutes: { type: DataTypes.INTEGER, allowNull: false },
  base_fare: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  available_seats: { type: DataTypes.INTEGER, allowNull: true },
  travel_date: { type: DataTypes.DATEONLY, allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  data_source: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'reference_sample' },
  verification_status: { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'sample_reference' },
  cancellation_policy: { type: DataTypes.STRING(300), allowNull: true },
  legs_metadata: { type: DataTypes.JSONB, allowNull: true },
  last_verified_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'transport_services',
  timestamps: false,
});

module.exports = TransportService;
