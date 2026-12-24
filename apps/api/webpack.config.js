const nodeExternals = require('webpack-node-externals');

// The shared packages are raw TypeScript, which Node cannot run, so they are bundled into dist/main.js.
module.exports = (options) => {
  const tsLoader = options.module.rules[0].use[0];
  // Full type information is needed for decorator metadata to skip type-only imports.
  tsLoader.options = {
    ...tsLoader.options,
    transpileOnly: false,
    compilerOptions: { declaration: false, incremental: false },
  };
  return {
    ...options,
    devtool: 'source-map',
    externals: [nodeExternals({ allowlist: [/^@threebugs\/(config|types|utils)$/] })],
    plugins: options.plugins.filter((plugin) => plugin.constructor.name !== 'ForkTsCheckerWebpackPlugin'),
  };
};
