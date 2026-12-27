const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const TransportOperator = sequelize.define('TransportOperator', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  operator_name: { type: DataTypes.STRING(150), allowNull: false },
  transport_type: { type: DataTypes.STRING(30), allowNull: false },
  logo_url: { type: DataTypes.STRING(500), allowNull: true },
  contact_details: { type: DataTypes.JSONB, allowNull: true },
  website: { type: DataTypes.STRING(300), allowNull: true },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  tableName: 'transport_operators',
  timestamps: false,
});

module.exports = TransportOperator;
