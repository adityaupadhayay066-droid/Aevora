const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const OtpVerification = sequelize.define('OtpVerification', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  booking_id: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  otp_code: {
    type: DataTypes.STRING,
    allowNull: true
  },
  otp_hash: {
    type: DataTypes.STRING(128),
    allowNull: true
  },
  type: {
    type: DataTypes.ENUM('email', 'phone'),
    allowNull: false
  },
  purpose: {
    type: DataTypes.ENUM('registration', 'login_2fa', 'admin_2fa', 'device_verify', 'password_reset', 'booking_verify'),
    allowNull: false,
    defaultValue: 'registration'
  },
  expires_at: {
    type: DataTypes.DATE,
    allowNull: false
  },
  verified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  attempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  max_attempts: {
    type: DataTypes.INTEGER,
    defaultValue: 5
  },
  verified_at: {
    type: DataTypes.DATE,
    allowNull: true
  },
  consumed_at: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'otpverifications',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

module.exports = OtpVerification;
