module.exports = {
  preset: 'ts-jest', testEnvironment: 'node', roots: ['<rootDir>/tests'],
  setupFiles: ['<rootDir>/tests/setup.ts'], collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/seed.ts'],
  globals: { 'ts-jest': { tsconfig: { rootDir: '.', esModuleInterop: true, strict: true } } },
};
