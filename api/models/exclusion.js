import mongoose from 'mongoose';

// A request, still open, to exclude a member from a group. Members vote for
// it; the document is deleted when the majority is reached (the member is
// then removed from the group) or when nobody votes for it any more.
// So an exclusion that exists is always an open one.
const exclusionSchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    excluded: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    votes: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: [
        {
          validator: function (votes) {
            return !votes.some((vote) => vote.equals(this.excluded));
          },
          message: 'A member cannot vote for their own exclusion',
        },
        {
          validator: function (votes) {
            const ids = votes.map((vote) => vote.toString());
            return new Set(ids).size === ids.length;
          },
          message: 'A member can only vote once',
        },
      ],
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

// Only one open exclusion for the same member of the same group.
exclusionSchema.index(
  {
    group: 1,
    excluded: 1,
  },
  {
    unique: true,
  },
);

export default mongoose.model('Exclusion', exclusionSchema);
