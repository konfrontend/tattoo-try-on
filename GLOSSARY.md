# Tattoo try-on

A customer previews tattoo designs on a 3D body before booking.

## Language

**Try-on**:
The feature where a customer places Designs on a Doll and sees how they sit on the body.
_Avoid_: AR, preview

**Design**:
A tattoo image that the customer places on the Doll. It comes from Available Designs or from the customer's own upload.
_Avoid_: Tattoo, sketch, artwork

**Available Designs**:
The built-in set of Designs that ships with the Try-on. A customer's uploads are not part of it.
_Avoid_: Catalogue, gallery, library

**Doll**:
A generic 3D model of an adult body that the customer places Designs on. It is never the customer's own body.
_Avoid_: Avatar, mannequin, model

**Doll set**:
A group of Dolls, one per Body type, that share the same Body parts. Swapping the Doll set swaps every Doll and the Body part list together.
_Avoid_: Model pack, rig

**Body type**:
One of a fixed set of Doll shapes that the customer picks from.
_Avoid_: Size, avatar preset, doll type

**Skin tone**:
The skin colour of the Doll, which the customer picks freely or from a fixed set of presets.
_Avoid_: Skin color, complexion

**Body part**:
One region of the Doll from a fixed list, which the customer picks to frame the camera on it. It does not limit where a Decal can go.
_Avoid_: Zone, area, placement

**Decal**:
One placed instance of a Design on the Doll, with its own position, scale and rotation. A Doll can carry many, and they may overlap.
_Avoid_: Sticker, projection, overlay

**Selected Decal**:
The one Decal, if any, that the customer last picked or handled. Changes made away from the Decal itself, such as deleting it, act on it.
_Avoid_: Active design, current decal, focused decal

**Wrap**:
How a Decal follows the skin: laid out along the surface like a stencil pressed onto the body.
_Avoid_: Texture, unwrap

**Print**:
Saving the current view of the Doll and its Decals as an image.
_Avoid_: Export, screenshot, download

**Accent**:
The one colour, picked by the customer from a fixed set, that the interface adds to black and white.
_Avoid_: Theme, brand colour

**2D mashup**:
The flat image a site shows for an existing design, with the design laid over a picture of a body. The Try-on does not replace it or feed it.
_Avoid_: Mockup, preview
