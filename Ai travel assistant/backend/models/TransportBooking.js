const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TransportBooking = sequelize.define('TransportBooking', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  service_id: { type: DataTypes.INTEGER, allowNull: false },
  booking_reference: { type: DataTypes.STRING(64), allowNull: false, unique: true },
  travel_date: { type: DataTypes.DATEONLY, allowNull: false },
  seat_class: { type: DataTypes.STRING(80), allowNull: false, defaultValue: 'Standard' },
  passenger_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  passenger_details: { type: DataTypes.JSONB, allowNull: false },
  total_amount: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  booking_status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'Pending' },
  payment_status: { type: DataTypes.STRING(40), allowNull: false, defaultValue: 'Unpaid' },
  created_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'transport_bookings',
  timestamps: false,
});

module.exports = TransportBooking;
