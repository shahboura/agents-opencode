#!/usr/bin/env node

/**
 * OpenCode Agents Installation Script
 * Cross-platform installer for Windows, Linux, and macOS
 *
 * Hardening goals:
 * - Scope-aware install/update/uninstall (global/project/all)
 * - Non-destructive global updates (no wholesale config dir replacement)
 * - Manifest-based uninstall to remove only installer-managed files
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

const pathsMod = require('./scripts/lib/paths.js');
const fileOps = require('./scripts/lib/file-ops.js');
const configMutator = require('./scripts/lib/config-mutator.js');
const opencodeTarget = require('./scripts/lib/opencode-target.js');
const ciCaller = require('./scripts/lib/ci-caller.js');

const PACKAGE_NAME = 'agents-opencode';
const BACKUP_DIR = '.backups';
const AGENT_DIR_LEGACY = 'agent';
const PROJECT_TEMPLATE_FILES = [
    {
        source: path.join('templates', 'state', 'session-state.json'),
        target: path.join('state', 'session-state.json'),
    },
    {
        source: path.join('templates', 'handoff', '.gitkeep'),
        target: path.join('handoff', '.gitkeep'),
    },
];

// Colors for output
const colors = {
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    reset: '\x1b[0m',
};

function log(color, prefix, message) {
    console.log(`${color}[${prefix}]${colors.reset} ${message}`);
}

function info(message) {
    log(colors.blue, 'INFO', message);
}

function success(message) {
    log(colors.green, 'SUCCESS', message);
}

function warning(message) {
    log(colors.yellow, 'WARNING', message);
}

function error(message) {
    log(colors.red, 'ERROR', message);
}

function formatBackupTimestamp(date) {
    date = date || new Date();
    return date.toISOString().replace('T', '_').replace(/:/g, '-').replace(/\.\d{3}Z$/, 'Z');
}

function removeDirectoryIfExists(dirPath) {
    if (!fs.existsSync(dirPath)) {
        return;
    }
    fs.rmSync(dirPath, { recursive: true, force: true });
}

function getBackupRoot(paths) {
    return paths.scope === 'project'
        ? path.join(paths.opencodeDir, BACKUP_DIR)
        : path.join(paths.rootDir, BACKUP_DIR);
}

function resolveUniqueBackupLocation(backupRoot, baseBackupId) {
    let backupId = baseBackupId;
    let backupDir = path.join(backupRoot, backupId);
    let counter = 1;

    while (fs.existsSync(backupDir)) {
        backupId = `${baseBackupId}--${String(counter).padStart(2, '0')}`;
        backupDir = path.join(backupRoot, backupId);
        counter += 1;
    }

    return { backupId, backupDir };
}

function pruneBackupRetention(backupRoot, maxBackups, maxAgeDays) {
    if (typeof maxBackups === 'undefined') maxBackups = 10;
    if (typeof maxAgeDays === 'undefined') maxAgeDays = 30;
    if (!fs.existsSync(backupRoot)) {
        return 0;
    }

    let prunedCount = 0;

    const cutoffMs = Date.now() - (maxAgeDays * 24 * 60 * 60 * 1000);
    const backupDirs = fs.readdirSync(backupRoot, { withFileTypes: true })
        .filter(function (entry) { return entry.isDirectory(); })
        .map(function (entry) { return entry.name; })
        .sort()
        .reverse();

    for (var i = 0; i < backupDirs.slice(maxBackups).length; i++) {
        var dirName = backupDirs.slice(maxBackups)[i];
        removeDirectoryIfExists(path.join(backupRoot, dirName));
        prunedCount += 1;
    }

    const remainingDirs = fs.readdirSync(backupRoot, { withFileTypes: true })
        .filter(function (entry) { return entry.isDirectory(); })
        .map(function (entry) { return entry.name; });

    for (var j = 0; j < remainingDirs.length; j++) {
        var dirName2 = remainingDirs[j];
        var backupPath = path.join(backupRoot, dirName2);
        try {
            var stat = fs.statSync(backupPath);
            if (stat.mtimeMs < cutoffMs) {
                removeDirectoryIfExists(backupPath);
                prunedCount += 1;
            }
        } catch {
            // ignore retention errors
        }
    }

    return prunedCount;
}

function createBackupSession(paths, operation) {
    const createdAt = new Date();
    const stamp = formatBackupTimestamp(createdAt);
    const baseBackupId = `${stamp}--${operation}--${paths.scope}`;
    const backupRoot = getBackupRoot(paths);
    const { backupId, backupDir } = resolveUniqueBackupLocation(backupRoot, baseBackupId);
    const entries = [];
    const seen = new Set();

    function backupFile(absolutePath, relativePathFromRoot) {
        if (!fs.existsSync(absolutePath)) {
            return false;
        }

        const normalizedRelativePath = relativePathFromRoot || path.relative(paths.rootDir, absolutePath);
        if (!normalizedRelativePath || seen.has(normalizedRelativePath)) {
            return false;
        }
        if (fileOps.isUnsafeBackupKey(normalizedRelativePath)) {
            throw new Error(`Refusing to back up '${normalizedRelativePath}': path escapes the backup directory.`);
        }

        const targetPath = path.join(backupDir, normalizedRelativePath);
        fileOps.ensureDir(path.dirname(targetPath));
        fs.copyFileSync(absolutePath, targetPath);
        entries.push({ path: normalizedRelativePath });
        seen.add(normalizedRelativePath);
        return true;
    }

    // Reports whether a path was already captured in this session (dedupe).
    // Lets callers confirm a complete backup when backupFile returns false.
    function has(relativePathFromRoot) {
        return Boolean(relativePathFromRoot) && seen.has(relativePathFromRoot);
    }

    function finalize() {
        if (entries.length === 0) {
            removeDirectoryIfExists(backupDir);
            return { created: false, backupDir: null, backupId: null, count: 0, prunedCount: 0 };
        }

        const manifest = {
            schemaVersion: 1,
            package: PACKAGE_NAME,
            operation,
            scope: paths.scope,
            createdAt: createdAt.toISOString(),
            rootDir: paths.rootDir,
            files: entries,
        };
        fileOps.writeJsonFile(path.join(backupDir, 'backup-manifest.json'), manifest);
        const prunedCount = pruneBackupRetention(backupRoot);

        return {
            created: true,
            backupDir,
            backupId,
            count: entries.length,
            prunedCount,
        };
    }

    return { backupFile, has, finalize };
}

function printBackupRestoreHint(backupResult) {
    if (!backupResult || !backupResult.created) {
        return;
    }
    info(`Restore hint: review ${path.join(backupResult.backupDir, 'backup-manifest.json')} and copy files back to original paths.`);
}

function validatePackageContents(sourceDir) {
    const opencodeDir = path.join(sourceDir, '.opencode');
    if (!fs.existsSync(opencodeDir)) {
        error('Invalid package structure. Missing .opencode directory.');
        return false;
    }

    const configPath = path.join(sourceDir, 'opencode.json');
    if (!fs.existsSync(configPath)) {
        error('Invalid package structure. Missing opencode.json.');
        return false;
    }

    return true;
}

function checkVersion(sourceDir) {
    try {
        const packagePath = path.join(sourceDir, 'package.json');
        if (fs.existsSync(packagePath)) {
            const packageData = fileOps.readJsonFile(packagePath, 'package.json', warning);
            if (packageData && packageData.version) {
                info(`Installing OpenCode Agents v${packageData.version}`);
                return packageData.version;
            }
        }
    } catch {
        // ignore version check errors
    }
    return null;
}

function showVersion(sourceDir) {
    try {
        const packagePath = path.join(sourceDir, 'package.json');
        if (fs.existsSync(packagePath)) {
            const packageData = fileOps.readJsonFile(packagePath, 'package.json', warning);
            if (packageData && packageData.version) {
                console.log(`OpenCode Agents v${packageData.version}`);
                console.log('Repository: https://github.com/shahboura/agents-opencode');
                return;
            }
        }
        console.log('OpenCode Agents (version unknown)');
    } catch {
        console.log('OpenCode Agents (version check failed)');
    }
}

function installProjectTemplateFiles(sourceDir, scope, paths) {
    if (scope !== 'project') {
        return { installedCount: 0, skippedCount: 0 };
    }

    let installedCount = 0;
    let skippedCount = 0;

    for (var i = 0; i < PROJECT_TEMPLATE_FILES.length; i++) {
        var template = PROJECT_TEMPLATE_FILES[i];
        var src = path.join(sourceDir, template.source);
        if (!fs.existsSync(src)) {
            warning(`Project template source is missing: ${template.source}`);
            continue;
        }

        var dest = path.join(paths.rootDir, template.target);
        fileOps.ensureDir(path.dirname(dest));

        if (fs.existsSync(dest)) {
            skippedCount += 1;
            continue;
        }

        fs.copyFileSync(src, dest);
        installedCount += 1;
    }

    return { installedCount, skippedCount };
}

function revertInstallerConfig(targetConfigPath, configPatch, sourceConfig, onBeforeMutate) {
    if (!configPatch) {
        return { changed: false, removedFile: false };
    }

    if (!fs.existsSync(targetConfigPath)) {
        return { changed: false, removedFile: false };
    }

    if (configPatch.createdFile) {
        if (typeof onBeforeMutate === 'function') {
            onBeforeMutate();
        }
        fs.unlinkSync(targetConfigPath);
        return { changed: true, removedFile: true };
    }

    const existing = fileOps.readJsonFile(targetConfigPath, `existing config at ${targetConfigPath}`, warning);
    if (!existing || !fileOps.isObject(existing)) {
        warning(`Could not revert config changes for ${targetConfigPath}; invalid JSON.`);
        return { changed: false, removedFile: false };
    }

    // Older manifests predate the target field; they are always v1.
    var resolvedTarget = configPatch.target === 'v2' ? 'v2' : 'v1';
    var targetKeys = opencodeTarget.configKeysFor(resolvedTarget);
    var permissionKey = configPatch.permissionKey || targetKeys.permissionKey;
    var pluginKey = configPatch.pluginKey || targetKeys.pluginKey;

    let changed = false;

    // v1 permission object: remove the installer-added subkeys.
    if (Array.isArray(configPatch.addedPermissionKeys) && fileOps.isObject(existing[permissionKey])) {
        for (var i = 0; i < configPatch.addedPermissionKeys.length; i++) {
            var key = configPatch.addedPermissionKeys[i];
            if (!(key in existing[permissionKey])) {
                continue;
            }

            var sourceValue = sourceConfig && fileOps.isObject(sourceConfig.permission) ? sourceConfig.permission[key] : undefined;
            if (sourceValue !== undefined && JSON.stringify(existing[permissionKey][key]) !== JSON.stringify(sourceValue)) {
                warning(`Keeping modified permission key '${key}' in ${targetConfigPath}; value differs from installer default.`);
                continue;
            }

            delete existing[permissionKey][key];
            changed = true;
        }

        if (Object.keys(existing[permissionKey]).length === 0) {
            delete existing[permissionKey];
            changed = true;
        }
    }

    // v2 permissions array: remove the installer-added rules.
    if (Array.isArray(configPatch.addedPermissionRules) && Array.isArray(existing[permissionKey])) {
        var addedRules = configPatch.addedPermissionRules;
        var remainingRules = existing[permissionKey].filter(function (rule) {
            return !addedRules.some(function (candidate) {
                return configMutator.deepEqualOrderInsensitive(candidate, rule);
            });
        });
        if (remainingRules.length !== existing[permissionKey].length) {
            changed = true;
        }
        if (remainingRules.length > 0) {
            existing[permissionKey] = remainingRules;
        } else {
            delete existing[permissionKey];
            changed = true;
        }
    }

    if (Array.isArray(configPatch.addedPluginEntries) && Array.isArray(existing[pluginKey])) {
        // Trust the manifest: addedPluginEntries only records entries the installer
        // itself pushed, so revert them regardless of the current source config
        // (which may no longer list a retired plugin entry).
        for (var p = 0; p < configPatch.addedPluginEntries.length; p++) {
            var pluginEntry = configPatch.addedPluginEntries[p];
            var pluginIndex = existing[pluginKey].indexOf(pluginEntry);
            if (pluginIndex === -1) {
                continue;
            }
            existing[pluginKey].splice(pluginIndex, 1);
            changed = true;
        }
        if (existing[pluginKey].length === 0) {
            delete existing[pluginKey];
            changed = true;
        }
    }

    var schemaWasCreatedByInstaller = Boolean(configPatch.createdSchema || configPatch.addedSchema);
    if (schemaWasCreatedByInstaller && sourceConfig && sourceConfig.$schema && existing.$schema === sourceConfig.$schema) {
        delete existing.$schema;
        changed = true;
    }

    if (changed) {
        if (typeof onBeforeMutate === 'function') {
            onBeforeMutate();
        }
        fileOps.writeJsonFile(targetConfigPath, existing);
    }

    return { changed, removedFile: false };
}

function writeManifest(manifestPath, manifest) {
    fileOps.ensureDir(path.dirname(manifestPath));
    fileOps.writeJsonFile(manifestPath, manifest);
}

function readManifest(manifestPath) {
    if (!fs.existsSync(manifestPath)) {
        return null;
    }
    const manifest = fileOps.readJsonFile(manifestPath, `manifest at ${manifestPath}`, warning);
    if (!manifest || !fileOps.isObject(manifest)) {
        return null;
    }
    return manifest;
}

function verifyInstallation(opencodeDir, scope) {
    try {
        const requiredDirs = ['instructions', 'commands'];
        for (var i = 0; i < requiredDirs.length; i++) {
            var dir = requiredDirs[i];
            var dirPath = path.join(opencodeDir, dir);
            if (!fs.existsSync(dirPath)) {
                error(`Missing required directory '${dir}' in ${scope} installation.`);
                return false;
            }
        }

        const agentDir = pathsMod.resolveAgentDirectory(opencodeDir);

        if (!agentDir) {
            error(`Missing required agent directory ('.opencode/${pathsMod.AGENT_DIR}/') in ${scope} installation.`);
            return false;
        }

        const agents = fs.readdirSync(agentDir).filter(function (file) { return file.endsWith('.md'); });
        if (agents.length === 0) {
            error(`No agent files found in ${agentDir}`);
            return false;
        }

        return true;
    } catch (err) {
        error(`Installation verification failed: ${err.message}`);
        return false;
    }
}

/**
 * Resolve the effective target for an install/update. An explicit v1/v2 always
 * wins. Under 'auto' we prefer the target recorded by a previous install (so an
 * update never silently flips a v2 install back to v1), then fall back to the
 * adapter's host-version detection.
 */
