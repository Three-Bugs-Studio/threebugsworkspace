/* eslint-disable */
// Loaded into the API before it starts, only in the tests. See start-api.ts.
const fs = require('fs');
const http = require('http');
const https = require('https');

// Notes which endpoints answered well. check-endpoints.js compares them with the list of all.
if (process.env.ANSWERED_FILE) {
  const { emit } = http.Server.prototype;
  http.Server.prototype.emit = function (name, request, response) {
    if (name === 'request') {
      response.on('finish', () => {
        if (response.statusCode >= 400 || !request.route) return;
        const path = request.route.path.replace('/api/v1', '').replace(/:(\w+)/g, '{$1}');
        fs.appendFileSync(process.env.ANSWERED_FILE, `${request.method} ${path}\n`);
      });
    }
    return emit.apply(this, arguments);
  };
}

// Google and GitHub have fixed addresses in the code, so their calls are turned to the fake ones here.
if (process.env.FAKE_LOGIN_PORT) {
  const hosts = ['www.googleapis.com', 'github.com', 'api.github.com'];
  const { request } = https;
  https.request = function (options, ...rest) {
    if (!hosts.includes(options.host)) return request.call(this, options, ...rest);
    return http.request({ ...options, host: '127.0.0.1', port: process.env.FAKE_LOGIN_PORT, agent: undefined }, ...rest);
  };
}
