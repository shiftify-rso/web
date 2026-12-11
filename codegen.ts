import type { CodegenConfig } from '@graphql-codegen/cli';

// Types for the bff GraphQL contract. The schema is a copy of bff/contracts/schema.graphql
// (npm run schema:sync); the documents are the operations in src/lib/graphql/operations.ts.
const config: CodegenConfig = {
	schema: 'src/lib/graphql/schema.graphql',
	documents: ['src/lib/graphql/operations.ts'],
	ignoreNoDocuments: false,
	generates: {
		'src/lib/graphql/generated/': {
			preset: 'client',
			presetConfig: { fragmentMasking: false },
			config: { useTypeImports: true, enumsAsTypes: true, skipTypename: false }
		}
	}
};

export default config;
