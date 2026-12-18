declare namespace Deno {
  const env: { get(k: string): string | undefined };
  function serve(h: (req: Request) => Response | Promise<Response>): void;
}
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };
