// Lets Node load the game's TypeScript as it is: adds the missing `.ts` to
// relative imports and strips the types. Import this before any `.ts` file.
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import { fileURLToPath } from 'node:url';

const strip = (source, sourceUrl) => {
  // Node warns once that this call is experimental; that is not our user's news.
  const warn = process.emitWarning;
  process.emitWarning = () => {};
  try {
    // `transform`, because the game uses parameter properties.
    return stripTypeScriptTypes(source, { mode: 'transform', sourceMap: true, sourceUrl });
  } finally {
    process.emitWarning = warn;
  }
};

registerHooks({
  resolve(specifier, context, next) {
    if (/^\.\.?\//.test(specifier) && !/\.\w+$/.test(specifier)) {
      const url = new URL(`${specifier}.ts`, context.parentURL);
      if (existsSync(fileURLToPath(url))) return { url: url.href, format: 'module', shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (!url.endsWith('.ts')) return next(url, context);
    const source = strip(readFileSync(fileURLToPath(url), 'utf8'), url);
    return { format: 'module', source, shortCircuit: true };
  },
});
