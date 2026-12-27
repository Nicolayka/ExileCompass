// Read the generated unique templates from the pinned PoB2 data in a separate process.
const path = require('node:path');
const koffi = require('koffi');
const root = path.resolve(process.argv[2]);
const runtime = path.join(root, 'runtime');
process.env.PATH = runtime + path.delimiter + process.env.PATH;
process.env.LUA_PATH = path.join(runtime, 'lua/?.lua').replaceAll('\\', '/') + ';' +
  path.join(runtime, 'lua/?/init.lua').replaceAll('\\', '/') + ';./?.lua;./?/init.lua';
process.env.LUA_CPATH = path.join(runtime, '?.dll').replaceAll('\\', '/');
process.env.CI = 'true';
process.chdir(path.join(root, 'src'));
const lua = koffi.load(path.join(runtime, 'lua51.dll'));
const state = lua.func('void *luaL_newstate()')();
if (!state) throw Error('Cannot create PoB2 export state');
const close = lua.func('void lua_close(void *L)');
try {
  lua.func('void luaL_openlibs(void *L)')(state);
  const load = lua.func('int luaL_loadstring(void *L, str source)');
  const call = lua.func('int lua_pcall(void *L, int nargs, int results, int error)');
  const read = lua.func('str lua_tolstring(void *L, int index, void *length)');
  const program = 'arg = {}; dofile("HeadlessWrapper.lua"); return require("dkjson").encode(data.uniques.generated)';
  if (load(state, program) || call(state, 0, 1, 0)) throw Error(read(state, -1, null));
  // HeadlessWrapper can emit startup diagnostics on stdout.
  process.stdout.write('\nGENERATED_UNIQUES\n' + read(state, -1, null) + '\nEND_GENERATED_UNIQUES\n');
} finally {
  close(state);
}
