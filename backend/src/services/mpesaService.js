const crypto = require('crypto');

const getBaseUrl = () => (
  process.env.DARAJA_ENVIRONMENT === 'production'
    ? 'https://api.safaricom.co.ke'
    : 'https://sandbox.safaricom.co.ke'
);

const getRequiredConfig = () => {
  const environment = process.env.DARAJA_ENVIRONMENT || 'sandbox';
  if (!['sandbox', 'production'].includes(environment)) {
    const error = new Error('DARAJA_ENVIRONMENT must be sandbox or production.');
    error.statusCode = 503;
    throw error;
  }
  if (environment === 'production' && process.env.DARAJA_LIVE_ENABLED !== 'true') {
    const error = new Error('Live M-Pesa payments are disabled until DARAJA_LIVE_ENABLED=true is explicitly configured.');
    error.statusCode = 503;
    throw error;
  }
  const required = [
    'DARAJA_CONSUMER_KEY',
    'DARAJA_CONSUMER_SECRET',
    'DARAJA_SHORTCODE',
    'DARAJA_PASSKEY',
    'DARAJA_CALLBACK_URL',
    'PAYMENT_PII_HASH_SECRET',
  ];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    const error = new Error(`M-Pesa is not configured. Missing: ${missing.join(', ')}`);
    error.statusCode = 503;
    throw error;
  }

  let callbackUrl;
  try {
    callbackUrl = new URL(process.env.DARAJA_CALLBACK_URL);
  } catch {
    const error = new Error('DARAJA_CALLBACK_URL must be a valid public HTTPS URL.');
    error.statusCode = 503;
    throw error;
  }
  if (callbackUrl.protocol !== 'https:') {
    const error = new Error('DARAJA_CALLBACK_URL must use HTTPS.');
    error.statusCode = 503;
    throw error;
  }

  return {
    consumerKey: process.env.DARAJA_CONSUMER_KEY,
    consumerSecret: process.env.DARAJA_CONSUMER_SECRET,
    shortcode: process.env.DARAJA_SHORTCODE,
    passkey: process.env.DARAJA_PASSKEY,
    callbackUrl: callbackUrl.toString(),
    transactionType: process.env.DARAJA_TRANSACTION_TYPE || 'CustomerPayBillOnline',
  };
};

const getB2cConfig = () => {
  if (process.env.DARAJA_B2C_ENABLED !== 'true') {
    const error = new Error('M-Pesa payouts are disabled. Enable DARAJA_B2C_ENABLED only after Daraja has approved B2C access.');
    error.statusCode = 503;
    throw error;
  }
  const paymentConfig = getRequiredConfig();
  if (
    paymentConfig.transactionType !== 'CustomerPayBillOnline' &&
    paymentConfig.transactionType !== 'CustomerBuyGoodsOnline'
  ) {
    const error = new Error('The configured shortcode is not set for an M-Pesa collection transaction.');
    error.statusCode = 503;
    throw error;
  }
  if (
    process.env.DARAJA_ENVIRONMENT === 'production' &&
    process.env.DARAJA_B2C_LIVE_ENABLED !== 'true'
  ) {
    const error = new Error('Live B2C payouts are disabled until DARAJA_B2C_LIVE_ENABLED=true is explicitly configured.');
    error.statusCode = 503;
    throw error;
  }

  const required = [
    'DARAJA_B2C_INITIATOR_NAME',
    'DARAJA_B2C_SECURITY_CREDENTIAL',
    'DARAJA_B2C_RESULT_URL',
    'DARAJA_B2C_TIMEOUT_URL',
    'DARAJA_B2C_CALLBACK_TOKEN',
  ];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length) {
    const error = new Error(`M-Pesa B2C is not configured. Missing: ${missing.join(', ')}`);
    error.statusCode = 503;
    throw error;
  }
  if (process.env.DARAJA_B2C_CALLBACK_TOKEN.length < 32) {
    const error = new Error('DARAJA_B2C_CALLBACK_TOKEN must contain at least 32 characters.');
    error.statusCode = 503;
    throw error;
  }

  const callbackUrls = {};
  for (const [key, value] of [
    ['resultUrl', process.env.DARAJA_B2C_RESULT_URL],
    ['timeoutUrl', process.env.DARAJA_B2C_TIMEOUT_URL],
  ]) {
    let url;
    try {
      url = new URL(value);
    } catch {
      const error = new Error(`DARAJA_B2C_${key === 'resultUrl' ? 'RESULT_URL' : 'TIMEOUT_URL'} must be a public HTTPS URL.`);
      error.statusCode = 503;
      throw error;
    }
    if (url.protocol !== 'https:') {
      const error = new Error(`DARAJA_B2C_${key === 'resultUrl' ? 'RESULT_URL' : 'TIMEOUT_URL'} must use HTTPS.`);
      error.statusCode = 503;
      throw error;
    }
    url.searchParams.set('token', process.env.DARAJA_B2C_CALLBACK_TOKEN);
    callbackUrls[key] = url.toString();
  }

  return {
    ...paymentConfig,
    initiatorName: process.env.DARAJA_B2C_INITIATOR_NAME,
    securityCredential: process.env.DARAJA_B2C_SECURITY_CREDENTIAL,
    callbackToken: process.env.DARAJA_B2C_CALLBACK_TOKEN,
    resultUrl: callbackUrls.resultUrl,
    timeoutUrl: callbackUrls.timeoutUrl,
  };
};

