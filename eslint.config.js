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
		files: ["src/api/clients.ts"],
		rules: {
			"spaced-comment": "off",
		},
	},
];
