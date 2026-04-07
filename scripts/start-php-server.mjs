import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const host = process.env.HOST || '127.0.0.1';
const port = process.env.PORT || '8000';
const docRoot = process.cwd();

const candidatePhpBins = [
  process.env.PHP_BIN,
  'php',
  'C:\\xampp\\php\\php.exe',
  'C:\\xampp8\\php\\php.exe',
  'C:\\xampp82\\php\\php.exe'
].filter(Boolean);

function canRunPhp(bin) {
  try {
    if (bin.includes('\\') && !existsSync(bin)) {
      return false;
    }
    const check = spawnSync(bin, ['-v'], { stdio: 'ignore' });
    return check.status === 0;
  } catch {
    return false;
  }
}

const phpBin = candidatePhpBins.find(canRunPhp);

if (!phpBin) {
  console.error('Could not find PHP executable.');
  console.error('Install PHP or set PHP_BIN, for example:');
  console.error('  $env:PHP_BIN="C:\\xampp\\php\\php.exe"; npm start');
  process.exit(1);
}

const args = ['-S', `${host}:${port}`, '-t', docRoot];
console.log(`Starting PHP dev server with ${phpBin}`);
console.log(`Open http://${host}:${port}/homepage.php`);

const child = spawn(phpBin, args, { stdio: 'inherit' });

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
