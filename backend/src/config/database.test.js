const mockMongoose = {
  connection: {
    readyState: 0,
    name: 'afyalink',
    on: jest.fn(),
  },
  connect: jest.fn(),
};

const mockLogger = {
  info: jest.fn(),
  error: jest.fn(),
};

jest.mock('mongoose', () => mockMongoose);
jest.mock('../utils/logger', () => mockLogger);

describe('connectDB', () => {
  const originalMongoUri = process.env.MONGO_URI;
  const testMongoUri = 'mongodb://test-user:test-password@localhost:27017/other?authSource=admin';
  let connectDB;

  beforeEach(() => {
    jest.resetModules();
    mockMongoose.connection.readyState = 0;
    mockMongoose.connection.on.mockReset();
    mockMongoose.connect.mockReset();
    mockLogger.info.mockReset();
    mockLogger.error.mockReset();
    process.env.MONGO_URI = testMongoUri;
    connectDB = require('./database');
  });

  afterAll(() => {
    if (originalMongoUri === undefined) {
      delete process.env.MONGO_URI;
    } else {
      process.env.MONGO_URI = originalMongoUri;
    }
  });

  it('reuses one connection attempt and selects the AfyaLink database with a bounded pool', async () => {
    mockMongoose.connect.mockResolvedValue(mockMongoose);

    const [first, second] = await Promise.all([connectDB(), connectDB()]);

    expect(first).toBe(mockMongoose);
    expect(second).toBe(mockMongoose);
    expect(mockMongoose.connect).toHaveBeenCalledTimes(1);
    expect(mockMongoose.connect).toHaveBeenCalledWith(testMongoUri, {
      dbName: 'afyalink',
      authSource: 'admin',
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
  });

  it('trims surrounding whitespace and quotes from MONGO_URI', async () => {
    process.env.MONGO_URI = `  "${testMongoUri}"  `;
    mockMongoose.connect.mockResolvedValue(mockMongoose);

    await connectDB();

    expect(mockMongoose.connect).toHaveBeenCalledWith(testMongoUri, {
      dbName: 'afyalink',
      authSource: 'admin',
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
  });

  it('percent-encodes raw MongoDB credentials without double-encoding valid escapes', async () => {
    const uri = 'mongodb+srv://test-user:p@ss:word%2Fpart@cluster0.5lelmjp.mongodb.net/afyalink';
    process.env.MONGO_URI = uri;
    mockMongoose.connect.mockResolvedValue(mockMongoose);

    await connectDB();

    expect(mockMongoose.connect).toHaveBeenCalledWith(
      'mongodb+srv://test-user:p%40ss%3Aword%2Fpart@cluster0.5lelmjp.mongodb.net/afyalink',
      {
        dbName: 'afyalink',
        authSource: 'admin',
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 8000,
      }
    );
  });

  it('encodes raw query and fragment characters in Atlas passwords', async () => {
    const uri = 'mongodb+srv://test-user:p?ss#word@cluster0.5lelmjp.mongodb.net/afyalink';
    process.env.MONGO_URI = uri;
    mockMongoose.connect.mockResolvedValue(mockMongoose);

    await connectDB();

    expect(mockMongoose.connect).toHaveBeenCalledWith(
      'mongodb+srv://test-user:p%3Fss%23word@cluster0.5lelmjp.mongodb.net/afyalink',
      {
        dbName: 'afyalink',
        authSource: 'admin',
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 8000,
      }
    );
  });

  it('does not double-encode valid percent escapes', async () => {
    const uri = 'mongodb+srv://test-user:p%40ss%3Aword%2Fpart@cluster0.5lelmjp.mongodb.net/afyalink';
    process.env.MONGO_URI = uri;
    mockMongoose.connect.mockResolvedValue(mockMongoose);

    await connectDB();

    expect(mockMongoose.connect).toHaveBeenCalledWith(uri, {
      dbName: 'afyalink',
      authSource: 'admin',
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
  });

  it('reports safe MongoDB error metadata and allows a retry after failure', async () => {
    const error = Object.assign(new Error('Do not log this message'), {
      name: 'MongoServerError',
      code: 8000,
      codeName: 'AtlasError',
      message: 'bad auth: authentication failed',
    });
    mockMongoose.connect
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(mockMongoose);

    await expect(connectDB()).rejects.toBe(error);
    const loggedMessage = mockLogger.error.mock.calls[0][0];
    expect(loggedMessage).toContain(
      'MongoDB connection error: MongoServerError (code=8000, codeName=AtlasError, category=authentication)'
    );
    expect(loggedMessage).toContain('URI format:');
    expect(loggedMessage).not.toContain('test-password');
    expect(mockLogger.error.mock.calls.flat().join(' ')).not.toContain('bad auth: authentication failed');
    await expect(connectDB()).resolves.toBe(mockMongoose);
    expect(mockMongoose.connect).toHaveBeenCalledTimes(2);
  });

  it('logs only safe URI structure when MongoDB rejects URI syntax', async () => {
    const exampleUri = 'mongodb+srv://afyalink_admin:<not-a-real-password@cluster0.5lelmjp.mongodb.net/';
    process.env.MONGO_URI = exampleUri;
    mockMongoose.connect.mockRejectedValue(
      Object.assign(new Error('Invalid connection string'), { name: 'MongoParseError' })
    );

    await expect(connectDB()).rejects.toThrow('Invalid connection string');

    const loggedMessage = mockLogger.error.mock.calls[0][0];
    expect(loggedMessage).toContain('category=invalid-uri');
    expect(loggedMessage).toContain('passwordHasUnescapedReservedCharacters=true');
    expect(loggedMessage).not.toContain('not-a-real-password');
    expect(loggedMessage).not.toContain(exampleUri);
  });

  it('fails clearly when MONGO_URI is missing', async () => {
    delete process.env.MONGO_URI;

    await expect(connectDB()).rejects.toThrow('MONGO_URI is not configured.');
    expect(mockMongoose.connect).not.toHaveBeenCalled();
  });

  it('refuses a non-Atlas MongoDB URI in production', async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    try {
      await expect(connectDB()).rejects.toThrow(
        'Production MONGO_URI must target the existing AfyaLink Atlas cluster.'
      );
      expect(mockMongoose.connect).not.toHaveBeenCalled();
    } finally {
      if (originalNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = originalNodeEnv;
      }
    }
  });
});
