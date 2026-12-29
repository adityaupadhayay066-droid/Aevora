'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const DataValidationIssue = sequelize.define('DataValidationIssue', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  import_log_id: { type: DataTypes.INTEGER, allowNull: false },
  row_number: { type: DataTypes.INTEGER, allowNull: false },
  route_id: { type: DataTypes.STRING(40), allowNull: true },
  leg_no: { type: DataTypes.INTEGER, allowNull: true },
  issue_code: { type: DataTypes.STRING(64), allowNull: false },
  severity: {
    type: DataTypes.ENUM('error', 'warning', 'info'),
    allowNull: false,
    defaultValue: 'warning',
  },
  field_name: { type: DataTypes.STRING(80), allowNull: true },
  raw_value: { type: DataTypes.STRING(255), allowNull: true },
  message: { type: DataTypes.TEXT, allowNull: false },
  resolved: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, {
  tableName: 'data_validation_issues',
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['import_log_id'] },
    { fields: ['issue_code'] },
    { fields: ['severity'] },
  ],
});

module.exports = DataValidationIssue;
