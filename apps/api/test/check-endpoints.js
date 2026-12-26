// Runs before and after all end-to-end tests. Fails when an endpoint never answered well in any of them.
const fs = require('fs');
const path = require('path');

const folder = path.join(__dirname, '../node_modules/.cache/endpoints');

exports.prepare = () => {
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
};

exports.check = ({ nonFlagArgs, testNamePattern }) => {
  // Somebody runs only some of the tests.
  if (nonFlagArgs.length > 0 || testNamePattern) return;
  const read = (file) => fs.readFileSync(path.join(folder, file), 'utf8').trim().split('\n');
  const answered = new Set(read('answered'));
  const missing = read('all').filter((endpoint) => !answered.has(endpoint));
  if (missing.length > 0) {
    throw new Error(`No end-to-end test gets a good answer from these endpoints. Add one:\n${missing.join('\n')}`);
  }
};
