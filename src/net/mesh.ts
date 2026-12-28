/**
 * The one door to the mesh. The game only knows this interface, so two whole
 * games can be run against each other in a test without a radio.
 */

export const SERVICE = 'lurkwood.v1';

export type Caps = Record<string, string>;

export interface Answer {
  ok: boolean;
  body: unknown;
}

export interface MeshHandlers {
  /** A trainer answered a look-round. `hops` 0 is a direct neighbour. */
  seen(address: string, caps: Caps, hops: number): void;
  lost(address: string): void;
  signal(address: string, dbm: number): void;
  request(from: string, method: string, body: unknown, sealed: boolean): Promise<Answer>;
  message(from: string, body: any): void;
}

export interface Mesh {
  /** Joins the mesh and resolves to this phone's address. */
  start(handlers: MeshHandlers): Promise<string>;
  stop(): Promise<void>;
  /** Forgets this phone's identity. */
  wipe(): Promise<void>;
  publish(caps: Caps): Promise<void>;
  look(): Promise<void>;
  request(to: string, method: string, body: unknown, timeoutMs: number): Promise<Answer>;
  /** `fleeting` messages are worth nothing late and are not stored. */
  send(to: string, body: unknown, fleeting?: boolean): Promise<void>;
  sign(text: string): Promise<{ key: string; sig: string }>;
  /** Did the owner of `address` sign this text with this key? */
  verify(address: string, text: string, key: string, sig: string): Promise<boolean>;
}

export class MeshDenied extends Error {}
export class NoAnswer extends Error {}
