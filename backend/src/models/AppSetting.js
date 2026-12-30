const mongoose = require('mongoose');

/** Settings the server makes for itself and keeps, such as its push keys. */
const AppSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { versionKey: false, timestamps: true }
);

module.exports = mongoose.model('AppSetting', AppSettingSchema);
