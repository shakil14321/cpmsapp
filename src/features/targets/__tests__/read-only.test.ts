import fs from 'node:fs';
import path from 'node:path';

import * as targetApi from '../api';
import * as targetHooks from '../hooks';

/**
 * Recurring-only policy: the mobile client never creates or edits a target
 * period. The backend endpoint is GET-only, and these guards fail if a write
 * path is ever reintroduced on this side.
 */
describe('mobile target API is read-only', () => {
  it('exposes only list/get on the targets endpoint', () => {
    expect(Object.keys(targetApi.targetsApi).sort()).toEqual(['get', 'list']);
  });

  it('exports no create/update target mutations', () => {
    expect(targetHooks).not.toHaveProperty('useCreateTarget');
    expect(targetHooks).not.toHaveProperty('useUpdateTarget');
  });

  it('has no manual target form route', () => {
    const formRoute = path.join(__dirname, '../../../app/targets/form.tsx');
    expect(fs.existsSync(formRoute)).toBe(false);
  });
});
