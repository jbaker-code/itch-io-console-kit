/**
 * verify-kit.mjs — the behavioural check on a kit, for the kit's own test suite (defineKit checks only shape).
 *
 * verifyKit(kit) → Promise<string[]>   [] when sound, else one line per problem. Awaits kit.createAdapter() and
 * confirms: validateAdapter passes; display.width/height equal the adapter's constants; every pad key's button is
 * one of the adapter's buttons; schema.BUTTONS equals the adapter's buttons as a set; rom.supportedVariants()
 * equals the adapter's constants.mappers as a set; every kit.shell.styleDirs entry exists under kit.root; the
 * entry file exists; when present, pad.touch names only adapter buttons (arrays of strings under dpad/actions/center),
 * and init is an object whose about/privacy are strings or null and whose icon is a .png/.svg that exists under kit.root.
 */
import fs from 'node:fs';
import path from 'node:path';
import { validateAdapter } from '../emulator/adapter.mjs';

export { verifyKit };

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

async function verifyKit(kit) {
  const out = [];
  let adapter;
  try { adapter = validateAdapter(await kit.createAdapter()); } catch (err) { return [`createAdapter(): ${err.message}`]; }
  const c = adapter.constants;
  if (kit.display.width !== c.width || kit.display.height !== c.height) out.push(`display is ${kit.display.width}x${kit.display.height} but the adapter draws ${c.width}x${c.height}`);
  for (const key of kit.pad.keys) if (!c.buttons.includes(key.button)) out.push(`pad.keys names button "${key.button}", which the adapter does not have`);
  for (const b of Object.keys(kit.pad.names)) if (!c.buttons.includes(b)) out.push(`pad.names names button "${b}", which the adapter does not have`);
  if (!sameSet([...kit.schema.BUTTONS], [...c.buttons])) out.push(`schema.BUTTONS (${kit.schema.BUTTONS.join(', ')}) differs from the adapter's buttons (${c.buttons.join(', ')})`);
  if (!sameSet(kit.rom.supportedVariants(), [...c.mappers])) out.push(`rom.supportedVariants() (${kit.rom.supportedVariants().join(', ')}) differs from the adapter's mappers (${c.mappers.join(', ')})`);
  for (const d of kit.shell.styleDirs) if (!fs.existsSync(path.join(kit.root, d))) out.push(`shell.styleDirs entry ${d} does not exist under ${kit.root}`);
  if (!fs.existsSync(path.join(kit.root, kit.shell.entry))) out.push(`shell.entry ${kit.shell.entry} does not exist under ${kit.root}`);
  if (kit.pad.touch !== undefined && kit.pad.touch !== null) {
    const touch = kit.pad.touch;
    if (typeof touch !== 'object' || Array.isArray(touch)) out.push('pad.touch must be an object of { dpad?, actions?, center? } arrays of button names');
    else {
      for (const group of ['dpad', 'actions', 'center']) {
        const list = touch[group];
        if (list === undefined) continue;
        if (!Array.isArray(list) || !list.every((b) => typeof b === 'string')) { out.push(`pad.touch.${group} must be an array of button names`); continue; }
        for (const b of list) if (!c.buttons.includes(b)) out.push(`pad.touch.${group} names button "${b}", which the adapter does not have`);
      }
    }
  }
  if (kit.init !== undefined && kit.init !== null) {
    const init = kit.init;
    if (typeof init !== 'object' || Array.isArray(init)) out.push('init must be an object of { about?, privacy?, icon? }');
    else {
      for (const f of ['about', 'privacy']) if (init[f] !== undefined && init[f] !== null && typeof init[f] !== 'string') out.push(`init.${f} must be a string or null`);
      if (init.icon !== undefined && init.icon !== null) {
        if (typeof init.icon !== 'string' || !/\.(png|svg)$/i.test(init.icon)) out.push('init.icon must be a path to a .png or .svg file');
        else if (!fs.existsSync(path.resolve(kit.root, init.icon))) out.push(`init.icon ${init.icon} does not exist under ${kit.root}`);
      }
    }
  }
  return out;
}
