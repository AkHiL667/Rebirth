declare const review: (
  req: import("node:http").IncomingMessage,
  res: import("node:http").ServerResponse,
  config: Record<string, string>,
) => Promise<void>;
export default review;
