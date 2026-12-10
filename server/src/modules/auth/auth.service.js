const { User } = require('../../models/User.model');
const bcrypt = require('bcryptjs');
const { recordAuditLog } = require('../../utils/audit.util');
const { StudentProfile } = require('../../models/StudentProfile.model');
const { OwnerProfile } = require('../../models/OwnerProfile.model');
const { Role } = require('../../constants/roles');
const { AppError } = require('../../utils/appError.util');
const { ErrorCode } = require('../../constants/errorCodes');
const {
  storeOtp,
  verifyOtp,
  checkSendRateLimit,
  recordSendAttempt,
  sendOtpSms,
  hasEmailDelivery,
  hasSmsDelivery,
} = require('../../utils/otp.util');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../../utils/jwt.util');
const redis = require('../../config/redis');
const { env } = require('../../config/env');

const REFRESH_TOKEN_PREFIX = 'refresh:';

/** Issue access + refresh token pair and store refresh in Redis */
const issueTokens = async (user) => {
  const payload = {
    _id: String(user._id),
    role: user.role,
    ...(user.name ? { name: user.name } : {}),
    ...(user.mobile ? { mobile: user.mobile } : {}),
    ...(user.email ? { email: user.email } : {}),
  };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  const refreshTtlSeconds = env.JWT_REFRESH_EXPIRES.endsWith('d')
    ? parseInt(env.JWT_REFRESH_EXPIRES, 10) * 86400
    : 604800;

  await redis.set(
    `${REFRESH_TOKEN_PREFIX}${payload._id}`,
    refreshToken,
    'EX',
    refreshTtlSeconds,
  );

  return { accessToken, refreshToken, user: payload };
};

/** Send OTP strictly to whichever contact (email or mobile) the user provided */
const sendOtpService = async (arg1, arg2) => {
  const mobile = typeof arg1 === 'object' && arg1 !== null ? arg1.mobile : arg1;
  const rawEmail = typeof arg1 === 'object' && arg1 !== null ? arg1.email : arg2;
  const mode = typeof arg1 === 'object' && arg1 !== null ? arg1.mode : undefined;
  const normalizedEmail = rawEmail ? rawEmail.trim().toLowerCase() : undefined;

  if (!mobile && normalizedEmail) {
    const existingUser = await User.findOne({ email: normalizedEmail }).select('email role isSuspended');

    if (mode === 'register') {
      if (existingUser) {
        throw new AppError(
          'Email already registered. Please sign in instead.',
          409,
          ErrorCode.ALREADY_EXISTS,
        );
      }
    } else {
      if (mode === 'login' && !existingUser) {
        throw new AppError(
          'No account found with this email. Please register first.',
          404,
          ErrorCode.NOT_FOUND,
        );
      }
      if (existingUser?.role === Role.ADMIN) {
        throw new AppError(
          'Admins must sign in via the Admin Console Login page.',
          403,
          ErrorCode.AUTH_FORBIDDEN,
        );
      }
      if (existingUser?.isSuspended) {
        throw new AppError('Account suspended', 403, ErrorCode.ACCOUNT_SUSPENDED);
      }
    }

    await checkSendRateLimit(normalizedEmail);
    const otp = await storeOtp(normalizedEmail);
    const result = await sendOtpSms(normalizedEmail, otp, normalizedEmail, { emailOnly: true });
    await recordSendAttempt(normalizedEmail);
    return result;
  }

  if (mobile) {
    if (!normalizedEmail && !hasSmsDelivery() && !env.ALLOW_DEV_OTP) {
      throw new AppError(
        'Mobile OTP service is unavailable for now. Please sign in or register using Email OTP.',
        503,
        ErrorCode.INTERNAL_ERROR,
      );
    }

    const existingUser = await User.findOne({ mobile }).select('role isSuspended');

    if (mode === 'register' && existingUser) {
      throw new AppError(
        'Mobile already registered. Please sign in instead.',
        409,
        ErrorCode.ALREADY_EXISTS,
      );
    }
    if (mode === 'login') {
      if (!existingUser) {
        throw new AppError(
          'No account found with this mobile number. Please register first.',
          404,
          ErrorCode.NOT_FOUND,
        );
      }
      if (existingUser.isSuspended) {
        throw new AppError('Account suspended', 403, ErrorCode.ACCOUNT_SUSPENDED);
      }
    }

    await checkSendRateLimit(mobile);
    const otp = await storeOtp(mobile);
    // Drop OTP only on what was provided (SMS for mobile-only, or email if explicitly provided)
    const result = await sendOtpSms(mobile, otp, normalizedEmail);
    await recordSendAttempt(mobile);
    return result;
  }

  throw new AppError(
    'Provide a valid mobile number or email address',
    400,
    ErrorCode.VALIDATION_ERROR,
  );
};

