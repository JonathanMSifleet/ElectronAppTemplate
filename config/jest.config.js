const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');

const sharedProject = {
  preset: 'ts-jest',
  rootDir: repoRoot,
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  moduleNameMapper: {
    '^@renderer/(.*)$': '<rootDir>/src/renderer/$1',
    '^@features/renderer-views$': '<rootDir>/src/renderer/views/registry/all.ts',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '\\.(jpg|jpeg|png|gif|svg)$': '<rootDir>/src/__mocks__/fileMock.js',
  },
  testPathIgnorePatterns: ['/node_modules/', '/out/', '/dist/'],
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: 'config/tsconfig.jest.json',
      },
    ],
  },
};

module.exports = {
  rootDir: repoRoot,
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.test.{ts,tsx}',
    '!src/**/*.spec.{ts,tsx}',
    // Barrels: no runtime logic to measure.
    '!src/index.ts',
    '!src/shared/index.ts',
    '!src/renderer/components/index.ts',
    // Build entries and Electron wiring are exercised by the app/e2e suites.
    '!src/main/index.ts',
    '!src/main/window.ts',
    '!src/renderer/index.tsx',
    '!src/renderer/views/registry/**',
    '!src/renderer/__visual__/**',
    '!src/__e2e__/**',
    // Test bootstrap harness: executed by Jest itself, not a product module.
    '!src/setupTests.ts',
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
    'src/**/*.{ts,tsx}': {
      branches: 80,
      functions: 80,
      lines: 80,
      statements: 80,
    },
  },
  projects: [
    {
      ...sharedProject,
      displayName: 'main',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/src/main/**/*.test.ts'],
    },
    {
      ...sharedProject,
      displayName: 'dom',
      testEnvironment: 'jsdom',
      testMatch: [
        '<rootDir>/src/renderer/**/*.test.ts?(x)',
        '<rootDir>/src/preload/**/*.test.ts?(x)',
        '<rootDir>/src/shared/**/*.test.ts?(x)',
        '<rootDir>/src/*.test.ts?(x)',
      ],
      setupFilesAfterEnv: ['<rootDir>/src/setupTests.ts'],
    },
  ],
};
