/**
 * JWT helpers shared by auth routes and middleware.
 */

import jwt from 'jsonwebtoken';

// The fallback is public in the repo, so a production server must never use it (anyone could forge tokens).
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}
export const JWT_SECRET = process.env.JWT_SECRET || 'rideezz-dev-secret-change-me';

export const signToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role || 'rider' },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

export const verifyToken = (token) => jwt.verify(token, JWT_SECRET);
