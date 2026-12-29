'use strict';

const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const DestinationImage = sequelize.define('DestinationImage', {
  id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
  destination_id: { type: DataTypes.INTEGER, allowNull: false },
  image_url: { type: DataTypes.TEXT, allowNull: false },
  caption: { type: DataTypes.STRING(255), allowNull: true },
  is_primary: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
}, {
  tableName: 'destination_images',
  timestamps: true,
  underscored: true,
  indexes: [
    { fields: ['destination_id'] },
  ],
});

module.exports = DestinationImage;
