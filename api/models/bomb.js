import mongoose from 'mongoose';

// A GeoJSON point. MongoDB stores the coordinates as [longitude, latitude],
// in this order.
const pointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point',
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: function (coordinates) {
          const [longitude, latitude] = coordinates;
          return (
            coordinates.length === 2 &&
            longitude >= -180 &&
            longitude <= 180 &&
            latitude >= -90 &&
            latitude <= 90
          );
        },
        message: 'Coordinates must be [longitude, latitude]',
      },
    },
  },
  {
    _id: false,
  },
);

// Present only once the bomb is placed.
const placementSchema = new mongoose.Schema(
  {
    at: {
      type: Date,
      required: true,
      default: Date.now,
    },
    location: {
      type: pointSchema,
      required: true,
    },
    // Set to true by the server once no target is within 20 m (C11).
    armed: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  {
    _id: false,
  },
);

// Present only once the bomb has exploded (a bomb explodes only once).
const explosionSchema = new mongoose.Schema(
  {
    at: {
      type: Date,
      required: true,
      default: Date.now,
    },
    victim: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    ownerNotified: {
      type: Boolean,
      required: true,
      default: false,
    },
    victimNotified: {
      type: Boolean,
      required: true,
      default: false,
    },
  },
  {
    _id: false,
  },
);

// The targets of a bomb are not stored: they are computed on every read
// (the members of `group`, or the enemies of `owner` if there is no group),
// so that they follow the changes of the group and of the enemies.
const bombSchema = new mongoose.Schema(
  {
    message: {
      type: String,
      required: true,
      trim: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Optional: without a group, the bomb targets every enemy of the owner.
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
    },
    placement: placementSchema,
    explosion: explosionSchema,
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

// Lets MongoDB find the placed bombs near a position ($near, $geoWithin).
bombSchema.index({
  'placement.location': '2dsphere',
});

export default mongoose.model('Bomb', bombSchema);
