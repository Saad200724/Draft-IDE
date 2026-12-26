import { createCompilerMiddleware } from '../server/compilerProxy.mjs';

const handler = createCompilerMiddleware();

export default async function apiCompileHandler(req, res) {
  await handler(req, res);
}
