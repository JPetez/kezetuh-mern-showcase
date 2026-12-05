import { createApp } from './app.js';
import { connect } from './db.js';

const port = Number(process.env.API_PORT) || 4000;

await connect();
createApp().listen(port, () => console.log(`Kezetuh API on http://localhost:${port}`));
