import {
  quote,
  single,
  tmpl,
  re,
  half,
  props,
  arrow,
} from './helper.mjs'
globalThis.result = { quote, single, tmpl, reSource: re.source, half, props, arrow: arrow({}) }
