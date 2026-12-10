const mongoose = require('mongoose');
const logger = require('../utils/logger');

let connectionPromise;
const MONGO_CLUSTER_HOST = 'cluster0.5lelmjp.mongodb.net';

const encodeMongoCredential = (value) => value.replace(
  /%(?![0-9a-f]{2})|[^a-z0-9\-._~%]/giu,
  (character) => (character === '%' ? '%25' : encodeURIComponent(character))
);

const normalizeMongoUri = (value) => {
  const trimmed = value.trim();
  const isWrappedInQuotes =
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
    || (trimmed.startsWith("'") && trimmed.endsWith("'"));
  const uri = isWrappedInQuotes ? trimmed.slice(1, -1).trim() : trimmed;
  const scheme = uri.match(/^mongodb(?:\+srv)?:\/\//i);

  if (!scheme) {
    return uri;
  }

  const credentialStart = scheme[0].length;
  const knownHostStart = uri.lastIndexOf(`@${MONGO_CLUSTER_HOST}`);
  const queryStart = uri.indexOf('?', credentialStart);
  const authorityEnd = queryStart >= 0 ? queryStart : uri.length;
  const credentialEnd = knownHostStart >= credentialStart
    ? knownHostStart
    : uri.lastIndexOf('@', authorityEnd - 1);

  if (credentialEnd < credentialStart) {
    return uri;
  }

  const credentials = uri.slice(credentialStart, credentialEnd);
  const separator = credentials.indexOf(':');

  if (separator < 0) {
    return uri;
  }

  const username = credentials.slice(0, separator);
  const password = credentials.slice(separator + 1);
  const normalizedCredentials = `${encodeMongoCredential(username)}:${encodeMongoCredential(password)}`;

  return `${uri.slice(0, credentialStart)}${normalizedCredentials}${uri.slice(credentialEnd)}`;
};

const getSafeMongoUriSummary = (value) => {
  const trimmedValue = value.trim();
  const isWrappedInQuotes =
    (trimmedValue.startsWith('"') && trimmedValue.endsWith('"'))
    || (trimmedValue.startsWith("'") && trimmedValue.endsWith("'"));
  const uri = isWrappedInQuotes ? trimmedValue.slice(1, -1).trim() : trimmedValue;
  const prefix = uri.startsWith('mongodb+srv://')
    ? 'mongodb+srv://'
    : uri.startsWith('mongodb://')
      ? 'mongodb://'
      : '';

  if (!prefix) {
    return 'schemeValid=false';
  }

  const rest = uri.slice(prefix.length);
  const queryStart = rest.indexOf('?');
  const beforeQuery = queryStart >= 0 ? rest.slice(0, queryStart) : rest;
  const query = queryStart >= 0 ? rest.slice(queryStart + 1) : '';
  const atIndex = beforeQuery.lastIndexOf('@');
  const credentials = atIndex >= 0 ? beforeQuery.slice(0, atIndex) : '';
  const hostAndPath = atIndex >= 0 ? beforeQuery.slice(atIndex + 1) : '';
  const pathStart = hostAndPath.indexOf('/');
  const host = pathStart >= 0 ? hostAndPath.slice(0, pathStart) : hostAndPath;
  const database = pathStart >= 0
    ? hostAndPath.slice(pathStart + 1).split(/[?#]/, 1)[0]
    : '';
  const credentialSeparator = credentials.indexOf(':');
  const username = credentialSeparator >= 0
    ? credentials.slice(0, credentialSeparator)
    : '';
  const password = credentialSeparator >= 0
    ? credentials.slice(credentialSeparator + 1)
    : '';
  const reservedCharacters = [':', '/', '?', '#', '[', ']', '@', '<', '>', '$'];
  let usernameMatchesExpected = false;

  try {
    usernameMatchesExpected = decodeURIComponent(username) === 'afyalink_admin';
  } catch {
    usernameMatchesExpected = false;
  }

  const authSource = new URLSearchParams(query).get('authSource');
  const authSourceCategory = authSource === null
    ? 'default'
    : ['admin', 'afyalink'].includes(authSource)
      ? authSource
      : 'custom';

  return [
    `outerWhitespace=${trimmedValue !== value}`,
    `wrappedInQuotes=${isWrappedInQuotes}`,
    `hostMatchesCluster=${host.split(':')[0] === MONGO_CLUSTER_HOST}`,
    `usernameMatchesExpected=${usernameMatchesExpected}`,
    `passwordPresent=${Boolean(password)}`,
    `passwordHasUnescapedReservedCharacters=${reservedCharacters.some((character) => password.includes(character))}`,
    `passwordHasMalformedPercentEncoding=${/%(?![0-9a-f]{2})/i.test(password)}`,
    `databasePathMatches=${database.split('/')[0] === 'afyalink'}`,
    `authSource=${authSourceCategory}`,
  ].join(' ');
};

const getMongoErrorCategory = (error) => {
  const message = typeof error.message === 'string' ? error.message : '';
  const codeName = typeof error.codeName === 'string' ? error.codeName : '';
  const details = `${codeName} ${message}`;

  if (error.code === 18 || /authenticationfailed|bad auth|authentication failed/i.test(details)) {
    return 'authentication';
  }
  if (error.code === 11 || /usernotfound|user not found/i.test(details)) {
    return 'user-not-found';
  }
  if (error.code === 13 || /not authorized|unauthorized|insufficient privilege/i.test(details)) {
    return 'authorization';
  }
  if (/ip.*(not allowed|access list|whitelist)|not in.*access list/i.test(details)) {
    return 'network-access';
  }
  if (
    error.name === 'MongooseServerSelectionError'
    || /server selection|timed out|timeout|econnrefused|etimedout/i.test(details)
  ) {
    return 'timeout-or-unreachable';
  }
  if (error.name === 'MongoParseError') {
    return 'invalid-uri';
  }
  return 'other';
};

mongoose.connection.on('disconnected', () => {
  connectionPromise = null;
});

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (typeof process.env.MONGO_URI !== 'string' || !process.env.MONGO_URI.trim()) {
    throw new Error('MONGO_URI is not configured.');
  }

  const mongoUri = normalizeMongoUri(process.env.MONGO_URI);

  if (
    process.env.NODE_ENV === 'production'
    && !/(?:@|\/\/)cluster0\.5lelmjp\.mongodb\.net(?=[:/?#]|$)/i.test(mongoUri)
  ) {
    throw new Error('Production MONGO_URI must target the existing AfyaLink Atlas cluster.');
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(mongoUri, {
      dbName: 'afyalink',
      authSource: 'admin',
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    }).then((conn) => {
      logger.info(`MongoDB connected to ${conn.connection.name}.`);
      return conn;
    }).catch((error) => {
      connectionPromise = null;
      const code = Number.isInteger(error.code) ? error.code : 'unknown';
      const codeName = typeof error.codeName === 'string' ? error.codeName : 'unknown';
      const errorCategory = getMongoErrorCategory(error);
      const uriSummary = ['invalid-uri', 'authentication'].includes(errorCategory)
        ? ` URI format: ${getSafeMongoUriSummary(process.env.MONGO_URI)}`
        : '';
      logger.error(
        `MongoDB connection error: ${error.name} (code=${code}, codeName=${codeName}, category=${errorCategory})${uriSummary}`
      );
      throw error;
    });
  }

  return connectionPromise;
};

module.exports = connectDB;
