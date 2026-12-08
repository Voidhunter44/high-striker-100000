// The parts of PixiJS this game uses, pulled in directly so the bundle skips
// the WebGPU renderer, the accessibility layer and the other unused packages.
import { extensions } from 'PX/extensions/Extensions.mjs';
import { browserExt } from 'PX/environment-browser/browserExt.mjs';
import 'PX/rendering/init.mjs';
import 'PX/app/init.mjs';
import 'PX/scene/graphics/init.mjs';
import 'PX/scene/sprite-tiling/init.mjs';
import 'PX/scene/text/init.mjs';

extensions.add(browserExt);

export { Application } from 'PX/app/Application.mjs';
export { Container } from 'PX/scene/container/Container.mjs';
export { Culler } from 'PX/culling/Culler.mjs';
export { Graphics } from 'PX/scene/graphics/shared/Graphics.mjs';
export { Rectangle } from 'PX/maths/shapes/Rectangle.mjs';
export { Text } from 'PX/scene/text/Text.mjs';
export { Texture } from 'PX/rendering/renderers/shared/texture/Texture.mjs';
export { TilingSprite } from 'PX/scene/sprite-tiling/TilingSprite.mjs';
