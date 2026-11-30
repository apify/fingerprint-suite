// Prints the next release candidate version (e.g. `3.0.0-rc.2`) for the line in the root `package.json`.
// Release candidates are only cut from a line that is itself a release candidate, so a stable branch
// can never be published as the next major by accident.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const match = version.match(/^(\d+\.\d+\.\d+)-rc\.(\d+)$/);

if (!match) {
    console.error(`The root version ${version} is not a release candidate (X.Y.Z-rc.N), refusing to cut one.`);
    process.exit(1);
}

const [, base, current] = match;
const published = JSON.parse(
    execFileSync('npm', ['view', 'fingerprint-generator', 'versions', '--json'], { encoding: 'utf8' }),
);
const numbers = published
    .map((v) => v.match(/^(\d+\.\d+\.\d+)-rc\.(\d+)$/))
    .filter((m) => m?.[1] === base)
    .map((m) => Number(m[2]));

console.log(`${base}-rc.${Math.max(Number(current), ...numbers) + 1}`);
