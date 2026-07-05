/**
 * get_repo_context tool - Returns project structure and tech stack
 *
 * This tool provides context for Claude to perform its own analysis.
 * Instead of running checks and returning results, it returns information
 * that Claude can use to analyze the repository itself.
 */

import { z } from 'zod';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { glob } from 'glob';

export const getRepoContextSchema = z.object({
  path: z.string().describe('Path to the repository'),
});

export type GetRepoContextInput = z.infer<typeof getRepoContextSchema>;

interface RepoContext {
  root_path: string;
  tech_stack: {
    language: string;
    framework?: string;
    package_manager?: string;
  };
  key_files: {
    readme?: string;
    agents_md?: string;
    package_manifest?: string;
    lock_file?: string;
  };
  agent_config_files: {
    agents_md?: string;
    claude_settings?: string;
    cursorrules?: string;
    mcp_json?: string;
    copilot_instructions?: string;
  };
  structure: {
    has_src: boolean;
    has_tests: boolean;
    has_docs: boolean;
    has_ci: boolean;
    is_monorepo: boolean;
  };
  file_count: number;
}

export async function getRepoContext(input: GetRepoContextInput): Promise<string> {
  const { path: repoPath } = input;
  const absPath = path.resolve(repoPath);

  // Run independent context gathering tasks in parallel
  const [techStack, keyFiles, agentConfigFiles, structure, fileCount] = await Promise.all([
    detectTechStack(absPath),
    findKeyFiles(absPath),
    findAgentConfigFiles(absPath),
    analyzeStructure(absPath),
    countFiles(absPath),
  ]);

  const context: RepoContext = {
    root_path: absPath,
    tech_stack: techStack,
    key_files: keyFiles,
    agent_config_files: agentConfigFiles,
    structure,
    file_count: fileCount,
  };

  return JSON.stringify(context, null, 2);
}

