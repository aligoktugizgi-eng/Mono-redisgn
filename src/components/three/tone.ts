import { ShaderChunk } from "three";

/**
 * AgX with a contrast grade, shared by the hero and the floor model so both look
 * shot on one camera. Three.js reserves CustomToneMapping for this purpose.
 */
ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(
  "vec3 CustomToneMapping( vec3 color ) { return color; }",
  /* glsl */ `
  vec3 CustomToneMapping( vec3 color ) {
    color = AgXToneMapping( color );
    float luma = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
    float graded = pow( luma, 1.1 ) * 1.05;
    return clamp( color * ( graded / max( luma, 1e-5 ) ), 0.0, 1.0 );
  }`,
);
