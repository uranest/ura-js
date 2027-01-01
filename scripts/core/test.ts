

// --- test-page.ts ---
export type TestPage = {
  open: (path: string) => Promise<void>;
  click: (selector: string) => Promise<void>;
  fill: (selector: string, value: string) => Promise<void>;
  text: (selector?: string) => Promise<string>;
  see: (value: string) => Promise<void>;
};

export type TestFn = (page: TestPage) => Promise<void> | void;

function fail(message: string): never {
  throw new Error(message);
}

export function assertSee(haystack: string, needle: string) {
  if (!haystack.includes(needle)) fail(`expected to see ${JSON.stringify(needle)}`);
}
