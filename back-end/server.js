#!/usr/bin/env node
import 'dotenv/config';
import server from './app.js';

// Stop early with a clear message instead of failing later on the first database request.
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is missing. Set it in the environment or in back-end/.env.');
  process.exit(1);
}

const port = process.env.PORT || 3000;

const listener = server.listen(port, function () {
  console.log(`Server running on port: ${port}`);
});

const close = () => {
  listener.close();
};

export { close };