async function exists(filePath: string): Promise<boolean> {
  try {
    await fs.promises.access(filePath, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function detectTechStack(repoPath: string): Promise<RepoContext['tech_stack']> {
  // Check for Node.js
  if (await exists(path.join(repoPath, 'package.json'))) {
    try {
      const pkg = JSON.parse(await fs.promises.readFile(path.join(repoPath, 'package.json'), 'utf-8'));
      let framework: string | undefined;

      // Detect framework from dependencies
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      if (deps.react) framework = 'react';
      else if (deps.vue) framework = 'vue';
      else if (deps.next) framework = 'next.js';
      else if (deps.express) framework = 'express';
      else if (deps.fastify) framework = 'fastify';
      else if (deps.hono) framework = 'hono';

      // Detect package manager
      let packageManager: string | undefined;
      if (await exists(path.join(repoPath, 'pnpm-lock.yaml'))) packageManager = 'pnpm';
      else if (await exists(path.join(repoPath, 'yarn.lock'))) packageManager = 'yarn';
      else if (await exists(path.join(repoPath, 'package-lock.json'))) packageManager = 'npm';

      return {
        language: deps.typescript || deps['@types/node'] ? 'typescript' : 'javascript',
        framework,
        package_manager: packageManager,
      };
    } catch {
      // Malformed package.json, fall through to other language checks
    }
  }

  // Check for Python
  if (
    (await exists(path.join(repoPath, 'pyproject.toml'))) ||
    (await exists(path.join(repoPath, 'setup.py'))) ||
    (await exists(path.join(repoPath, 'requirements.txt')))
  ) {
    return { language: 'python' };
  }

  // Check for Go
  if (await exists(path.join(repoPath, 'go.mod'))) {
    return { language: 'go' };
  }

  // Check for Rust
  if (await exists(path.join(repoPath, 'Cargo.toml'))) {
    return { language: 'rust' };
  }

  return { language: 'unknown' };
}

async function findKeyFiles(repoPath: string): Promise<RepoContext['key_files']> {
  const keyFiles: RepoContext['key_files'] = {};

  // README
  const readmeVariants = ['README.md', 'Readme.md', 'readme.md', 'README.rst'];
  for (const variant of readmeVariants) {
    if (await exists(path.join(repoPath, variant))) {
      keyFiles.readme = variant;
      break;
    }
  }

  // AGENTS.md
  if (await exists(path.join(repoPath, 'AGENTS.md'))) {
    keyFiles.agents_md = 'AGENTS.md';
  } else if (await exists(path.join(repoPath, 'CLAUDE.md'))) {
    keyFiles.agents_md = 'CLAUDE.md';
  }

  // Package manifest
  const manifests = [
    'package.json',
    'pyproject.toml',
    'Cargo.toml',
    'go.mod',
    'pom.xml',
    'build.gradle',
  ];
  for (const manifest of manifests) {
    if (await exists(path.join(repoPath, manifest))) {
      keyFiles.package_manifest = manifest;
      break;
    }
  }

  // Lock file
  const lockFiles = [
    'package-lock.json',
    'yarn.lock',
    'pnpm-lock.yaml',
    'poetry.lock',
    'Cargo.lock',
    'go.sum',
  ];
  for (const lockFile of lockFiles) {
    if (await exists(path.join(repoPath, lockFile))) {
      keyFiles.lock_file = lockFile;
      break;
    }
  }

  return keyFiles;
}

async function findAgentConfigFiles(repoPath: string): Promise<RepoContext['agent_config_files']> {
  const agentFiles: RepoContext['agent_config_files'] = {};

  // AGENTS.md or CLAUDE.md
  if (await exists(path.join(repoPath, 'AGENTS.md'))) {
    agentFiles.agents_md = 'AGENTS.md';
  } else if (await exists(path.join(repoPath, 'CLAUDE.md'))) {
    agentFiles.agents_md = 'CLAUDE.md';
  }

  // Claude settings
  if (await exists(path.join(repoPath, '.claude/settings.json'))) {
    agentFiles.claude_settings = '.claude/settings.json';
  } else if (await exists(path.join(repoPath, '.claude/settings.local.json'))) {
    agentFiles.claude_settings = '.claude/settings.local.json';
  }

  // Cursor rules
  if (await exists(path.join(repoPath, '.cursorrules'))) {
    agentFiles.cursorrules = '.cursorrules';
  } else if (await exists(path.join(repoPath, '.cursor/rules'))) {
    agentFiles.cursorrules = '.cursor/rules';
  }

  // MCP config
  if (await exists(path.join(repoPath, 'mcp.json'))) {
    agentFiles.mcp_json = 'mcp.json';
  } else if (await exists(path.join(repoPath, '.claude/mcp.json'))) {
    agentFiles.mcp_json = '.claude/mcp.json';
  }

  // Copilot instructions
  if (await exists(path.join(repoPath, '.github/copilot-instructions.md'))) {
    agentFiles.copilot_instructions = '.github/copilot-instructions.md';
  }

  return agentFiles;
}

async function analyzeStructure(repoPath: string): Promise<RepoContext['structure']> {
  const [hasSrc, hasTests, hasDocs, hasCi, isMonorepo] = await Promise.all([
    exists(path.join(repoPath, 'src')),
    (async () =>
      (await exists(path.join(repoPath, 'test'))) ||
      (await exists(path.join(repoPath, 'tests'))) ||
      (await exists(path.join(repoPath, '__tests__'))))(),
    exists(path.join(repoPath, 'docs')),
    exists(path.join(repoPath, '.github/workflows')),
    (async () =>
      (await exists(path.join(repoPath, 'packages'))) ||
      (await exists(path.join(repoPath, 'apps'))) ||
      (await exists(path.join(repoPath, 'lerna.json'))) ||
      (await (async () => {
        try {
          const pkg = JSON.parse(
            await fs.promises.readFile(path.join(repoPath, 'package.json'), 'utf-8')
          );
          return !!pkg.workspaces;
        } catch {
          return false;
        }
      })()))(),
  ]);

  return {
    has_src: hasSrc,
    has_tests: hasTests,
    has_docs: hasDocs,
    has_ci: hasCi,
    is_monorepo: isMonorepo,
  };
}

async function countFiles(repoPath: string): Promise<number> {
  try {
    const files = await glob('**/*', {
      cwd: repoPath,
      nodir: true,
      ignore: ['**/node_modules/**', '**/.git/**', '**/dist/**', '**/build/**'],
    });
    return files.length;
  } catch {
    return 0;
  }
}
