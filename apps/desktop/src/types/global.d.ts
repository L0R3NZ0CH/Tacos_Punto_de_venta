export interface TacoosBridge {
  apiBaseUrl: string;
}

declare global {
  interface Window {
    tacoos: TacoosBridge;
  }
}
