'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const DatasetImportLog = sequelize.define('DatasetImportLog', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  dataset_name: { type: DataTypes.STRING(180), allowNull: false },
  dataset_version: { type: DataTypes.STRING(64), allowNull: false },
  file_hash: { type: DataTypes.STRING(64), allowNull: false },
  total_rows: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  verified_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  unverified_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  conflicting_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  outdated_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  issues_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  status: {
    type: DataTypes.ENUM('completed', 'completed_with_warnings', 'failed'),
    allowNull: false,
    defaultValue: 'completed',
  },
  report_json: { type: DataTypes.JSONB, allowNull: true },
  imported_by: { type: DataTypes.INTEGER, allowNull: true },
  imported_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
}, {
  tableName: 'dataset_import_logs',
  timestamps: true,
  underscored: true,
});

module.exports = DatasetImportLog;