function resolveTargetForScope(requested, existingManifest, detectedVersion) {
  if (requested === 'v1' || requested === 'v2') {
    return requested;
  }

  const recorded = existingManifest && existingManifest.target;
  if (recorded === 'v1' || recorded === 'v2') {
    return recorded;
  }

  return opencodeTarget.resolveTarget({ requested: 'auto', detectedVersion });
}

// Host-version detection is memoised so a single run (including --all across
// scopes) probes the host at most once and prints one concise info line.
let hostVersionDetection;

function detectHostVersionOnce() {
    if (hostVersionDetection === undefined) {
        const version = opencodeTarget.detectHostVersion();
        hostVersionDetection = { version };
        // Print only the parsed major: the raw host string is attacker-influenced
        // (it comes from `opencode` stdout/stderr) and could carry ANSI/control chars.
        const major = opencodeTarget.parseHostMajor(version);
        if (typeof major === 'number') {
            const resolved = opencodeTarget.resolveTarget({ requested: 'auto', detectedVersion: version });
            info(`Detected OpenCode major ${major} → target ${resolved}`);
        } else {
            info('OpenCode host not detected → target v1');
        }
    }
    return hostVersionDetection.version;
}

function globalInstallExists(dirPath) {
    if (fs.existsSync(path.join(dirPath, pathsMod.MANIFEST_FILE))) {
        return true;
    }
    return !!pathsMod.resolveAgentDirectory(dirPath);
}

