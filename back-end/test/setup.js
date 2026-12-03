// mocha loads this before any test file (see .mocharc.json),
// so the app connects to the separate leverage-test database during tests
process.env.NODE_ENV = 'test'
