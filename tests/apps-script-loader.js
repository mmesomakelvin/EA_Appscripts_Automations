const fs = require('node:fs');
const vm = require('node:vm');

function loadAppsScript(filePath, exportExpression, globals = {}) {
  return loadAppsScripts([filePath], exportExpression, globals);
}

function loadAppsScripts(filePaths, exportExpression, globals = {}) {
  const source = filePaths
    .map((filePath) => fs.readFileSync(filePath, 'utf8'))
    .join('\n');
  const context = vm.createContext({ console, ...globals });
  vm.runInContext(`${source}\n;this.__exports = (${exportExpression});`, context, {
    filename: filePaths.join(', '),
  });
  return { exports: context.__exports, context };
}

module.exports = { loadAppsScript, loadAppsScripts };