function isSameRealPath(a, b) {
    try {
        return fs.realpathSync(a) === fs.realpathSync(b);
    } catch {
        // A missing (or otherwise unreadable) path cannot be proven the same.
        return false;
    }
}

// Advising "remove those files" through a directory symlink deletes its target,
// so name the link instead whenever the legacy path is one.
function legacyCleanupClause(legacyDir) {
    let isLink = false;
    try {
        isLink = fs.lstatSync(legacyDir).isSymbolicLink();
    } catch {
        // Not a readable path: fall back to the regular advice.
    }
    if (!isLink) {
        return `move the stale directory aside, or uninstall it with '--uninstall --global' after clearing XDG_CONFIG_HOME.`;
    }
    // A trailing slash makes `rm` follow the link and delete the target.
    const linkAdvice = `remove the symlink itself (no trailing slash)`;
    try {
        return `${linkAdvice}, not its target ${fs.realpathSync(legacyDir)}.`;
    } catch {
        // The link itself is the only safe thing to remove.
        return `${linkAdvice}.`;
    }
}

function warnOnGlobalConfigSplit() {
    const resolvedDir = pathsMod.getGlobalConfigDir();
    const legacyDir = pathsMod.getLegacyGlobalConfigDir();
    if (resolvedDir === legacyDir) {
        return;
    }

    const legacyInstalled = globalInstallExists(legacyDir);
    const resolvedInstalled = globalInstallExists(resolvedDir);

    // A symlinked legacy dir (e.g. ~/.config/opencode -> $XDG_CONFIG_HOME/opencode)
    // is the same physical install; warning would advise deleting the active one.
    if (legacyInstalled && isSameRealPath(legacyDir, resolvedDir)) {
        return;
    }

    if (legacyInstalled && !resolvedInstalled) {
        warning(`A previous global install was found at the legacy path: ${legacyDir}`);
        warning(`OpenCode reads its global config from: ${resolvedDir} (XDG_CONFIG_HOME is set).`);
        warning(`OpenCode will NOT see the install at ${legacyDir}. Re-run the global install to populate ${resolvedDir}; ${legacyCleanupClause(legacyDir)}`);
    } else if (legacyInstalled && resolvedInstalled) {
        warning(`Global installs were found at BOTH the active path and the legacy path.`);
        warning(`Active: ${resolvedDir} (XDG_CONFIG_HOME is set) - OpenCode reads this one.`);
        warning(`Legacy: ${legacyDir} - stale and will not be seen by OpenCode; ${legacyCleanupClause(legacyDir)}`);
    }
    // resolved-only is the expected XDG layout: stay silent.
}