const requestJson = async (url, options) => {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(15000),
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    const error = new Error('The M-Pesa service returned an unreadable response.');
    error.definitive = response.status < 500;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(payload.errorMessage || 'The M-Pesa service rejected the request.');
    error.definitive = response.status < 500;
    throw error;
  }
  return payload;
};

const getAccessToken = async () => {
  const config = getRequiredConfig();
  const credentials = Buffer.from(
    `${config.consumerKey}:${config.consumerSecret}`
  ).toString('base64');
  const result = await requestJson(`${getBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`, {
    method: 'GET',
    headers: { Authorization: `Basic ${credentials}` },
  });
  if (!result.access_token) {
    throw new Error('M-Pesa authentication did not return an access token.');
  }
  return result.access_token;
};

const getDarajaTimestamp = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`;
};

const createPassword = (shortcode, passkey, timestamp) => (
  Buffer.from(`${shortcode}${passkey}${timestamp}`).toString('base64')
);

const initiateStkPush = async ({ amountKes, phoneNumber, reference }) => {
  const config = getRequiredConfig();
  const timestamp = getDarajaTimestamp();
  const accessToken = await getAccessToken();
  const payload = await requestJson(`${getBaseUrl()}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: createPassword(config.shortcode, config.passkey, timestamp),
      Timestamp: timestamp,
      TransactionType: config.transactionType,
      Amount: amountKes,
      PartyA: phoneNumber,
      PartyB: config.shortcode,
      PhoneNumber: phoneNumber,
      CallBackURL: config.callbackUrl,
      AccountReference: reference.slice(0, 12),
      TransactionDesc: 'Medical donation',
    }),
  });

  if (String(payload.ResponseCode) !== '0' || !payload.CheckoutRequestID) {
    const error = new Error(payload.ResponseDescription || 'M-Pesa could not start the payment.');
    error.definitive = true;
    throw error;
  }
  return {
    checkoutRequestId: payload.CheckoutRequestID,
    merchantRequestId: payload.MerchantRequestID || null,
  };
};

const initiateB2cPayout = async ({ amountKes, phoneNumber, reference }) => {
  const config = getB2cConfig();
  let accessToken;
  try {
    accessToken = await getAccessToken();
  } catch (error) {
    error.definitive = true;
    throw error;
  }
  const payload = await requestJson(`${getBaseUrl()}/mpesa/b2c/v1/paymentrequest`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      InitiatorName: config.initiatorName,
      SecurityCredential: config.securityCredential,
      CommandID: 'BusinessPayment',
      Amount: amountKes,
      PartyA: config.shortcode,
      PartyB: phoneNumber,
      Remarks: `Medical payout ${reference}`.slice(0, 100),
      QueueTimeOutURL: config.timeoutUrl,
      ResultURL: config.resultUrl,
      Occasion: reference.slice(0, 20),
    }),
  });

  if (String(payload.ResponseCode) !== '0') {
    const error = new Error(payload.ResponseDescription || 'Safaricom did not accept the B2C payout request.');
    error.definitive = true;
    throw error;
  }
  if (!payload.OriginatorConversationID) {
    throw new Error('Safaricom accepted a B2C request but did not return its provider conversation identifier.');
  }
  return {
    conversationId: payload.ConversationID || null,
    originatorConversationId: payload.OriginatorConversationID,
  };
};

const queryStkPush = async (checkoutRequestId) => {
  const config = getRequiredConfig();
  const timestamp = getDarajaTimestamp();
  const accessToken = await getAccessToken();
  return requestJson(`${getBaseUrl()}/mpesa/stkpushquery/v1/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: createPassword(config.shortcode, config.passkey, timestamp),
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
  });
};

const normalizeKenyanPhone = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  const international = digits.startsWith('0')
    ? `254${digits.slice(1)}`
    : digits.length === 9
      ? `254${digits}`
      : digits;
  if (!/^254[17]\d{8}$/.test(international)) {
    return null;
  }
  return international;
};

const hashKenyanPhone = (phoneNumber) => {
  if (!process.env.PAYMENT_PII_HASH_SECRET) {
    const error = new Error('PAYMENT_PII_HASH_SECRET is not configured.');
    error.statusCode = 503;
    throw error;
  }
  return crypto
    .createHmac('sha256', process.env.PAYMENT_PII_HASH_SECRET)
    .update(phoneNumber)
    .digest('hex');
};

const secureHashEquals = (left, right) => {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const leftBuffer = Buffer.from(left, 'hex');
  const rightBuffer = Buffer.from(right, 'hex');
  return leftBuffer.length === rightBuffer.length &&
    leftBuffer.length > 0 &&
    crypto.timingSafeEqual(leftBuffer, rightBuffer);
};

const secureTokenEquals = (left, right) => {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const leftBuffer = Buffer.from(left, 'utf8');
  const rightBuffer = Buffer.from(right, 'utf8');
  return leftBuffer.length === rightBuffer.length &&
    leftBuffer.length > 0 &&
    crypto.timingSafeEqual(leftBuffer, rightBuffer);
};

module.exports = {
  getRequiredConfig,
  getB2cConfig,
  initiateStkPush,
  initiateB2cPayout,
  queryStkPush,
  normalizeKenyanPhone,
  hashKenyanPhone,
  secureHashEquals,
  secureTokenEquals,
};
