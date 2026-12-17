/**
 * config-error.mjs — the error every config problem throws, in its own file so config.mjs and kit-config.mjs can both
 * throw it without importing each other. config.mjs re-exports it.
 *
 * ConfigError(message, { key, value, expected, problems }) — `key` is the dotted config key at fault (or null), `value`
 * what it held, `expected` a phrase for what it should be, `problems` every problem found. Pure; nothing at import.
 */
export { ConfigError };

class ConfigError extends Error {
  constructor(message, { key = null, value, expected = null, problems = [] } = {}) {
    super(message);
    this.name = 'ConfigError';
    this.key = key;
    this.value = value;
    this.expected = expected;
    this.problems = problems;
  }
}