function installScope(options) {
  const {
    sourceDir,
    sourceConfig,
    sourceOpencodeDir,
    sourceManagedFiles,
    sourceVersion,
    operation,
    scope,
    projectDir,
    targetRequested,
  } = options;

  const paths = pathsMod.getScopePaths(scope, projectDir);
  const existingManifest = readManifest(paths.manifestPath);

    if (scope === 'project' && !fs.existsSync(paths.rootDir)) {
        error(`Project directory does not exist: ${paths.rootDir}`);
        return false;
    }

    if (!configMutator.checkLegacyAgentDir(paths.opencodeDir, {
        error: error,
        PACKAGE_NAME: PACKAGE_NAME,
        AGENT_DIR_LEGACY: AGENT_DIR_LEGACY,
        AGENT_DIR: pathsMod.AGENT_DIR,
    })) {
        return false;
    }

    if (scope === 'global') {
        warnOnGlobalConfigSplit();
    }

    // Host detection runs only after the structural guards above, so a doomed
    // invocation never spawns the `opencode --version` probe. Explicit v1/v2 and
    // a manifest-recorded target both win: only a fresh 'auto' install with no
    // recorded target probes the host (once per run).
    const recordedTarget = existingManifest && (existingManifest.target === 'v1' || existingManifest.target === 'v2')
        ? existingManifest.target
        : null;
    const explicitTarget = targetRequested === 'v1' || targetRequested === 'v2';
    const detectedVersion = !explicitTarget && !recordedTarget ? detectHostVersionOnce() : undefined;
    const resolvedTarget = resolveTargetForScope(targetRequested, existingManifest, detectedVersion);

    fileOps.ensureDir(paths.opencodeDir);

    info(`Installing ${PACKAGE_NAME} (${scope}) at ${paths.rootDir}`);

    const backupSession = createBackupSession(paths, operation || 'install');

    const treeResult = fileOps.installManagedTree(sourceOpencodeDir, sourceManagedFiles, paths.opencodeDir, scope, backupSession, warning);
    success(`✓ Installed/updated ${treeResult.copiedCount} file(s); ${treeResult.skippedCount} unchanged`);

    // Retired skills still on disk from a previous install are pruned (backed up
    // first) so an update drops them. Only manifest-recorded dirs are eligible.
    // shortcut: a dir kept because its backup failed drops out of the rewritten
    // manifest, so it is not retried; revisit if retry-after-failure matters.
    const sourceSkillsDir = path.join(sourceOpencodeDir, 'skills');
    const sourceSkillNames = fs.existsSync(sourceSkillsDir)
        ? fs.readdirSync(sourceSkillsDir, { withFileTypes: true })
            .filter(function (entry) { return entry.isDirectory() || entry.isSymbolicLink(); })
            .map(function (entry) { return entry.name; })
        : [];
    // Fail closed: an empty source inventory means the package is malformed,
    // not that every skill was retired. Pruning then would delete the install.
    if (sourceSkillNames.length === 0) {
        warning('No source skills found — skipping retired-skill pruning to avoid deleting the install.');
    } else {
        fileOps.pruneRemovedSkills(sourceSkillNames, paths.opencodeDir, existingManifest, { warning: warning, info: info }, {
            backupSession: backupSession,
            relativeBase: paths.rootDir,
        });
    }

    const templateResult = installProjectTemplateFiles(sourceDir, scope, paths);
    if (scope === 'project') {
        if (templateResult.installedCount > 0) {
            success(`✓ Installed ${templateResult.installedCount} project template file(s)`);
        }
        if (templateResult.skippedCount > 0) {
            info(`Skipped ${templateResult.skippedCount} existing project template file(s)`);
        }
    }

    let configBackedUp = false;
    const backupConfigBeforeWrite = function () {
        if (configBackedUp || !fs.existsSync(paths.configPath)) {
            return;
        }
        if (backupSession.backupFile(paths.configPath, 'opencode.json')) {
            configBackedUp = true;
        }
    };

    info(`Install target: ${resolvedTarget}`);
    const configPatch = configMutator.mergeInstallerConfig(paths.configPath, sourceConfig, backupConfigBeforeWrite, warning, resolvedTarget);
    if (configPatch.skipped) {
        warning('Config merge skipped due to invalid existing JSON; continuing with agent files only.');
    } else if (configPatch.createdFile) {
        success(`✓ Created config: ${paths.configPath}`);
    } else if (configPatch.changed) {
        success(`✓ Updated config safely: ${paths.configPath}`);
    } else {
        info(`No config changes needed in ${paths.configPath}`);
    }

    if (fs.existsSync(paths.versionPath)) {
        backupSession.backupFile(paths.versionPath, path.relative(paths.rootDir, paths.versionPath));
    }
    fs.writeFileSync(paths.versionPath, `${sourceVersion || 'unknown'}\n`);

    const managedFiles = fileOps.buildManagedFilesFromSource(scope, sourceManagedFiles, paths);
    if (scope === 'project') {
        for (var i = 0; i < PROJECT_TEMPLATE_FILES.length; i++) {
            var templateRelativePath = PROJECT_TEMPLATE_FILES[i].target;
            var absoluteTemplatePath = path.join(paths.rootDir, templateRelativePath);
            if (fs.existsSync(absoluteTemplatePath)) {
                managedFiles.push(templateRelativePath);
            }
        }
    }

    // Migration for local installs from older versions: the installer used to
    // copy its own .opencode dev artifacts. Prune only paths a previous manifest
    // recorded (so a user's own package.json is untouched), backing up first.
    const previousManagedFiles = existingManifest && Array.isArray(existingManifest.managedFiles)
        ? existingManifest.managedFiles
        : [];
    const devManagedPaths = new Set(
        Array.from(fileOps.DEV_ONLY_ROOT_FILES)
            .concat(Array.from(fileOps.DEV_ONLY_TREE_FILES))
            .map(function (name) {
                return pathsMod.toManagedPath(scope, name);
            })
    );
    const rootPrefix = path.resolve(paths.rootDir) + path.sep;
    let prunedDevArtifacts = 0;
    for (var d = 0; d < previousManagedFiles.length; d++) {
        var devManagedPath = previousManagedFiles[d];
        if (!devManagedPaths.has(devManagedPath)) {
            continue;
        }
        var devAbsolutePath = path.resolve(paths.rootDir, devManagedPath);
        if (!devAbsolutePath.startsWith(rootPrefix) || !fs.existsSync(devAbsolutePath)) {
            continue;
        }
        try {
            if (backupSession.backupFile(devAbsolutePath, devManagedPath)) {
                fs.unlinkSync(devAbsolutePath);
                prunedDevArtifacts += 1;
            }
        } catch {
            // Keep the file if the backup failed; fail closed.
        }
    }
    if (prunedDevArtifacts > 0) {
        info(`Pruned ${prunedDevArtifacts} installer-managed dev artifact(s).`);
    }

    // Manifest-recorded files that still exist but are no longer in the source.
    // Retired agent and command files are pruned after a backup: left in place
    // they keep running and point at skills that are gone. Anything else, and
    // any file whose backup fails, is retained so uninstall can still remove it.
    var prunedRetired = [];
    for (var r = 0; r < previousManagedFiles.length; r++) {
        var retainedPath = previousManagedFiles[r];
        if (managedFiles.indexOf(retainedPath) !== -1) {
            continue;
        }
        var retainedAbsolute = path.resolve(paths.rootDir, retainedPath);
        if (!retainedAbsolute.startsWith(rootPrefix) || !fs.existsSync(retainedAbsolute)) {
            continue;
        }
        if (/(^|\/)(agents|commands)\/[^/]+\.md$/.test(retainedPath.replace(/\\/g, '/'))) {
            try {
                if (backupSession.backupFile(retainedAbsolute, retainedPath) || backupSession.has(retainedPath)) {
                    fs.unlinkSync(retainedAbsolute);
                    prunedRetired.push(retainedPath);
                    continue;
                }
            } catch {
                // Backup failed: keep the file and keep managing it (fail closed).
            }
        }
        managedFiles.push(retainedPath);
    }
    if (prunedRetired.length > 0) {
        info(`Removed ${prunedRetired.length} retired agent/command file(s); backups are in the backup session.`);
    }

    const manifest = {
        schemaVersion: 1,
        package: PACKAGE_NAME,
        scope,
        target: resolvedTarget,
        rootDir: paths.rootDir,
        sourceVersion: sourceVersion || 'unknown',
        updatedAt: new Date().toISOString(),
        managedFiles,
        configPatch,
    };

    const effectiveConfigPatch = configMutator.mergeConfigPatches(existingManifest ? existingManifest.configPatch : null, configPatch);

    if (existingManifest && existingManifest.installedAt) {
        manifest.installedAt = existingManifest.installedAt;
    } else {
        manifest.installedAt = manifest.updatedAt;
    }
    manifest.configPatch = effectiveConfigPatch;

    if (fs.existsSync(paths.manifestPath)) {
        backupSession.backupFile(paths.manifestPath, path.relative(paths.rootDir, paths.manifestPath));
    }
    writeManifest(paths.manifestPath, manifest);

    const backupResult = backupSession.finalize();
    if (backupResult.created) {
        info(`Backup saved: ${backupResult.backupDir} (${backupResult.count} file(s))`);
        printBackupRestoreHint(backupResult);
        if (backupResult.prunedCount > 0) {
            info(`Pruned ${backupResult.prunedCount} old backup session(s) by retention policy.`);
        }
    }

    if (treeResult.backupCount > 0) {
        info(`Backed up ${treeResult.backupCount} overwritten managed file(s).`);
    }

    if (!verifyInstallation(paths.opencodeDir, scope)) {
        error(`❌ ${scope} installation verification failed.`);
        return false;
    }

    success(`✅ ${scope} installation completed successfully.`);
    info(`Manifest: ${paths.manifestPath}`);
    return true;
}

