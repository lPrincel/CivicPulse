const mongoose = require('mongoose');

const ISSUE_CATEGORIES = ['Roads', 'Sanitation', 'Electricity', 'Water', 'Safety'];
const ISSUE_URGENCIES = ['Low', 'Medium', 'High', 'Emergency'];
const ISSUE_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
const TRIAGE_STATUSES = ['PENDING', 'COMPLETED', 'FAILED'];

const URGENCY_RANK = {
  Low: 1,
  Medium: 2,
  High: 3,
  Emergency: 4
};

const isSafeImageUrl = (value) => {
  if (!value) return true;
  if (/^\/uploads\/[a-zA-Z0-9._-]+$/.test(value)) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
};

const isValidCoordinates = (coords) =>
  Array.isArray(coords) &&
  coords.length === 2 &&
  coords.every((n) => typeof n === 'number' && Number.isFinite(n)) &&
  coords[0] >= -180 &&
  coords[0] <= 180 &&
  coords[1] >= -90 &&
  coords[1] <= 90;

const geoPointSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      required: true,
      default: 'Point'
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: isValidCoordinates,
        message: 'location.coordinates must be [longitude, latitude] within valid WGS84 bounds.'
      }
    }
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    from: {
      type: String,
      enum: [...ISSUE_STATUSES, null],
      default: null
    },
    to: {
      type: String,
      enum: ISSUE_STATUSES,
      required: true
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Status note cannot exceed 500 characters'],
      default: ''
    },
    timestamp: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Issue title is required'],
      trim: true,
      maxlength: [140, 'Title cannot exceed 140 characters']
    },
    description: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: ISSUE_CATEGORIES,
        message: '{VALUE} is not a valid category'
      },
      default: 'Safety'
    },
    urgency: {
      type: String,
      required: [true, 'Urgency level is required'],
      enum: {
        values: ISSUE_URGENCIES,
        message: '{VALUE} is not a valid urgency level'
      },
      default: 'Medium'
    },
    urgencyRank: {
      type: Number,
      min: 1,
      max: 4,
      default: 2
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters']
    },
    // GeoJSON Point: coordinates MUST be ordered [longitude, latitude]
    location: {
      type: geoPointSchema,
      required: [true, 'GeoJSON location is required']
    },
    status: {
      type: String,
      enum: {
        values: ISSUE_STATUSES,
        message: '{VALUE} is not a valid status'
      },
      default: 'OPEN'
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: []
    },
    aiSummary: {
      type: String,
      trim: true,
      maxlength: [1000, 'AI summary cannot exceed 1000 characters'],
      default: ''
    },
    triageSource: {
      type: String,
      enum: ['gemini', 'fallback', 'manual'],
      default: 'fallback'
    },
    triageStatus: {
      type: String,
      enum: TRIAGE_STATUSES,
      default: 'COMPLETED'
    },
    upvotes: {
      type: Number,
      default: 1,
      min: 0
    },
    upvotedBy: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      default: [],
      select: false
    },
    isEscalated: {
      type: Boolean,
      default: false
    },
    escalatedAt: {
      type: Date,
      default: null
    },
    escalationReason: {
      type: String,
      trim: true,
      maxlength: [200, 'Escalation reason cannot exceed 200 characters'],
      default: ''
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    reporterName: {
      type: String,
      required: true,
      trim: true,
      maxlength: [100, 'Reporter name cannot exceed 100 characters']
    },
    reporterEmail: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [254, 'Reporter email cannot exceed 254 characters'],
      default: '',
      select: false
    },
    imageUrl: {
      type: String,
      trim: true,
      maxlength: [2048, 'Image URL cannot exceed 2048 characters'],
      default: '',
      validate: {
        validator: isSafeImageUrl,
        message: 'imageUrl must be an http(s) URL or a valid /uploads/ path (data URIs are not allowed).'
      }
    }
  },
  {
    timestamps: true
  }
);

issueSchema.pre('validate', function () {
  if (this.urgency && URGENCY_RANK[this.urgency]) {
    this.urgencyRank = URGENCY_RANK[this.urgency];
  }
});

// Single 2dsphere index on location for $geoNear and $geoWithin queries
issueSchema.index({ location: '2dsphere' });
issueSchema.index({ status: 1, urgencyRank: -1, createdAt: -1 });
issueSchema.index({ category: 1, status: 1, createdAt: -1 });
issueSchema.index({ reporter: 1, createdAt: -1 });
issueSchema.index({ urgencyRank: -1, createdAt: -1 });
issueSchema.index({ upvotes: -1, createdAt: -1 });
issueSchema.index({ title: 'text', description: 'text', address: 'text' });

const Issue = mongoose.model('Issue', issueSchema);

module.exports = Issue;
module.exports.ISSUE_CATEGORIES = ISSUE_CATEGORIES;
module.exports.ISSUE_URGENCIES = ISSUE_URGENCIES;
module.exports.ISSUE_STATUSES = ISSUE_STATUSES;
module.exports.TRIAGE_STATUSES = TRIAGE_STATUSES;
module.exports.URGENCY_RANK = URGENCY_RANK;
module.exports.isSafeImageUrl = isSafeImageUrl;
module.exports.isValidCoordinates = isValidCoordinates;
