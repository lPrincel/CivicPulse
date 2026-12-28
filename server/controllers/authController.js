const User = require('../models/User');
const AppError = require('../utils/AppError');

/**
 * POST /api/auth/register
 * Public signup ALWAYS creates a citizen account. Role cannot be supplied by clients.
 */
const register = async (req, res, next) => {
  try {
    const { name, email, password } = req.validated.body;

    const existingUser = await User.findOne({ email }).select('_id').lean();
    if (existingUser) {
      throw new AppError(409, 'An account with this email already exists.', {
        code: 'EMAIL_EXISTS'
      });
    }

    const user = new User({
      name,
      email,
      role: 'citizen',
      department: 'Community Resident'
    });

    await user.setPassword(password);
    await user.save();

    const token = user.generateToken();

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: user.toPublicJSON()
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * POST /api/auth/login
 */
const login = async (req, res, next) => {
  try {
    const { email, password } = req.validated.body;

    const user = await User.findOne({ email }).select('+passwordHash +salt');
    if (!user) {
      throw new AppError(401, 'Invalid email or password.', {
        code: 'INVALID_CREDENTIALS'
      });
    }

    const isMatch = await user.verifyPassword(password);
    if (!isMatch) {
      throw new AppError(401, 'Invalid email or password.', {
        code: 'INVALID_CREDENTIALS'
      });
    }

    const token = user.generateToken();

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: user.toPublicJSON()
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * GET /api/auth/me
 */
const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user.toPublicJSON()
  });
};

module.exports = {
  register,
  login,
  getMe
};
