// jest.config.js

module.exports = {
  setupFiles: ['dotenv/config'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  moduleNameMapper: {
    '^uuid$':                 '<rootDir>/tests/mocks/uuid.ts',
    '^@domain/(.*)$':         '<rootDir>/src/domain/$1',
    '^@application/(.*)$':   '<rootDir>/src/application/$1',
    '^@infrastructure/(.*)$':'<rootDir>/src/infrastructure/$1',
    '^@presentation/(.*)$':  '<rootDir>/src/presentation/$1',
    '^@shared/(.*)$':        '<rootDir>/src/shared/$1',
    '^@generated/(.*)$':      '<rootDir>/generated/prisma/$1',
  },
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.test.json' }],
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/server.ts',
    '!src/**/*.routes.ts',
    '!src/infrastructure/**',
  ],
  coverageThreshold: {
    global: {
      lines: 75,
      statements: 75,
      functions: 75,
      branches: 70,
    },
  },
  testPathIgnorePatterns: ['/node_modules/', '/dist/'],
}