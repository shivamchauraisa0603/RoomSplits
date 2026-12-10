const { Router } = require('express');
const {
  applyOwner,
  getOwnerProfile,
  updateOwnerProfile,
  getOwnerDashboard,
} = require('./owners.controller');
const { authenticate } = require('../../middleware/auth.middleware');
const { requireRole } = require('../../middleware/role.middleware');
const { validate } = require('../../middleware/validate.middleware');
const { documentUpload } = require('../../middleware/upload.middleware');
const { Role } = require('../../constants/roles');
const { applyOwnerSchema, updateOwnerProfileSchema } = require('./owners.validation');

const router = Router();

router.use(authenticate);

const docFields = documentUpload.fields([
  { name: 'idDocument', maxCount: 1 },
  { name: 'panDocument', maxCount: 1 },
  { name: 'ownerPhoto', maxCount: 1 },
  { name: 'authorityDocument', maxCount: 1 },
]);

router.post('/apply', requireRole(Role.OWNER), docFields, validate(applyOwnerSchema), applyOwner);
router.get('/me/profile', requireRole(Role.OWNER), getOwnerProfile);
router.patch(
  '/me/profile',
  requireRole(Role.OWNER),
  docFields,
  validate(updateOwnerProfileSchema),
  updateOwnerProfile,
);
router.get('/me/dashboard', requireRole(Role.OWNER), getOwnerDashboard);

module.exports = router;
