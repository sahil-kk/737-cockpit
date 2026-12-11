/** Records what a canvas drawing function would draw, without drawing: every
 * method call and property set, as one string. Two equal signatures mean the
 * same pixels, so the caller can skip the redraw and, more importantly, the
 * texture upload to the GPU (several MB per display, slow on Windows/ANGLE
 * with a discrete GPU). Supports the plain 2D calls the panel displays use. */
export function canvasSignature(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): string {
  const ops: string[] = [];
  const target: Record<string | symbol, unknown> = { canvas: { width, height } };
  const proxy = new Proxy(target, {
    get(object, key) {
      if (key in object) return object[key];
      return (...args: unknown[]) => { ops.push(`${String(key)}(${args.join(',')})`); };
    },
    set(object, key, value) {
      ops.push(`${String(key)}=${value}`);
      object[key] = value;
      return true;
    },
  });
  draw(proxy as unknown as CanvasRenderingContext2D);
  return ops.join(';');
}
