import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

describe('FOMO Firestore Security Rules Static & Policy Assertions', () => {
  it('enforces global default-deny catch-all rule', () => {
    assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  });

  it('requires verified email owner across all user subcollections', () => {
    assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
    assert.match(rulesContent, /request\.auth\.uid == userId/);
    assert.match(rulesContent, /resource\.data\.userId == request\.auth\.uid/);
  });

  it('validates document IDs, server timestamps, and terminal state locking', () => {
    assert.match(rulesContent, /function isValidId\(id\)/);
    assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
    assert.match(rulesContent, /incoming\(\)\.updatedAt == request\.time/);
    assert.match(rulesContent, /existing\(\)\.status == 'pending'/);
  });

  it('secures recurring_rules subcollection with strict schema, bounded pending dates, and immutable type', () => {
    assert.match(rulesContent, /function isValidRecurringRule\(data, userId\)/);
    assert.match(rulesContent, /match \/recurring_rules\/\{ruleId\}/);
    assert.match(rulesContent, /data\.pending_due_dates\.size\(\) <= 12/);
    assert.match(rulesContent, /incoming\(\)\.type == existing\(\)\.type/);
  });
});
