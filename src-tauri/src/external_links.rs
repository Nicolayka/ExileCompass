/// Fixed project destinations used by the UI. Never accept arbitrary browser URLs.
pub fn is_allowed(address: &str) -> bool {
    matches!(address,
        "https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2"
        | "https://github.com/KenSnyderCode/Path-of-Filter"
        | "https://discord.gg/9kdv7sntmn"
        | "https://github.com/Nicolayka/ExileCompass"
        | "https://github.com/Nicolayka/ExileCompass/releases/latest"
        | "https://github.com/Nicolayka/ExileCompass/issues"
        | "https://github.com/Nicolayka/ExileCompass/issues/1"
        | "https://github.com/Lailloken/Exile-UI"
        | "https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2"
    )
}
