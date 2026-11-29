const js = require("@eslint/js");
const tseslint = require("@typescript-eslint/eslint-plugin");
const react = require("eslint-plugin-react");
const reactHooks = require("eslint-plugin-react-hooks");
const prettier = require("eslint-config-prettier/flat");

module.exports = [
	js.configs.recommended,
	react.configs.flat.recommended,
	react.configs.flat["jsx-runtime"],
	...tseslint.configs["flat/recommended"],
	prettier,
	{
		plugins: {
			"react-hooks": reactHooks,
		},
		languageOptions: {
			ecmaVersion: "latest",
			sourceType: "module",
		},
		settings: {
			react: { version: "detect" },
		},
		rules: {
			"indent": ["error", "tab"],
			"linebreak-style": ["error", "unix"],
			"quotes": ["error", "double"],
			"semi": ["error", "always"],
			"react/react-in-jsx-scope": "off",
			"camelcase": ["error", { properties: "never", allow: ["^InstrumentSans_"] }],
			"spaced-comment": "error",
			"no-duplicate-imports": "error",
			"react-hooks/exhaustive-deps": "warn",
			"@typescript-eslint/no-require-imports": "off",
			"@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }],
		},
	},
	{
		// La API *Sync de expo-sqlite en web necesita SharedArrayBuffer (headers COOP/COEP),
		// y producción (EAS Hosting) no los manda: la base no abriría. Ver metro.config.js.
		files: ["src/**/*.{ts,tsx}"],
		rules: {
			"no-restricted-imports": ["error", {
				paths: [{
					name: "expo-sqlite",
					importNames: ["openDatabaseSync", "deleteDatabaseSync", "useSQLiteContext", "SQLiteProvider"],
					message: "Usar la API *Async (openDatabaseAsync): la *Sync no anda en la web de producción (ver metro.config.js).",
				}],
			}],
			"no-restricted-syntax": ["error", {
				selector: "CallExpression[callee.property.name=/^(exec|run|getFirst|getAll|getEach|prepare|withTransaction|withExclusiveTransaction|close|execute|finalize|serialize|isInTransaction|reset|getColumnNames|getColumnValues)Sync$/]",
				message: "Usar la versión *Async: la API *Sync de expo-sqlite no anda en la web de producción (ver metro.config.js).",
			}],
		},
	},
	{
		files: ["src/api/clients.ts"],
		rules: {
			"spaced-comment": "off",
		},
	},
];
