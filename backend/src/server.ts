import 'dotenv/config';
import app from './app';
import { migrate } from './db';
import { seedAdmin } from './seed';

const port = Number(process.env.PORT) || 4000;
migrate().then(seedAdmin).then(() => app.listen(port, () => console.log(`API on http://localhost:${port}/api`)));
