const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  getPaymentMethods,
  getPublicCampaigns,
  getPublicCampaign,
  createCampaign,
  getAdminCampaigns,
  verifyCampaign,
  getAdminDonations,
  getMyDonations,
  getMyDonation,
  initiateDonation,
  mpesaCallback,
  stripeWebhook,
} = require('../controllers/fundraisingController');
const { protect } = require('../middleware/auth');
const { staffManagement } = require('../middleware/roleCheck');
const { attachFacilityScope } = require('../middleware/facilityScope');
const {
  getAdminPayouts,
  getPayoutRecipients,
  verifyPayoutRecipient,
  createPayout,
  mpesaB2cResultCallback,
  mpesaB2cTimeoutCallback,
  getFinancialAudit,
} = require('../controllers/payoutController');

const router = express.Router();
const donationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many payment attempts. Please wait before trying again.' },
});

router.get('/campaigns', getPublicCampaigns);
router.get('/campaigns/:id', getPublicCampaign);
router.get('/payment-methods', getPaymentMethods);
router.post('/mpesa/callback', mpesaCallback);
router.post('/mpesa/b2c/result', mpesaB2cResultCallback);
router.post('/mpesa/b2c/timeout', mpesaB2cTimeoutCallback);
router.post('/stripe/webhook', stripeWebhook);

router.get('/donations/me', protect, getMyDonations);
router.get('/donations/:reference', protect, getMyDonation);
router.post('/donations', protect, donationLimiter, initiateDonation);

router.use('/admin', protect, staffManagement, attachFacilityScope);
router.get('/admin/campaigns', getAdminCampaigns);
router.post('/admin/campaigns', createCampaign);
router.patch('/admin/campaigns/:id/review', verifyCampaign);
router.get('/admin/donations', getAdminDonations);
router.get('/admin/payouts', getAdminPayouts);
router.get('/admin/payout-recipients', getPayoutRecipients);
router.post('/admin/payout-recipients', verifyPayoutRecipient);
router.post('/admin/payouts', createPayout);
router.get('/admin/financial-audit', getFinancialAudit);

module.exports = router;
