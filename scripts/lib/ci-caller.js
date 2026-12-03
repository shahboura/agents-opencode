'use strict';

// The thin CI caller that `install.js --ci` writes to a project's
// .github/workflows/review-gate.yml. It is rendered from
// templates/ci/review-gate.yml with the `uses:` ref pinned to this kit's
// release tag, plus a last line holding a hash of the file with that ref left
// out. The installer never overwrites a file it did not write: a file counts as
// the installer's while its body still matches its hash, so a ref bump (by
// Dependabot or a refresh) keeps it refreshable across template changes, and
// any other edit does not.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const TEMPLATE_PATH = path.join('templates', 'ci', 'review-gate.yml');
const TARGET_PATH = path.join('.github', 'workflows', 'review-gate.yml');
const USES_RE = /(uses: shahboura\/agents-opencode\/\.github\/workflows\/review-gate\.yml@)(\S+)( # x-release-please-version)?/;
const MARKER_RE = /^# agents-opencode --ci: sha256=([0-9a-f]{64})\n$/m;
const TAG_RE = /^v(\d+)\.(\d+)\.(\d+)$/;

function normalize(text) {
    return text.replace(/\r\n/g, '\n');
}

function readTemplate(sourceDir) {
    const text = normalize(fs.readFileSync(path.join(sourceDir, TEMPLATE_PATH), 'utf8'));
    if (!USES_RE.test(text)) {
        throw new Error(`${TEMPLATE_PATH} has no agents-opencode reusable workflow reference`);
    }
    return text;
}

// A replacer function, so `$` in a ref is never read as a replacement pattern.
function withRef(text, ref) {
    return text.replace(USES_RE, function (match, prefix) { return prefix + ref; });
}

function bodyHash(text) {
    return crypto.createHash('sha256').update(withRef(text.replace(MARKER_RE, ''), '<ref>')).digest('hex');
}

function render(templateText, ref) {
    const body = withRef(normalize(templateText), ref);
    const ending = body.endsWith('\n') ? '' : '\n';
    return `${body}${ending}# agents-opencode --ci: sha256=${bodyHash(body + ending)}\n`;
}

function refOf(text) {
    const match = USES_RE.exec(text);
    return match ? match[2] : null;
}

function isInstallerWritten(text) {
    const match = MARKER_RE.exec(text);
    return Boolean(match) && refOf(text) !== null && match[1] === bodyHash(text);
}

function tagFor(version) {
    return `v${version}`;
}

function compareTags(a, b) {
    const ma = TAG_RE.exec(a);
    const mb = TAG_RE.exec(b);
    for (let i = 1; i <= 3; i += 1) {
        const diff = Number(ma[i]) - Number(mb[i]);
        if (diff !== 0) return diff;
    }
    return 0;
}

/**
 * Write the caller unless a file is already there.
 * @returns {{status: 'written'|'exists', path: string, ref: string}}
 */
function writeCaller(projectDir, templateText, version) {
    const target = path.join(projectDir, TARGET_PATH);
    const ref = tagFor(version);
    if (fs.existsSync(target)) {
        return { status: 'exists', path: target, ref: refOf(normalize(fs.readFileSync(target, 'utf8'))) };
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, render(templateText, ref), { flag: 'wx' });
    return { status: 'written', path: target, ref };
}

/**
 * Move the pinned ref to this kit's tag, re-rendered from this kit's template,
 * only while the file is still what an installer wrote and its ref is an older
 * release tag.
 * @returns {{status: 'missing'|'current'|'updated'|'edited'|'pinned', path: string, ref: string|null}}
 *   pinned: the ref is a SHA, a branch, or a newer tag; left as the user chose.
 */
function refreshCaller(projectDir, templateText, version) {
    const target = path.join(projectDir, TARGET_PATH);
    if (!fs.existsSync(target)) {
        return { status: 'missing', path: target, ref: null };
    }
    const existing = normalize(fs.readFileSync(target, 'utf8'));
    const ref = refOf(existing);
    if (!isInstallerWritten(existing)) {
        return { status: 'edited', path: target, ref };
    }
    const wanted = tagFor(version);
    if (ref === wanted) {
        return { status: 'current', path: target, ref };
    }
    if (!TAG_RE.test(ref) || !TAG_RE.test(wanted) || compareTags(ref, wanted) > 0) {
        return { status: 'pinned', path: target, ref };
    }
    fs.writeFileSync(target, render(templateText, wanted));
    return { status: 'updated', path: target, ref: wanted };
}

function branchProtectionSteps() {
    return [
        'Add the model key as a repository secret named ANTHROPIC_API_KEY',
        '   (Settings > Secrets and variables > Actions), or edit the caller for your provider.',
        'Commit .github/workflows/review-gate.yml and open a pull request so the checks run once.',
        'Protect the default branch (Settings > Rules > Rulesets, or Settings > Branches):',
        '   - require a pull request and at least one human approval;',
        '   - require the status checks review-gate / checks, review-gate / secrets,',
        '     review-gate / dependencies, review-gate / semgrep, and review-gate / ai-review;',
        '   - require branches to be up to date; block force pushes and deletion;',
        '   - allow no bypass, admins included.',
        'Let Dependabot bump the pinned ref: add a github-actions entry to .github/dependabot.yml.',
    ];
}

module.exports = {
    TEMPLATE_PATH,
    TARGET_PATH,
    readTemplate,
    render,
    refOf,
    writeCaller,
    refreshCaller,
    branchProtectionSteps,
};
