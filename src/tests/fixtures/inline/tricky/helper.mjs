// export const commented = 1;  import x from './nope.mjs';  import('./nope.mjs')
/* export default 'block comment';
   import y from 'bare-in-a-comment'; */
export const quote = "import z from './nope.mjs'; export let q";
export const single = 'say "</script>" safely';
export const tmpl = `a ${'b' + `c ${1 + 1}`} import('./nope.mjs') }`;
export const re = /["'`]\/{2}import\(/g;
export const half = 10 / 2 / 1;
const obj = { import: 1, export: 2, default: 3 };
export const props = obj.import + obj.export + obj.default;
export const arrow = (a) => a?.b ?? 'none';
