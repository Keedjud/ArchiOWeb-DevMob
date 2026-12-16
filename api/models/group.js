import mongoose from 'mongoose';

// A group of enemies, created by at least 3 people present together.
const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    members: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: [
        {
          // Only checked at creation: the group can shrink later
          // (exclusions).
          validator: function (members) {
            return !this.isNew || members.length >= 3;
          },
          message: 'A group needs at least 3 members when it is created',
        },
        {
          validator: function (members) {
            const ids = members.map((member) => member.toString());
            return new Set(ids).size === ids.length;
          },
          message: 'A user can only be a member of a group once',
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

export default mongoose.model('Group', groupSchema);
