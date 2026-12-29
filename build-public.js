#!/usr/bin/env node
'use strict';
const fs = require("fs");
const UglifyJS = require("uglify-js");

require('toml-require').install();
const wranglerConfig = require('./wrangler.toml')
const { dirname } = require("path");

const hostnamePlaceholder = '{WORKER_HOST}'

const sourceFolder = 'src/';
const captureJs = 'capture.js';
const publicRoot = 'public/'
// The custom domain of the Cloudflare Pages project; the Workers have their own hosts in wrangler.toml
const staticHostname = 'realtime-assets.kneu.edu.ua'
const captureJsSource = UglifyJS.minify(
  fs.readFileSync(sourceFolder + captureJs, 'utf8')
).code

if (!captureJsSource.includes(hostnamePlaceholder)) {
  throw new Error('Capture.js doesn\'t include placeholder: ' + hostnamePlaceholder);
}

const publicUrlStorageDir = 'public-urls/'
fs.mkdirSync(publicUrlStorageDir, { recursive: true })
fs.rmSync(publicUrlStorageDir + "staticHostname", { force: true })

const allPublicUrls = []
for (const envName in wranglerConfig.env) {
  const captureJsPublicUrls = buildPublic(envName)

  fs.writeFileSync(publicUrlStorageDir + envName, captureJsPublicUrls)
  allPublicUrls.push(captureJsPublicUrls)

  if (envName.substring(0, 4) === 'prod') {
    fs.writeFileSync(publicUrlStorageDir + "staticHostname", staticHostname)
  }
}

// For the step of release.yaml that purges these URLs from the Cloudflare cache
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'public_urls=' + JSON.stringify(allPublicUrls) + '\n')
}

function buildPublic(env) {
  const workerHostname = wranglerConfig.env[env].route.pattern

  const captureJsPublicPathname = env + '/' + captureJs;
  const captureJsFilepath = publicRoot + captureJsPublicPathname;

  const captureJsBuild = captureJsSource.replaceAll(hostnamePlaceholder, workerHostname)
  fs.mkdirSync(dirname(captureJsFilepath), { recursive: true })
  fs.writeFileSync(captureJsFilepath, captureJsBuild)

  const captureScriptUrl = new URL(captureJsPublicPathname, 'https://' + staticHostname)

  return captureScriptUrl.href;
}
