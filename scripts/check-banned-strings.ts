import { BANNED_UI_STRINGS } from '../lib/taxonomy';
import {
  BANNED_SOURCE_DIRECTORIES,
  findBannedStrings,
} from './banned';

const main = async (): Promise<void> => {
  const matches = await findBannedStrings(BANNED_SOURCE_DIRECTORIES);

  if (matches.length === 0) {
    console.log(`✓ no banned strings in ${BANNED_SOURCE_DIRECTORIES.join(', ')}`);
    return;
  }

  for (const match of matches) {
    console.error(
      `${match.file}:${match.line}:${match.column}  "${match.text}"`,
    );
  }
  console.error(
    `\n${matches.length} banned string occurrence(s). ` +
      `Remove ${BANNED_UI_STRINGS.join(', ')} from user-facing copy.`,
  );
  process.exitCode = 1;
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
