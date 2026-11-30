// Builds the library for publishing. README, CHANGELOG and LICENSE in the root are the source of truth.
import { execSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const lib = 'projects/ngx-mcp-apps';
const dist = 'dist/ngx-mcp-apps';
const changelogUrl = 'https://github.com/umb0o/ngx-mcp-apps/blob/main/CHANGELOG.md';

for (const file of ['README.md', 'LICENSE']) copyFileSync(file, `${lib}/${file}`);
execSync('npx ng build ngx-mcp-apps', { stdio: 'inherit' });
writeFileSync(`${dist}/CHANGELOG.md`, changelogIndex(readFileSync('CHANGELOG.md', 'utf8')));
console.log(`Ready to publish from ${dist}`);

/**
 * The package carries the list of versions, each linked to its section of the changelog on GitHub:
 * the full text grows with every release and nobody needs it inside node_modules.
 */
function changelogIndex(changelog) {
  const versions = [...changelog.matchAll(/^## (\[(\d+\.\d+\.\d+[^\]]*)\] - (\S+))\s*$/gm)].map(
    ([, heading, version, date]) => `- [${version}](${changelogUrl}#${anchor(heading)}) (${date})`,
  );
  if (!versions.length) throw new Error('No version found in CHANGELOG.md');
  return `# Changelog\n\nThe notes of every version are in the [changelog on GitHub](${changelogUrl}).\n\n${versions.join('\n')}\n`;
}

/** The anchor GitHub gives to a heading: lower case, punctuation removed, spaces as hyphens. */
function anchor(heading) {
  return heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, '')
    .replace(/ /g, '-');
}
