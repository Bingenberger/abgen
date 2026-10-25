/**
 * Typen für `hyphen` (ISC). Das Paket bringt die TeX-Trennmuster mit und
 * arbeitet synchron; eigene Typen sind nicht dabei.
 */
declare module 'hyphen/de/index.js' {
  interface HyphenateOptions {
    hyphenChar?: string;
    minWordLength?: number;
    debug?: boolean;
  }
  const hyphen: {
    hyphenateSync(text: string, options?: HyphenateOptions): string;
    hyphenate(text: string, options?: HyphenateOptions): Promise<string>;
  };
  export default hyphen;
}
