import jwt from 'jsonwebtoken'
import { Seller } from '../models/Seller.js'
import { User } from '../models/User.js'
import { toPublicUser } from '../utils/publicUser.js'

const cookieName = 'medaura_session'
const day = 24 * 60 * 60 * 1000

function sessionCookieOptions() {
  const sameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase()
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite,
    path: '/api',
    maxAge: day,
  }
}

function createSessionToken(user) {
  return jwt.sign({}, process.env.JWT_SECRET, {
    subject: user._id.toString(),
    issuer: 'medaura-api',
    audience: 'medaura-client',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  })
}

function respondWithSession(res, status, user) {
  res.cookie(cookieName, createSessionToken(user), sessionCookieOptions())
  res.status(status).json({
    success: true,
    data: { user: toPublicUser(user) },
  })
}

export async function register(req, res) {
  const { name, email, password, phone, accountType } = req.validatedBody
  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: accountType,
  })

  if (accountType === 'seller') {
    try {
      await Seller.create({ userId: user._id })
    } catch (error) {
      await User.deleteOne({ _id: user._id })
      throw error
    }
  }

  respondWithSession(res, 201, user)
}

export async function login(req, res) {
  const { email, password } = req.validatedBody
  const user = await User.findOne({ email }).select('+password')
  if (!user || !user.isActive || !(await user.comparePassword(password))) {
    res.status(401).json({
      success: false,
      error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' },
    })
    return
  }

  respondWithSession(res, 200, user)
}

export function logout(_req, res) {
  const { maxAge: _maxAge, ...clearOptions } = sessionCookieOptions()
  res.clearCookie(cookieName, clearOptions)
  res.status(200).json({
    success: true,
    data: { message: 'You have been signed out.' },
  })
}

export function currentUser(req, res) {
  res.status(200).json({
    success: true,
    data: { user: req.user ? toPublicUser(req.user) : null },
  })
}

export async function updateProfile(req, res) {
  req.user.name = req.validatedBody.name
  req.user.phone = req.validatedBody.phone
  await req.user.save()
  res.status(200).json({
    success: true,
    data: { user: toPublicUser(req.user) },
  })
}