/** Register new student or owner after verifying email OTP or mobile OTP */
const registerService = async (arg1, arg2, arg3, arg4, arg5) => {
  const opts =
    typeof arg1 === 'object' && arg1 !== null
      ? arg1
      : { name: arg1, mobile: arg2, otp: arg3, role: arg4, email: arg5 };
  const { name, mobile, otp, role, otpChannel } = opts;
  const normalizedEmail = opts.email ? opts.email.trim().toLowerCase() : undefined;
  const usingEmailOtp = otpChannel === 'email' || Boolean(normalizedEmail && (!mobile || otpChannel !== 'mobile'));

  if (!mobile && !normalizedEmail) {
    throw new AppError(
      'Provide either a mobile number or an email address',
      400,
      ErrorCode.VALIDATION_ERROR,
    );
  }
  if (!mobile || !/^[6-9]\d{9}$/.test(mobile)) {
    throw new AppError(
      '10-digit mobile number is required for registration',
      422,
      ErrorCode.VALIDATION_ERROR,
    );
  }

  if (mobile) {
    const existing = await User.findOne({ mobile });
    if (existing) {
      throw new AppError('Mobile already registered', 409, ErrorCode.ALREADY_EXISTS);
    }
  }
  if (normalizedEmail) {
    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      throw new AppError('Email already registered', 409, ErrorCode.ALREADY_EXISTS);
    }
  }

  const otpIdentifier = usingEmailOtp ? normalizedEmail : mobile;
  const valid = await verifyOtp(otpIdentifier, otp);
  if (!valid) {
    throw new AppError('Invalid OTP', 401, ErrorCode.AUTH_INVALID_OTP);
  }

  const user = await User.create({
    name,
    role,
    isVerified: true,
    ...(mobile ? { mobile, mobileVerifiedAt: new Date() } : {}),
    ...(normalizedEmail ? { email: normalizedEmail, emailVerifiedAt: new Date() } : {}),
  });

  if (role === Role.STUDENT) {
    await StudentProfile.create({ userId: user._id });
  } else {
    await OwnerProfile.create({ userId: user._id });
  }

  return issueTokens(user);
};

/** Login with Mobile OTP or Email OTP */
const loginService = async (arg1, arg2) => {
  const mobile = typeof arg1 === 'object' && arg1 !== null ? arg1.mobile : arg1;
  const email = typeof arg1 === 'object' && arg1 !== null ? arg1.email : undefined;
  const otp = typeof arg1 === 'object' && arg1 !== null ? arg1.otp : arg2;
  const normalizedEmail = email ? email.trim().toLowerCase() : undefined;
  const usingEmail = Boolean(normalizedEmail && !mobile);

  const user = await User.findOne(usingEmail ? { email: normalizedEmail } : { mobile });
  if (!user) {
    throw new AppError(
      usingEmail ? 'Email not registered' : 'Mobile not registered',
      404,
      ErrorCode.NOT_FOUND,
    );
  }
  if (usingEmail && user.role === Role.ADMIN) {
    throw new AppError(
      'Admins must sign in via the Admin Console Login page.',
      403,
      ErrorCode.AUTH_FORBIDDEN,
    );
  }
  if (user.isSuspended) {
    throw new AppError('Account suspended', 403, ErrorCode.ACCOUNT_SUSPENDED);
  }

  const otpIdentifier = usingEmail ? normalizedEmail : mobile;
  const valid = await verifyOtp(otpIdentifier, otp);
  if (!valid) {
    throw new AppError('Invalid OTP', 401, ErrorCode.AUTH_INVALID_OTP);
  }

  return issueTokens(user);
};

/** Refresh access token */
const refreshTokenService = async (token) => {
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw new AppError('Invalid refresh token', 401, ErrorCode.AUTH_TOKEN_INVALID);
  }

  const stored = await redis.get(`${REFRESH_TOKEN_PREFIX}${payload._id}`);
  if (!stored || stored !== token) {
    throw new AppError('Refresh token revoked', 401, ErrorCode.AUTH_TOKEN_INVALID);
  }

  const user = await User.findById(payload._id);
  if (!user || user.isSuspended) {
    throw new AppError('User not found or suspended', 403, ErrorCode.AUTH_FORBIDDEN);
  }

  return issueTokens(user);
};

/** Admin login with email & password */
const adminLoginService = async (email, password, req) => {
  const user = await User.findOne({ email: email.toLowerCase(), role: Role.ADMIN });
  if (!user || !user.passwordHash) {
    throw new AppError('Invalid admin credentials', 401, ErrorCode.AUTH_UNAUTHORIZED);
  }
  if (user.isSuspended) {
    throw new AppError('Account suspended', 403, ErrorCode.ACCOUNT_SUSPENDED);
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new AppError('Invalid admin credentials', 401, ErrorCode.AUTH_UNAUTHORIZED);
  }

  await recordAuditLog({
    actorId: user._id,
    action: 'ADMIN_LOGIN',
    targetType: 'User',
    targetId: user._id,
    req,
  });

  return issueTokens(user);
};

/** Revoke refresh token (logout) */
const logoutService = async (userId) => {
  await redis.del(`${REFRESH_TOKEN_PREFIX}${userId}`);
};

const getAuthCapabilitiesService = () => ({
  smsOtpAvailable: hasSmsDelivery() || env.ALLOW_DEV_OTP,
  emailOtpAvailable: hasEmailDelivery(),
});

module.exports = {
  getAuthCapabilitiesService,
  sendOtpService,
  registerService,
  loginService,
  adminLoginService,
  refreshTokenService,
  logoutService,
};