function uninstallScope(options) {
    const {
        sourceConfig,
        sourceManagedFiles,
        scope,
        projectDir,
    } = options;

    const paths = pathsMod.getScopePaths(scope, projectDir);
    const manifest = readManifest(paths.manifestPath);

    let removedFiles = 0;
    let prunedDirs = 0;
    let configChanged = false;
    let removedConfigFile = false;
    const touchedDirectories = new Set();
    const backupSession = createBackupSession(paths, 'uninstall');
    let configBackedUp = false;

    if (!configMutator.checkLegacyAgentDir(paths.opencodeDir, {
        error: error,
        PACKAGE_NAME: PACKAGE_NAME,
        AGENT_DIR_LEGACY: AGENT_DIR_LEGACY,
        AGENT_DIR: pathsMod.AGENT_DIR,
    })) {
        return false;
    }

    const backupConfigBeforeMutate = function () {
        if (configBackedUp || !fs.existsSync(paths.configPath)) {
            return;
        }
        if (backupSession.backupFile(paths.configPath, 'opencode.json')) {
            configBackedUp = true;
        }
    };

    if (manifest && Array.isArray(manifest.managedFiles)) {
        info(`Using manifest uninstall for ${scope} scope.`);

        for (var i = 0; i < manifest.managedFiles.length; i++) {
            var managedPath = manifest.managedFiles[i];
            var absolutePath = path.join(paths.rootDir, managedPath);
            var result = fileOps.removeManagedFile(absolutePath, managedPath, paths, backupSession);
            if (result.removed) {
                removedFiles += 1;
                touchedDirectories.add(result.directory);
            }
        }

        const revertResult = revertInstallerConfig(paths.configPath, manifest.configPatch, sourceConfig, backupConfigBeforeMutate);
        configChanged = revertResult.changed;
        removedConfigFile = revertResult.removedFile;

        if (fs.existsSync(paths.versionPath)) {
            backupSession.backupFile(paths.versionPath, path.relative(paths.rootDir, paths.versionPath));
        }
        if (fileOps.removeIfExists(paths.versionPath)) {
            removedFiles += 1;
        }
        if (fs.existsSync(paths.manifestPath)) {
            backupSession.backupFile(paths.manifestPath, path.relative(paths.rootDir, paths.manifestPath));
        }
        if (fileOps.removeIfExists(paths.manifestPath)) {
            removedFiles += 1;
            touchedDirectories.add(path.dirname(paths.manifestPath));
        }
    } else {
        warning(`No install manifest found for ${scope}. Attempting safe cleanup.`);

        const managedFiles = sourceManagedFiles
            .map(function (relative) { return pathsMod.toManagedPath(scope, relative); });

        for (var j = 0; j < managedFiles.length; j++) {
            var managedPath2 = managedFiles[j];
            var absolutePath2 = path.join(paths.rootDir, managedPath2);
            var result2 = fileOps.removeManagedFile(absolutePath2, managedPath2, paths, backupSession);
            if (result2.removed) {
                removedFiles += 1;
                touchedDirectories.add(result2.directory);
            }
        }

        const cleanupResult = configMutator.manifestlessCleanup(paths.configPath, sourceConfig, backupConfigBeforeMutate, warning);
        configChanged = cleanupResult.changed;
        removedConfigFile = cleanupResult.removedFile;

        if (fs.existsSync(paths.versionPath)) {
            backupSession.backupFile(paths.versionPath, path.relative(paths.rootDir, paths.versionPath));
        }
        if (fileOps.removeIfExists(paths.versionPath)) {
            removedFiles += 1;
        }
    }

    prunedDirs += fileOps.pruneEmptyDirectories(touchedDirectories, paths.rootDir);

    if (scope === 'project' && fs.existsSync(paths.opencodeDir)) {
        try {
            const entries = fs.readdirSync(paths.opencodeDir);
            if (entries.length === 0) {
                fs.rmdirSync(paths.opencodeDir);
                prunedDirs += 1;
            }
        } catch {
            // ignore
        }
    }

    if (removedFiles === 0 && !configChanged && !removedConfigFile) {
        warning(`No ${PACKAGE_NAME} installation artifacts found for ${scope} scope at ${paths.rootDir}.`);
        return true;
    }

    const backupResult = backupSession.finalize();
    if (backupResult.created) {
        info(`Backup saved: ${backupResult.backupDir} (${backupResult.count} file(s))`);
        printBackupRestoreHint(backupResult);
        if (backupResult.prunedCount > 0) {
            info(`Pruned ${backupResult.prunedCount} old backup session(s) by retention policy.`);
        }
    }

    if (removedConfigFile) {
        success(`✅ Removed config file: ${paths.configPath}`);
    } else if (configChanged) {
        success(`✅ Reverted installer-managed config entries in: ${paths.configPath}`);
    }

    success(`✅ Removed ${removedFiles} managed file(s) for ${scope} scope.`);
    if (prunedDirs > 0) {
        info(`Pruned ${prunedDirs} empty directory(ies).`);
    }

    return true;
}

