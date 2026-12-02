import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { BANNED_UI_STRINGS } from '../lib/taxonomy';

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const BANNED_PATTERN = new RegExp(
  `\\b(?:${BANNED_UI_STRINGS.map((value) => escapeRegExp(value).replace(/\s+/g, '\\s+')).join('|')})\\b`,
  'i',
);

const TEXT_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.md', '.css', '.html', '.txt', '.svg',
]);

export type BannedMatch = { file: string; line: number; column: number; text: string };

const walk = async (directory: string, files: string[]): Promise<void> => {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name.startsWith('.')) {
      continue;
    }
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      await walk(full, files);
    } else if (TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(full);
    }
  }
};

export const findBannedInText = (text: string): string[] => {
  const matches = text.match(new RegExp(BANNED_PATTERN.source, 'gi'));
  return matches ? [...new Set(matches.map((match) => match.toLowerCase()))] : [];
};

export const findBannedStrings = async (directories: string[]): Promise<BannedMatch[]> => {
  const files: string[] = [];
  for (const directory of directories) {
    try {
      await walk(directory, files);
    } catch {
      // A missing directory is not a failure; the repo may not have it yet.
    }
  }

  const matches: BannedMatch[] = [];
  for (const file of files) {
    const text = await readFile(file, 'utf8');
    if (!BANNED_PATTERN.test(text)) continue;

    text.split(/\r?\n/).forEach((line, index) => {
      const global = new RegExp(BANNED_PATTERN.source, 'gi');
      let result: RegExpExecArray | null;
      while ((result = global.exec(line)) !== null) {
        matches.push({
          file,
          line: index + 1,
          column: result.index + 1,
          text: result[0],
        });
      }
    });
  }
  return matches;
};

export const BANNED_SOURCE_DIRECTORIES = ['app', 'components', 'content', 'lib/telegram'];
