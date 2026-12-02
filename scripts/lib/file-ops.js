'use strict';

const fs = require('fs');
const path = require('path');
const { toManagedPath } = require('./paths.js');

const BACKUP_DIR = '.backups';

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function readJsonFile(filePath, labelForError, logWarning) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    if (logWarning) {
      logWarning(`Could not parse ${labelForError}: ${err.message}`);
    }
    return null;
  }
}

function writeJsonFile(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n');
}

function removeIfExists(filePath) {
  if (!fs.existsSync(filePath)) {
    return false;
  }
  fs.unlinkSync(filePath);
  return true;
}

function removeManagedFile(absolutePath, relativePathFromRoot, paths, backupSession) {
  if (!fs.existsSync(absolutePath)) {
    return { removed: false, directory: null };
  }
  backupSession.backupFile(absolutePath, relativePathFromRoot || path.relative(paths.rootDir, absolutePath));
  fs.unlinkSync(absolutePath);
  return { removed: true, directory: path.dirname(absolutePath) };
}

function listFilesRecursive(rootDir) {
  const files = [];

  function walk(currentDir, relativeBase) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      const relativePath = relativeBase ? path.join(relativeBase, entry.name) : entry.name;
      const absolutePath = path.join(currentDir, entry.name);

      if (entry.isDirectory()) {
        walk(absolutePath, relativePath);
      } else if (entry.isFile()) {
        files.push(relativePath);
      }
    }
  }

  walk(rootDir, '');
  return files;
}

// Local-only development artifacts at the source root. `.opencode/package.json`
// and its lock files exist only for local type-checking, and copying
// package.json can make the installed config dir look like a package to
// OpenCode/bun. Matched by exact name, so a nested skill file with the same
// name (e.g. `skills/x/package.json`) is still installed.
const DEV_ONLY_ROOT_FILES = new Set(['.gitignore', 'package.json', 'package-lock.json', 'bun.lock']);

// Tree entries that document the source layout rather than define behavior.
// The npm tarball excludes the commands README too, so a source-tree install
// must match a published install instead of registering it as a command.
const DEV_ONLY_TREE_FILES = new Set([path.join('commands', 'README.md')]);

function getManagedSourceFiles(sourceOpencodeDir) {
  const allFiles = listFilesRecursive(sourceOpencodeDir);
  return allFiles.filter((relativePath) => {
    if (DEV_ONLY_ROOT_FILES.has(relativePath) || DEV_ONLY_TREE_FILES.has(relativePath)) {
      return false;
    }

    if (relativePath.includes(`node_modules${path.sep}`) || relativePath === 'node_modules') {
      return false;
    }

    if (relativePath === BACKUP_DIR || relativePath.startsWith(`${BACKUP_DIR}${path.sep}`)) {
      return false;
    }

    if (/\.backup\./.test(relativePath)) {
      return false;
    }

    return true;
  });
}

// Win32 ignores trailing dots/spaces when resolving a name, so a segment like
// `.. ` still denotes the parent directory. Normalize the same way before the
// traversal check (but keep a bare `..` — which strips to '' — as the parent).
function isParentSegment(segment) {
  const stripped = segment.replace(/[. ]+$/, '');
  if (stripped === '..') {
    return true;
  }
  return stripped === '' && segment.replace(/ +$/, '') === '..';
}

function isUnsafeBackupKey(key) {
  if (!key) {
    return true;
  }
  // Any colon is rejected: it covers drive-absolute (`C:\x`) and drive-relative
  // (`C:foo`) keys, which escape the backup directory on Windows.
  if (key.includes(':')) {
    return true;
  }
  if (path.isAbsolute(key)) {
    return true;
  }
  if (key.startsWith('\\\\') || key.startsWith('//')) {
    return true;
  }
  return key.split(/[\\/]+/).some(isParentSegment);
}

function filesEqual(pathA, pathB) {
  try {
    const statA = fs.statSync(pathA);
    const statB = fs.statSync(pathB);
    if (statA.size !== statB.size) {
      return false;
    }
    const contentA = fs.readFileSync(pathA);
    const contentB = fs.readFileSync(pathB);
    return contentA.equals(contentB);
  } catch {
    return false;
  }
}

function buildManagedFilesFromSource(scope, sourceFiles, paths) {
  const managedFiles = [];

  for (const relativeFile of sourceFiles) {
    const managedPath = toManagedPath(scope, relativeFile);
    const absoluteManagedPath = path.join(paths.rootDir, managedPath);
    if (fs.existsSync(absoluteManagedPath)) {
      managedFiles.push(managedPath);
    }
  }

  return managedFiles;
}

