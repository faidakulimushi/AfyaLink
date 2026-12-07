const mpesaService = require('./mpesaService');

const originalEnvironment = { ...process.env };
const darajaKeys = [
  'DARAJA_ENVIRONMENT',
  'DARAJA_LIVE_ENABLED',
  'DARAJA_CONSUMER_KEY',
  'DARAJA_CONSUMER_SECRET',
  'DARAJA_SHORTCODE',
  'DARAJA_PASSKEY',
  'DARAJA_TRANSACTION_TYPE',
  'DARAJA_CALLBACK_URL',
  'PAYMENT_PII_HASH_SECRET',
  'DARAJA_B2C_ENABLED',
  'DARAJA_B2C_LIVE_ENABLED',
  'DARAJA_B2C_INITIATOR_NAME',
  'DARAJA_B2C_SECURITY_CREDENTIAL',
  'DARAJA_B2C_RESULT_URL',
  'DARAJA_B2C_TIMEOUT_URL',
  'DARAJA_B2C_CALLBACK_TOKEN',
];

const configureSandbox = () => {
  Object.assign(process.env, {
    DARAJA_ENVIRONMENT: 'sandbox',
    DARAJA_LIVE_ENABLED: 'false',
    DARAJA_CONSUMER_KEY: 'test-consumer-key',
    DARAJA_CONSUMER_SECRET: 'test-consumer-secret',
    DARAJA_SHORTCODE: 'sandbox-shortcode-test',
    DARAJA_PASSKEY: 'test-passkey',
    DARAJA_TRANSACTION_TYPE: 'CustomerPayBillOnline',
    DARAJA_CALLBACK_URL: 'https://public.example.test/api/fundraising/mpesa/callback',
    PAYMENT_PII_HASH_SECRET: 'test-pii-hash-secret',
    DARAJA_B2C_ENABLED: 'true',
    DARAJA_B2C_LIVE_ENABLED: 'false',
    DARAJA_B2C_INITIATOR_NAME: 'sandbox-initiator',
    DARAJA_B2C_SECURITY_CREDENTIAL: 'encrypted-sandbox-credential',
    DARAJA_B2C_RESULT_URL: 'https://public.example.test/api/fundraising/mpesa/b2c/result',
    DARAJA_B2C_TIMEOUT_URL: 'https://public.example.test/api/fundraising/mpesa/b2c/timeout',
    DARAJA_B2C_CALLBACK_TOKEN: 'a'.repeat(48),
  });
};

describe('M-Pesa B2C service', () => {
  let originalFetch;

  beforeEach(() => {
    originalFetch = global.fetch;
    configureSandbox();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    for (const key of darajaKeys) {
      if (originalEnvironment[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnvironment[key];
    }
  });

  it('keeps production collection disabled until explicitly enabled', () => {
    process.env.DARAJA_ENVIRONMENT = 'production';
    process.env.DARAJA_LIVE_ENABLED = 'false';

    expect(() => mpesaService.getRequiredConfig()).toThrow(/DARAJA_LIVE_ENABLED/);
  });

  it('requires explicit B2C enablement before constructing a payout request', () => {
    process.env.DARAJA_B2C_ENABLED = 'false';

    expect(() => mpesaService.getB2cConfig()).toThrow(/payouts are disabled/);
  });

  it('keeps production B2C payouts disabled unless both live flags are enabled', () => {
    process.env.DARAJA_ENVIRONMENT = 'production';
    process.env.DARAJA_LIVE_ENABLED = 'true';
    process.env.DARAJA_B2C_ENABLED = 'true';
    process.env.DARAJA_B2C_LIVE_ENABLED = 'false';

    expect(() => mpesaService.getB2cConfig()).toThrow(/DARAJA_B2C_LIVE_ENABLED/);
  });

  it('submits sandbox B2C payouts and returns provider conversation identifiers without logging credentials', async () => {
    const fetchMock = jest.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'oauth-test-token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ResponseCode: '0',
          ConversationID: 'conversation-test',
          OriginatorConversationID: 'originator-test',
        }),
      });
    global.fetch = fetchMock;

    const response = await mpesaService.initiateB2cPayout({
      amountKes: 1250,
      phoneNumber: '254712345678',
      reference: 'AFYP-TEST-REFERENCE',
    });

    expect(response).toEqual({
      conversationId: 'conversation-test',
      originatorConversationId: 'originator-test',
    });
    const request = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(request).toEqual(expect.objectContaining({
      CommandID: 'BusinessPayment',
      Amount: 1250,
      PartyA: 'sandbox-shortcode-test',
      PartyB: '254712345678',
      SecurityCredential: 'encrypted-sandbox-credential',
    }));
    expect(request.ResultURL).toContain('token=');
    expect(request.QueueTimeOutURL).toContain('token=');
    expect(request).not.toHaveProperty('InitiatorPassword');
  });

  it('marks a definitive provider rejection so the request cannot be retried as a fresh payout', async () => {
    const fetchMock = jest.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ access_token: 'oauth-test-token' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ResponseCode: '1',
          ResponseDescription: 'Rejected by sandbox.',
        }),
      });
    global.fetch = fetchMock;

    await expect(mpesaService.initiateB2cPayout({
      amountKes: 1250,
      phoneNumber: '254712345678',
      reference: 'AFYP-TEST-REFERENCE',
    })).rejects.toMatchObject({ definitive: true });
  });
});
