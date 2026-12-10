jest.mock('./config/database', () => jest.fn());

const request = require('supertest');
const connectDB = require('./config/database');
const app = require('./app');

describe('GET /api/health', () => {
  beforeEach(() => {
    connectDB.mockReset();
  });

  it('reports the API and active database when MongoDB is reachable', async () => {
    connectDB.mockResolvedValue({
      connection: { readyState: 1, name: 'afyalink' },
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      apiStatus: 'ok',
      databaseConnected: true,
      databaseName: 'afyalink',
    });
    expect(connectDB).toHaveBeenCalledTimes(1);
  });

  it('reports database unavailability without exposing connection errors', async () => {
    connectDB.mockRejectedValue(new Error('credential details must remain private'));

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      success: false,
      apiStatus: 'ok',
      databaseConnected: false,
      databaseName: 'afyalink',
    });
    expect(JSON.stringify(response.body)).not.toContain('credential details');
  });
});
