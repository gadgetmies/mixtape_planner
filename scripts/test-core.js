// Runs the headless core tests (src/test/core*.js, assert style) under node.
//
//   yarn test:core            # every src/test/core*.js
//   yarn test:core coreLabel  # only files whose name contains "coreLabel"
//
// Each test is bundled with the pinned esbuild for node (so the sources'
// extensionless ESM imports resolve without Create React App / jest) into
// build-core/tests/ and run in its own node process. Exits non-zero on the
// first failing file.
const fs = require('fs')
const path = require('path')
const { spawnSync } = require('child_process')
const esbuild = require('esbuild')

const root = path.resolve(__dirname, '..')
const testDir = path.join(root, 'src', 'test')
const outDir = path.join(root, 'build-core', 'tests')
const filter = process.argv[2] || ''

const files = fs
  .readdirSync(testDir)
  .filter((f) => /^core.*\.js$/.test(f) && f.includes(filter))
  .sort()
if (!files.length) {
  console.error(`no src/test/core*.js matching "${filter}"`)
  process.exit(1)
}

fs.mkdirSync(outDir, { recursive: true })
let failed = 0
for (const file of files) {
  const outfile = path.join(outDir, file.replace(/\.js$/, '.cjs'))
  esbuild.buildSync({
    entryPoints: [path.join(testDir, file)],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node14',
    outfile,
    logLevel: 'error',
  })
  const t0 = Date.now()
  const res = spawnSync(process.execPath, [outfile], { stdio: 'inherit' })
  const ms = Date.now() - t0
  if (res.status === 0) {
    console.log(`PASS ${file} (${ms} ms)`)
  } else {
    console.log(`FAIL ${file} (exit ${res.status}${res.signal ? ', ' + res.signal : ''})`)
    failed++
  }
}
console.log(`${files.length - failed}/${files.length} core test files passed`)
process.exit(failed ? 1 : 0)
