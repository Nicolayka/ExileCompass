-- Exile Compass adapter. Upstream code lives in the separately pinned PoB2 runtime.
local json = require("dkjson")
local request, _, decodeError = json.decode(EXILECOMPASS_REQUEST)
assert(request and not decodeError and type(request.xml) == "string", "Invalid request")
arg = {}
dofile("HeadlessWrapper.lua")
assert(build, "PoB2 startup failed")
loadBuildFromXML(request.xml, "Exile Compass")
assert(build.calcsTab, "Build not loaded")
assert(build.targetVersion == liveTargetVersion, "Unsupported build target version")
build.calcsTab:BuildOutput()
local output = assert(build.calcsTab.mainOutput, "No calculation output")
local skill = build.calcsTab.mainEnv.player.mainSkill
local skillName = skill and skill.activeEffect and skill.activeEffect.grantedEffect and skill.activeEffect.grantedEffect.name or ""
if request.expectedSkill then assert(skillName == request.expectedSkill, "Selected skill mismatch: " .. skillName) end
if request.expectedClass then assert(build.spec.curClassName == request.expectedClass, "Selected class mismatch") end
for _, node in ipairs(request.expectedNodes or {}) do
 assert(build.spec.allocNodes[tonumber(node)], "Allocated node mismatch: " .. node)
end
local values = {}
for key, value in pairs(output) do
 if type(key) == "string" and type(value) == "number" and value == value and value ~= math.huge and value ~= -math.huge then
  values[key] = value
 end
end
assert(next(values), "Empty calculation output")
io.write("EXILECOMPASS_RESULT:" .. json.encode({engine="pob2",version=request.version,revision=request.revision,skill=skillName,className=build.spec.curClassName,treeVersion=build.spec.treeVersion,values=values}) .. "\n")
io.flush()
