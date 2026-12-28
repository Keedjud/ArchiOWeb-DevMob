import mongoose from 'mongoose';

// A JWT that was revoked before its expiry (at logout). Its id (`jti` claim)
// is kept only until the token would have expired anyway: MongoDB then
// deletes the document by itself thanks to the TTL index below.
const revokedTokenSchema = new mongoose.Schema({
  jti: {
    type: String,
    required: true,
    unique: true,
  },
  expiresAt: {
    type: Date,
    required: true,
  },
});

// TTL index: a document is deleted as soon as its `expiresAt` is past
// (MongoDB checks about once a minute).
revokedTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model('RevokedToken', revokedTokenSchema);
