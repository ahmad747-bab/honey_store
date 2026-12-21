const fs = require('fs');
const path = require('path');

function isWithinRoot(rootPath, candidatePath) {
  const relativePath = path.relative(rootPath, candidatePath);
  return (
    relativePath === '' ||
    (relativePath !== '..' &&
      !relativePath.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relativePath))
  );
}

function readConfinedFile(root, candidatePath) {
  let fileDescriptor;

  try {
    const realRootPath = fs.realpathSync(root);
    const resolvedCandidatePath = path.resolve(candidatePath);
    if (!isWithinRoot(realRootPath, resolvedCandidatePath)) {
      return { status: 'forbidden' };
    }

    fileDescriptor = fs.openSync(
      resolvedCandidatePath,
      fs.constants.O_RDONLY | fs.constants.O_NONBLOCK,
    );
    if (!fs.fstatSync(fileDescriptor).isFile()) {
      return { status: 'not-found' };
    }

    // Verify the path actually opened, not just the directory entry checked
    // before open(). This closes the symlink-swap window between validation
    // and reading. Replit's Node server runs on Linux, where procfs exposes
    // the resolved target for an open file descriptor.
    if (process.platform !== 'linux') {
      return { status: 'forbidden' };
    }
    const openedPath = fs.realpathSync(`/proc/self/fd/${fileDescriptor}`);
    if (!isWithinRoot(realRootPath, openedPath)) {
      return { status: 'forbidden' };
    }

    return {
      status: 'ok',
      content: fs.readFileSync(fileDescriptor),
      stats: fs.fstatSync(fileDescriptor),
    };
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      ['ENOENT', 'ENOTDIR', 'ELOOP'].includes(error.code)
    ) {
      return { status: 'not-found' };
    }
    throw error;
  } finally {
    if (fileDescriptor !== undefined) {
      fs.closeSync(fileDescriptor);
    }
  }
}

function indexStaticFiles(root) {
  const realRootPath = fs.realpathSync(root);
  const pendingDirectories = [realRootPath];
  const files = new Map();

  while (pendingDirectories.length > 0) {
    const directoryPath = pendingDirectories.pop();
    for (const entry of fs.readdirSync(directoryPath, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue;

      const filePath = path.join(directoryPath, entry.name);
      if (entry.isDirectory()) {
        pendingDirectories.push(filePath);
      } else if (entry.isFile()) {
        const relativePath = path
          .relative(realRootPath, filePath)
          .split(path.sep)
          .join('/');
        files.set(`/${relativePath}`, filePath);
      }
    }
  }

  return files;
}

function resolveStaticPath(root, requestPath) {
  const rootPath = path.resolve(root);
  const normalizedPath = String(requestPath).replace(/\\/g, '/');
  const pathSegments = normalizedPath.split('/');

  if (pathSegments.includes('..')) return null;

  const relativePath = normalizedPath.replace(/^\/+/, '');
  const candidatePath = path.resolve(rootPath, relativePath);
  if (!isWithinRoot(rootPath, candidatePath)) return null;

  try {
    const realRootPath = fs.realpathSync(rootPath);
    const realCandidatePath = fs.realpathSync(candidatePath);
    if (!isWithinRoot(realRootPath, realCandidatePath)) return null;
  } catch {
    // Missing files are handled by the server's regular 404 response.
  }

  return candidatePath;
}

module.exports = { indexStaticFiles, readConfinedFile, resolveStaticPath };
