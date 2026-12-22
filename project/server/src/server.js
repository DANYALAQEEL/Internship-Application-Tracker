import 'dotenv/config';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { seedIfEmpty } from './seed/seed.js';

const PORT = Number(process.env.PORT) || 5000;

async function start() {
  try {
    await connectDB();
    await seedIfEmpty();
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`InternTrack MERN API listening on http://127.0.0.1:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start InternTrack API:', err);
    process.exit(1);
  }
}

start();
