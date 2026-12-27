// Exile Compass: isolated LuaJIT host. Build data is passed as a string, never Lua source.
const fs = require('node:fs');
const path = require('node:path');
const koffi = require('koffi');
const root = path.resolve(process.argv[2] || '.');
const bridge = path.join(__dirname, 'bridge.lua');
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => { input += chunk; if (Buffer.byteLength(input) > 2 * 1024 * 1024) process.exit(2); });
process.stdin.on('end', () => {
 let state, close;
 try {
  const request = JSON.parse(input);
  if (!request || typeof request.xml !== 'string' || Buffer.byteLength(request.xml) > 1024 * 1024 || /<!DOCTYPE|<!ENTITY/iu.test(request.xml)) throw Error('Invalid build XML');
  const manifest = JSON.parse(fs.readFileSync(path.join(root,'pob2-engine.json'),'utf8'));
  if (manifest.schema !== 1 || manifest.architecture !== process.arch) throw Error('Unsupported PoB2 runtime architecture');
  process.env.PATH = path.join(root,'runtime') + path.delimiter + process.env.PATH;
  process.env.LUA_PATH = path.join(root,'runtime/lua/?.lua').replaceAll('\\','/') + ';' + path.join(root,'runtime/lua/?/init.lua').replaceAll('\\','/') + ';./?.lua;./?/init.lua';
  process.env.LUA_CPATH = path.join(root,'runtime/?.dll').replaceAll('\\','/');
  process.env.CI = 'true';
  process.chdir(path.join(root,'src'));
  const lua = koffi.load(path.join(root,'runtime/lua51.dll'));
  const create = lua.func('void *luaL_newstate()');
  close = lua.func('void lua_close(void *L)');
  const open = lua.func('void luaL_openlibs(void *L)');
  const push = lua.func('void lua_pushlstring(void *L, str text, size_t length)');
  const set = lua.func('void lua_setfield(void *L, int index, str key)');
  const load = lua.func('int luaL_loadfile(void *L, str file)');
  const call = lua.func('int lua_pcall(void *L, int nargs, int results, int error)');
  const error = lua.func('str lua_tolstring(void *L, int index, void *length)');
  state = create(); if (!state) throw Error('Cannot create Lua state'); open(state);
  const data = JSON.stringify({...request,revision:manifest.revision,version:manifest.version});
  push(state,data,Buffer.byteLength(data)); set(state,-10002,'EXILECOMPASS_REQUEST');
  if (load(state,bridge.replaceAll('\\','/')) || call(state,0,0,0)) throw Error(error(state,-1,null) || 'PoB2 error');
 } catch(cause) { process.stderr.write(String(cause instanceof Error ? cause.message : cause).slice(0,2000)+'\n'); process.exitCode = 1; }
 finally { if (state && close) close(state); }
});