function isInstalled(scope, projectDir, sourceConfig) {
    const paths = pathsMod.getScopePaths(scope, projectDir);
    const manifestExists = fs.existsSync(paths.manifestPath);

    if (manifestExists) {
        return true;
    }

    return !!pathsMod.resolveAgentDirectory(paths.opencodeDir) || configMutator.configLooksManaged(paths.configPath, sourceConfig, warning);
}

function showStatus(sourceConfig) {
    const globalInstalled = isInstalled('global', undefined, sourceConfig);
    const projectInstalled = isInstalled('project', process.cwd(), sourceConfig);

    console.log('OpenCode Agents installation status:\n');
    console.log(`- Global (${pathsMod.getGlobalConfigDir()}): ${globalInstalled ? 'installed' : 'not installed'}`);
    console.log(`- Project (${process.cwd()}): ${projectInstalled ? 'installed' : 'not installed'}`);
    console.log('\nConfig precedence reminder: project config overrides global config.');

    warnOnGlobalConfigSplit();
}

function parseArgs(argv) {
    const parsed = {
        global: false,
        project: null,
        update: false,
        uninstall: false,
        all: false,
        languages: null,
        target: 'auto',
        status: false,
        version: false,
        help: false,
        ci: false,
    };

    const args = argv.slice();
    for (let i = 0; i < args.length; i += 1) {
        const arg = args[i];
        switch (arg) {
            case '-g':
            case '--global':
                parsed.global = true;
                break;
            case '-p':
            case '--project': {
                const next = args[i + 1];
                if (!next || next.startsWith('-')) {
                    parsed.project = process.cwd();
                } else {
                    parsed.project = next;
                    i += 1;
                }
                break;
            }
            case '--all':
                parsed.all = true;
                break;
            case '-U':
            case '--update':
                parsed.update = true;
                break;
            case '-u':
            case '--uninstall':
                parsed.uninstall = true;
                break;
            case '-l':
            case '--languages': {
                const next = args[i + 1];
                if (!next || next.startsWith('-')) {
                    throw new Error('--languages requires a comma-separated language list');
                }
                // Language skills were removed in 5.0: accept the flag so old
                // scripts keep working, and warn once after parsing.
                parsed.languages = next;
                i += 1;
                break;
            }
            case '--target': {
                const next = args[i + 1];
                if (!next || next.startsWith('-')) {
                    throw new Error('--target requires one of: v1, v2, auto');
                }
                try {
                    opencodeTarget.resolveTarget({ requested: next });
                } catch (err) {
                    throw new Error(err.message);
                }
                parsed.target = next.toLowerCase();
                i += 1;
                break;
            }
            case '--status':
                parsed.status = true;
                break;
            case '--ci':
                parsed.ci = true;
                break;
            case '-v':
            case '--version':
                parsed.version = true;
                break;
            case '-h':
            case '--help':
                parsed.help = true;
                break;
            default:
                throw new Error(`Unknown option: ${arg}`);
        }
    }

    return parsed;
}

