/** Persönliches Wörterbuch in der Browser-Datenbank – wie `/api/dictionary`. */
import type { UserDictionary } from '../../api/types.js';
import { markChanged, readSetting, transact, writeSetting, type OpenDatabase } from './db.js';

export const EMPTY_DICTIONARY: UserDictionary = {
  syllables: {},
  spelling: [],
  wordsearchTopics: {},
};

export function dictionaryStore(open: OpenDatabase) {
  return {
    get: () =>
      transact(open, ['settings'], 'readonly', (transaction) =>
        readSetting<UserDictionary>(transaction, 'dictionary', EMPTY_DICTIONARY),
      ),

    save: (patch: Partial<UserDictionary>) =>
      transact(open, ['settings'], 'readwrite', async (transaction) => {
        const current = await readSetting<UserDictionary>(
          transaction,
          'dictionary',
          EMPTY_DICTIONARY,
        );
        const next: UserDictionary = {
          syllables: patch.syllables ?? current.syllables,
          spelling: [...new Set(patch.spelling ?? current.spelling)].sort((a, b) =>
            a.localeCompare(b, 'de-DE'),
          ),
          wordsearchTopics: patch.wordsearchTopics ?? current.wordsearchTopics,
        };
        writeSetting(transaction, 'dictionary', next);
        markChanged(transaction);
        return next;
      }),
  };
}
