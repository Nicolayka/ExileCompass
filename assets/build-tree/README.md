# Path of Exile 2 passive tree resources

Images © Grinding Gear Games. These images are game resources supplied by GGG for passive tree tools. The Exile Compass MIT licence covers its original code.

Source https://github.com/grindinggear/poe2-skilltree-export/tree/main/assets

Official data export documentation https://www.pathofexile.com/developer/docs/data

Retrieved 2026-12-20. JSON atlas coordinates and image scales are used directly. Original normal, available and allocated frame/icon states are preserved. Class0 is the base class portrait. Ascendancy portraits use their original full-list index, including placeholders and the separate Abyssal Lich entry.

Audit 2026-12-21: the latest GGG data commit is 73854d1d3484, labelled “1.0.0 preview”; exact compatibility with the user’s 1.0.0c game is unverified. MainCircle and MainCircleActive are separate composited layers; the active layer rotates to the selected starting point. Ascendancy offsets are added to their root coordinates, not subtracted. Campaign reward ring icons/positions are absent from this export; placeholders were removed.

The mastery-effect atlases use the same pinned GGG revision. data/build-tree-mastery.json maps 435 passive node IDs to the basename of activeEffectImage in the verified source snapshot.
