require('dotenv').config({ path: '.env.local' });

const { default: postgres } = require('postgres');

const PLACEHOLDER_CONNECTION_STRING = 'postgres://postgres:postgres@127.0.0.1:5432/wild_atlas';

const isLocalUrl = (url) => url.includes('localhost') || url.includes('127.0.0.1');

const databaseSocket = async (host, port) => {
  return await new Promise((resolve, reject) => {
    const connection = require('net').connect({ host: '127.0.0.1', port });
    connection.once('connect', () => {
      connection.off('error', reject);
      connection.setNoDelay(true);
      resolve(connection);
    });
    connection.once('error', (error) => {
      reject(error);
    });
  });
};

const connectionString = process.env.DATABASE_URL || PLACEHOLDER_CONNECTION_STRING;
console.log('Connection string:', connectionString);
const effectiveSsl = isLocalUrl(connectionString) ? false : 'require';

const conn = postgres(connectionString, {
  prepare: false,
  max: 5,
  idle_timeout: 20,
  connect_timeout: 10,
  ssl: effectiveSsl,
  ...(isLocalUrl(connectionString) ? { socket: undefined } : { socket: databaseSocket }),
});

conn`SELECT * FROM preference LIMIT 1`.then(r => {
  console.log('Rows:', r);
  conn.end();
}).catch(e => {
  console.error('Error:', e.message);
  conn.end();
});