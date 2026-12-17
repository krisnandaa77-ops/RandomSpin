// Sends dist-online and server/ to the hosting over FTPS: npm run deploy:online
// The credentials stay outside this repository, in ~/spinthewinner-akses.txt (or SPIN_ACCESS).
import { execFileSync } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';

const root = join(import.meta.dirname, '..');
const access = readFileSync(process.env.SPIN_ACCESS || join(homedir(), 'spinthewinner-akses.txt'), 'utf8');
const value = (key) => access.match(new RegExp(`^${key}=(.+)$`, 'm'))?.[1].trim() ?? '';

// The hosting's certificate is issued for its own domain, so curl checks it under that name.
const CERT_HOST = 'ftp.hstgr.io';
const { address } = await lookup(value('FTP_HOST'), 4);

const filesIn = (folder) => readdirSync(join(root, folder), { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name !== 'vercel.json')
  .map((entry) => {
    const path = join(entry.parentPath, entry.name);
    return { path, to: relative(join(root, folder), path) };
  })
  .map(({ path, to }) => ({ path: path.replaceAll('\\', '/'), to: to.replaceAll('\\', '/') }));

// The page that points to the new files goes last, so visitors never get a half-finished site.
const late = (file) => (file.to === 'index.html' ? 1 : 0);
const files = [...filesIn('dist-online'), ...filesIn('server')].sort((a, b) => late(a) - late(b));

const quoted = (text) => `"${text.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
const config = [
  `user = ${quoted(`${value('FTP_USER')}:${value('FTP_PASSWORD')}`)}`,
  ...files.flatMap(({ path, to }) => [`upload-file = ${quoted(path)}`, `url = ${quoted(`ftp://${CERT_HOST}/${to}`)}`]),
].join('\n');

execFileSync('curl', ['-sS', '--fail-early', '--ssl-reqd', '--ftp-create-dirs', '--connect-timeout', '20',
  '--resolve', `${CERT_HOST}:21:${address}`, '-K', '-'], { input: config, stdio: ['pipe', 'inherit', 'inherit'] });

const bundle = (html) => html.match(/assets\/index-[\w-]+\.js/)?.[0];
const site = 'https://spinthewinner.site/';
const live = await (await fetch(site)).text();
if (bundle(live) !== bundle(readFileSync(join(root, 'dist-online/index.html'), 'utf8'))) throw new Error(`Uploaded, but ${site} still shows another version.`);
console.log(`${files.length} files sent. ${site} runs the new version.`);