function getRequestedScopes(parsed, mode, sourceConfig) {
    const scopes = [];

    if (parsed.all) {
        scopes.push('global');
        scopes.push('project');
    } else {
        if (parsed.global) {
            scopes.push('global');
        }
        if (parsed.project !== null) {
            scopes.push('project');
        }
    }

    if (scopes.length === 0) {
        if (mode === 'uninstall') {
            return ['project']; // backward-compatible default
        }
        if (mode === 'update') {
            const inferred = [];
            if (isInstalled('global', undefined, sourceConfig)) {
                inferred.push('global');
            }
            if (isInstalled('project', process.cwd(), sourceConfig)) {
                inferred.push('project');
            }
            return inferred;
        }
    }

    return [...new Set(scopes)];
}

function showUsage(exitCode) {
    if (typeof exitCode === 'undefined') exitCode = 0;
    console.log(`
🤖 OpenCode Agents Installation Script

USAGE:
    node install.js [OPTIONS]

INSTALL OPTIONS:
    -g, --global                Install agents globally (available in all projects)
    -p, --project [DIR]         Install agents for project directory (defaults to current directory)
    --target TARGET             OpenCode target: v1, v2, or auto (default: auto).
                                v1 writes 'plugin'/'permission'; v2 writes
                                'permissions' (and 'plugins' only if the source config
                                lists a plugin entry). Never both in one config.
                                auto detects the installed OpenCode version and
                                selects v2 when its major version is >= 2, else v1;
                                it falls back to v1 when OpenCode is not detected.
                                Set AGENTS_OPENCODE_HOST_VERSION to override.

LIFECYCLE OPTIONS:
    -U, --update                Update existing installation(s)
    -u, --uninstall             Uninstall installation(s)
    --all                       Target both global and project scopes (for update/uninstall)
    --status                    Show whether global/project installations are detected

CI OPTIONS:
    --ci                        Write .github/workflows/review-gate.yml, a thin caller of the
                                kit's reusable review-gate workflow pinned to this release.
                                Never overwrites an existing file. Alone it writes only the
                                caller (current directory); with --project it also installs.
                                --update moves the pinned ref of a caller the installer wrote.

GENERAL:
    -v, --version               Show version information
    -h, --help                  Show this help message

EXAMPLES:
    node install.js --global
    node install.js --project .
    node install.js --global --target v2         # emit v2 keys (permissions; plugins only if a plugin entry exists)
    node install.js --global --target auto       # default; detects OpenCode (v2 if major >= 2, else v1)
    node install.js --update                    # updates detected installs (global and/or current project)
    node install.js --update --all              # force update both scopes
    node install.js --uninstall                 # uninstall current project scope (default)
    node install.js --uninstall --global        # uninstall global scope
    node install.js --uninstall --all           # uninstall both scopes
    node install.js --status
    node install.js --project . --ci             # install and write the CI caller
    node install.js --ci                         # write only the CI caller
    npx agents-opencode --global

INSTALLATION LOCATIONS:
    Global:  ${pathsMod.getGlobalConfigDir()}
    Project: <project>/.opencode/

NOTES:
    - Config updates are merged safely (non-destructive).
    - Uninstall removes only installer-managed files using a manifest.
    - Project backups: <project>/.opencode/.backups/<timestamp>--<operation>--<scope>/
    - Global backups:  ${path.join(pathsMod.getGlobalConfigDir(), '.backups')}/<timestamp>--<operation>--<scope>/
    - Retention: keeps latest 10 sessions and prunes sessions older than 30 days.
    - --languages is accepted but ignored: language skills were removed in 5.0.
    - v2 conformance is validated separately from installing; run
      'npm run validate:opencode-schema:v2' (the installer does not run it).

For more information, visit: https://github.com/shahboura/agents-opencode
`);
    process.exit(exitCode);
}

function readPackageVersion(sourceDir) {
    const packageData = fileOps.readJsonFile(path.join(sourceDir, 'package.json'), 'package.json', warning);
    return packageData && typeof packageData.version === 'string' ? packageData.version : null;
}

function printCiNextSteps() {
    info('\n🔒 Make the review gate enforcing:');
    let step = 0;
    ciCaller.branchProtectionSteps().forEach(function (line) {
        if (line.startsWith(' ')) {
            info(line);
        } else {
            step += 1;
            info(step + '. ' + line);
        }
    });
}

/**
 * Write or refresh the thin CI caller in projectDir.
 * write: create the file when it is missing (--ci); an existing file is never
 * overwritten. refresh: move the pinned ref of a file the installer wrote to
 * this release's tag (--update).
 */
function handleCiCaller(sourceDir, projectDir, options) {
    if (!options.write && !fs.existsSync(path.join(projectDir, ciCaller.TARGET_PATH))) {
        return true;
    }
    const version = readPackageVersion(sourceDir);
    if (!version) {
        if (!options.write) {
            warning('CI caller not refreshed: package.json has no version.');
            return true;
        }
        error('Cannot pin the CI caller: package.json has no version.');
        return false;
    }
    let template;
    try {
        template = ciCaller.readTemplate(sourceDir);
    } catch (err) {
        // Only an explicit --ci fails on this; an update's refresh is best effort.
        if (options.write) {
            error(err.message);
            return false;
        }
        warning(`CI caller not refreshed: ${err.message}`);
        return true;
    }
    const rel = ciCaller.TARGET_PATH.split(path.sep).join('/');

    if (options.refresh) {
        let refreshed;
        try {
            refreshed = ciCaller.refreshCaller(projectDir, template, version);
        } catch (err) {
            if (options.write) {
                error(`Cannot refresh ${rel}: ${err.message}`);
                return false;
            }
            warning(`CI caller not refreshed: ${err.message}`);
            return true;
        }
        switch (refreshed.status) {
            case 'missing':
                break;
            case 'updated':
                success(`CI caller ${rel} now pins ${refreshed.ref}.`);
                return true;
            case 'current':
                info(`CI caller ${rel} already pins ${refreshed.ref}.`);
                return true;
            case 'pinned':
                info(`CI caller ${rel} pins ${refreshed.ref}; left as is.`);
                return true;
            default:
                warning(`${rel} differs from what the installer writes; left unchanged. Compare it with templates/ci/review-gate.yml in the package.`);
                return true;
        }
    }
    if (!options.write) {
        return true;
    }

    let written;
    try {
        written = ciCaller.writeCaller(projectDir, template, version);
    } catch (err) {
        error(`Cannot write ${rel}: ${err.message}`);
        return false;
    }
    if (written.status !== 'written') {
        warning(`${rel} already exists; left unchanged. Run --update to refresh the pinned ref of a file the installer wrote.`);
        return true;
    }
    success(`Wrote ${rel} (pins ${written.ref}).`);
    printCiNextSteps();
    return true;
}

