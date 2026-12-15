# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports findings and does not change code. Findings should identify the affected file and behavior, explain the user impact, and give a concrete fix.

## Passes

Make a separate pass over every change for each of these:

- **Bugs and data integrity:** the code does what it is meant to, including when requests fail, the app restarts, and records are linked. Check calculations, date boundaries, pipeline ordering, and that related updates remain consistent.
- **Security and privacy:** secrets and personal data stay private. Check that the database and backups remain encrypted, key material is handled safely, tests cannot touch user data, and the app and API remain restricted to the host computer.
- **Matches the product:** the change follows `docs/spec.md` and the current change plan, and observes the repository's `AGENTS.md` instructions. Call out missing required behavior as well as unnecessary features or scope changes.
- Check each change against `docs/STANDARDS.md` and flag any violations.
- Flag any code behavior or feature that `docs/spec.md` does not describe; update the spec when the product intentionally changes.

## Important

An Important finding must be fixed before the change merges. A finding is Important if it breaks a required workflow, risks losing or corrupting user data, exposes private data or key material, allows access or actions outside the intended local-only scope, weakens test isolation, or breaks an instruction in `AGENTS.md`.

## Nits

A nit is a small point that does not block the merge, such as a minor naming or documentation inconsistency. Report at most five per review. Skip style-only comments unless they make behavior, security, or maintenance materially harder to understand.
