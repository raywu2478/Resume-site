#!/usr/bin/env node
// Copies the site into dist/, replacing "<!-- include:name.html -->" markers
// with the contents of partials/name.html (indentation-preserving).
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PARTIALS_DIR = path.join(ROOT, 'partials');
const DIST_DIR = path.join(ROOT, 'dist');

const EXCLUDE = new Set([
   'dist',
   'partials',
   'scripts',
   '.git',
   '.github',
   '.gitignore',
   '.vscode',
   'node_modules',
   'package.json',
   'package-lock.json',
   'resumesite.xml', // legacy publish profile with credentials - must never be deployed
   'vECU-Responsibilities.md', // personal reference notes, not part of the site
]);

const INCLUDE_RE = /^(\s*)<!--\s*include:(\S+?)\s*-->\s*$/;

function loadPartial(name, cache) {
   if (!cache.has(name)) {
      const content = fs.readFileSync(path.join(PARTIALS_DIR, name), 'utf8').replace(/\s+$/, '');
      cache.set(name, content);
   }
   return cache.get(name);
}

function processHtml(content, cache) {
   return content
      .split(/\r?\n/)
      .map((line) => {
         const match = line.match(INCLUDE_RE);
         if (!match) return line;
         const [, indent, partialName] = match;
         return loadPartial(partialName, cache)
            .split(/\r?\n/)
            .map((partialLine) => (partialLine ? indent + partialLine : partialLine))
            .join('\n');
      })
      .join('\n');
}

function copyRecursive(srcDir, destDir, cache) {
   fs.mkdirSync(destDir, { recursive: true });
   for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
      if (EXCLUDE.has(entry.name)) continue;
      const srcPath = path.join(srcDir, entry.name);
      const destPath = path.join(destDir, entry.name);
      if (entry.isDirectory()) {
         copyRecursive(srcPath, destPath, cache);
      } else if (entry.name.toLowerCase().endsWith('.html')) {
         fs.writeFileSync(destPath, processHtml(fs.readFileSync(srcPath, 'utf8'), cache));
      } else {
         fs.copyFileSync(srcPath, destPath);
      }
   }
}

fs.rmSync(DIST_DIR, { recursive: true, force: true });
copyRecursive(ROOT, DIST_DIR, new Map());
console.log('Built site into', path.relative(ROOT, DIST_DIR) || 'dist');