function main() {
    const sourceDir = __dirname;
    const sourceOpencodeDir = path.join(sourceDir, '.opencode');
    let parsed;

    try {
        parsed = parseArgs(process.argv.slice(2));
    } catch (err) {
        error(err.message);
        showUsage(1);
        return;
    }

    if (parsed.languages) {
        warning('--languages is ignored: language skills were removed in 5.0.');
    }

    if (parsed.help || process.argv.slice(2).length === 0) {
        showUsage(0);
        return;
    }

    if (parsed.version) {
        showVersion(sourceDir);
        return;
    }

    if (!validatePackageContents(sourceDir)) {
        process.exit(1);
    }

    const sourceManagedFiles = fileOps.getManagedSourceFiles(sourceOpencodeDir);

    let sourceConfig;
    try {
        sourceConfig = configMutator.loadSourceConfig(sourceDir, warning);
    } catch (err) {
        error(err.message);
        process.exit(1);
    }

    if (parsed.status) {
        showStatus(sourceConfig);
        return;
    }

    if (parsed.uninstall && parsed.update) {
        error('Cannot combine --uninstall and --update.');
        process.exit(1);
    }

    if (parsed.ci) {
        if (parsed.uninstall) {
            error('Cannot combine --ci and --uninstall; remove .github/workflows/review-gate.yml by hand.');
            process.exit(1);
        }
        // Installs take one scope, so --ci with --global or --all installs nothing
        // the caller belongs to; updates accept --all, which includes the project.
        const globalOnly = parsed.update
            ? parsed.global && parsed.project === null && !parsed.all
            : parsed.global || parsed.all;
        if (globalOnly) {
            error('--ci writes a project workflow: use it with --project [DIR], --update in a project, or alone.');
            process.exit(1);
        }
        // --ci alone writes only the caller, into the current directory.
        if (!parsed.update && parsed.project === null) {
            if (!handleCiCaller(sourceDir, process.cwd(), { write: true, refresh: false })) {
                process.exit(1);
            }
            return;
        }
    }

    if (parsed.uninstall) {
        const scopes = getRequestedScopes(parsed, 'uninstall', sourceConfig);
        for (var i = 0; i < scopes.length; i++) {
            var scope = scopes[i];
            var projectDir = scope === 'project' ? (parsed.project || process.cwd()) : null;
            info(`Uninstalling ${PACKAGE_NAME} from ${scope} scope...`);
            var ok = uninstallScope({ sourceConfig: sourceConfig, sourceManagedFiles: sourceManagedFiles, scope: scope, projectDir: projectDir });
            if (!ok) {
                process.exit(1);
            }
        }

        success('Uninstallation completed!');
        return;
    }

    if (parsed.update) {
        const version = checkVersion(sourceDir);
        const scopes = getRequestedScopes(parsed, 'update', sourceConfig);

        if (scopes.length === 0) {
            error('No existing installation found. Use --global or --project to install first.');
            process.exit(1);
        }

        info('🔄 Updating OpenCode Agents installation...');
        if (version) {
            info(`📦 Updating to version ${version}`);
        }

        for (var j = 0; j < scopes.length; j++) {
            var scope2 = scopes[j];
            var projectDir2 = scope2 === 'project' ? (parsed.project || process.cwd()) : null;
            var ok2 = installScope({
                sourceDir: sourceDir,
                sourceConfig: sourceConfig,
                sourceOpencodeDir: sourceOpencodeDir,
                sourceManagedFiles: sourceManagedFiles,
                sourceVersion: version,
                operation: 'update',
                scope: scope2,
                projectDir: projectDir2,
                    targetRequested: parsed.target,
            });
            if (!ok2) {
                process.exit(1);
            }
        }

        if (scopes.indexOf('project') !== -1 || parsed.ci) {
            if (!handleCiCaller(sourceDir, parsed.project || process.cwd(), { write: parsed.ci, refresh: true })) {
                process.exit(1);
            }
        }

        success('Update completed!');
        return;
    }

    // install mode
    if (parsed.global && parsed.project !== null) {
        error('Choose one install target: --global or --project (not both).');
        process.exit(1);
    }
    if (!parsed.global && parsed.project === null) {
        error('Install target required: use --global or --project [DIR].');
        showUsage(1);
        return;
    }

    const version = checkVersion(sourceDir);
    info('🚀 Starting OpenCode Agents installation...');
    if (version) {
        info(`📦 Installing version ${version}`);
    }

    if (parsed.global) {
        var ok3 = installScope({
            sourceDir: sourceDir,
            sourceConfig: sourceConfig,
            sourceOpencodeDir: sourceOpencodeDir,
            sourceManagedFiles: sourceManagedFiles,
            sourceVersion: version,
            operation: 'install',
            scope: 'global',
            projectDir: null,
            targetRequested: parsed.target,
        });
        if (!ok3) {
            process.exit(1);
        }
    } else {
        var ok4 = installScope({
            sourceDir: sourceDir,
            sourceConfig: sourceConfig,
            sourceOpencodeDir: sourceOpencodeDir,
            sourceManagedFiles: sourceManagedFiles,
            sourceVersion: version,
            operation: 'install',
            scope: 'project',
            projectDir: parsed.project || process.cwd(),
            targetRequested: parsed.target,
        });
        if (!ok4) {
            process.exit(1);
        }
        if (parsed.ci && !handleCiCaller(sourceDir, parsed.project || process.cwd(), { write: true, refresh: false })) {
            process.exit(1);
        }
    }

    info('\n🎯 Next steps:');
    info("1. Run 'opencode' to start using the agents");
    info("2. Type '@' to see available agents");
    info("3. Stage a change and run /review-gate");
    info('\n📚 Documentation: https://github.com/shahboura/agents-opencode');
}

if (require.main === module) {
    main();
}
