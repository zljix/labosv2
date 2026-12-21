import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

// Compare committed paths, file modes and Git object IDs. Never execute the other checkout.
function git(cwd, ...args) {
  return execFileSync('git', args, {
    cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 90000,
    env: {...process.env, GIT_TERMINAL_PROMPT:'0'},
  });
}
function shared(path) {
  return !path.startsWith('dist/') && !path.startsWith('docs/') &&
    path !== '.github/workflows/pages.yml'; // each site's previous offline deployment has its own SHA
}
export function snapshot(dir, ref='HEAD') {
  const files = new Map();
  for (const entry of git(dir, 'ls-tree', '-r', '-z', ref).split('\0')) {
    if (!entry) continue;
    const split = entry.indexOf('\t'), path = entry.slice(split+1);
    if (shared(path)) files.set(path, entry.slice(0,split));
  }
  if (!files.has('package.json') || !files.has('src/putanje/grade4.json'))
    throw Error('Nedostaje obvezni izvor Labosa.');
  return files;
}
export function differences(here, there) {
  const paths = [...new Set([...here.keys(), ...there.keys()])].sort();
  return paths.filter(path => here.get(path) !== there.get(path)).map(path =>
    (!here.has(path) ? 'samo drugi' : !there.has(path) ? 'samo ovaj' : 'razlika')+' · '+JSON.stringify(path));
}
function compare(other, ref='HEAD') {
  const local = snapshot('.'), remote = snapshot(other,ref);
  const changes = differences(local,remote);
  if (changes.length) throw Error('Neusklađene datoteke ('+changes.length+')\n'+changes.slice(0,60).join('\n'));
  console.log('Usklađeno '+local.size+' datoteka. Uspoređena revizija '+git(other,'rev-parse',ref).trim());
}
function run() {
  const arg = process.argv[2];
  if (arg && arg !== '--ci') return compare(resolve(arg));
  const {GITHUB_ACTIONS, GITHUB_REPOSITORY, GITHUB_EVENT_NAME, GITHUB_HEAD_REF, GITHUB_REF} = process.env;
  const peer = {'zljix/labos':'labosv2','zljix/labosv2':'labos'}[GITHUB_REPOSITORY];
  if (arg === '--ci' && (GITHUB_ACTIONS !== 'true' || !peer ||
      (GITHUB_EVENT_NAME !== 'pull_request' && GITHUB_REF !== 'refs/heads/main'))) {
    console.log('Izvan CI objave. Za lokalnu usporedbu pokreni npm run check:sync -- ../drugi-repozitorij');
    return;
  }
  if (!peer || arg !== '--ci') throw Error('Zadaj putanju do druge radne kopije.');
  const url = 'https://github.com/zljix/'+peer+'.git';
  const temp = mkdtempSync(join(tmpdir(),'labos-sync-'));
  try {
    git(temp,'init','--bare','--quiet');
    let ref = 'refs/heads/main';
    if (GITHUB_EVENT_NAME === 'pull_request' && GITHUB_HEAD_REF) {
      const pair = 'refs/heads/'+GITHUB_HEAD_REF;
      git(temp,'check-ref-format',pair);
      if (git(temp,'ls-remote','--heads',url,pair).trim()) ref = pair;
    }
    console.log('Uspoređujem HEAD s '+peer+' '+ref);
    git(temp,'fetch','--quiet','--depth=1','--no-tags','--filter=blob:none',url,ref);
    compare(temp,'FETCH_HEAD');
  } finally { rmSync(temp,{recursive:true,force:true}); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run();
