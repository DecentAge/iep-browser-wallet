import type { Request, Response } from '../shared/messages';

export async function call<T = void>(req: Request): Promise<T> {
  const res: Response<T> = await chrome.runtime.sendMessage(req);
  if (!res) throw new Error('no answer from the wallet background');
  if (!res.ok) throw new Error(res.error);
  return res.result;
}
