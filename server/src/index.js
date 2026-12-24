import mongoose from 'mongoose';
import { config } from './config.js';
import { createApp } from './app.js';

try {
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 8000 });
} catch (error) {
  console.error('Could not connect to MongoDB. Check that it is running and that MONGODB_URI in server/.env is correct.');
  console.error(error.message);
  process.exit(1);
}

const server = createApp().listen(config.port, (error) => {
  if (error) {
    console.error(`Could not listen on port ${config.port}: ${error.message}`);
    process.exit(1);
  }
  console.log(`API ready on http://localhost:${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
