import { auditChanges } from './audit-changes';
import { csvCell } from './audit.service';

describe('audit log', () => {
  it('keeps only what changed and never a secret', () => {
    const before = { name: 'A', dueDate: new Date(0), labels: [{ name: 'x' }], tokenHash: 'a', updatedAt: 1 };
    const after = { name: 'B', dueDate: new Date(0), labels: [{ name: 'y' }], tokenHash: 'b', updatedAt: 2 };
    expect(auditChanges(before, after)).toEqual({
      name: { from: 'A', to: 'B' },
      labels: { from: [{ name: 'x' }], to: [{ name: 'y' }] },
    });
    expect(auditChanges(null, { email: 'a@b.c', password: 'p', refreshToken: 't' })).toEqual({
      email: { from: undefined, to: 'a@b.c' },
    });
  });

  it('writes safe CSV cells', () => {
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell(null)).toBe('""');
  });
});