function installManagedTree(sourceOpencodeDir, sourceFiles, destinationOpencodeDir, scope, backupSession, logWarning) {
  ensureDir(destinationOpencodeDir);

  let copiedCount = 0;
  let skippedCount = 0;
  let backupCount = 0;

  for (const relativeFile of sourceFiles) {
    const src = path.join(sourceOpencodeDir, relativeFile);
    const dest = path.join(destinationOpencodeDir, relativeFile);
    const destParent = path.dirname(dest);
    ensureDir(destParent);

    if (fs.existsSync(dest)) {
      if (filesEqual(src, dest)) {
        skippedCount += 1;
        continue;
      }

      try {
        if (backupSession && backupSession.backupFile(dest, toManagedPath(scope, relativeFile))) {
          backupCount += 1;
        }
      } catch (err) {
        if (logWarning) {
          logWarning(`Could not back up existing file ${dest}: ${err.message}`);
        }
      }
    }

    fs.copyFileSync(src, dest);
    copiedCount += 1;
  }

  return {
    copiedCount,
    skippedCount,
    backupCount,
  };
}

// Copy every file under dirPath into the active backup session before the
// directory is recursively deleted. relativeBase is the managed root used to
// record restore paths; when omitted the session derives it from its own root.
//
// Fail-closed contract: callers may only delete dirPath when the backup is
// provably complete. The return value reports the evidence for that decision:
//   - count:   regular files confirmed present in the backup session
//   - files:   regular files encountered (the expected backup count)
//   - failed:  hard failures (unreadable subdir, backup threw/declined)
//   - skipped: entries that cannot be backed up (symlinks/junctions/sockets)
// count === files && failed === 0 && skipped === 0 means a complete backup.
function backupDirectoryTree(dirPath, backupSession, relativeBase, logWarning) {
  const result = { count: 0, files: 0, failed: 0, skipped: 0 };
  if (!backupSession || !fs.existsSync(dirPath)) {
    return result;
  }

  const stack = [dirPath];

  while (stack.length > 0) {
    const current = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch (err) {
      result.failed += 1;
      if (logWarning) logWarning(`Could not read ${current} for backup: ${err.message}`);
      continue;
    }

    for (const entry of entries) {
      const absolutePath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(absolutePath);
        continue;
      }

      // Symlinks/junctions/sockets are not traversed by rmSync and cannot be
      // copied verbatim — record them so a partial backup never deletes them.
      if (!entry.isFile()) {
        result.skipped += 1;
        if (logWarning) logWarning(`Skipping non-file entry during backup: ${absolutePath}`);
        continue;
      }

      result.files += 1;
      const relativePath = relativeBase ? path.relative(relativeBase, absolutePath) : undefined;
      // Resolve the key once and hand the *same* value to both the backup and
      // the dedupe probe. install.js's backupFile derives its own key when none
      // is supplied (`relativePathFromRoot || path.relative(rootDir, absolutePath)`);
      // probing with a bare `undefined` never matched, so a genuinely deduped
      // file was mis-counted as failed. The absolute path is the fallback used
      // when no relativeBase is given (a real session still rejects it as
      // unsafe, keeping the failure closed).
      const backupKey = relativePath || absolutePath;

      try {
        let backedUp = backupSession.backupFile(absolutePath, backupKey);
        if (!backedUp && typeof backupSession.has === 'function' && backupSession.has(backupKey)) {
          // backupFile returns false for a file already captured earlier in the
          // same session (dedupe) — that still counts as a complete backup.
          backedUp = true;
        }
        if (backedUp) {
          result.count += 1;
        } else {
          result.failed += 1;
          if (logWarning) logWarning(`Could not back up ${absolutePath}: backup session declined the file`);
        }
      } catch (err) {
        result.failed += 1;
        if (logWarning) logWarning(`Could not back up ${absolutePath}: ${err.message}`);
      }
    }
  }

  return result;
}

// Lower-case skill directory names recorded in a previous manifest, taken from
// managed paths of the form `.../skills/<name>/...`.
function managedSkillNames(manifest, installDir) {
  const names = new Set();
  const installNorm = path.resolve(installDir).replace(/\\/g, '/').replace(/\/+$/, '');
  for (const managedPath of manifest.managedFiles) {
    const norm = String(managedPath).replace(/\\/g, '/');
    // Relative-to-install form used by global manifests.
    if (norm.startsWith('skills/')) {
      const name = norm.slice('skills/'.length).split('/')[0].toLowerCase();
      if (name) names.add(name);
      continue;
    }
    const marker = '/skills/';
    const index = norm.lastIndexOf(marker);
    if (index === -1) {
      continue;
    }
    const prefix = norm.slice(0, index);
    // Anchor to this install's directory: an absolute path must resolve inside
    // installDir; a project-relative path must end in `.opencode`. Without this,
    // an unrelated `.../skills/<name>/` entry could target the wrong directory.
    const absolute = path.isAbsolute(norm);
    const underInstall = absolute
      ? prefix === installNorm || prefix.startsWith(`${installNorm}/`)
      : prefix === '.opencode' || prefix === './.opencode';
    if (!underInstall) {
      continue;
    }
    const name = norm.slice(index + marker.length).split('/')[0].toLowerCase();
    if (name) names.add(name);
  }
  return names;
}

