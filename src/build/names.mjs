/**
 * names.mjs — every output name, from the config's `names` templates (conventions L8).
 *
 * renderName(template, vars) fills {slug} {version} {os} {arch} {osName} {title}; an unknown or missing
 * placeholder throws. outputNames(config, { os, arch }) gives every output path for one build:
 *   singleFile     <dist>/single-file/<slug>.html
 *   itchZip        <dist>/itch-io/<names.itchZip>
 *   romZip         <dist>/rom/<slug>-rom.zip (a fixed name, not a template: the ROM plus its licences and a how-to-run note)
 *   releaseDir     <releases>/<version>/
 * and, when os and arch are given, desktopZip (<dist>/electron/<names.desktopZip>) and desktopFolder. <dist> and <releases> come from config.paths
 * (default itch-io-kit/dist and itch-io-kit/releases, see kit-config.mjs); the layout inside dist is fixed.
 * checkNameTemplates(names) returns warnings (a desktop name without {version}, a desktop zip without
 * {os} or {arch}): the doctor prints them, nothing here refuses to build.
 *
 * renderName and outputNames read the kit schema's NAME_PLACEHOLDERS, so they come from createNames(schema) (namesFor(kit)
 * memoises it); the rest does not read the schema and is a plain export. Paths are '/'-separated and relative to the
 * project root (absolute only when paths.* is absolute and no projectRoot is given). Pure (the SDK defaults file is read once, on first use).
 */
import { expandPaths, projectRelative } from './kit-config.mjs';

export { OS_NAMES, DESKTOP_TARGETS, ICON_SIZES, distOf, releasesOf, nameVars, iconNames, checkNameTemplates, createNames, namesFor };

const OS_NAMES = Object.freeze({ mac: 'macOS', win: 'Windows' });
const DESKTOP_TARGETS = Object.freeze([
  { os: 'mac', arch: 'arm64' }, { os: 'mac', arch: 'x64' },
  { os: 'win', arch: 'x64' }, { os: 'win', arch: 'arm64' },
]);

function nameVars({ slug, version, title, os, arch }) {
  return { slug, version, title, os, arch, osName: os ? OS_NAMES[os] ?? os : undefined };
}

// where the config says dist/ is (config.paths.dist, {root} filled in), relative to the project root so a caller joins it to the project; an absolute
// paths.dist stays absolute unless projectRoot is given. Same for releases/.
const distOf = (config, projectRoot = null) => projectRelative(expandPaths(config.paths).dist, projectRoot);
const releasesOf = (config, projectRoot = null) => projectRelative(expandPaths(config.paths).releases, projectRoot);

// `build icon`'s outputs, relative to the harness root: the 1024 master, the 512 favicon (the itch and web
// favicon) and the Electron build/icon.png (1024) electron-builder turns into .icns and .ico. They sit under
// dist/electron/build/, a staging folder that is not committed (.gitignore has dist/electron/).
const ICON_SIZES = Object.freeze({ master: 1024, favicon: 512, electron: 1024 });
function iconNames(config, { projectRoot = null } = {}) {
  const dir = `${distOf(config, projectRoot)}/electron/build`;
  return {
    master: { file: `${dir}/${config.slug}-icon-1024.png`, size: ICON_SIZES.master },
    favicon: { file: `${dir}/${config.slug}-favicon-512.png`, size: ICON_SIZES.favicon },
    electron: { file: `${dir}/icon.png`, size: ICON_SIZES.electron },
  };
}

function checkNameTemplates(names) {
  const warnings = [];
  for (const key of ['desktopZip', 'desktopFolder']) {
    if (!names[key].includes('{version}')) {
      warnings.push({ key: `names.${key}`, message: `names.${key} "${names[key]}" has no {version}: two releases' downloads would have the same name` });
    }
  }
  const missing = ['{os}', '{arch}'].filter((p) => !names.desktopZip.includes(p));
  if (missing.length && !(names.desktopZip.includes('{osName}') && missing.length === 1 && missing[0] === '{os}')) {
    warnings.push({ key: 'names.desktopZip', message: `names.desktopZip "${names.desktopZip}" has no ${missing.join(' or ')}: the four desktop zips would overwrite each other` });
  }
  return warnings;
}

function createNames({ NAME_PLACEHOLDERS }) {
  function renderName(template, vars) {
    return template.replace(/\{([^{}]*)\}/g, (_, name) => {
      if (!NAME_PLACEHOLDERS.includes(name)) throw new Error(`unknown placeholder {${name}} in "${template}"`);
      const v = vars[name];
      if (v === undefined || v === null || v === '') throw new Error(`"${template}" needs {${name}}, which has no value here`);
      return String(v);
    });
  }

  function outputNames(config, { os, arch, projectRoot = null } = {}) {
    const dist = distOf(config, projectRoot);
    const vars = nameVars({ slug: config.slug, version: config.version, title: config.title, os, arch });
    const out = {
      singleFile: `${dist}/single-file/${config.slug}.html`,
      itchZip: `${dist}/itch-io/${renderName(config.names.itchZip, vars)}`,
      romZip: `${dist}/rom/${config.slug}-rom.zip`,
      releaseDir: `${releasesOf(config, projectRoot)}/${config.version}/`,
    };
    if (os && arch) {
      out.desktopZip = `${dist}/electron/${renderName(config.names.desktopZip, vars)}`;
      out.desktopFolder = renderName(config.names.desktopFolder, vars);
    }
    return out;
  }

  return Object.freeze({ renderName, outputNames });
}

const bound = new WeakMap();
function namesFor(kit) {
  if (!bound.has(kit.schema)) bound.set(kit.schema, createNames(kit.schema));
  return bound.get(kit.schema);
}
