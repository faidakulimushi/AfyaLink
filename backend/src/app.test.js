process.env.CLIENT_URL = 'https://afyalink.example';
process.env.CORS_ALLOWED_ORIGINS = 'https://preview-afyalink.example, https://qa-afyalink.example';

const request = require('supertest');
const app = require('./app');

describe('CORS origin allowlist', () => {
  it('allows the configured production and preview origins', async () => {
    const response = await request(app)
      .get('/health')
      .set('Origin', 'https://preview-afyalink.example');

    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe('https://preview-afyalink.example');
  });

  it('does not expose API responses to unconfigured origins', async () => {
    const response = await request(app)
      .get('/health')
      .set('Origin', 'https://untrusted.example');

    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
