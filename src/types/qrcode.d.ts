declare module 'qrcode' {
  export function toDataURL(text: string, opts?: any): Promise<string>;
  export function toCanvas(
    canvas: HTMLCanvasElement | OffscreenCanvas,
    text: string,
    opts?: any
  ): Promise<void>;
}
