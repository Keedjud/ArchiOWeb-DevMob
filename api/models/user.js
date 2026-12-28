import bcrypt from 'bcrypt';
import mongoose from 'mongoose';

import { bcryptCost } from '../config.js';

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 30,
    },
    // Always a bcrypt hash: the clear password is hashed before saving.
    password: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
    toJSON: {
      // The JSON sent to clients has an `id` and never the password.
      transform(doc, json) {
        json.id = json._id.toString();
        delete json._id;
        delete json.__v;
        delete json.password;
        return json;
      },
    },
  },
);

// Hashes the password whenever it is set or changed.
userSchema.pre('save', async function () {
  if (this.isModified('password')) {
    this.password = await bcrypt.hash(this.password, bcryptCost);
  }
});

// Tells whether a clear password matches the stored hash (used at login).
userSchema.methods.checkPassword = function (password) {
  return bcrypt.compare(password, this.password);
};

export default mongoose.model('User', userSchema);
