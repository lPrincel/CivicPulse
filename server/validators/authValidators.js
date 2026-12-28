const { z } = require('zod');
const { MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH } = require('../models/User');

// Strict schema: rejects unexpected fields such as `role` or `department` to prevent privilege escalation
const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name cannot exceed 100 characters'),
    email: z.string().trim().toLowerCase().email('Please provide a valid email address').max(254),
    password: z
      .string()
      .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
      .max(MAX_PASSWORD_LENGTH, `Password cannot exceed ${MAX_PASSWORD_LENGTH} characters`)
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('Please provide a valid email address').max(254),
    password: z.string().min(1, 'Password is required').max(MAX_PASSWORD_LENGTH)
  })
  .strict();

module.exports = {
  registerSchema,
  loginSchema
};
