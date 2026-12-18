import { resolve } from 'node:path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  // electron-vite's presets hard-default `build.minify` to false, so without an
  // explicit override the packaged app parses the full unminified source. Only
  // production builds are minified: dev rebuilds stay fast and readable.
  // Source maps are opt-in for local debugging; the installer excludes them.
  const bundled =
    mode === 'production'
      ? {
          minify: 'oxc' as const,
          sourcemap: process.env.BUILD_SOURCEMAPS === '1',
        }
      : {};

  return {
    main: {
      plugins: [externalizeDepsPlugin({ exclude: [] })],
      build: bundled,
    },
    preload: {
      plugins: [externalizeDepsPlugin({ exclude: [] })],
      build: bundled,
    },
    renderer: {
      resolve: {
        alias: {
          '@renderer': resolve(__dirname, '../src/renderer'),
          '@features/renderer-views': resolve(__dirname, '../src/renderer/views/registry/all.ts'),
        },
      },
      plugins: [tailwindcss(), react()],
      build: {
        ...bundled,
        rollupOptions: {
          // Tailwind's plugin emits the final CSS without an intermediate map,
          // so every sourcemap build warns that the stylesheet map is
          // incomplete. The JS maps are unaffected; keep the warning quiet.
          onwarn: (warning, defaultHandler) => {
            if (warning.code === 'SOURCEMAP_BROKEN') {
              return;
            }

            defaultHandler(warning);
          },
        },
      },
    },
  };
});
