const path = require('path');

const mockMkdirSync = jest.fn();
const mockConsoleTransport = jest.fn(function ConsoleTransport(options) {
  this.options = options;
});
const mockFileTransport = jest.fn(function FileTransport(options) {
  this.options = options;
});
const mockLogger = {
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
};
const mockCreateLogger = jest.fn(() => mockLogger);

jest.mock('fs', () => ({
  mkdirSync: mockMkdirSync,
}));

jest.mock('winston', () => ({
  createLogger: mockCreateLogger,
  transports: {
    Console: mockConsoleTransport,
    File: mockFileTransport,
  },
  format: {
    combine: jest.fn(() => ({ type: 'combine' })),
    colorize: jest.fn(() => ({ type: 'colorize' })),
    simple: jest.fn(() => ({ type: 'simple' })),
    timestamp: jest.fn(() => ({ type: 'timestamp' })),
    errors: jest.fn(() => ({ type: 'errors' })),
    printf: jest.fn(() => ({ type: 'printf' })),
  },
}));

describe('logger', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    delete process.env.VERCEL;
  });

  afterAll(() => {
    if (originalNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = originalNodeEnv;
    }
    if (originalVercel === undefined) {
      delete process.env.VERCEL;
    } else {
      process.env.VERCEL = originalVercel;
    }
  });

  it('uses console-only logging in production without creating a logs directory', () => {
    process.env.NODE_ENV = 'production';

    const logger = require('./logger');
    const config = mockCreateLogger.mock.calls[0][0];

    expect(logger).toBe(mockLogger);
    expect(mockMkdirSync).not.toHaveBeenCalled();
    expect(mockConsoleTransport).toHaveBeenCalledTimes(1);
    expect(mockFileTransport).not.toHaveBeenCalled();
    expect(config.transports).toHaveLength(1);
    expect(config.transports[0]).toBeInstanceOf(mockConsoleTransport);
  });

  it('uses console-only logging in Vercel without creating a logs directory', () => {
    process.env.NODE_ENV = 'development';
    process.env.VERCEL = '1';

    require('./logger');
    const config = mockCreateLogger.mock.calls[0][0];

    expect(mockMkdirSync).not.toHaveBeenCalled();
    expect(mockConsoleTransport).toHaveBeenCalledTimes(1);
    expect(mockFileTransport).not.toHaveBeenCalled();
    expect(config.transports).toHaveLength(1);
  });

  it('creates a backend-relative logs directory and file transports locally', () => {
    process.env.NODE_ENV = 'development';

    const logger = require('./logger');
    const config = mockCreateLogger.mock.calls[0][0];
    const logsDirectory = path.resolve(__dirname, '../../logs');

    expect(mockMkdirSync).toHaveBeenCalledWith(logsDirectory, { recursive: true });
    expect(mockConsoleTransport).toHaveBeenCalledTimes(1);
    expect(mockFileTransport).toHaveBeenCalledTimes(2);
    expect(mockFileTransport).toHaveBeenNthCalledWith(1, {
      filename: path.join(logsDirectory, 'error.log'),
      level: 'error',
    });
    expect(mockFileTransport).toHaveBeenNthCalledWith(2, {
      filename: path.join(logsDirectory, 'combined.log'),
    });
    expect(config.transports).toHaveLength(3);

    logger.info('info');
    logger.warn('warn');
    logger.error('error');
    logger.debug('debug');
    expect(mockLogger.info).toHaveBeenCalledWith('info');
    expect(mockLogger.warn).toHaveBeenCalledWith('warn');
    expect(mockLogger.error).toHaveBeenCalledWith('error');
    expect(mockLogger.debug).toHaveBeenCalledWith('debug');
  });
});