// Prune skill directories that a previous install managed but the current
// package no longer ships (e.g. a retired skill). Only names recorded in
// previousManifest.managedFiles are candidates, so user-created skills are
// never touched. Fail-closed: a directory is deleted only after a complete backup; symlinks, a missing backup session
// and partial backups are kept and reported in `failed`/`skipped`.
function pruneRemovedSkills(sourceSkillNames, installDir, previousManifest, logFns, backupContext) {
  const result = { removed: [], failed: [], skipped: [] };
  // Fail closed inside the helper too: an empty source list means "unknown",
  // not "all skills retired". The caller also guards, but a direct call must
  // never turn an empty list into a full wipe.
  if (!Array.isArray(sourceSkillNames) || sourceSkillNames.length === 0) {
    return result;
  }
  if (!previousManifest || !Array.isArray(previousManifest.managedFiles)) {
    return result;
  }

  const sourceNames = new Set((sourceSkillNames || []).map(function (name) { return String(name).toLowerCase(); }));
  const candidates = managedSkillNames(previousManifest, installDir);
  for (const name of sourceNames) {
    candidates.delete(name);
  }
  if (candidates.size === 0) {
    return result;
  }

  const skillsDir = path.join(installDir, 'skills');
  if (!fs.existsSync(skillsDir)) {
    return result;
  }

  const logWarning = logFns && logFns.warning;
  const logInfo = logFns && logFns.info;
  const backupSession = backupContext && backupContext.backupSession;
  const relativeBase = backupContext && backupContext.relativeBase;

  const entries = fs.readdirSync(skillsDir, { withFileTypes: true });
  for (const entry of entries) {
    const dirName = entry.name;
    if (!candidates.has(dirName.toLowerCase())) {
      continue;
    }

    if (entry.isSymbolicLink()) {
      result.skipped.push(dirName);
      if (logWarning) logWarning(`Skipping symlinked retired skill directory (kept): ${dirName}`);
      continue;
    }
    if (!entry.isDirectory()) {
      continue;
    }

    const dirPath = path.join(skillsDir, dirName);

    if (!backupSession) {
      result.failed.push(dirName);
      if (logWarning) logWarning(`Not removing retired skill ${dirName}: no backup session (pruning skipped to avoid data loss).`);
      continue;
    }

    const backup = backupDirectoryTree(dirPath, backupSession, relativeBase, logWarning);
    if (backup.failed !== 0 || backup.skipped !== 0 || backup.count !== backup.files) {
      result.failed.push(dirName);
      if (logWarning) {
        logWarning(
          `Not removing retired skill ${dirName}: backup incomplete (${backup.count}/${backup.files} file(s) backed up, ` +
          `${backup.failed} failure(s), ${backup.skipped} skipped entry(ies)); the directory is left in place and unmanaged.`
        );
      }
      continue;
    }

    try {
      fs.rmSync(dirPath, { recursive: true, force: true });
      result.removed.push(dirName);
    } catch (err) {
      result.failed.push(dirName);
      if (logWarning) logWarning(`Could not remove retired skill ${dirName}: ${err.message}`);
    }
  }

  if (result.removed.length > 0 && logInfo) {
    logInfo(
      `Removed ${result.removed.length} retired skill(s): ${result.removed.join(', ')} — see ` +
        'https://github.com/shahboura/agents-opencode/blob/main/DEPRECATIONS.md'
    );
  }
  if (result.failed.length > 0 && logWarning) {
    logWarning(`Retired-skill prune incomplete: ${result.failed.length} skill(s) not removed: ${result.failed.join(', ')}`);
  }

  return result;
}

function pruneEmptyDirectories(directories, stopAtDirectory) {
  const sorted = Array.from(directories).sort(function (a, b) { return b.length - a.length; });
  let prunedCount = 0;

  for (var i = 0; i < sorted.length; i++) {
    var dirPath = sorted[i];
    if (!fs.existsSync(dirPath)) {
      continue;
    }
    if (path.resolve(dirPath) === path.resolve(stopAtDirectory)) {
      continue;
    }

    try {
      const entries = fs.readdirSync(dirPath);
      if (entries.length === 0) {
        fs.rmdirSync(dirPath);
        prunedCount += 1;
      }
    } catch {
      // ignore pruning errors
    }
  }

  return prunedCount;
}

module.exports = {
  isObject,
  ensureDir,
  readJsonFile,
  writeJsonFile,
  removeIfExists,
  removeManagedFile,
  isUnsafeBackupKey,
  getManagedSourceFiles,
  DEV_ONLY_ROOT_FILES,
  DEV_ONLY_TREE_FILES,
  buildManagedFilesFromSource,
  installManagedTree,
  pruneRemovedSkills,
  pruneEmptyDirectories,
};
