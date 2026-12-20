// Turns the single-file Vite build into a body fragment for publishing as a Claude Artifact
// (the artifact host wraps the fragment in its own <html>/<head>/<body>).
import { readFileSync, writeFileSync } from 'node:fs';

const html = readFileSync('dist/index.html', 'utf8');
const pick = (re) => [...html.matchAll(re)].map((m) => m[0]).join('\n');
const title = html.match(/<title>[\s\S]*?<\/title>/)?.[0] || '<title>Petal Planner</title>';
const links = pick(/<link[^>]*rel="(?:preconnect|stylesheet)"[^>]*>/g);
const styles = pick(/<style[\s\S]*?<\/style>/g);
const scripts = pick(/<script[\s\S]*?<\/script>/g);
const out = `${title}\n${links}\n${styles}\n<div id="root"></div>\n${scripts}\n`;
writeFileSync('dist/artifact.html', out);
console.log('dist/artifact.html', out.length, 'bytes');
