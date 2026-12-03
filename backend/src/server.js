import { app } from './app.js';
import { env } from './config/env.js';
import { pingDatabase, pool } from './config/db.js';

async function start() {
  try {
    await pingDatabase();
    console.log('Database terhubung.');
  } catch (error) {
    console.error('Gagal terhubung ke database:', error.message);
    process.exit(1);
  }

  const server = app.listen(env.port, () => {
    console.log(`SIBAYAR API berjalan di http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n${signal} diterima, menutup server...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
