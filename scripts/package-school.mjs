import {readFileSync, readdirSync, writeFileSync, mkdirSync, cpSync, rmSync} from 'node:fs';
import {resolve, relative, dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {zipSync, strToU8} from 'fflate';

const root = process.cwd(), version = JSON.parse(readFileSync('package.json', 'utf8')).version;
const release=JSON.parse(readFileSync('school/release.json','utf8')),stage=release.stage;
if(release.version!==version)throw Error('Najprije uskladi izdanje: npm run release:sync');
const manifest = JSON.parse(readFileSync('dist/offline-package.json', 'utf8'));
if (manifest.base !== '/' || manifest.version !== version) throw Error('Školski paket zahtijeva aktualnu korijensku izgradnju (npm run build).');
for (const entry of manifest.files) {
  const bytes = readFileSync(resolve(root, 'dist', entry.url.slice(1)));
  if (bytes.length !== entry.bytes || createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw Error('Resurs se ne podudara: ' + entry.url);
}
const target = resolve('.build/school-package');
rmSync(target, {recursive: true, force: true}); mkdirSync(target, {recursive: true});
function copy(from, to) { mkdirSync(dirname(resolve(target, to)), {recursive: true}); cpSync(from, resolve(target, to), {recursive: true}); }
copy('dist', 'web'); copy('school/api', 'web/api'); copy('school/apache/web.htaccess', 'web/.htaccess');
copy('school/config/config.example.php', 'config/config.example.php'); copy('school/bin', 'tools'); copy('school/apache/labosv2.conf.example', 'apache/labosv2.conf.example');
copy('school/apache/labos-compiler.service.example','apache/labos-compiler.service.example');
copy('docs/STAGE25A_SKOLSKI_PREVODITELJ.md','docs/STAGE25A_SKOLSKI_PREVODITELJ.md');
copy('school/app', 'app'); copy('school/migrations', 'migrations');
copy('school/grader/profiles.json', 'grading/profiles.json');
copy('docs/stage24ab-contract.md', 'docs/stage24ab-contract.md');
copy('docs/stage24ab-evidence', 'docs/stage24ab-evidence');
copy('docs/stage24c-analog.md', 'docs/stage24c-analog.md');
copy('docs/stage24c-evidence', 'docs/stage24c-evidence');
copy('docs/stage24d-sensors.md', 'docs/stage24d-sensors.md');
copy('docs/stage24d-evidence', 'docs/stage24d-evidence');
copy('docs/stage24e-events.md', 'docs/stage24e-events.md');
copy('docs/stage24e-evidence', 'docs/stage24e-evidence');
copy('docs/stage24f-actuators.md', 'docs/stage24f-actuators.md');
copy('docs/stage24f-evidence', 'docs/stage24f-evidence');
copy('docs/stage24g-steppers.md', 'docs/stage24g-steppers.md');
copy('docs/stage24g-evidence', 'docs/stage24g-evidence');
copy('docs/stage24h-displays.md', 'docs/stage24h-displays.md');
copy('docs/stage24h-evidence', 'docs/stage24h-evidence');
copy('docs/stage24i-environment.md', 'docs/stage24i-environment.md');
copy('docs/stage24i-evidence', 'docs/stage24i-evidence');
copy('docs/stage24j-touch.md', 'docs/stage24j-touch.md');
copy('docs/stage24j-evidence', 'docs/stage24j-evidence');
copy('docs/stage24k-storage.md', 'docs/stage24k-storage.md');
copy('docs/stage24k-evidence', 'docs/stage24k-evidence');
copy('docs/stage24l-optical.md', 'docs/stage24l-optical.md');
copy('docs/stage24l-evidence', 'docs/stage24l-evidence');
copy('docs/stage24m-radio.md', 'docs/stage24m-radio.md');
copy('docs/stage24m-evidence', 'docs/stage24m-evidence');
copy('docs/stage24n-levels.md', 'docs/stage24n-levels.md');
copy('docs/stage24n-evidence', 'docs/stage24n-evidence');
copy('docs/stage24o-introductory.md', 'docs/stage24o-introductory.md');
copy('docs/stage24o-evidence', 'docs/stage24o-evidence');
copy('docs/stage24p-remediation.md', 'docs/stage24p-remediation.md');
copy('docs/stage24p-evidence', 'docs/stage24p-evidence');
copy('docs/STAGE24Q_PLAN_I_PROVJERA.md','docs/STAGE24Q_PLAN_I_PROVJERA.md');
copy('docs/24Q_ZAVRSNI_PRIHVAT.md','docs/24Q_ZAVRSNI_PRIHVAT.md');
copy('docs/stage24q-evidence','docs/stage24q-evidence');
copy('.build/school-catalog', 'catalog');
copy('school/README.md', 'README.md'); copy('school/profile.json', 'profile.json'); copy('school/release.json','release.json'); copy('LICENSE', 'LICENSE');
copy('docs/stage23e-grading.md', 'docs/stage23e-grading.md');
copy('docs/stage23e-evidence', 'docs/stage23e-evidence');
copy('docs/stage23f-submissions.md', 'docs/stage23f-submissions.md');
copy('docs/stage23f-evidence', 'docs/stage23f-evidence');
copy('docs/stage23g-grading-matrix.md', 'docs/stage23g-grading-matrix.md');
copy('docs/stage23g-evidence', 'docs/stage23g-evidence');
copy('docs/stage23h-reports-administration.md', 'docs/stage23h-reports-administration.md');
copy('docs/stage23h-evidence', 'docs/stage23h-evidence');
copy('docs/stage23i-pilot.md', 'docs/stage23i-pilot.md');
copy('docs/stage23i-evidence', 'docs/stage23i-evidence');
writeFileSync(resolve(target, 'README.md'), readFileSync(resolve(target, 'README.md'), 'utf8').replaceAll('../docs/', 'docs/').replaceAll('../docs/stage23e-grading.md', 'docs/stage23e-grading.md').replaceAll('../docs/stage23f-submissions.md', 'docs/stage23f-submissions.md').replaceAll('../docs/stage23g-grading-matrix.md', 'docs/stage23g-grading-matrix.md').replaceAll('../docs/stage23h-reports-administration.md', 'docs/stage23h-reports-administration.md').replaceAll('../docs/stage23i-pilot.md', 'docs/stage23i-pilot.md').replaceAll('../docs/stage24ab-contract.md', 'docs/stage24ab-contract.md').replaceAll('../docs/stage24c-analog.md', 'docs/stage24c-analog.md').replaceAll('../docs/stage24d-sensors.md', 'docs/stage24d-sensors.md').replaceAll('../docs/stage24e-events.md', 'docs/stage24e-events.md').replaceAll('../docs/stage24f-actuators.md', 'docs/stage24f-actuators.md').replaceAll('../docs/stage24g-steppers.md', 'docs/stage24g-steppers.md').replaceAll('../docs/stage24h-displays.md', 'docs/stage24h-displays.md').replaceAll('../docs/stage24i-environment.md', 'docs/stage24i-environment.md').replaceAll('../docs/stage24j-touch.md', 'docs/stage24j-touch.md').replaceAll('../docs/stage24k-storage.md', 'docs/stage24k-storage.md').replaceAll('../docs/stage24l-optical.md', 'docs/stage24l-optical.md'));
copy('.build/school-grader', 'checker/.build/school-grader'); cpSync('public',resolve(target,'checker/public'),{recursive:true,filter:path=>relative('public',path).split(/[\\/]/)[0]!=='zbirke'});
// Only installed, read-only reference programs may supply a school grading artifact.
for(const folder of readdirSync('public/zbirke/urs-lv').filter(n=>/^LV\d+B?$/.test(n)&&n!=='LV16')){
  const path='public/zbirke/urs-lv/'+folder+'/pocetni.avr.json';copy(path,'checker/'+path);
}
for(const name of ['plc.py','plc_st.py']){
  const path='public/zbirke/urs-lv/podrska/'+name;copy(path,'checker/'+path);
}
copy('scripts/avr-compile.mjs', 'checker/scripts/avr-compile.mjs'); copy('school/grader/compile-child.mjs', 'checker/school/grader/compile-child.mjs');
copy('vendor/arduino', 'checker/vendor/arduino');
copy('scripts/s3-compile.mjs', 'checker/scripts/s3-compile.mjs');
copy('runtime/arduino-s3', 'checker/runtime/arduino-s3');
copy('school/grader/s3-compile-child.mjs', 'checker/school/grader/s3-compile-child.mjs');
const guide = 'Labos '+version+' · izgradnja '+manifest.build+'\n\n'+readFileSync(resolve(target, 'README.md'), 'utf8').split('## Mjerenje u učionici')[0]+'\nDetaljne upute za instalaciju, konfiguraciju baze i probnu dodjelu nalaze se u README.md.\n';
writeFileSync(resolve(target, 'POCNI_OVDJE.txt'), guide);
const entries = {};
function walk(directory) { for (const item of readdirSync(directory, {withFileTypes: true})) {
  const path = resolve(directory, item.name);
  if (item.isDirectory()) walk(path); else entries[relative(target, path).replaceAll('\\', '/')] = new Uint8Array(readFileSync(path));
} }
walk(target);
const inventory = {version, stage, appBuild: manifest.build, files: Object.entries(entries).map(([path, bytes]) => ({path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex')}))};
entries['package-inventory.json'] = strToU8(JSON.stringify(inventory, null, 2) + '\n');
writeFileSync(resolve(target, 'package-inventory.json'), entries['package-inventory.json']);
mkdirSync('release', {recursive: true});
const output = resolve('release', 'Labos_' + version.split('-')[0] + '_'+stage+'_Skolski.zip');
writeFileSync(output, zipSync(entries, {level: 6}));
console.log(output);
