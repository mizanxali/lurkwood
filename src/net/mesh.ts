/**
 * The one door to the mesh. The game only knows this interface, so two whole
 * games can be run against each other in a test without a radio.
 */

export const SERVICE = 'lurkwood.v1';

export type Caps = Record<string, string>;

/**
 * `stored`: kept and resent until it arrives. `soon`: once over a direct link,
 * stored when there is none. `now`: once over a direct link, or it rejects.
 */
export type Urgency = 'stored' | 'soon' | 'now';

export interface Answer {
  ok: boolean;
  body: unknown;
}

export interface MeshHandlers {
  /** A live link to this phone came up, or went. */
  linked(address: string): void;
  lost(address: string): void;
  signal(address: string, dbm: number): void;
  request(from: string, method: string, body: unknown, sealed: boolean): Promise<Answer>;
  message(from: string, body: any): void;
}

export interface Mesh {
  /** Joins the mesh and resolves to this phone's address. */
  start(handlers: MeshHandlers): Promise<string>;
  stop(): Promise<void>;
  request(to: string, method: string, body: unknown, timeoutMs: number): Promise<Answer>;
  send(to: string, body: unknown, how?: Urgency): Promise<void>;
  /** Drops every link and makes them again. */
  relink(): Promise<void>;
  sign(text: string): Promise<{ key: string; sig: string }>;
  /** Did the owner of `address` sign this text with this key? */
  verify(address: string, text: string, key: string, sig: string): Promise<boolean>;
}

export class MeshDenied extends Error {}
export class NoAnswer extends Error {}
