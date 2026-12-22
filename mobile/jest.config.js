/** UI and store tests. Domain tests stay in scripts/domain-tests.mjs. */
module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/tests'],
  setupFiles: ['<rootDir>/tests/setup.ts'],
};
