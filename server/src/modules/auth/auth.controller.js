const {
  getAuthCapabilitiesService,
  sendOtpService,
  registerService,
  loginService,
  adminLoginService,
  refreshTokenService,
  logoutService,
} = require('./auth.service');
const { sendSuccess } = require('../../utils/apiResponse.util');
const { AppError } = require('../../utils/appError.util');
const { ErrorCode } = require('../../constants/errorCodes');
const { env } = require('../../config/env');

const getRefreshCookieOptions = () => ({
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: env.COOKIE_SAME_SITE,
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const getCapabilities = async (_req, res, next) => {
  try {
    sendSuccess(res, getAuthCapabilitiesService());
  } catch (err) {
    next(err);
  }
};

const sendOtp = async (req, res, next) => {
  try {
    const extra = await sendOtpService({
      mobile: req.body.mobile,
      email: req.body.email,
      mode: req.body.mode,
    });
    sendSuccess(res, { message: 'OTP sent successfully', ...(extra || {}) });
  } catch (err) {
    next(err);
  }
};

const register = async (req, res, next) => {
  try {
    const { name, mobile, otp, otpChannel, role, email } = req.body;
    const result = await registerService({ name, mobile, otp, otpChannel, role, email });
    res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());
    sendSuccess(res, { accessToken: result.accessToken, user: result.user }, 201);
  } catch (err) {
    next(err);
  }
};

const login = async (req, res, next) => {
  try {
    const { mobile, email, otp } = req.body;
    const result = await loginService({ mobile, email, otp });
    res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());
    sendSuccess(res, { accessToken: result.accessToken, user: result.user });
  } catch (err) {
    next(err);
  }
};

const refresh = async (req, res, next) => {
  try {
    const token = req.cookies && req.cookies.refreshToken;
    if (!token) {
      throw new AppError('No refresh token', 401, ErrorCode.AUTH_TOKEN_INVALID);
    }
    const result = await refreshTokenService(token);
    res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());
    sendSuccess(res, { accessToken: result.accessToken });
  } catch (err) {
    next(err);
  }
};

const adminLogin = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const result = await adminLoginService(email, password, req);
    res.cookie('refreshToken', result.refreshToken, getRefreshCookieOptions());
    sendSuccess(res, { accessToken: result.accessToken, user: result.user });
  } catch (err) {
    next(err);
  }
};

const logout = async (req, res, next) => {
  try {
    if (req.user && req.user._id) {
      await logoutService(req.user._id);
    }
    const clearOpts = getRefreshCookieOptions();
    delete clearOpts.maxAge;
    res.clearCookie('refreshToken', clearOpts);
    sendSuccess(res, { message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getCapabilities, sendOtp, register, login, adminLogin, refresh, logout };
