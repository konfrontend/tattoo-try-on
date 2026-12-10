# Tattoo try-on

A user previews tattoo designs on a 3D body.

## Language

**Try-on**:
The feature where a user places Designs on a Body and sees how they sit on it.
_Avoid_: AR, preview

**Design**:
A tattoo image from the Catalogue that the user places on the Body.
_Avoid_: Tattoo, sketch, artwork

**Catalogue**:
Every Design the user can place, held in two Design sets: the Demo set and the User set.
_Avoid_: Available Designs, gallery, library

**Design set**:
One of the Catalogue's two groups of Designs, which the user looks at one at a time.
_Avoid_: Pack, collection, folder

**Demo set**:
The Design set by a tattoo artist that ships with the Try-on. The user cannot add to it or delete from it.
_Avoid_: Samples, built-in designs

**User set**:
The Design set of up to 10 Designs that the user takes from their own files. It is kept on their device and never leaves it; the user adds, deletes and replaces its Designs.
_Avoid_: Uploads, my designs

**Body**:
A generic 3D model of an adult body that the user places Designs on. It is never the user's own body.
_Avoid_: Doll, Avatar, mannequin, model

**Body set**:
A group of Bodies, one per Body type, that share the same Body parts. Swapping the Body set swaps every Body and the Body part list together.
_Avoid_: Doll set, Model pack, rig

**Body type**:
One of a fixed set of Body shapes that the user picks from: female or male, each in every Build.
_Avoid_: Size, avatar preset, doll type

**Build**:
How heavy a Body type is: slim, regular or stout. Every Build comes in female and male.
_Avoid_: Weight, size, fat

**Skin tone**:
The skin colour of the Body, which the user picks freely or from a fixed set of presets. Its range runs past real skin to pure white and pure black, so the skin can be matched to a part of a Design meant to show bare skin.
_Avoid_: Skin color, complexion

**Skin texture**:
Pores, fine lines, and slight variation in shine and lightness on the Body's skin, over the Skin tone. The user turns it on or off; its strength is fixed. Decals stay smooth.
_Avoid_: Skin detail, grain

**Body part**:
One region of the Body from a fixed list, which the user picks to frame the camera on it. It does not limit where a Decal can go.
_Avoid_: Zone, area, placement

**Decal**:
One placed instance of a Design on the Body, with its own position, scale and rotation. A Body can carry many, and they may overlap.
_Avoid_: Sticker, projection, overlay

**Selected Decal**:
The one Decal, if any, that the user last picked or handled. Changes made away from the Decal itself, such as deleting it, act on it.
_Avoid_: Active design, current decal, focused decal

**Ink**:
The coloured part of a Design, the part that would be tattooed. A Design's ink is black, or white for a white-ink Design.
_Avoid_: Lines, fill, foreground

**Ink colour**:
The colour a Decal's Ink is shown in, picked by the user. A black Ink takes it in full and its lighter shading in proportion; a Decal with none shows its Design's own colours.
_Avoid_: Tint, hue, recolour

**Opacity**:
How strongly a Decal's Ink covers the skin, set per Decal. It never reaches zero, so a Decal cannot vanish while still on the Body.
_Avoid_: Transparency, fade, alpha

**Flip**:
Turning a Decal over along one of its own axes, left to right or top to bottom. Each Decal keeps its own Flips.
_Avoid_: Mirror, reflect

**Transform grip**:
The handle at a corner of the Selected Decal that the user drags to scale and rotate it in one move.
_Avoid_: Scale handle, rotation grip, resize handle

**Gesture lock**:
A switch that decides what the user's gestures move. On, every gesture moves the Selected Decal, wherever it starts; off, a gesture moves the Decal it starts on, or else the view of the Body.
_Avoid_: Camera lock, gesture mode

**Wrap**:
How a Decal follows the skin: laid out along the surface like a stencil pressed onto the body.
_Avoid_: Texture, unwrap

**Background**:
What the Body is seen against: a solid colour by default, or a Skybox. It is part of every Print.
_Avoid_: Backdrop, scene, environment

**Skybox**:
A Background that sets a mood, such as a clear ocean, a netherworld or empty space, drawn in the style of retro computer graphics. Its sky and ground colours also light the Body.
_Avoid_: HDRI, environment map, panorama

**Print**:
Saving the current view of the Body and its Decals as an image.
_Avoid_: Export, screenshot, download

**Accent**:
The one colour, picked by the user from a fixed set, that the interface adds to black and white.
_Avoid_: Theme, brand colour
