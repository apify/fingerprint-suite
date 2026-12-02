import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execSync } from 'node:child_process';
import semver from 'semver';

function copy(filename: string, from: string, to: string): void {
    copyFileSync(join(from, filename), join(to, filename));
}

function rewrite(p: string, replacer: (from: string) => string): void {
    try {
        const file = readFileSync(p).toString();
        const replaced = replacer(file);
        writeFileSync(p, replaced);
    } catch {
        // not found
    }
}

function getProjectVersion(projectPath: string): string {
    return JSON.parse(
        readFileSync(join(projectPath, 'package.json')).toString(),
    ).version;
}

if (!process.env.GIT_TAG || semver.valid(process.env.GIT_TAG) === null) {
    throw new Error(
        `GIT_TAG environment variable is not set or is not a valid semver tag!

GIT_TAG: ${process.env.GIT_TAG}
GITHUB_REF: ${process.env.GITHUB_REF}`,
    );
}

const targetVersion = semver.valid(process.env.GIT_TAG);

let rootVersion = getProjectVersion(`${import.meta.dirname}/../`);
const currentLocalVersion = getProjectVersion(process.cwd());

if (semver.gt(targetVersion!, rootVersion)) {
    execSync(
        `cd ${import.meta.dirname}/../ && pnpm version ${targetVersion} --no-git-tag-version --no-git-checks`,
        {
            encoding: 'utf-8',
        },
    );

    rootVersion = getProjectVersion(`${import.meta.dirname}/../`);
}

if (
    semver.valid(rootVersion) &&
    semver.valid(currentLocalVersion) &&
    semver.gt(rootVersion, currentLocalVersion)
) {
    execSync(
        `cd ${process.cwd()} && pnpm version ${rootVersion} --no-git-tag-version --no-git-checks`,
        {
            encoding: 'utf-8',
        },
    );
}

// `pnpm publish` only resolves the `workspace:*` protocol when run from within the
// workspace, but we publish the standalone `dist` folder, so pin the workspace deps
// to the current version (all packages are versioned in lockstep) ourselves.

// as we publish only the dist folder, we need to copy some meta files inside (readme/license/package.json)
// also changes paths inside the copied `package.json` (`dist/index.js` -> `index.js`)
const root = join(import.meta.dirname, '..');
const target = join(process.cwd(), 'dist');

copy('README.md', root, target);
copy('LICENSE.md', root, target);
copy('package.json', process.cwd(), target);
rewrite(join(target, 'package.json'), (pkg) => pkg.replace(/dist\//g, ''));
rewrite(join(target, 'package.json'), (pkg) =>
    pkg.replace(/workspace:\*/g, rootVersion),
);

// Same for the `catalog:` protocol, inline the versions from `pnpm-workspace.yaml`.
const workspaceYaml = readFileSync(join(root, 'pnpm-workspace.yaml')).toString();
const catalogBlock =
    workspaceYaml.match(/^catalog:\n((?: {4}.+\n)+)/m)?.[1] ?? '';
const catalog: Record<string, string> = {};

for (const line of catalogBlock.split('\n')) {
    const match = line.match(/^ {4}["']?([^"':]+)["']?:\s*["']?(.+?)["']?\s*$/);
    if (match) catalog[match[1]] = match[2];
}

const targetPackageJson = join(target, 'package.json');
writeFileSync(
    targetPackageJson,
    readFileSync(targetPackageJson)
        .toString()
        .replace(/"([^"]+)": "catalog:"/g, (_, dep: string) => {
            if (!catalog[dep]) {
                throw new Error(
                    `Missing catalog entry for '${dep}' in pnpm-workspace.yaml`,
                );
            }
            return `"${dep}": "${catalog[dep]}"`;
        }),
);

rewrite(join(target, 'utils.js'), (pkg) =>
    pkg.replace('../package.json', './package.json'),
);
