
require('dotenv').config();

const { Pool } = require('pg');

// Connect to your existing local PostgreSQL database
const localPool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT),
});

// Connect to Neon
const neonPool = new Pool({
  connectionString: process.env.NEON_DATABASE_URL,
  ssl: {
    rejectUnauthorized: true,
  },
});

async function migrateData() {
  let neonClient;

  try {
    console.log('Reading drawings from local database...');

    const result = await localPool.query(
      `SELECT id, room_id, type, points, color, width,
              is_deleted, created_at, undone_at
       FROM drawing_actions`
    );

    const drawings = result.rows;

    console.log(`Found ${drawings.length} drawing records.`);

    neonClient = await neonPool.connect();

    await neonClient.query('BEGIN');

    let inserted = 0;

    for (const drawing of drawings) {
      const response = await neonClient.query(
        `INSERT INTO drawing_actions
         (id, room_id, type, points, color, width,
          is_deleted, created_at, undone_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (id) DO NOTHING`,
        [
          drawing.id,
          drawing.room_id,
          drawing.type,
          JSON.stringify(drawing.points),
          drawing.color,
          drawing.width,
          drawing.is_deleted,
          drawing.created_at,
          drawing.undone_at,
        ]
      );

      inserted += response.rowCount;
    }

    await neonClient.query('COMMIT');

    const countResult = await neonClient.query(
      'SELECT COUNT(*) FROM drawing_actions'
    );

    console.log('Migration completed successfully!');
    console.log('Records inserted:', inserted);
    console.log('Total records in Neon:', countResult.rows[0].count);

  } catch (error) {
    if (neonClient) {
      await neonClient.query('ROLLBACK').catch(() => {});
    }

    console.error('Migration failed:', error.message);

  } finally {
    if (neonClient) neonClient.release();

    await localPool.end();
    await neonPool.end();
  }
}

migrateData();
