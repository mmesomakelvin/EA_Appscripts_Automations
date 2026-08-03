const fs = require('node:fs');
const vm = require('node:vm');

function loadAppsScript(filePath, exportExpression, globals = {}) {
  const source = fs.readFileSync(filePath, 'utf8');
  const context = vm.createContext({ console, ...globals });
  vm.runInContext(`${source}\n;this.__exports = (${exportExpression});`, context, {
    filename: filePath,
  });
  return { exports: context.__exports, context };
}

module.exports = { loadAppsScript };
