import { join } from 'node:path';
import { loadProfile } from '../../src/profile.js';

const root = join(import.meta.dirname, '..', '..');
// The neutral bot the tests run on: same shape as a real profile (four moods,
// points, lines), none of any real bot's character.
export const testProfile = () => loadProfile(join(root, 'test', 'fixtures', 'profiles', 'pip'));
export const defaultProfile = () => loadProfile(join(root, 'profiles', 'default'));
