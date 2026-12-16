import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import pluginVue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'test-results/**',
      'playwright-report/**',
      'blob-report/**',
      'playwright/.cache/**',
      'android/**',
      'ios/**',
      'src/components.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
    },
  },
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
      },
    },
  },
  // 模块边界：domain 纯 TS，不得依赖框架 / 存储 / 平台
  {
    files: ['src/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'vue',
                'pinia',
                'dexie',
                '@capacitor/*',
                '@/data/*',
                '@/stores/*',
                '@/ui/*',
                '@/platform/*',
              ],
              message: 'domain 必须保持纯 TS，不得依赖框架、存储或平台层',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'domain 不得访问浏览器全局对象' },
        { name: 'document', message: 'domain 不得访问浏览器全局对象' },
      ],
    },
  },
  // 模块边界：data 只负责存取与迁移
  {
    files: ['src/data/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['vue', 'pinia', '@capacitor/*', '@/stores/*', '@/ui/*', '@/platform/*'],
              message: 'data 层只负责存取与迁移，不得依赖 UI / store / 平台层',
            },
          ],
        },
      ],
    },
  },
  // 模块边界：stores 只做编排，不直接操作 Dexie / 原生 API
  {
    files: ['src/stores/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['dexie', '@capacitor/*', '@/ui/*'],
              message: 'stores 不得直接操作 Dexie、原生 API 或 UI',
            },
          ],
        },
      ],
    },
  },
  // 模块边界：ui 不直接读 IndexedDB / 不直接调原生 API
  {
    files: ['src/ui/**/*.{ts,vue}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['dexie', '@/data/*', '@capacitor/*'],
              message: 'ui 不得直接读 IndexedDB 或调用原生 API，请通过 stores / platform',
            },
          ],
        },
      ],
    },
  },
  prettier,
)
