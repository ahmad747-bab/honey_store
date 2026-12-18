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

module.exports = { resolveStaticPath };
