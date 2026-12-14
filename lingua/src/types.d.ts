declare module "mammoth/mammoth.browser" {
  const m: { convertToHtml(input: { arrayBuffer: ArrayBuffer }): Promise<{ value: string; messages: { type: string; message: string }[] }> };
  export default m;
}
