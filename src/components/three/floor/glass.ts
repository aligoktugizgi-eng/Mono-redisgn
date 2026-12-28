import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Vector2, Vector3, WebGLRenderTarget, type IUniform, type Object3D, type PerspectiveCamera, type Scene, type Texture, type WebGLRenderer } from "three";

/** Room around the plate in its picture, as a share of the height: a bent ray can end beside it. */
const ROOM = 0.12;

/**
 * What a thick clear plate lets through. Glass is told by how it shifts and bends what lies behind it, so that has
 * to be drawn first, without the plate. Only the part of the picture the plate covers is drawn, and the plate then
 * hides just that part in the main picture. So hardly any pixel is worked out twice.
 */
export class Glass {
  /** With smaller copies of itself, for looks through a sawn edge, which blurs. */
  private readonly behind = new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    magFilter: LinearFilter,
    minFilter: LinearMipmapLinearFilter,
    generateMipmaps: true,
  });
  readonly uniforms: { uThrough: IUniform<Texture>; uEye: IUniform<Matrix4>; uNext: IUniform<Vector2> } = {
    uThrough: { value: this.behind.texture },
    /** From the studio to the picture. */
    uEye: { value: new Matrix4() },
    /** The next layer below: its corner cut and the height of its top. */
    uNext: { value: new Vector2(1, 0) },
  };
  private readonly probe = new Vector3();

  /** `outline` gives the corners of the plate, seen from above. `above` stands on the plate and does not show through it. */
  constructor(
    private readonly plate: Object3D,
    private readonly outline: readonly (readonly [x: number, z: number])[],
    private readonly above: () => Object3D | undefined,
  ) {}

  /** `solid` tells that the plate is of something else right now, which hides all behind it. */
  draw(gl: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, width: number, height: number, tall: number, solid: boolean) {
    const { behind, plate, probe, uniforms } = this;
    if (!plate.visible || solid) return;
    camera.updateMatrixWorld();
    uniforms.uEye.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const { x: wide } = plate.scale;
    let [left, right, low, high] = [1, 0, 1, 0];
    for (const [x, z] of this.outline) {
      for (const y of [0, tall]) {
        probe.set(x * wide, plate.position.y + y, z * wide).applyMatrix4(camera.matrixWorldInverse);
        // A corner behind the camera could be anywhere.
        if (probe.z > -camera.near) [left, right, low, high] = [0, 1, 0, 1];
        probe.applyMatrix4(camera.projectionMatrix);
        left = Math.min(left, probe.x * 0.5 + 0.5);
        right = Math.max(right, probe.x * 0.5 + 0.5);
        low = Math.min(low, probe.y * 0.5 + 0.5);
        high = Math.max(high, probe.y * 0.5 + 0.5);
      }
    }
    const room = [(ROOM * height) / width, ROOM * 1.6] as const;
    const x = Math.floor(Math.max(0, left - room[0]) * width);
    const y = Math.floor(Math.max(0, low - room[1]) * height);
    const w = Math.ceil(Math.min(1, right + room[0]) * width) - x;
    const h = Math.ceil(Math.min(1, high + ROOM * 0.3) * height) - y;
    if (w <= 0 || h <= 0) return;
    behind.setSize(width, height);
    behind.scissorTest = true;
    behind.scissor.set(x, y, w, h);
    const others = this.above();
    const shown = others?.visible;
    plate.visible = false;
    if (others) others.visible = false;
    gl.setRenderTarget(behind);
    gl.render(scene, camera);
    plate.visible = true;
    if (others) others.visible = shown!;
  }

  dispose() {
    this.behind.dispose();
  }
}
