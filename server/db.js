require('dotenv').config();

const { Pool } = require('pg');

const poolConfig = {
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
};

const pool = process.env.NEON_DATABASE_URL
  ? new Pool({
      ...poolConfig,
      connectionString: process.env.NEON_DATABASE_URL,
      ssl: {
        rejectUnauthorized: true,
      },
    })
  : new Pool({
      ...poolConfig,
      user: process.env.DB_USER,
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      password: process.env.DB_PASSWORD,
      port: Number(process.env.DB_PORT),
      connectionTimeoutMillis: 5000,
    });

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL idle client error:', err);
});

module.exports = pool;