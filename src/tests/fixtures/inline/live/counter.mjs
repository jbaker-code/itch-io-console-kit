let count = 0;
let label = 'start';
function inc() { count++; count += 1; label = `n${count}`; }
export { count, label as name, inc };
