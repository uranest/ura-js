export default async function test(page: {
  open: (path: string) => Promise<void>;
  click: (selector: string) => Promise<void>;
  text: (selector?: string) => Promise<string>;
  see: (value: string) => Promise<void>;
}) {
  await page.open("/home");
  await page.see("Real DOM");
  const before = await page.text(".live-count .big");
  await page.click(".live-count .btn:not(.ghost)");
  const after = await page.text(".live-count .big");
  if (Number(after) !== Number(before) + 1) {
    throw new Error(`counter stayed at ${before} after click`);
  }
}
