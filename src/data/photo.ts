import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {page} from './guide';

// Keep older Pages HTML working while giving each replacement its own cache key.
export function photoUrl(path: string) {
  const version = createHash('sha256').update(readFileSync('public/' + path)).digest('hex').slice(0, 12);
  return page(path) + '?v=' + version;
}
