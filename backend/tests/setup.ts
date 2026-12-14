// Load backend/.env so TEST_DATABASE_URL can be defined there.
import 'dotenv/config';
process.env.NODE_ENV = 'test';
// Always point the tests at a dedicated TEST database before any module reads env.
const url = process.env.TEST_DATABASE_URL || 'postgres://stubly:stubly@localhost:5432/stubly_test';

// Safety net: the tests TRUNCATE tables, so refuse to run against anything that isn't a test DB.
if (!/test/i.test(new URL(url).pathname)) {
  throw new Error(`Refusing to run tests on "${url}". Use a database whose name contains "test".`);
}
process.env.DATABASE_URL = url;
process.env.JWT_SECRET = 'test-secret';
process.env.BCRYPT_ROUNDS = '4'; // fast hashing for tests
process.env.RATE_LIMIT_MAX = '100000'; // tests hammer auth endpoints; don't let rate limiting interfere
