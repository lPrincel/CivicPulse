const mongoose = require('mongoose');
const crypto = require('crypto');
const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const { getEnv } = require('../config/env');

const scryptAsync = promisify(crypto.scrypt);

const SALT_BYTES = 16;
const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 };
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const JWT_ISSUER = 'civicpulse-api';
const JWT_ALGORITHM = 'HS256';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters']
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, 'Email cannot exceed 254 characters'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address']
    },
    role: {
      type: String,
      enum: ['citizen', 'admin'],
      default: 'citizen'
    },
    department: {
      type: String,
      trim: true,
      maxlength: [100, 'Department cannot exceed 100 characters'],
      default: 'Community Resident'
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    salt: {
      type: String,
      required: true,
      select: false
    }
  },
  {
    timestamps: true
  }
);

userSchema.methods.setPassword = async function (password) {
  if (typeof password !== 'string') {
    throw new Error('Password must be a string.');
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`);
  }

  const salt = crypto.randomBytes(SALT_BYTES).toString('hex');
  const derivedKey = await scryptAsync(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);

  this.salt = salt;
  this.passwordHash = derivedKey.toString('hex');
};

userSchema.methods.verifyPassword = async function (password) {
  if (typeof password !== 'string' || password.length === 0 || password.length > MAX_PASSWORD_LENGTH) {
    return false;
  }
  if (!this.salt || !this.passwordHash) {
    return false;
  }

  const derivedKey = await scryptAsync(password, this.salt, KEY_LENGTH, SCRYPT_OPTIONS);
  const storedKey = Buffer.from(this.passwordHash, 'hex');

  if (derivedKey.length !== storedKey.length) {
    return false;
  }

  return crypto.timingSafeEqual(derivedKey, storedKey);
};

userSchema.methods.generateToken = function () {
  const { JWT_SECRET, JWT_EXPIRES_IN } = getEnv();
  return jwt.sign(
    {
      sub: String(this._id),
      role: this.role
    },
    JWT_SECRET,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: JWT_EXPIRES_IN,
      issuer: JWT_ISSUER
    }
  );
};

userSchema.statics.verifyToken = function (token) {
  const { JWT_SECRET } = getEnv();
  return jwt.verify(token, JWT_SECRET, {
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER
  });
};

userSchema.methods.toPublicJSON = function () {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    role: this.role,
    department: this.department,
    createdAt: this.createdAt
  };
};

module.exports = mongoose.model('User', userSchema);
module.exports.MIN_PASSWORD_LENGTH = MIN_PASSWORD_LENGTH;
module.exports.MAX_PASSWORD_LENGTH = MAX_PASSWORD_LENGTH;
