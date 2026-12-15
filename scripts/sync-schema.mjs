// Copy bff's GraphQL contract into this repo, then regenerate the TypeScript types.
// Usage: npm run schema:sync [-- <path or URL of schema.graphql>]
// Default: ../bff/contracts/schema.graphql (the shiftify workspace), else bff's main branch on GitHub.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const TARGET = 'src/lib/graphql/schema.graphql';
const LOCAL = '../bff/contracts/schema.graphql';
const REMOTE = 'https://raw.githubusercontent.com/shiftify-rso/bff/main/contracts/schema.graphql';

const source = process.argv[2] ?? (existsSync(LOCAL) ? LOCAL : REMOTE);
let schema;
if (/^https?:\/\//.test(source)) {
	const res = await fetch(source);
	if (!res.ok) throw new Error(`${source}: HTTP ${res.status}`);
	schema = await res.text();
} else {
	schema = readFileSync(source, 'utf8');
}
writeFileSync(TARGET, schema);
console.log(`schema: ${source} -> ${TARGET}`);
execSync(`npx prettier --write ${TARGET}`, { stdio: 'inherit' });
execSync('npx graphql-codegen', { stdio: 'inherit' });
