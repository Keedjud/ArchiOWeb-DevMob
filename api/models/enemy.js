import mongoose from 'mongoose';

// A mutual enmity between two users, created face to face.
// The link has no direction: "A is the enemy of B" and "B is the enemy
// of A" are the same document.
const enemySchema = new mongoose.Schema(
  {
    user1: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    user2: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      validate: {
        validator: function (user2) {
          return !this.user1?.equals(user2);
        },
        message: 'A user cannot be their own enemy',
      },
    },
  },
  {
    timestamps: {
      createdAt: true,
      updatedAt: false,
    },
    toJSON: {
      transform(doc, json) {
        json.id = json._id.toString();
        delete json._id;
        delete json.__v;
        return json;
      },
    },
  },
);

// Always stores the smaller id in user1, so that a pair has only one
// possible order and the unique index below catches (B, A) after (A, B).
enemySchema.pre('validate', function () {
  if (
    this.user1 &&
    this.user2 &&
    this.user1.toString() > this.user2.toString()
  ) {
    [this.user1, this.user2] = [this.user2, this.user1];
  }
});

enemySchema.index({ user1: 1, user2: 1 }, { unique: true });

export default mongoose.model('Enemy', enemySchema);
